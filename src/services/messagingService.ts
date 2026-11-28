import { supabase } from "@/integrations/supabase/client";
import type { User } from "@supabase/supabase-js";
import { ensureUserProfile } from "./profileService";

export interface UserProfileSummary {
  id: string;
  full_name: string;
  role: string;
  location?: string | null;
}

export interface ChatMessage {
  id: string;
  conversation_id: string;
  sender_id: string;
  content: string;
  created_at: string;
  read: boolean;
  optimistic?: boolean;
}

export interface ConversationSummary {
  id: string;
  participant1_id: string;
  participant2_id: string;
  updated_at: string;
  otherUser: UserProfileSummary;
  lastMessage: ChatMessage | null;
  unreadCount: number;
}

export interface AppNotification {
  id: string;
  type: "message" | "comment";
  title: string;
  body: string;
  createdAt: string;
  read: boolean;
  senderId: string;
  senderName: string;
  conversationId?: string;
  postId?: string;
  link: string;
}

const COMMENT_READ_STORAGE_PREFIX = "farmlytics_read_comment_notifs_";

export function getReadCommentNotificationIds(userId: string): Set<string> {
  try {
    const raw = localStorage.getItem(`${COMMENT_READ_STORAGE_PREFIX}${userId}`);
    if (!raw) return new Set();
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? new Set(parsed.filter((v) => typeof v === "string")) : new Set();
  } catch {
    return new Set();
  }
}

export function saveReadCommentNotificationIds(userId: string, ids: Set<string>): void {
  try {
    // Keep the most recent 200 read comment IDs
    const trimmed = Array.from(ids).slice(-200);
    localStorage.setItem(`${COMMENT_READ_STORAGE_PREFIX}${userId}`, JSON.stringify(trimmed));
  } catch {
    // Ignore storage quota errors
  }
}

export function formatRelativeTime(isoDate: string): string {
  const timestamp = new Date(isoDate).getTime();
  if (Number.isNaN(timestamp)) return "";
  const diffSec = Math.max(0, Math.floor((Date.now() - timestamp) / 1000));

  if (diffSec < 45) return "Just now";
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDays = Math.floor(diffHr / 24);
  if (diffDays === 1) return "Yesterday";
  if (diffDays < 7) return `${diffDays}d ago`;

  return new Date(isoDate).toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
  });
}

/**
 * Ensures the current user has a profile row, then returns an existing
 * 1:1 conversation ID or creates a new conversation with targetUserId.
 */
export async function getOrCreateConversation(
  currentUser: User,
  targetUserId: string
): Promise<string> {
  if (!currentUser?.id || !targetUserId) {
    throw new Error("Both users are required to start a conversation.");
  }
  if (currentUser.id === targetUserId) {
    throw new Error("You cannot start a conversation with yourself.");
  }

  await ensureUserProfile(currentUser);

  const participant1 = currentUser.id < targetUserId ? currentUser.id : targetUserId;
  const participant2 = currentUser.id < targetUserId ? targetUserId : currentUser.id;

  const { data: existing, error: lookupError } = await supabase
    .from("conversations")
    .select("id")
    .eq("participant1_id", participant1)
    .eq("participant2_id", participant2)
    .maybeSingle();

  if (lookupError) throw lookupError;
  if (existing?.id) return existing.id;

  const { data: created, error: createError } = await supabase
    .from("conversations")
    .insert({ participant1_id: participant1, participant2_id: participant2 })
    .select("id")
    .single();

  if (createError) {
    // Handle race condition where the other participant created the pair simultaneously
    if (createError.code === "23505") {
      const { data: raced } = await supabase
        .from("conversations")
        .select("id")
        .eq("participant1_id", participant1)
        .eq("participant2_id", participant2)
        .maybeSingle();
      if (raced?.id) return raced.id;
    }
    throw createError;
  }

  return created.id;
}

export async function fetchAllOtherUsers(currentUserId: string): Promise<UserProfileSummary[]> {
  const { data, error } = await supabase
    .from("profiles")
    .select("id, full_name, role, location")
    .neq("id", currentUserId)
    .order("full_name", { ascending: true });

  if (error) throw error;
  return (data || []).map((row) => ({
    id: row.id,
    full_name: row.full_name || "Farmlytics Member",
    role: row.role || "farmer",
    location: row.location ?? null,
  }));
}

