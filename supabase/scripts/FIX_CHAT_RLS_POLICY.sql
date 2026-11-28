-- ============================================
-- QUICK FIX: Remove Role Restrictions from Chat
-- ============================================
-- Run this script in Supabase Dashboard → SQL Editor

-- Step 1: Drop the old restrictive policy
DROP POLICY IF EXISTS "Users can create conversations with role restrictions" ON public.conversations;
DROP POLICY IF EXISTS "Users can create conversations" ON public.conversations;

-- Step 2: Create new policy without role restrictions
CREATE POLICY "Users can create conversations"
  ON public.conversations FOR INSERT
  WITH CHECK (
    -- User must be one of the participants (no role restrictions)
    auth.uid() = participant1_id OR auth.uid() = participant2_id
  );

-- Step 3: Update the can_users_chat function to always return true
CREATE OR REPLACE FUNCTION public.can_users_chat(user1_id UUID, user2_id UUID)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  -- Allow all users to chat with each other (no role restrictions)
  RETURN true;
END;
$$;

-- Step 4: Update function comment
COMMENT ON FUNCTION public.can_users_chat IS 'Validates if two users can chat (always returns true - no role restrictions)';

-- Step 5: Verify the policy was created
SELECT 
  schemaname,
  tablename,
  policyname,
  permissive,
  roles,
  cmd,
  qual,
  with_check
FROM pg_policies 
WHERE tablename = 'conversations' 
  AND policyname = 'Users can create conversations';

-- You should see one row with the new policy
-- If you see the policy, the fix is complete!

-- Step 6: Test the function
SELECT can_users_chat(
  (SELECT id FROM profiles LIMIT 1),
  (SELECT id FROM profiles OFFSET 1 LIMIT 1)
);
-- Should return: true
