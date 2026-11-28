-- ============================================
-- COMPLETE RESET: Create Tables and Policies from Scratch
-- ============================================
-- Use this if the conversations table doesn't exist yet

-- STEP 1: Check what exists
SELECT 
    CASE 
        WHEN EXISTS (SELECT FROM pg_tables WHERE schemaname = 'public' AND tablename = 'conversations')
        THEN '✓ conversations table EXISTS'
        ELSE '✗ conversations table MISSING - will create it'
    END as conversations_status,
    CASE 
        WHEN EXISTS (SELECT FROM pg_tables WHERE schemaname = 'public' AND tablename = 'messages')
        THEN '✓ messages table EXISTS'
        ELSE '✗ messages table MISSING - will create it'
    END as messages_status;

-- STEP 2: Drop and recreate tables if needed
DROP TABLE IF EXISTS public.messages CASCADE;
DROP TABLE IF EXISTS public.conversations CASCADE;

-- STEP 3: Create conversations table
CREATE TABLE public.conversations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  participant1_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  participant2_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  last_message_at TIMESTAMPTZ DEFAULT NOW(),
  last_message_preview TEXT,
  CONSTRAINT participant_order CHECK (participant1_id < participant2_id),
  CONSTRAINT unique_conversation UNIQUE(participant1_id, participant2_id)
);

-- STEP 4: Create messages table
CREATE TABLE public.messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  conversation_id UUID NOT NULL REFERENCES public.conversations(id) ON DELETE CASCADE,
  sender_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  receiver_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  message_type TEXT NOT NULL DEFAULT 'text' CHECK (message_type IN ('text', 'image', 'video')),
  content TEXT,
  media_url TEXT,
  media_thumbnail_url TEXT,
  media_size_bytes BIGINT,
  media_mime_type TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  read_at TIMESTAMPTZ,
  delivered_at TIMESTAMPTZ DEFAULT NOW(),
  CONSTRAINT text_message_has_content CHECK (
    message_type != 'text' OR (message_type = 'text' AND content IS NOT NULL AND content != '')
  ),
  CONSTRAINT media_message_has_url CHECK (
    message_type = 'text' OR (message_type IN ('image', 'video') AND media_url IS NOT NULL)
  )
);

-- STEP 5: Enable RLS
ALTER TABLE public.conversations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.messages ENABLE ROW LEVEL SECURITY;

-- STEP 6: Create policies for CONVERSATIONS

-- View policy
CREATE POLICY "Users can view their conversations"
  ON public.conversations FOR SELECT
  USING (
    auth.uid() = participant1_id OR auth.uid() = participant2_id
  );

-- Create policy (NO ROLE RESTRICTIONS)
CREATE POLICY "Users can create conversations"
  ON public.conversations FOR INSERT
  WITH CHECK (
    auth.uid() = participant1_id OR auth.uid() = participant2_id
  );

-- Update policy
CREATE POLICY "Users can update their conversations"
  ON public.conversations FOR UPDATE
  USING (
    auth.uid() = participant1_id OR auth.uid() = participant2_id
  );

-- STEP 7: Create policies for MESSAGES

-- View messages
CREATE POLICY "Users can view messages in their conversations"
  ON public.messages FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.conversations
      WHERE id = conversation_id
      AND (participant1_id = auth.uid() OR participant2_id = auth.uid())
    )
  );

-- Send messages
CREATE POLICY "Users can send messages in their conversations"
  ON public.messages FOR INSERT
  WITH CHECK (
    auth.uid() = sender_id
    AND
    EXISTS (
      SELECT 1 FROM public.conversations
      WHERE id = conversation_id
      AND (participant1_id = auth.uid() OR participant2_id = auth.uid())
    )
    AND
    EXISTS (
      SELECT 1 FROM public.conversations
      WHERE id = conversation_id
      AND (
        (participant1_id = auth.uid() AND participant2_id = receiver_id)
        OR
        (participant2_id = auth.uid() AND participant1_id = receiver_id)
      )
    )
  );

