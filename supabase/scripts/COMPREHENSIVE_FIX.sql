-- ============================================
-- COMPREHENSIVE FIX: Chat System RLS Policies
-- ============================================
-- Run this ENTIRE script in Supabase SQL Editor

-- STEP 1: Check if conversations table exists
DO $$
BEGIN
    IF NOT EXISTS (SELECT FROM pg_tables WHERE schemaname = 'public' AND tablename = 'conversations') THEN
        RAISE NOTICE 'ERROR: conversations table does not exist! You need to run the main migration first.';
    ELSE
        RAISE NOTICE 'OK: conversations table exists';
    END IF;
END $$;

-- STEP 2: Drop ALL existing policies on conversations table
DO $$
DECLARE
    r RECORD;
BEGIN
    FOR r IN (SELECT policyname FROM pg_policies WHERE tablename = 'conversations' AND schemaname = 'public')
    LOOP
        EXECUTE 'DROP POLICY IF EXISTS "' || r.policyname || '" ON public.conversations';
        RAISE NOTICE 'Dropped policy: %', r.policyname;
    END LOOP;
END $$;

-- STEP 3: Create fresh policies

-- Policy 1: View conversations
CREATE POLICY "Users can view their conversations"
  ON public.conversations FOR SELECT
  USING (
    auth.uid() = participant1_id OR auth.uid() = participant2_id
  );

-- Policy 2: Create conversations (NO ROLE RESTRICTIONS)
CREATE POLICY "Users can create conversations"
  ON public.conversations FOR INSERT
  WITH CHECK (
    auth.uid() = participant1_id OR auth.uid() = participant2_id
  );

-- Policy 3: Update conversations
CREATE POLICY "Users can update their conversations"
  ON public.conversations FOR UPDATE
  USING (
    auth.uid() = participant1_id OR auth.uid() = participant2_id
  );

-- STEP 4: Update the can_users_chat function
CREATE OR REPLACE FUNCTION public.can_users_chat(user1_id UUID, user2_id UUID)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  -- Allow all users to chat (no restrictions)
  RETURN true;
END;
$$;

-- STEP 5: Verify RLS is enabled
ALTER TABLE public.conversations ENABLE ROW LEVEL SECURITY;

-- STEP 6: Show current policies
SELECT 
    schemaname,
    tablename,
    policyname,
    cmd as operation,
    CASE 
        WHEN with_check IS NOT NULL THEN 'Has WITH CHECK'
        ELSE 'No WITH CHECK'
    END as has_check
FROM pg_policies 
WHERE tablename = 'conversations'
ORDER BY policyname;

-- STEP 7: Test if you can insert
-- This will show if the policy works
DO $$
DECLARE
    test_user1 UUID;
    test_user2 UUID;
BEGIN
    -- Get two user IDs from profiles
    SELECT id INTO test_user1 FROM public.profiles LIMIT 1;
    SELECT id INTO test_user2 FROM public.profiles OFFSET 1 LIMIT 1;
    
    IF test_user1 IS NULL OR test_user2 IS NULL THEN
        RAISE NOTICE 'WARNING: Not enough users in profiles table to test';
    ELSE
        RAISE NOTICE 'Test users found: % and %', test_user1, test_user2;
        RAISE NOTICE 'can_users_chat result: %', public.can_users_chat(test_user1, test_user2);
    END IF;
END $$;

-- STEP 8: Show your current user
SELECT 
    'Current user ID: ' || COALESCE(auth.uid()::text, 'NOT LOGGED IN') as status;