export async function fetchUserConversations(userId: string): Promise<ConversationSummary[]> {
  const { data: convRows, error } = await supabase
    .from("conversations")
    .select(
      `
      id,
      participant1_id,
      participant2_id,
      updated_at,
      participant1:participant1_id(id, full_name, role, location),
      participant2:participant2_id(id, full_name, role, location)
    `
    )
    .or(`participant1_id.eq.${userId},participant2_id.eq.${userId}`)
    .order("updated_at", { ascending: false });

  if (error) throw error;
  if (!convRows || convRows.length === 0) return [];

  const convIds = convRows.map((c) => c.id);

  const { data: messageRows } = await supabase
    .from("messages")
    .select("id, conversation_id, sender_id, content, created_at, read")
    .in("conversation_id", convIds)
    .order("created_at", { ascending: false })
    .limit(500);

  const lastMessageByConv = new Map<string, ChatMessage>();
  const unreadByConv = new Map<string, number>();

  for (const rawMsg of messageRows || []) {
    const msg: ChatMessage = {
      id: rawMsg.id,
      conversation_id: rawMsg.conversation_id,
      sender_id: rawMsg.sender_id,
      content: rawMsg.content,
      created_at: rawMsg.created_at,
      read: Boolean(rawMsg.read),
    };

    if (!lastMessageByConv.has(msg.conversation_id)) {
      lastMessageByConv.set(msg.conversation_id, msg);
    }
    if (msg.sender_id !== userId && !msg.read) {
      unreadByConv.set(msg.conversation_id, (unreadByConv.get(msg.conversation_id) || 0) + 1);
    }
  }

  const summaries: ConversationSummary[] = convRows.map((conv: any) => {
    const rawOther = conv.participant1_id === userId ? conv.participant2 : conv.participant1;
    const otherId = conv.participant1_id === userId ? conv.participant2_id : conv.participant1_id;
    const otherUser: UserProfileSummary = {
      id: rawOther?.id || otherId,
      full_name: rawOther?.full_name || "Farmlytics Member",
      role: rawOther?.role || "farmer",
      location: rawOther?.location ?? null,
    };

    const lastMessage = lastMessageByConv.get(conv.id) || null;
    return {
      id: conv.id,
      participant1_id: conv.participant1_id,
      participant2_id: conv.participant2_id,
      updated_at: lastMessage?.created_at || conv.updated_at,
      otherUser,
      lastMessage,
      unreadCount: unreadByConv.get(conv.id) || 0,
    };
  });

  summaries.sort(
    (a, b) => new Date(b.updated_at).getTime() - new Date(a.updated_at).getTime()
  );

  return summaries;
}

export async function fetchConversationMessages(conversationId: string): Promise<ChatMessage[]> {
  const { data, error } = await supabase
    .from("messages")
    .select("id, conversation_id, sender_id, content, created_at, read")
    .eq("conversation_id", conversationId)
    .order("created_at", { ascending: true });

  if (error) throw error;
  return (data || []).map((row) => ({
    id: row.id,
    conversation_id: row.conversation_id,
    sender_id: row.sender_id,
    content: row.content,
    created_at: row.created_at,
    read: Boolean(row.read),
  }));
}

export async function sendConversationMessage(
  conversationId: string,
  senderId: string,
  content: string
): Promise<ChatMessage> {
  const trimmed = content.trim();
  if (!trimmed) {
    throw new Error("Message cannot be empty.");
  }

  const { data, error } = await supabase
    .from("messages")
    .insert({
      conversation_id: conversationId,
      sender_id: senderId,
      content: trimmed,
      read: false,
    })
    .select("id, conversation_id, sender_id, content, created_at, read")
    .single();

  if (error) throw error;

  // Bump conversation updated_at so ordering stays fresh across sessions
  await supabase
    .from("conversations")
    .update({ updated_at: data.created_at || new Date().toISOString() })
    .eq("id", conversationId);

  return {
    id: data.id,
    conversation_id: data.conversation_id,
    sender_id: data.sender_id,
    content: data.content,
    created_at: data.created_at,
    read: Boolean(data.read),
  };
}

