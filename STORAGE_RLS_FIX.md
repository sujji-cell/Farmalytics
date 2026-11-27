# 🔓 QUICK FIX: Storage Bucket RLS Error

## 🐛 Current Error

```
StorageApiError: new row violates row-level security policy
```

**Cause:** The `chat-media` bucket exists but has no RLS policies allowing uploads.

**Solution:** Add policies OR make bucket public (easier for testing)

---

## ✅ EASIEST FIX (30 seconds)

### **Make Bucket Public (Recommended for Testing)**

1. Go to Supabase Dashboard → **Storage**
2. Click on **chat-media** bucket
3. Click the **⚙️ Settings** icon (top right)
4. Toggle **"Public bucket"** to **ON**
5. Click **Save**
6. ✅ Done! Try uploading now.

**Note:** This makes files publicly accessible. Good for testing, but you can add policies later for security.

---

## 🔒 SECURE FIX (2 minutes)

### **Add RLS Policies (More Secure)**

**Option A: Use SQL Script**

1. Open Supabase Dashboard → **SQL Editor**
2. Copy and paste **`CREATE_STORAGE_POLICIES.sql`** (I just created it)
3. Run it
4. ✅ Done!

**Option B: Manual Policy Creation**

1. Go to Storage → **chat-media** → **Policies** tab
2. Click **"New policy"**
3. Create these 3 policies:

#### **Policy 1: Upload**
- **Name:** `Authenticated users can upload`
- **Operation:** INSERT
- **Target roles:** authenticated
- **Policy definition:**
  ```sql
  (bucket_id = 'chat-media') AND (auth.role() = 'authenticated')
  ```

#### **Policy 2: Download**
- **Name:** `Authenticated users can view`
- **Operation:** SELECT
- **Target roles:** authenticated
- **Policy definition:**
  ```sql
  (bucket_id = 'chat-media') AND (auth.role() = 'authenticated')
  ```

#### **Policy 3: Delete (Optional)**
- **Name:** `Users can delete own files`
- **Operation:** DELETE
- **Target roles:** authenticated
- **Policy definition:**
  ```sql
  (bucket_id = 'chat-media') AND (auth.uid()::text = (storage.foldername(name))[1])
  ```

---

## 🚀 RECOMMENDED APPROACH

### **For Quick Testing:**
1. Make bucket **public** (30 seconds)
2. Test uploads work
3. Later add policies for security

### **For Production:**
1. Keep bucket **private**
2. Run **`CREATE_STORAGE_POLICIES.sql`**
3. More secure from the start

---

## 🧪 Test After Fix

1. **Refresh your app**
2. **Open a conversation**
3. **Click paperclip icon** 📎
4. **Select an image**
5. **Upload**
6. ✅ **Should work!**

---

## ✅ Success Indicators

You'll know it worked when:

1. ✅ No "RLS policy" error
2. ✅ File uploads successfully
3. ✅ Image appears in chat
4. ✅ Console shows upload success

---

## 📊 Quick Decision

| Approach | Time | Security | Best For |
|----------|------|----------|----------|
| **Public Bucket** | 30 sec | Low | Testing |
| **RLS Policies** | 2 min | High | Production |

---

## 🎯 My Recommendation

**Do this NOW (fastest):**

1. Go to Storage → chat-media → Settings
2. Toggle "Public bucket" ON
3. Save
4. Test upload
5. ✅ Works!

**Do this LATER (more secure):**

1. Toggle "Public bucket" OFF
2. Run `CREATE_STORAGE_POLICIES.sql`
3. Test still works
4. ✅ Now secure!

---

## 📁 Files to Help You

- **`CREATE_STORAGE_POLICIES.sql`** - SQL script for policies
- **`STORAGE_RLS_FIX.md`** - This file

---

**Quick fix: Make bucket public for now. Add policies later!** 🚀

Go to: Storage → chat-media → Settings → Public bucket: ON → Save
