# 💬 Farmlytics Chat System

> **Production-ready messaging system with role-based access control, real-time updates, and media support**

![Architecture](/.gemini/antigravity/brain/d1e78f0d-2a2b-4b85-b823-f30f98ba5735/chat_system_architecture_1768174183815.png)

---

## 🎯 Overview

The Farmlytics Chat System is a comprehensive messaging solution designed specifically for agricultural platforms. It enables secure, real-time communication between farmers, wholesalers, and consumers with strict role-based access controls.

### Key Features

✅ **Role-Based Access Control**
- Farmers can chat with Wholesalers and Users
- Wholesalers can only chat with Farmers
- Users can only chat with Farmers
- Unauthorized combinations are blocked at the database level

✅ **Real-Time Messaging**
- Instant message delivery via Supabase Realtime
- Read receipts (✓ delivered, ✓✓ read)
- Unread message counts
- Auto-scroll to latest messages

✅ **Media Support**
- Image upload with preview (JPEG, PNG, GIF, WebP)
- Video upload with in-chat player (MP4, WebM, QuickTime)
- Max file size: 50MB
- Secure storage with access control

✅ **Performance Optimized**
- Database indexing for fast queries
- Pagination for large conversations
- Lazy loading for better UX
- Optimized for low-bandwidth rural areas

✅ **Security First**
- Row Level Security (RLS) policies
- Private storage bucket
- Input validation and sanitization
- XSS prevention

---

## 📁 File Structure

```
farmlytics-agro-connect-main/
├── src/
│   └── pages/
│       ├── Messages.tsx              # Main chat interface
│       └── UserDirectory.tsx         # User browsing & conversation starter
│
├── supabase/
│   └── migrations/
│       └── 20260112000000_fix_conversations_and_messages.sql
│
├── CHAT_SYSTEM_DOCUMENTATION.md      # Comprehensive technical docs
├── CHAT_SETUP_GUIDE.md               # Step-by-step setup instructions
├── CHAT_API_REFERENCE.md             # API reference & code examples
├── CHAT_IMPLEMENTATION_SUMMARY.md    # Implementation overview
└── README_CHAT.md                    # This file
```

---

## 🚀 Quick Start

### Prerequisites

- Supabase project created
- Environment variables configured
- Node.js and npm installed

### Installation

1. **Run Database Migration**
   ```bash
   # Open Supabase Dashboard → SQL Editor
   # Copy and run: supabase/migrations/20260112000000_fix_conversations_and_messages.sql
   ```

2. **Create Storage Bucket**
   - Go to Supabase Dashboard → Storage
   - Create bucket named `chat-media`
   - Set as private (not public)
   - Apply storage policies from `CHAT_SETUP_GUIDE.md`

3. **Enable Realtime**
   - Go to Database → Replication
   - Enable Realtime for `conversations` table
   - Enable Realtime for `messages` table

4. **Test the System**
   - Create test users with different roles
   - Try starting conversations
   - Send messages and media files

For detailed setup instructions, see **[CHAT_SETUP_GUIDE.md](./CHAT_SETUP_GUIDE.md)**

---

## 📖 Documentation

| Document | Description |
|----------|-------------|
| **[CHAT_SYSTEM_DOCUMENTATION.md](./CHAT_SYSTEM_DOCUMENTATION.md)** | Comprehensive technical documentation covering database schema, RLS policies, frontend implementation, and best practices |
| **[CHAT_SETUP_GUIDE.md](./CHAT_SETUP_GUIDE.md)** | Step-by-step setup instructions with troubleshooting tips |
| **[CHAT_API_REFERENCE.md](./CHAT_API_REFERENCE.md)** | Quick reference for all API calls, queries, and code examples |
| **[CHAT_IMPLEMENTATION_SUMMARY.md](./CHAT_IMPLEMENTATION_SUMMARY.md)** | Overview of all deliverables and implementation details |

---

## 🎨 User Interface

### Messages Page

The main chat interface features:
- **Left Sidebar**: List of conversations with unread badges
- **Main Area**: Selected conversation with message history
- **Message Input**: Text input with media upload button
- **Real-time Updates**: New messages appear instantly

### User Directory

Browse and filter users to start conversations:
- Filter by role, location, crop types
- View user profiles
- Start conversations with compatible roles

---

## 🔐 Chat Access Rules

### No Restrictions!

**All users can chat with all other users, regardless of role.**

| User Type | Can Chat With |
|-----------|---------------|
| **Farmer** | Everyone (Farmer, Wholesaler, User) |
| **Wholesaler** | Everyone (Farmer, Wholesaler, User) |
| **User** | Everyone (Farmer, Wholesaler, User) |