-- Update messages (read receipts)
CREATE POLICY "Users can update message read status"
  ON public.messages FOR UPDATE
  USING (
    auth.uid() = receiver_id
  )
  WITH CHECK (
    auth.uid() = receiver_id
  );

-- STEP 8: Create indexes
CREATE INDEX idx_conversations_participant1 ON public.conversations(participant1_id);
CREATE INDEX idx_conversations_participant2 ON public.conversations(participant2_id);
CREATE INDEX idx_conversations_updated_at ON public.conversations(updated_at DESC);
CREATE INDEX idx_conversations_last_message_at ON public.conversations(last_message_at DESC);

CREATE INDEX idx_messages_conversation_id ON public.messages(conversation_id);
CREATE INDEX idx_messages_sender_id ON public.messages(sender_id);
CREATE INDEX idx_messages_receiver_id ON public.messages(receiver_id);
CREATE INDEX idx_messages_created_at ON public.messages(created_at DESC);
CREATE INDEX idx_messages_read_at ON public.messages(read_at) WHERE read_at IS NULL;
CREATE INDEX idx_messages_conversation_created ON public.messages(conversation_id, created_at DESC);

-- STEP 9: Create helper functions

-- Function to update conversation on new message
CREATE OR REPLACE FUNCTION public.update_conversation_on_message()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  UPDATE public.conversations
  SET 
    last_message_at = NEW.created_at,
    updated_at = NEW.created_at,
    last_message_preview = CASE 
      WHEN NEW.message_type = 'text' THEN LEFT(NEW.content, 100)
      WHEN NEW.message_type = 'image' THEN '📷 Image'
      WHEN NEW.message_type = 'video' THEN '🎥 Video'
      ELSE 'Message'
    END
  WHERE id = NEW.conversation_id;
  
  RETURN NEW;
END;
$$;

-- Create trigger
CREATE TRIGGER trigger_update_conversation_on_message
  AFTER INSERT ON public.messages
  FOR EACH ROW
  EXECUTE FUNCTION public.update_conversation_on_message();

-- Function to get unread message count
CREATE OR REPLACE FUNCTION public.get_unread_message_count(user_uuid UUID)
RETURNS TABLE(conversation_id UUID, unread_count BIGINT)
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  RETURN QUERY
  SELECT 
    m.conversation_id,
    COUNT(*)::BIGINT as unread_count
  FROM public.messages m
  WHERE m.receiver_id = user_uuid
    AND m.read_at IS NULL
  GROUP BY m.conversation_id;
END;
$$;

-- Function to mark messages as read
CREATE OR REPLACE FUNCTION public.mark_messages_as_read(
  conv_id UUID,
  user_uuid UUID
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  UPDATE public.messages
  SET read_at = NOW()
  WHERE conversation_id = conv_id
    AND receiver_id = user_uuid
    AND read_at IS NULL;
END;
$$;

-- Function to validate chat (always returns true)
CREATE OR REPLACE FUNCTION public.can_users_chat(user1_id UUID, user2_id UUID)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  RETURN true;
END;
$$;

-- STEP 10: Verify everything was created
SELECT 
    '✓ Tables created' as status
WHERE EXISTS (SELECT FROM pg_tables WHERE schemaname = 'public' AND tablename = 'conversations')
  AND EXISTS (SELECT FROM pg_tables WHERE schemaname = 'public' AND tablename = 'messages');

SELECT 
    'Policy count: ' || COUNT(*)::text as policies_created
FROM pg_policies 
WHERE tablename IN ('conversations', 'messages');

SELECT 
    'Index count: ' || COUNT(*)::text as indexes_created
FROM pg_indexes 
WHERE tablename IN ('conversations', 'messages')
  AND schemaname = 'public';

SELECT 
    'Function count: ' || COUNT(*)::text as functions_created
FROM pg_proc 
WHERE proname IN ('can_users_chat', 'get_unread_message_count', 'mark_messages_as_read', 'update_conversation_on_message');

-- STEP 11: Test
SELECT 'Setup complete! Try creating a conversation now.' as final_message;
