import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";
import {
  ArrowLeft,
  Check,
  CheckCheck,
  Loader2,
  Mail,
  MessageSquarePlus,
  Search,
  Send,
  Users,
} from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { useNotifications } from "@/contexts/NotificationContext";
import {
  type ChatMessage,
  type ConversationSummary,
  type UserProfileSummary,
  fetchAllOtherUsers,
  fetchConversationMessages,
  fetchUserConversations,
  formatRelativeTime,
  getOrCreateConversation,
  sendConversationMessage,
} from "@/services/messagingService";
import { cn } from "@/lib/utils";

function formatMessageDayLabel(isoDate: string): string {
  const date = new Date(isoDate);
  const today = new Date();
  const yesterday = new Date();
  yesterday.setDate(today.getDate() - 1);

  if (date.toDateString() === today.toDateString()) return "Today";
  if (date.toDateString() === yesterday.toDateString()) return "Yesterday";
  return date.toLocaleDateString(undefined, {
    weekday: "short",
    month: "short",
    day: "numeric",
  });
}

const Messages = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const { toast } = useToast();
  const {
    currentUserId: contextUserId,
    currentUserName,
    onlineUserIds,
    typingByConversation,
    markConversationRead,
    emitMessageSent,
    emitTyping,
    subscribeRealtime,
  } = useNotifications();

  const [localUserId, setLocalUserId] = useState<string | null>(null);
  const currentUserId = contextUserId || localUserId;

  const [conversations, setConversations] = useState<ConversationSummary[]>([]);
  const [loadingConversations, setLoadingConversations] = useState(true);
  const [selectedConversationId, setSelectedConversationId] = useState<string | null>(
    searchParams.get("conversation")
  );
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [loadingMessages, setLoadingMessages] = useState(false);
  const [newMessage, setNewMessage] = useState("");
  const [sending, setSending] = useState(false);
  const [conversationSearch, setConversationSearch] = useState("");

  // New Chat dialog state
  const [newChatOpen, setNewChatOpen] = useState(false);
  const [directoryUsers, setDirectoryUsers] = useState<UserProfileSummary[]>([]);
  const [loadingDirectory, setLoadingDirectory] = useState(false);
  const [directorySearch, setDirectorySearch] = useState("");
  const [startingChatUserId, setStartingChatUserId] = useState<string | null>(null);

  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const selectedConvIdRef = useRef<string | null>(selectedConversationId);
  const conversationsRef = useRef<ConversationSummary[]>(conversations);
  const typingStopTimerRef = useRef<number | null>(null);
  const isTypingSentRef = useRef<boolean>(false);

  useEffect(() => {
    selectedConvIdRef.current = selectedConversationId;
  }, [selectedConversationId]);

  useEffect(() => {
    conversationsRef.current = conversations;
  }, [conversations]);

  // Keep selected conversation synced with URL query parameter (e.g. clicking a notification)
  useEffect(() => {
    const paramId = searchParams.get("conversation");
    setSelectedConversationId(paramId);
  }, [searchParams]);

  // Resolve current user ID immediately if context hasn't hydrated yet
  useEffect(() => {
    if (contextUserId) {
      setLocalUserId(contextUserId);
      return;
    }
    supabase.auth.getUser().then(({ data }) => {
      setLocalUserId(data.user?.id ?? null);
    });
  }, [contextUserId]);

  const loadConversations = useCallback(async () => {
    if (!currentUserId) return;
    try {
      const list = await fetchUserConversations(currentUserId);
      setConversations(list);
    } catch {
      toast({
        title: "Unable to load conversations",
        description: "Please refresh or try again shortly.",
        variant: "destructive",
      });
    } finally {
      setLoadingConversations(false);
    }
  }, [currentUserId, toast]);

  useEffect(() => {
    if (!currentUserId) return;
    setLoadingConversations(true);
    loadConversations();
  }, [currentUserId, loadConversations]);

  const selectedConv = useMemo(
    () => conversations.find((c) => c.id === selectedConversationId) || null,
    [conversations, selectedConversationId]
  );

  // Load messages whenever the active conversation changes
  useEffect(() => {
    if (!selectedConversationId || !currentUserId) {
      setMessages([]);
      return;
    }

    let cancelled = false;
    setLoadingMessages(true);

    (async () => {
      try {
        const list = await fetchConversationMessages(selectedConversationId);
        if (cancelled) return;
        setMessages(list);

        const activeConv = conversationsRef.current.find((c) => c.id === selectedConversationId);
        const hasUnreadIncoming = list.some((m) => m.sender_id !== currentUserId && !m.read);
        if (hasUnreadIncoming || (activeConv && activeConv.unreadCount > 0)) {
          await markConversationRead(selectedConversationId, activeConv?.otherUser.id);
          if (!cancelled) {
            setConversations((prev) =>
              prev.map((c) =>
                c.id === selectedConversationId ? { ...c, unreadCount: 0 } : c
              )
            );
          }
        }
      } catch {
        if (!cancelled) {
          toast({ title: "Error loading messages", variant: "destructive" });
        }
      } finally {
        if (!cancelled) setLoadingMessages(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [selectedConversationId, currentUserId, markConversationRead, toast]);

  // Auto-scroll to latest message or typing indicator
  const isOtherTyping = Boolean(
    selectedConversationId && typingByConversation[selectedConversationId]
  );

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.length, isOtherTyping, selectedConversationId]);

  // Subscribe to real-time WS + Supabase Realtime events from NotificationContext
  useEffect(() => {
    if (!currentUserId) return;

    const unsubscribe = subscribeRealtime((event) => {
      if (event.type === "message:new") {
        const incoming = event.message;
        const activeId = selectedConvIdRef.current;
        const isFromOther = incoming.sender_id !== currentUserId;
        const isViewingActive = activeId === event.conversationId;

        // 1. Update active thread idempotently
        if (isViewingActive) {
          setMessages((prev) => {
            if (prev.some((m) => m.id === incoming.id)) return prev;
            return [...prev, incoming];
          });

          if (isFromOther) {
            const activeConv = conversationsRef.current.find(
              (c) => c.id === event.conversationId
            );
            markConversationRead(
              event.conversationId,
              activeConv?.otherUser.id || incoming.sender_id
            );
          }
        }

        // 2. Update conversation sidebar preview, unread count & ordering
        const existsInList = conversationsRef.current.some(
          (c) => c.id === event.conversationId
        );
        if (!existsInList) {
          // Brand-new conversation initiated by another user — load it immediately
          loadConversations();
        } else {
          setConversations((prev) => {
            const updated = prev.map((conv) => {
              if (conv.id !== event.conversationId) return conv;
              const alreadyLatest = conv.lastMessage?.id === incoming.id;
              return {
                ...conv,
                updated_at: incoming.created_at,
                lastMessage: incoming,
                unreadCount:
                  isFromOther && !isViewingActive && !alreadyLatest
                    ? conv.unreadCount + 1
                    : isViewingActive
                      ? 0
                      : conv.unreadCount,
              };
            });
            updated.sort(
              (a, b) => new Date(b.updated_at).getTime() - new Date(a.updated_at).getTime()
            );
            return updated;
          });
        }
      } else if (event.type === "messages:read") {
        // Flip sent messages to read (double checkmark) live
        if (selectedConvIdRef.current === event.conversationId) {
          setMessages((prev) =>
            prev.map((m) =>
              m.sender_id === currentUserId && !m.read ? { ...m, read: true } : m
            )
          );
        }
        if (event.readerId === currentUserId) {
          setConversations((prev) =>
            prev.map((c) => (c.id === event.conversationId ? { ...c, unreadCount: 0 } : c))
          );
        }
      }
    });

    return unsubscribe;
  }, [currentUserId, loadConversations, markConversationRead, subscribeRealtime]);

  // Clear typing indicator when switching conversations or unmounting
  const stopTypingNow = useCallback(() => {
    if (typingStopTimerRef.current) {
      window.clearTimeout(typingStopTimerRef.current);
      typingStopTimerRef.current = null;
    }
    if (isTypingSentRef.current && selectedConv) {
      isTypingSentRef.current = false;
      emitTyping({
        recipientId: selectedConv.otherUser.id,
        conversationId: selectedConv.id,
        isTyping: false,
      });
    }
  }, [emitTyping, selectedConv]);

  useEffect(() => {
    return () => {
      if (typingStopTimerRef.current) {
        window.clearTimeout(typingStopTimerRef.current);
      }
    };
  }, []);

  const handleSelectConversation = (convId: string) => {
    stopTypingNow();
    setSelectedConversationId(convId);
    setSearchParams({ conversation: convId }, { replace: true });
    const conv = conversations.find((c) => c.id === convId);
    if (conv && conv.unreadCount > 0) {
      setConversations((prev) =>
        prev.map((c) => (c.id === convId ? { ...c, unreadCount: 0 } : c))
      );
      markConversationRead(convId, conv.otherUser.id);
    }
  };

  const handleBackToList = () => {
    stopTypingNow();
    setSelectedConversationId(null);
    setSearchParams({}, { replace: true });
  };

  const handleInputChange = (value: string) => {
    setNewMessage(value);
    if (!selectedConv) return;

    if (value.trim()) {
      if (!isTypingSentRef.current) {
        isTypingSentRef.current = true;
        emitTyping({
          recipientId: selectedConv.otherUser.id,
          conversationId: selectedConv.id,
          isTyping: true,
        });
      }
      if (typingStopTimerRef.current) {
        window.clearTimeout(typingStopTimerRef.current);
      }
      typingStopTimerRef.current = window.setTimeout(() => {
        isTypingSentRef.current = false;
        emitTyping({
          recipientId: selectedConv.otherUser.id,
          conversationId: selectedConv.id,
          isTyping: false,
        });
      }, 2400);
    } else {
      stopTypingNow();
    }
  };

  const handleSendMessage = async () => {
    const trimmed = newMessage.trim();
    if (!trimmed || !selectedConv || !currentUserId || sending) return;

    stopTypingNow();

    const tempId = `temp-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    const optimisticMsg: ChatMessage = {
      id: tempId,
      conversation_id: selectedConv.id,
      sender_id: currentUserId,
      content: trimmed,
      created_at: new Date().toISOString(),
      read: false,
      optimistic: true,
    };

    // Optimistic UI update
    setNewMessage("");
    setMessages((prev) => [...prev, optimisticMsg]);
    setSending(true);

    try {
      const savedMsg = await sendConversationMessage(selectedConv.id, currentUserId, trimmed);

      // Reconcile optimistic message with persisted DB row (deduplicating against Realtime)
      setMessages((prev) => {
        const withoutTemp = prev.filter((m) => m.id !== tempId);
        if (withoutTemp.some((m) => m.id === savedMsg.id)) {
          return withoutTemp;
        }
        return [...withoutTemp, savedMsg];
      });

      // Update conversation preview & bump to top
      setConversations((prev) => {
        const updated = prev.map((c) =>
          c.id === selectedConv.id
            ? { ...c, updated_at: savedMsg.created_at, lastMessage: savedMsg }
            : c
        );
        updated.sort(
          (a, b) => new Date(b.updated_at).getTime() - new Date(a.updated_at).getTime()
        );
        return updated;
      });

      // Broadcast over WebSocket so recipient gets instant delivery & notification
      emitMessageSent({
        recipientId: selectedConv.otherUser.id,
        conversationId: selectedConv.id,
        message: savedMsg,
        senderName: currentUserName || undefined,
      });
    } catch (error: unknown) {
      // Roll back optimistic message and restore draft
      setMessages((prev) => prev.filter((m) => m.id !== tempId));
      setNewMessage(trimmed);
      const errMsg = error instanceof Error ? error.message : "Could not send message.";
      toast({
        title: "Message failed to send",
        description: errMsg,
        variant: "destructive",
      });
    } finally {
      setSending(false);
    }
  };

  // New Chat dialog loader & handler
  const openNewChatDialog = async () => {
    setNewChatOpen(true);
    setDirectorySearch("");
    if (!currentUserId) return;
    setLoadingDirectory(true);
    try {
      const users = await fetchAllOtherUsers(currentUserId);
      setDirectoryUsers(users);
    } catch {
      toast({ title: "Could not load users", variant: "destructive" });
    } finally {
      setLoadingDirectory(false);
    }
  };

  const handleStartChatWithUser = async (targetUser: UserProfileSummary) => {
    setStartingChatUserId(targetUser.id);
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) throw new Error("Please sign in to send messages.");

      const convId = await getOrCreateConversation(user, targetUser.id);
      setNewChatOpen(false);
      await loadConversations();
      setSelectedConversationId(convId);
      setSearchParams({ conversation: convId }, { replace: true });
    } catch (error: unknown) {
      const errMsg = error instanceof Error ? error.message : "Could not start conversation.";
      toast({
        title: "Error starting chat",
        description: errMsg,
        variant: "destructive",
      });
    } finally {
      setStartingChatUserId(null);
    }
  };

  const filteredConversations = useMemo(() => {
    const q = conversationSearch.trim().toLowerCase();
    if (!q) return conversations;
    return conversations.filter(
      (c) =>
        c.otherUser.full_name.toLowerCase().includes(q) ||
        c.otherUser.role.toLowerCase().includes(q) ||
        c.lastMessage?.content.toLowerCase().includes(q)
    );
  }, [conversationSearch, conversations]);

  const filteredDirectoryUsers = useMemo(() => {
    const q = directorySearch.trim().toLowerCase();
    if (!q) return directoryUsers;
    return directoryUsers.filter(
      (u) =>
        u.full_name.toLowerCase().includes(q) ||
        u.role.toLowerCase().includes(q) ||
        u.location?.toLowerCase().includes(q)
    );
  }, [directorySearch, directoryUsers]);

  const isSelectedUserOnline = Boolean(
    selectedConv && onlineUserIds.has(selectedConv.otherUser.id)
  );

  return (
    <AppShell title="Messages" fullBleed>
      <div className="flex-1 flex flex-col md:flex-row h-[calc(100vh-4rem)] min-h-[520px] bg-card overflow-hidden">
        {/* Conversations Sidebar */}
        <aside
          className={cn(
            "w-full md:w-84 lg:w-96 border-b md:border-b-0 md:border-r border-border flex flex-col bg-background/60 shrink-0",
            selectedConversationId ? "hidden md:flex" : "flex flex-1 md:flex-none"
          )}
        >
          <div className="px-4 py-3.5 border-b border-border space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <h2 className="font-display font-semibold text-base text-foreground">
                  Conversations
                </h2>
                <span className="text-xs font-mono text-muted-foreground tabular-data">
                  {conversations.length}
                </span>
              </div>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={openNewChatDialog}
                className="h-8 px-2.5 text-xs whitespace-nowrap"
              >
                <MessageSquarePlus className="h-3.5 w-3.5 mr-1.5 text-primary" />
                New Chat
              </Button>
            </div>

            <div className="relative">
              <Search className="h-3.5 w-3.5 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2" />
              <Input
                placeholder="Search conversations..."
                value={conversationSearch}
                onChange={(e) => setConversationSearch(e.target.value)}
                className="pl-8 h-9 text-sm bg-card"
              />
            </div>
          </div>

          <div className="flex-1 overflow-y-auto">
            {loadingConversations ? (
              <div className="p-4 space-y-3">
                {[1, 2, 3, 4].map((i) => (
                  <div key={i} className="h-16 rounded-lg bg-muted/70 animate-pulse" />
                ))}
              </div>
            ) : filteredConversations.length === 0 ? (
              <div className="p-8 text-center space-y-3">
                <div className="h-11 w-11 rounded-xl bg-muted/80 text-muted-foreground flex items-center justify-center mx-auto">
                  <Mail className="h-5 w-5" />
                </div>
                <p className="text-sm font-medium text-foreground">
                  {conversationSearch ? "No matching threads" : "No conversations yet"}
                </p>
                <p className="text-xs text-muted-foreground">
                  {conversationSearch
                    ? "Try a different name or keyword."
                    : "Start a direct chat with any farmer, buyer, or wholesaler."}
                </p>
                {!conversationSearch && (
                  <div className="flex items-center justify-center gap-2 pt-1">
                    <Button size="sm" onClick={openNewChatDialog} className="whitespace-nowrap">
                      <MessageSquarePlus className="h-3.5 w-3.5 mr-1.5" />
                      Start Chat
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => navigate("/directory")}
                      className="whitespace-nowrap"
                    >
                      <Users className="h-3.5 w-3.5 mr-1.5" />
                      Directory
                    </Button>
                  </div>
                )}
              </div>
            ) : (
              filteredConversations.map((conv) => {
                const isActive = selectedConversationId === conv.id;
                const isOnline = onlineUserIds.has(conv.otherUser.id);
                const isTyping = Boolean(typingByConversation[conv.id]);
                const lastMsgPrefix =
                  conv.lastMessage && conv.lastMessage.sender_id === currentUserId
                    ? "You: "
                    : "";

                return (
                  <button
                    key={conv.id}
                    type="button"
                    onClick={() => handleSelectConversation(conv.id)}
                    className={cn(
                      "w-full text-left px-4 py-3.5 border-b border-border/70 transition-colors flex items-center gap-3",
                      isActive ? "bg-primary/[0.09]" : "hover:bg-muted/60"
                    )}
                  >
                    <div className="relative shrink-0">
                      <Avatar className="h-10 w-10">
                        <AvatarFallback className="bg-primary text-primary-foreground text-sm font-semibold">
                          {conv.otherUser.full_name?.[0]?.toUpperCase() || "U"}
                        </AvatarFallback>
                      </Avatar>
                      {isOnline && (
                        <span
                          className="absolute bottom-0 right-0 h-2.5 w-2.5 rounded-full bg-emerald-500 ring-2 ring-background"
                          aria-label="Online"
                        />
                      )}
                    </div>

                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-2">
                        <p
                          className={cn(
                            "text-sm truncate",
                            conv.unreadCount > 0
                              ? "font-semibold text-foreground"
                              : "font-medium text-foreground"
                          )}
                        >
                          {conv.otherUser.full_name}
                        </p>
                        <span className="text-[11px] font-mono tabular-data text-muted-foreground shrink-0">
                          {formatRelativeTime(conv.updated_at)}
                        </span>
                      </div>

                      <div className="flex items-center justify-between gap-2 mt-0.5">
                        <p
                          className={cn(
                            "text-xs truncate",
                            isTyping
                              ? "text-primary font-medium italic"
                              : conv.unreadCount > 0
                                ? "text-foreground font-medium"
                                : "text-muted-foreground"
                          )}
                        >
                          {isTyping
                            ? "Typing..."
                            : conv.lastMessage
                              ? `${lastMsgPrefix}${conv.lastMessage.content}`
                              : `Start chatting with ${conv.otherUser.full_name}`}
                        </p>

                        {conv.unreadCount > 0 && (
                          <span className="min-w-[20px] h-5 px-1.5 rounded-full bg-primary text-primary-foreground text-[11px] font-bold font-mono tabular-data flex items-center justify-center shrink-0">
                            {conv.unreadCount > 9 ? "9+" : conv.unreadCount}
                          </span>
                        )}
                      </div>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </aside>

        {/* Active Conversation Thread */}
        <section
          className={cn(
            "flex-1 flex flex-col min-w-0 bg-botanical-canvas",
            selectedConversationId ? "flex" : "hidden md:flex"
          )}
        >
          {selectedConv ? (
            <>
              {/* Thread Header */}
              <div className="px-4 sm:px-6 py-3.5 bg-card border-b border-border flex items-center justify-between gap-3 shrink-0">
                <div className="flex items-center gap-3 min-w-0">
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    onClick={handleBackToList}
                    className="md:hidden h-8 w-8 shrink-0"
                    aria-label="Back to conversations"
                  >
                    <ArrowLeft className="h-4 w-4" />
                  </Button>

                  <div className="relative shrink-0">
                    <Avatar
                      className="h-10 w-10 cursor-pointer"
                      onClick={() => navigate(`/profile/${selectedConv.otherUser.id}`)}
                    >
                      <AvatarFallback className="bg-primary text-primary-foreground text-sm font-semibold">
                        {selectedConv.otherUser.full_name?.[0]?.toUpperCase() || "U"}
                      </AvatarFallback>
                    </Avatar>
                    {isSelectedUserOnline && (
                      <span className="absolute bottom-0 right-0 h-2.5 w-2.5 rounded-full bg-emerald-500 ring-2 ring-card" />
                    )}
                  </div>

                  <div className="min-w-0">
                    <button
                      type="button"
                      className="font-semibold text-sm text-foreground hover:text-primary transition-colors text-left truncate block"
                      onClick={() => navigate(`/profile/${selectedConv.otherUser.id}`)}
                    >
                      {selectedConv.otherUser.full_name}
                    </button>
                    <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                      <span className="capitalize">{selectedConv.otherUser.role}</span>
                      <span aria-hidden="true">·</span>
                      <span
                        className={cn(
                          "font-medium",
                          isOtherTyping
                            ? "text-primary"
                            : isSelectedUserOnline
                              ? "text-emerald-700 dark:text-emerald-400"
                              : "text-muted-foreground"
                        )}
                      >
                        {isOtherTyping
                          ? "Typing..."
                          : isSelectedUserOnline
                            ? "Online"
                            : "Offline"}
                      </span>
                    </div>
                  </div>
                </div>

                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => navigate(`/profile/${selectedConv.otherUser.id}`)}
                  className="hidden sm:inline-flex text-xs h-8 whitespace-nowrap shrink-0"
                >
                  View Profile
                </Button>
              </div>

              {/* Message Feed */}
              <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-5">
                <div className="space-y-3 max-w-3xl mx-auto">
                  {loadingMessages ? (
                    <div className="flex items-center justify-center py-12 text-muted-foreground gap-2 text-sm">
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Loading messages...
                    </div>
                  ) : messages.length === 0 ? (
                    <div className="py-16 text-center space-y-2">
                      <p className="text-sm font-medium text-foreground">
                        Start the conversation with {selectedConv.otherUser.full_name}
                      </p>
                      <p className="text-xs text-muted-foreground max-w-xs mx-auto">
                        Messages are delivered instantly in real time. Say hello or ask about crops
                        and harvest availability.
                      </p>
                    </div>
                  ) : (
                    messages.map((msg, index) => {
                      const isSelf = msg.sender_id === currentUserId;
                      const prevMsg = index > 0 ? messages[index - 1] : null;
                      const showDayDivider =
                        !prevMsg ||
                        new Date(prevMsg.created_at).toDateString() !==
                          new Date(msg.created_at).toDateString();

                      return (
                        <div key={msg.id} className="space-y-3">
                          {showDayDivider && (
                            <div className="flex items-center justify-center py-1">
                              <span className="px-2.5 py-0.5 rounded-md bg-card border border-border/70 text-[11px] font-medium text-muted-foreground">
                                {formatMessageDayLabel(msg.created_at)}
                              </span>
                            </div>
                          )}

                          <div
                            className={cn(
                              "flex animate-fade-up",
                              isSelf ? "justify-end" : "justify-start"
                            )}
                          >
                            <div
                              className={cn(
                                "max-w-[82%] sm:max-w-[74%] rounded-2xl px-4 py-2.5 text-sm shadow-2xs",
                                isSelf
                                  ? "bg-primary text-primary-foreground rounded-br-sm"
                                  : "bg-card border border-border text-foreground rounded-bl-sm",
                                msg.optimistic && "opacity-75"
                              )}
                            >
                              <p className="whitespace-pre-wrap break-words leading-relaxed">
                                {msg.content}
                              </p>
                              <div
                                className={cn(
                                  "flex items-center justify-end gap-1 text-[11px] font-mono tabular-data mt-1",
                                  isSelf ? "text-primary-foreground/75" : "text-muted-foreground"
                                )}
                              >
                                <span>
                                  {new Date(msg.created_at).toLocaleTimeString([], {
                                    hour: "2-digit",
                                    minute: "2-digit",
                                  })}
                                </span>
                                {isSelf &&
                                  (msg.read ? (
                                    <CheckCheck
                                      className="h-3.5 w-3.5 text-primary-foreground"
                                      aria-label="Read"
                                    />
                                  ) : (
                                    <Check
                                      className="h-3.5 w-3.5 opacity-75"
                                      aria-label="Sent"
                                    />
                                  ))}
                              </div>
                            </div>
                          </div>
                        </div>
                      );
                    })
                  )}

                  {/* Live typing indicator bubble */}
                  {isOtherTyping && (
                    <div className="flex justify-start animate-fade-up">
                      <div className="bg-card border border-border rounded-2xl rounded-bl-sm px-3.5 py-2.5 text-xs text-muted-foreground flex items-center gap-2">
                        <span className="flex gap-1">
                          <span className="h-1.5 w-1.5 rounded-full bg-primary/70 animate-bounce [animation-delay:-0.2s]" />
                          <span className="h-1.5 w-1.5 rounded-full bg-primary/70 animate-bounce [animation-delay:-0.1s]" />
                          <span className="h-1.5 w-1.5 rounded-full bg-primary/70 animate-bounce" />
                        </span>
                        <span>{selectedConv.otherUser.full_name} is typing</span>
                      </div>
                    </div>
                  )}

                  <div ref={messagesEndRef} />
                </div>
              </div>

              {/* Message Composer */}
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  handleSendMessage();
                }}
                className="p-3.5 sm:p-4 bg-card border-t border-border shrink-0"
              >
                <div className="max-w-3xl mx-auto flex gap-2.5">
                  <Input
                    placeholder={`Message ${selectedConv.otherUser.full_name}...`}
                    value={newMessage}
                    onChange={(e) => handleInputChange(e.target.value)}
                    onBlur={stopTypingNow}
                    className="h-11 bg-background"
                    autoComplete="off"
                  />
                  <Button
                    type="submit"
                    disabled={!newMessage.trim() || sending}
                    className="h-11 px-5 btn-lift shrink-0"
                    aria-label="Send message"
                  >
                    {sending ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <Send className="h-4 w-4" />
                    )}
                  </Button>
                </div>
              </form>
            </>
          ) : (
            <div className="flex-1 flex flex-col items-center justify-center p-8 text-center space-y-3.5">
              <div className="h-12 w-12 rounded-xl bg-card border border-border flex items-center justify-center text-muted-foreground">
                <Mail className="h-5 w-5" />
              </div>
              <h3 className="text-base font-semibold text-foreground">Select a conversation</h3>
              <p className="text-sm text-muted-foreground max-w-sm">
                Choose a thread on the left or start a new direct chat with another grower or buyer.
              </p>
              <Button size="sm" onClick={openNewChatDialog} className="btn-lift mt-1">
                <MessageSquarePlus className="h-4 w-4 mr-1.5" />
                Start New Chat
              </Button>
            </div>
          )}
        </section>
      </div>

      {/* New Chat User Picker Dialog */}
      <Dialog open={newChatOpen} onOpenChange={setNewChatOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Start a New Conversation</DialogTitle>
            <DialogDescription>
              Select a Farmlytics member to begin messaging in real time.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-3 pt-1">
            <div className="relative">
              <Search className="h-4 w-4 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2" />
              <Input
                placeholder="Search by name, role, or location..."
                value={directorySearch}
                onChange={(e) => setDirectorySearch(e.target.value)}
                className="pl-9 h-10"
              />
            </div>

            <div className="max-h-72 overflow-y-auto divide-y divide-border/70 border border-border rounded-lg">
              {loadingDirectory ? (
                <div className="py-10 flex items-center justify-center gap-2 text-sm text-muted-foreground">
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Loading members...
                </div>
              ) : filteredDirectoryUsers.length === 0 ? (
                <div className="py-10 px-4 text-center text-sm text-muted-foreground">
                  {directorySearch
                    ? "No members matched your search."
                    : "No other registered members found yet."}
                </div>
              ) : (
                filteredDirectoryUsers.map((member) => {
                  const isOnline = onlineUserIds.has(member.id);
                  const isStarting = startingChatUserId === member.id;
                  return (
                    <button
                      key={member.id}
                      type="button"
                      disabled={Boolean(startingChatUserId)}
                      onClick={() => handleStartChatWithUser(member)}
                      className="w-full text-left px-3.5 py-3 hover:bg-muted/60 transition-colors flex items-center justify-between gap-3"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="relative shrink-0">
                          <Avatar className="h-9 w-9">
                            <AvatarFallback className="bg-primary text-primary-foreground text-xs font-semibold">
                              {member.full_name?.[0]?.toUpperCase() || "U"}
                            </AvatarFallback>
                          </Avatar>
                          {isOnline && (
                            <span className="absolute bottom-0 right-0 h-2.5 w-2.5 rounded-full bg-emerald-500 ring-2 ring-background" />
                          )}
                        </div>
                        <div className="min-w-0">
                          <p className="text-sm font-medium text-foreground truncate">
                            {member.full_name}
                          </p>
                          <p className="text-xs text-muted-foreground truncate">
                            <span className="capitalize text-primary font-medium">
                              {member.role}
                            </span>
                            {member.location ? ` · ${member.location}` : ""}
                          </p>
                        </div>
                      </div>

                      {isStarting ? (
                        <Loader2 className="h-4 w-4 animate-spin text-primary shrink-0" />
                      ) : (
                        <span className="text-xs font-medium text-primary shrink-0">Chat</span>
                      )}
                    </button>
                  );
                })
              )}
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </AppShell>
  );
};

export default Messages;