**All conversation combinations are allowed:**
- ✅ Farmer ↔ Farmer
- ✅ Farmer ↔ Wholesaler
- ✅ Farmer ↔ User
- ✅ Wholesaler ↔ Wholesaler
- ✅ User ↔ User
- ✅ Wholesaler ↔ User

---

## 💾 Database Schema

### conversations

Stores conversation threads between two users.

```sql
CREATE TABLE conversations (
  id UUID PRIMARY KEY,
  participant1_id UUID REFERENCES profiles(id),
  participant2_id UUID REFERENCES profiles(id),
  created_at TIMESTAMPTZ,
  updated_at TIMESTAMPTZ,
  last_message_at TIMESTAMPTZ,
  last_message_preview TEXT,
  CONSTRAINT participant_order CHECK (participant1_id < participant2_id),
  CONSTRAINT unique_conversation UNIQUE(participant1_id, participant2_id)
);
```

### messages

Stores individual messages with media support.

```sql
CREATE TABLE messages (
  id UUID PRIMARY KEY,
  conversation_id UUID REFERENCES conversations(id),
  sender_id UUID REFERENCES profiles(id),
  receiver_id UUID REFERENCES profiles(id),
  message_type TEXT CHECK (message_type IN ('text', 'image', 'video')),
  content TEXT,
  media_url TEXT,
  media_mime_type TEXT,
  created_at TIMESTAMPTZ,
  read_at TIMESTAMPTZ,
  delivered_at TIMESTAMPTZ
);
```

