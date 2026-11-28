import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { supabase, isSupabaseConfigured } from "@/integrations/supabase/client";
import {
  type AppNotification,
  type ChatMessage,
  fetchUserNotifications,
  getReadCommentNotificationIds,
  markAllIncomingMessagesRead,
  markConversationMessagesRead,
  saveReadCommentNotificationIds,
} from "@/services/messagingService";
import { toast as sonnerToast } from "sonner";

export type RealtimeEvent =
  | {
      type: "message:new";
      conversationId: string;
      senderId: string;
      senderName: string;
      message: ChatMessage;
    }
  | {
      type: "messages:read";
      conversationId: string;
      readerId: string;
    }
  | {
      type: "typing";
      conversationId: string;
      senderId: string;
      isTyping: boolean;
    };

type RealtimeListener = (event: RealtimeEvent) => void;

interface NotificationContextValue {
  currentUserId: string | null;
  currentUserName: string;
  notifications: AppNotification[];
  unreadCount: number;
  unreadMessageCount: number;
  loading: boolean;
  onlineUserIds: Set<string>;
  typingByConversation: Record<string, boolean>;
  refreshNotifications: () => Promise<void>;
  markConversationRead: (conversationId: string, otherUserId?: string) => Promise<void>;
  markCommentRead: (notificationId: string) => void;
  markAllRead: () => Promise<void>;
  emitMessageSent: (payload: {
    recipientId: string;
    conversationId: string;
    message: ChatMessage;
    senderName?: string;
  }) => void;
  emitMessagesRead: (payload: { recipientId: string; conversationId: string }) => void;
  emitTyping: (payload: {
    recipientId: string;
    conversationId: string;
    isTyping: boolean;
  }) => void;
  emitCommentSent: (payload: {
    recipientId: string;
    postId: string;
    commentId: string;
    content: string;
    createdAt: string;
  }) => void;
  subscribeRealtime: (listener: RealtimeListener) => () => void;
}

const NotificationContext = createContext<NotificationContextValue | undefined>(undefined);

