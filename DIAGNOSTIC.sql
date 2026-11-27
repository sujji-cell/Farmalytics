-- ============================================
-- DIAGNOSTIC: Check Current Database State
-- ============================================
-- Run this to see what's wrong

-- Check 1: Does conversations table exist?
SELECT 
    CASE 
        WHEN EXISTS (SELECT FROM pg_tables WHERE schemaname = 'public' AND tablename = 'conversations')
        THEN '✓ YES - conversations table exists'
        ELSE '✗ NO - conversations table DOES NOT EXIST (this is the problem!)'
    END as table_status;

-- Check 2: What policies exist on conversations?
SELECT 
    policyname,
    cmd as operation,
    CASE 
        WHEN with_check LIKE '%role%' THEN '⚠️ HAS ROLE RESTRICTIONS'
        ELSE '✓ No role restrictions'
    END as restriction_status
FROM pg_policies 
WHERE tablename = 'conversations'
ORDER BY policyname;

-- Check 3: Is RLS enabled?
SELECT 
    tablename,
    CASE 
        WHEN rowsecurity THEN '✓ RLS is ENABLED'
        ELSE '✗ RLS is DISABLED'
    END as rls_status
FROM pg_tables 
WHERE schemaname = 'public' 
  AND tablename = 'conversations';

-- Check 4: Are you logged in?
SELECT 
    CASE 
        WHEN auth.uid() IS NOT NULL THEN '✓ You are logged in as: ' || auth.uid()::text
        ELSE '✗ NOT LOGGED IN (this could be the problem!)'
    END as auth_status;

-- Check 5: Does your profile exist?
SELECT 
    CASE 
        WHEN EXISTS (SELECT FROM profiles WHERE id = auth.uid())
        THEN '✓ Your profile exists'
        ELSE '✗ Your profile DOES NOT EXIST'
    END as profile_status;

-- Check 6: What's the exact policy definition?
SELECT 
    policyname,
    with_check
FROM pg_policies 
WHERE tablename = 'conversations' 
  AND policyname LIKE '%create%';

-- Check 7: Test the can_users_chat function
SELECT 
    CASE 
        WHEN EXISTS (SELECT FROM pg_proc WHERE proname = 'can_users_chat')
        THEN 'Function exists. Testing...'
        ELSE '✗ Function DOES NOT EXIST'
    END as function_status;

-- If function exists, test it
DO $$
DECLARE
    result BOOLEAN;
    user1 UUID;
    user2 UUID;
BEGIN
    SELECT id INTO user1 FROM profiles LIMIT 1;
    SELECT id INTO user2 FROM profiles OFFSET 1 LIMIT 1;
    
    IF user1 IS NOT NULL AND user2 IS NOT NULL THEN
        SELECT can_users_chat(user1, user2) INTO result;
        RAISE NOTICE 'can_users_chat(%, %) = %', user1, user2, result;
    ELSE
        RAISE NOTICE 'Not enough users to test';
    END IF;
END $$;

-- FINAL DIAGNOSIS
SELECT 
    '=== DIAGNOSIS COMPLETE ===' as message,
    'Check the results above to see what needs to be fixed' as instruction;