For complete schema details, see **[CHAT_SYSTEM_DOCUMENTATION.md](./CHAT_SYSTEM_DOCUMENTATION.md#database-schema)**

---

## 🔧 API Functions

### can_users_chat(user1_id, user2_id)

Check if two users can chat based on their roles.

```typescript
const { data: canChat } = await supabase.rpc('can_users_chat', {
  user1_id: currentUserId,
  user2_id: targetUserId
});
```

### get_unread_message_count(user_uuid)

Get unread message count per conversation.

```typescript
const { data: unreadCounts } = await supabase.rpc('get_unread_message_count', {
  user_uuid: currentUserId
});
```

### mark_messages_as_read(conv_id, user_uuid)

Mark all unread messages in a conversation as read.

```typescript
await supabase.rpc('mark_messages_as_read', {
  conv_id: conversationId,
  user_uuid: currentUserId
});
```

For complete API reference, see **[CHAT_API_REFERENCE.md](./CHAT_API_REFERENCE.md)**

---

## 📤 Media Upload

### Supported Formats

**Images:**
- JPEG, PNG, GIF, WebP
- Max size: 50MB

**Videos:**
- MP4, WebM, QuickTime
- Max size: 50MB

### Upload Flow

1. User selects file via paperclip button
2. Frontend validates file type and size
3. File uploaded to `chat-media` bucket
4. Public URL generated
5. Message created with media URL
6. Media displayed in chat with preview

### Example Code

```typescript
const uploadImage = async (file: File) => {
  const filePath = `chat-media/${userId}/${Date.now()}.${file.name.split('.').pop()}`;
  
  const { data, error } = await supabase.storage
    .from('chat-media')
    .upload(filePath, file);
  
  if (!error) {
    const { data: { publicUrl } } = supabase.storage
      .from('chat-media')
      .getPublicUrl(filePath);
    
    return publicUrl;
  }
};
```

---

## 🔄 Real-Time Updates

### Subscribe to Messages

```typescript
const channel = supabase
  .channel(`messages-${conversationId}`)
  .on('postgres_changes', {
    event: 'INSERT',
    schema: 'public',
    table: 'messages',
    filter: `conversation_id=eq.${conversationId}`
  }, (payload) => {
    const newMessage = payload.new;
    // Update UI with new message
  })
  .subscribe();
```

### Subscribe to Read Receipts

```typescript
const channel = supabase
  .channel(`messages-${conversationId}`)
  .on('postgres_changes', {
    event: 'UPDATE',
    schema: 'public',
    table: 'messages',
    filter: `conversation_id=eq.${conversationId}`
  }, (payload) => {
    const updatedMessage = payload.new;
    // Update read status in UI
  })
  .subscribe();
```

---

## 🎯 Best Practices

### Performance

- ✅ Use pagination for large conversations (50 messages at a time)
- ✅ Implement lazy loading for conversation list
- ✅ Debounce search inputs (300ms)
- ✅ Cache frequently accessed data
- ✅ Use database indexes for fast queries

### Security

- ✅ Validate all user inputs
- ✅ Sanitize message content to prevent XSS
- ✅ Enforce file size and type restrictions
- ✅ Use Row Level Security policies
- ✅ Keep storage bucket private

### Scalability

- ✅ Compress images before upload
- ✅ Generate video thumbnails
- ✅ Implement adaptive quality based on connection speed
- ✅ Use CDN for media files
- ✅ Archive old messages (>6 months)

For detailed best practices, see **[CHAT_SYSTEM_DOCUMENTATION.md](./CHAT_SYSTEM_DOCUMENTATION.md#best-practices)**

---

## 🧪 Testing

### Manual Testing Checklist

- [ ] Create conversation between Farmer and Wholesaler
- [ ] Create conversation between Farmer and User
- [ ] Verify User cannot message Wholesaler
- [ ] Send text message
- [ ] Upload and send image
- [ ] Upload and send video
- [ ] Verify real-time message delivery
- [ ] Check read receipts (✓ vs ✓✓)
- [ ] Verify unread counts update
- [ ] Test on mobile devices

### Automated Testing

```typescript
describe('Chat System', () => {
  it('should allow farmer to chat with wholesaler', async () => {
    const { data } = await supabase.rpc('can_users_chat', {
      user1_id: farmerId,
      user2_id: wholesalerId
    });
    expect(data).toBe(true);
  });

  it('should not allow user to chat with wholesaler', async () => {
    const { data } = await supabase.rpc('can_users_chat', {
      user1_id: userId,
      user2_id: wholesalerId
    });
    expect(data).toBe(false);
  });
});
```

---

## 🐛 Troubleshooting

### Common Issues

**"Row Level Security policy violation"**
- Verify RLS policies are created correctly
- Check user is authenticated
- Ensure user roles are set in profiles table

**"Messages not appearing in real-time"**
- Verify Realtime is enabled for tables
- Check WebSocket connection in browser console
- Ensure Supabase project is not paused

**"Media upload fails"**
- Verify storage bucket exists and is configured
- Check file size is under 50MB
- Ensure MIME type is in allowed list

For more troubleshooting tips, see **[CHAT_SETUP_GUIDE.md](./CHAT_SETUP_GUIDE.md#troubleshooting)**

---

## 📊 Performance Metrics

### Expected Performance

| Metric | Target |
|--------|--------|
| Message Delivery | < 100ms |
| Image Upload | 2-5 seconds |
| Video Upload | 5-15 seconds |
| Conversation Load | < 500ms |
| Message History Load | < 300ms |
| Read Receipt Update | < 100ms |

### Optimization Techniques

- Database indexing
- Query optimization
- Real-time subscriptions
- Lazy loading
- Pagination
- Debouncing
- Memoization

---

## 🔮 Future Enhancements

### Planned Features

1. **Push Notifications**
   - Notify users of new messages when app is closed
   - Use Firebase Cloud Messaging or OneSignal

2. **Message Search**
   - Full-text search across all conversations
   - Filter by date, sender, media type

3. **Typing Indicators**
   - Show when other user is typing
   - Use Supabase Presence API

4. **Voice Messages**
   - Record and send audio messages
   - Store in chat-media bucket

5. **Message Reactions**
   - Like, love, thumbs up, etc.
   - Store in separate reactions table

6. **Group Chats**
   - Support for multiple participants
   - Separate group_conversations table

7. **Message Forwarding**
   - Forward messages to other conversations
   - Copy message content and media

8. **Message Deletion**
   - Delete for me / Delete for everyone
   - Soft delete with deleted_at timestamp

---

## 🤝 Contributing

To contribute to the chat system:

1. Review the documentation
2. Follow the coding standards
3. Test thoroughly before submitting
4. Update documentation if needed

---

## 📞 Support

For issues or questions:

1. Check the documentation files
2. Review Supabase dashboard logs
3. Check browser console for errors
4. Verify environment variables

---

## 📄 License

This chat system is part of the Farmlytics platform.

---

## 🙏 Acknowledgments

- Built with [Supabase](https://supabase.com)
- Real-time powered by [Supabase Realtime](https://supabase.com/docs/guides/realtime)
- UI components from [shadcn/ui](https://ui.shadcn.com)
- Icons from [Lucide](https://lucide.dev)

---

**Version:** 1.0.0  
**Last Updated:** January 12, 2026  
**Status:** ✅ Production Ready

---

## 📚 Additional Resources

- [Supabase Documentation](https://supabase.com/docs)
- [React Documentation](https://react.dev)
- [TypeScript Documentation](https://www.typescriptlang.org/docs)
- [Vite Documentation](https://vitejs.dev)

---

**Made with ❤️ for the Farmlytics community**