export async function markConversationMessagesRead(
  conversationId: string,
  currentUserId: string
): Promise<boolean> {
  const { error } = await supabase
    .from("messages")
    .update({ read: true })
    .eq("conversation_id", conversationId)
    .neq("sender_id", currentUserId)
    .eq("read", false);

  return !error;
}

export async function markAllIncomingMessagesRead(currentUserId: string): Promise<string[]> {
  const { data: convRows } = await supabase
    .from("conversations")
    .select("id")
    .or(`participant1_id.eq.${currentUserId},participant2_id.eq.${currentUserId}`);

  const convIds = (convRows || []).map((c) => c.id);
  if (convIds.length === 0) return [];

  await supabase
    .from("messages")
    .update({ read: true })
    .in("conversation_id", convIds)
    .neq("sender_id", currentUserId)
    .eq("read", false);

  return convIds;
}

export async function fetchUserNotifications(currentUserId: string): Promise<AppNotification[]> {
  const notifications: AppNotification[] = [];

  // 1. Direct message notifications across user's conversations
  const { data: convRows } = await supabase
    .from("conversations")
    .select(
      `
      id,
      participant1_id,
      participant2_id,
      participant1:participant1_id(id, full_name),
      participant2:participant2_id(id, full_name)
    `
    )
    .or(`participant1_id.eq.${currentUserId},participant2_id.eq.${currentUserId}`);

  if (convRows && convRows.length > 0) {
    const convIds = convRows.map((c) => c.id);
    const senderNameById = new Map<string, string>();
    for (const conv of convRows as any[]) {
      if (conv.participant1?.id) {
        senderNameById.set(conv.participant1.id, conv.participant1.full_name || "Farmlytics Member");
      }
      if (conv.participant2?.id) {
        senderNameById.set(conv.participant2.id, conv.participant2.full_name || "Farmlytics Member");
      }
    }

    const { data: incomingMessages } = await supabase
      .from("messages")
      .select("id, conversation_id, sender_id, content, created_at, read")
      .in("conversation_id", convIds)
      .neq("sender_id", currentUserId)
      .order("created_at", { ascending: false })
      .limit(30);

    for (const msg of incomingMessages || []) {
      const senderName = senderNameById.get(msg.sender_id) || "Farmlytics Member";
      notifications.push({
        id: `msg-${msg.id}`,
        type: "message",
        title: senderName,
        body: msg.content,
        createdAt: msg.created_at,
        read: Boolean(msg.read),
        senderId: msg.sender_id,
        senderName,
        conversationId: msg.conversation_id,
        link: `/messages?conversation=${msg.conversation_id}`,
      });
    }
  }

  // 2. Community post reply notifications on posts authored by currentUserId
  const { data: userPosts } = await supabase
    .from("community_posts")
    .select("id")
    .eq("user_id", currentUserId)
    .limit(50);

  if (userPosts && userPosts.length > 0) {
    const postIds = userPosts.map((p) => p.id);
    const readCommentIds = getReadCommentNotificationIds(currentUserId);

    const { data: comments } = await supabase
      .from("post_comments")
      .select(
        `
        id,
        post_id,
        user_id,
        content,
        created_at,
        profiles:user_id(full_name)
      `
      )
      .in("post_id", postIds)
      .neq("user_id", currentUserId)
      .order("created_at", { ascending: false })
      .limit(15);

    for (const comment of (comments || []) as any[]) {
      const commenterName = comment.profiles?.full_name || "Community Member";
      notifications.push({
        id: `comment-${comment.id}`,
        type: "comment",
        title: `${commenterName} replied to your post`,
        body: comment.content,
        createdAt: comment.created_at,
        read: readCommentIds.has(comment.id),
        senderId: comment.user_id,
        senderName: commenterName,
        postId: comment.post_id,
        link: "/community",
      });
    }
  }

  notifications.sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  );

  return notifications.slice(0, 40);
}
