-- ============================================
-- STORAGE BUCKET POLICIES - Quick Fix
-- ============================================
-- Run this in Supabase SQL Editor to allow file uploads

-- Option 1: Simple policies (RECOMMENDED for quick setup)
-- These allow authenticated users to upload and view files

-- Policy 1: Allow authenticated users to upload files
INSERT INTO storage.policies (name, bucket_id, definition, check_expression)
VALUES (
  'Authenticated users can upload',
  'chat-media',
  'INSERT',
  '(bucket_id = ''chat-media''::text) AND (auth.role() = ''authenticated''::text)'
)
ON CONFLICT DO NOTHING;

-- Policy 2: Allow authenticated users to view/download files
INSERT INTO storage.policies (name, bucket_id, definition, check_expression)
VALUES (
  'Authenticated users can view',
  'chat-media',
  'SELECT',
  '(bucket_id = ''chat-media''::text) AND (auth.role() = ''authenticated''::text)'
)
ON CONFLICT DO NOTHING;

-- Policy 3: Allow users to delete their own files
INSERT INTO storage.policies (name, bucket_id, definition, check_expression)
VALUES (
  'Users can delete own files',
  'chat-media',
  'DELETE',
  '(bucket_id = ''chat-media''::text) AND (auth.uid()::text = (storage.foldername(name))[1])'
)
ON CONFLICT DO NOTHING;

-- Verify policies were created
SELECT * FROM storage.policies WHERE bucket_id = 'chat-media';

-- You should see 3 policies listed