export const NotificationProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const location = useLocation();
  const navigate = useNavigate();

  const [currentUserId, setCurrentUserId] = useState<string | null>(null);
  const [currentUserName, setCurrentUserName] = useState<string>("");
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [loading, setLoading] = useState<boolean>(false);
  const [onlineUserIds, setOnlineUserIds] = useState<Set<string>>(() => new Set());
  const [typingByConversation, setTypingByConversation] = useState<Record<string, boolean>>({});

  const wsRef = useRef<WebSocket | null>(null);
  const reconnectTimerRef = useRef<number | null>(null);
  const reconnectAttemptRef = useRef<number>(0);
  const listenersRef = useRef<Set<RealtimeListener>>(new Set());
  const seenMessageIdsRef = useRef<Set<string>>(new Set());
  const seenCommentIdsRef = useRef<Set<string>>(new Set());
  const typingTimeoutsRef = useRef<Map<string, number>>(new Map());
  const locationRef = useRef(location);
  const currentUserIdRef = useRef<string | null>(null);
  const currentUserNameRef = useRef<string>("");

  useEffect(() => {
    locationRef.current = location;
  }, [location]);

  useEffect(() => {
    currentUserIdRef.current = currentUserId;
  }, [currentUserId]);

  useEffect(() => {
    currentUserNameRef.current = currentUserName;
  }, [currentUserName]);

  const dispatchRealtimeEvent = useCallback((event: RealtimeEvent) => {
    listenersRef.current.forEach((listener) => {
      try {
        listener(event);
      } catch {
        // Isolate subscriber errors
      }
    });
  }, []);

  const subscribeRealtime = useCallback((listener: RealtimeListener) => {
    listenersRef.current.add(listener);
    return () => {
      listenersRef.current.delete(listener);
    };
  }, []);

  const sendWsPayload = useCallback((payload: Record<string, unknown>) => {
    const ws = wsRef.current;
    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify(payload));
    }
  }, []);

  const refreshNotifications = useCallback(async () => {
    const uid = currentUserIdRef.current;
    if (!uid || !isSupabaseConfigured) return;

    setLoading(true);
    try {
      const items = await fetchUserNotifications(uid);
      items.forEach((item) => {
        if (item.type === "message") {
          seenMessageIdsRef.current.add(item.id.replace(/^msg-/, ""));
        } else if (item.type === "comment") {
          seenCommentIdsRef.current.add(item.id.replace(/^comment-/, ""));
        }
      });
      setNotifications(items);
    } catch {
      // Silently preserve existing state on transient network hiccup
    } finally {
      setLoading(false);
    }
  }, []);

  // Track authenticated user and profile name
  useEffect(() => {
    if (!isSupabaseConfigured) return;

    let active = true;

    const syncUser = async (uid: string | null) => {
      if (!active) return;
      setCurrentUserId(uid);

      if (!uid) {
        setCurrentUserName("");
        setNotifications([]);
        setOnlineUserIds(new Set());
        setTypingByConversation({});
        seenMessageIdsRef.current.clear();
        seenCommentIdsRef.current.clear();
        return;
      }

      try {
        const { data } = await supabase
          .from("profiles")
          .select("full_name")
          .eq("id", uid)
          .maybeSingle();
        if (active && data?.full_name) {
          setCurrentUserName(data.full_name);
        }
      } catch {
        // Fallback name handled gracefully
      }
    };

    supabase.auth.getUser().then(({ data }) => {
      syncUser(data.user?.id ?? null);
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      syncUser(session?.user?.id ?? null);
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, []);

  // Helper to check if user is currently viewing a specific conversation
  const isViewingConversation = useCallback((conversationId: string) => {
    const loc = locationRef.current;
    if (loc.pathname !== "/messages") return false;
    const params = new URLSearchParams(loc.search);
    return params.get("conversation") === conversationId;
  }, []);

  // Unified handler for incoming message events (idempotent across WS + Supabase Realtime)
  const handleIncomingMessage = useCallback(
    (payload: {
      conversationId: string;
      senderId: string;
      senderName: string;
      message: ChatMessage;
    }) => {
      const uid = currentUserIdRef.current;
      if (!uid || !payload.message?.id) return;

      // Always clear typing indicator when a message arrives
      setTypingByConversation((prev) =>
        prev[payload.conversationId] ? { ...prev, [payload.conversationId]: false } : prev
      );

      // Dispatch to Messages page subscribers (they also deduplicate by message.id)
      dispatchRealtimeEvent({
        type: "message:new",
        conversationId: payload.conversationId,
        senderId: payload.senderId,
        senderName: payload.senderName,
        message: payload.message,
      });

      // Ignore own messages for notification bell & toast
      if (payload.senderId === uid) return;

      // Deduplicate notification & toast across WebSocket + Supabase Realtime
      if (seenMessageIdsRef.current.has(payload.message.id)) return;
      seenMessageIdsRef.current.add(payload.message.id);

      const viewingNow = isViewingConversation(payload.conversationId);

      const newNotification: AppNotification = {
        id: `msg-${payload.message.id}`,
        type: "message",
        title: payload.senderName || "New message",
        body: payload.message.content,
        createdAt: payload.message.created_at || new Date().toISOString(),
        read: viewingNow,
        senderId: payload.senderId,
        senderName: payload.senderName || "Farmlytics Member",
        conversationId: payload.conversationId,
        link: `/messages?conversation=${payload.conversationId}`,
      };

      setNotifications((prev) => {
        if (prev.some((n) => n.id === newNotification.id)) return prev;
        return [newNotification, ...prev].slice(0, 40);
      });

      if (!viewingNow) {
        const preview =
          payload.message.content.length > 72
            ? `${payload.message.content.slice(0, 72)}...`
            : payload.message.content;

        sonnerToast(payload.senderName || "New message", {
          description: preview,
          action: {
            label: "Reply",
            onClick: () => {
              navigate(`/messages?conversation=${payload.conversationId}`);
            },
          },
        });
      }
    },
    [dispatchRealtimeEvent, isViewingConversation, navigate]
  );

  // Unified handler for incoming comment notifications
  const handleIncomingComment = useCallback(
    (payload: {
      commentId: string;
      postId: string;
      commenterId: string;
      commenterName: string;
      content: string;
      createdAt: string;
    }) => {
      const uid = currentUserIdRef.current;
      if (!uid || !payload.commentId || payload.commenterId === uid) return;
      if (seenCommentIdsRef.current.has(payload.commentId)) return;
      seenCommentIdsRef.current.add(payload.commentId);

      const notif: AppNotification = {
        id: `comment-${payload.commentId}`,
        type: "comment",
        title: `${payload.commenterName || "Community Member"} replied to your post`,
        body: payload.content,
        createdAt: payload.createdAt || new Date().toISOString(),
        read: false,
        senderId: payload.commenterId,
        senderName: payload.commenterName || "Community Member",
        postId: payload.postId,
        link: "/community",
      };

      setNotifications((prev) => {
        if (prev.some((n) => n.id === notif.id)) return prev;
        return [notif, ...prev].slice(0, 40);
      });

      if (locationRef.current.pathname !== "/community") {
        sonnerToast(notif.title, {
          description:
            payload.content.length > 72 ? `${payload.content.slice(0, 72)}...` : payload.content,
          action: {
            label: "View",
            onClick: () => navigate("/community"),
          },
        });
      }
    },
    [navigate]
  );

  // WebSocket + Supabase Realtime lifecycle whenever currentUserId changes
  useEffect(() => {
    if (!currentUserId || !isSupabaseConfigured) return;

    let cancelled = false;
    refreshNotifications();

    const connectWebSocket = () => {
      if (cancelled) return;
      const protocol = window.location.protocol === "https:" ? "wss:" : "ws:";
      const wsUrl = `${protocol}//${window.location.host}/ws`;

      try {
        const ws = new WebSocket(wsUrl);
        wsRef.current = ws;

        ws.onopen = () => {
          reconnectAttemptRef.current = 0;
          ws.send(JSON.stringify({ type: "auth", userId: currentUserId }));
          // Resync state on (re)connect so missed messages are recovered immediately
          refreshNotifications();
        };

        ws.onmessage = (event) => {
          try {
            const data = JSON.parse(event.data);
            if (!data || typeof data.type !== "string") return;

            if (data.type === "presence:sync" && Array.isArray(data.onlineUserIds)) {
              setOnlineUserIds(new Set(data.onlineUserIds.filter((id: unknown) => typeof id === "string")));
              return;
            }

            if (data.type === "message:new" && data.message && data.conversationId) {
              handleIncomingMessage({
                conversationId: data.conversationId,
                senderId: data.senderId || data.message.sender_id,
                senderName: data.senderName || "Farmlytics Member",
                message: data.message as ChatMessage,
              });
              return;
            }

            if (data.type === "messages:read" && data.conversationId) {
              dispatchRealtimeEvent({
                type: "messages:read",
                conversationId: data.conversationId,
                readerId: data.readerId,
              });
              if (data.readerId === currentUserId) {
                setNotifications((prev) =>
                  prev.map((n) =>
                    n.type === "message" && n.conversationId === data.conversationId
                      ? { ...n, read: true }
                      : n
                  )
                );
              }
              return;
            }

            if (data.type === "typing" && data.conversationId) {
              const convId = data.conversationId as string;
              const isTyping = Boolean(data.isTyping);
              setTypingByConversation((prev) => ({ ...prev, [convId]: isTyping }));

              const existingTimer = typingTimeoutsRef.current.get(convId);
              if (existingTimer) window.clearTimeout(existingTimer);

              if (isTyping) {
                const timer = window.setTimeout(() => {
                  setTypingByConversation((prev) => ({ ...prev, [convId]: false }));
                  typingTimeoutsRef.current.delete(convId);
                }, 4000);
                typingTimeoutsRef.current.set(convId, timer);
              }

              dispatchRealtimeEvent({
                type: "typing",
                conversationId: convId,
                senderId: data.senderId,
                isTyping,
              });
              return;
            }

            if (data.type === "comment:new" && data.postId) {
              handleIncomingComment({
                commentId: data.commentId,
                postId: data.postId,
                commenterId: data.commenterId,
                commenterName: data.commenterName,
                content: data.content,
                createdAt: data.createdAt,
              });
            }
          } catch {
            // Ignore malformed message
          }
        };

        ws.onclose = () => {
          if (wsRef.current === ws) {
            wsRef.current = null;
          }
          if (cancelled) return;
          const delay = Math.min(15_000, 1000 * Math.pow(2, reconnectAttemptRef.current));
          reconnectAttemptRef.current += 1;
          reconnectTimerRef.current = window.setTimeout(connectWebSocket, delay);
        };

        ws.onerror = () => {
          ws.close();
        };
      } catch {
        // Fallback relies on Supabase Realtime channel below
      }
    };

    connectWebSocket();

    // Secondary Supabase Realtime channel guarantees cross-instance DB synchronization
    const channel = supabase
      .channel(`farmlytics-user-realtime-${currentUserId}`)
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "messages" },
        async (payload) => {
          const row = payload.new as any;
          if (!row?.id || !row?.conversation_id) return;

          // Verify this user belongs to the conversation before processing
          const { data: conv } = await supabase
            .from("conversations")
            .select("id, participant1_id, participant2_id")
            .eq("id", row.conversation_id)
            .maybeSingle();

          if (
            !conv ||
            (conv.participant1_id !== currentUserId && conv.participant2_id !== currentUserId)
          ) {
            return;
          }

          let senderName = "Farmlytics Member";
          if (row.sender_id !== currentUserId) {
            const { data: profile } = await supabase
              .from("profiles")
              .select("full_name")
              .eq("id", row.sender_id)
              .maybeSingle();
            if (profile?.full_name) senderName = profile.full_name;
          } else {
            senderName = currentUserNameRef.current || "You";
          }

          handleIncomingMessage({
            conversationId: row.conversation_id,
            senderId: row.sender_id,
            senderName,
            message: {
              id: row.id,
              conversation_id: row.conversation_id,
              sender_id: row.sender_id,
              content: row.content,
              created_at: row.created_at,
              read: Boolean(row.read),
            },
          });
        }
      )
      .on(
        "postgres_changes",
        { event: "UPDATE", schema: "public", table: "messages" },
        (payload) => {
          const row = payload.new as any;
          if (!row?.conversation_id || !row?.read) return;
          dispatchRealtimeEvent({
            type: "messages:read",
            conversationId: row.conversation_id,
            readerId: row.sender_id === currentUserId ? "other" : currentUserId,
          });
          if (row.sender_id !== currentUserId) {
            setNotifications((prev) =>
              prev.map((n) => (n.id === `msg-${row.id}` ? { ...n, read: true } : n))
            );
          }
        }
      )
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "post_comments" },
        async (payload) => {
          const row = payload.new as any;
          if (!row?.id || !row?.post_id || row.user_id === currentUserId) return;

          const { data: post } = await supabase
            .from("community_posts")
            .select("user_id")
            .eq("id", row.post_id)
            .maybeSingle();

          if (!post || post.user_id !== currentUserId) return;

          const { data: commenter } = await supabase
            .from("profiles")
            .select("full_name")
            .eq("id", row.user_id)
            .maybeSingle();

          handleIncomingComment({
            commentId: row.id,
            postId: row.post_id,
            commenterId: row.user_id,
            commenterName: commenter?.full_name || "Community Member",
            content: row.content || "",
            createdAt: row.created_at || new Date().toISOString(),
          });
        }
      )
      .subscribe();

    return () => {
      cancelled = true;
      if (reconnectTimerRef.current) {
        window.clearTimeout(reconnectTimerRef.current);
        reconnectTimerRef.current = null;
      }
      typingTimeoutsRef.current.forEach((timer) => window.clearTimeout(timer));
      typingTimeoutsRef.current.clear();
      if (wsRef.current) {
        wsRef.current.close();
        wsRef.current = null;
      }
      supabase.removeChannel(channel);
    };
  }, [
    currentUserId,
    dispatchRealtimeEvent,
    handleIncomingComment,
    handleIncomingMessage,
    refreshNotifications,
  ]);

  const emitMessageSent = useCallback(
    (payload: {
      recipientId: string;
      conversationId: string;
      message: ChatMessage;
      senderName?: string;
    }) => {
      sendWsPayload({
        type: "message:new",
        recipientId: payload.recipientId,
        conversationId: payload.conversationId,
        senderName: payload.senderName || currentUserNameRef.current || "Farmlytics Member",
        message: payload.message,
      });
    },
    [sendWsPayload]
  );

  const emitMessagesRead = useCallback(
    (payload: { recipientId: string; conversationId: string }) => {
      sendWsPayload({
        type: "messages:read",
        recipientId: payload.recipientId,
        conversationId: payload.conversationId,
      });
    },
    [sendWsPayload]
  );

  const emitTyping = useCallback(
    (payload: { recipientId: string; conversationId: string; isTyping: boolean }) => {
      sendWsPayload({
        type: "typing",
        recipientId: payload.recipientId,
        conversationId: payload.conversationId,
        isTyping: payload.isTyping,
      });
    },
    [sendWsPayload]
  );

  const emitCommentSent = useCallback(
    (payload: {
      recipientId: string;
      postId: string;
      commentId: string;
      content: string;
      createdAt: string;
    }) => {
      sendWsPayload({
        type: "comment:new",
        recipientId: payload.recipientId,
        postId: payload.postId,
        commentId: payload.commentId,
        commenterName: currentUserNameRef.current || "Community Member",
        content: payload.content,
        createdAt: payload.createdAt,
      });
    },
    [sendWsPayload]
  );

  const markConversationRead = useCallback(
    async (conversationId: string, otherUserId?: string) => {
      const uid = currentUserIdRef.current;
      if (!uid) return;

      // Optimistically clear notification badges for this conversation
      setNotifications((prev) =>
        prev.map((n) =>
          n.type === "message" && n.conversationId === conversationId ? { ...n, read: true } : n
        )
      );

      await markConversationMessagesRead(conversationId, uid);
      if (otherUserId) {
        emitMessagesRead({ recipientId: otherUserId, conversationId });
      }
    },
    [emitMessagesRead]
  );

  const markCommentRead = useCallback((notificationId: string) => {
    const uid = currentUserIdRef.current;
    const rawId = notificationId.replace(/^comment-/, "");
    if (uid) {
      const existing = getReadCommentNotificationIds(uid);
      existing.add(rawId);
      saveReadCommentNotificationIds(uid, existing);
    }
    setNotifications((prev) =>
      prev.map((n) => (n.id === notificationId ? { ...n, read: true } : n))
    );
  }, []);

  const markAllRead = useCallback(async () => {
    const uid = currentUserIdRef.current;
    if (!uid) return;

    // Persist comment notifications read state locally & message read state in Supabase
    const commentIds = getReadCommentNotificationIds(uid);
    const convSenders = new Map<string, string>();
    notifications.forEach((n) => {
      if (n.type === "comment") {
        commentIds.add(n.id.replace(/^comment-/, ""));
      } else if (n.type === "message" && !n.read && n.conversationId && n.senderId) {
        convSenders.set(n.conversationId, n.senderId);
      }
    });
    saveReadCommentNotificationIds(uid, commentIds);

    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));

    await markAllIncomingMessagesRead(uid);

    // Notify senders so their read receipts turn double-checked live
    convSenders.forEach((senderId, conversationId) => {
      emitMessagesRead({ recipientId: senderId, conversationId });
    });
  }, [emitMessagesRead, notifications]);

  const unreadCount = useMemo(
    () => notifications.reduce((acc, item) => acc + (item.read ? 0 : 1), 0),
    [notifications]
  );

  const unreadMessageCount = useMemo(
    () =>
      notifications.reduce(
        (acc, item) => acc + (item.type === "message" && !item.read ? 1 : 0),
        0
      ),
    [notifications]
  );

  const value = useMemo<NotificationContextValue>(
    () => ({
      currentUserId,
      currentUserName,
      notifications,
      unreadCount,
      unreadMessageCount,
      loading,
      onlineUserIds,
      typingByConversation,
      refreshNotifications,
      markConversationRead,
      markCommentRead,
      markAllRead,
      emitMessageSent,
      emitMessagesRead,
      emitTyping,
      emitCommentSent,
      subscribeRealtime,
    }),
    [
      currentUserId,
      currentUserName,
      notifications,
      unreadCount,
      unreadMessageCount,
      loading,
      onlineUserIds,
      typingByConversation,
      refreshNotifications,
      markConversationRead,
      markCommentRead,
      markAllRead,
      emitMessageSent,
      emitMessagesRead,
      emitTyping,
      emitCommentSent,
      subscribeRealtime,
    ]
  );

  return <NotificationContext.Provider value={value}>{children}</NotificationContext.Provider>;
};

export function useNotifications(): NotificationContextValue {
  const ctx = useContext(NotificationContext);
  if (!ctx) {
    throw new Error("useNotifications must be used within a NotificationProvider");
  }
  return ctx;
}
