# 📦 QUICK FIX: Create Storage Bucket

## 🐛 Current Error

```
StorageApiError: Bucket not found
```

**Cause:** The `chat-media` storage bucket doesn't exist in your Supabase project.

**Solution:** Create it manually in Supabase Dashboard (takes 2 minutes)

---

## ✅ QUICK STEPS

### **Step 1: Open Supabase Storage**
1. Go to https://app.supabase.com
2. Select your project
3. Click **"Storage"** in left sidebar

### **Step 2: Create Bucket**
1. Click **"New bucket"** button
2. Enter:
   - **Name:** `chat-media` (exactly this!)
   - **Public:** Toggle **OFF** (keep private)
   - **File size limit:** `52428800` (50MB)
3. Click **"Create bucket"**

### **Step 3: Set Policies (Optional for Now)**

You can skip this for testing and add later. Or add these:

**Policy 1: Upload**
```sql
-- Name: Users can upload to their folder
-- Operation: INSERT
-- Expression:
bucket_id = 'chat-media' AND auth.uid()::text = (storage.foldername(name))[1]
```

**Policy 2: Download**
```sql
-- Name: Users can view conversation media  
-- Operation: SELECT
-- Expression:
bucket_id = 'chat-media'
```

### **Step 4: Test**
1. Refresh your app
2. Open a conversation
3. Click paperclip icon 📎
4. Upload an image
5. ✅ Should work!

---

## 🚀 EASIER ALTERNATIVE (For Testing)

**Make it public temporarily:**

1. Create bucket with **"Public bucket: ON"**
2. No policies needed
3. Test uploads work
4. Later switch to private with policies

**Note:** Public is less secure but easier for testing.

---

## ✅ Success Indicators

You'll know it worked when:

1. ✅ Bucket appears in Storage list
2. ✅ No "Bucket not found" error
3. ✅ Can upload images/videos
4. ✅ Media appears in chat messages
5. ✅ Files appear in bucket

---

## 📁 Files Created

- **`CREATE_STORAGE_BUCKET.html`** ← Open this for visual guide
- **`STORAGE_BUCKET_SETUP.md`** ← This file

---

## 🎯 What This Enables

Once the bucket is created:

- ✅ Upload images (JPEG, PNG, GIF, WebP)
- ✅ Upload videos (MP4, WebM)
- ✅ Preview images in chat
- ✅ Play videos in chat
- ✅ Secure file storage

---

## 🔍 Verify Bucket Exists

After creating, verify in SQL Editor:

```sql
SELECT * FROM storage.buckets WHERE name = 'chat-media';
```

Should return one row with your bucket.

---

**Open `CREATE_STORAGE_BUCKET.html` for a visual step-by-step guide!** 📦

Or just go to Supabase → Storage → New bucket → Name: `chat-media` → Create!
