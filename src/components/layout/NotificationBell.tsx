import React, { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Bell, CheckCheck, Mail, MessageSquare, ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { ScrollArea } from "@/components/ui/scroll-area";
import { useNotifications } from "@/contexts/NotificationContext";
import { type AppNotification, formatRelativeTime } from "@/services/messagingService";
import { cn } from "@/lib/utils";

export const NotificationBell: React.FC = () => {
  const navigate = useNavigate();
  const {
    notifications,
    unreadCount,
    markConversationRead,
    markCommentRead,
    markAllRead,
    refreshNotifications,
  } = useNotifications();
  const [open, setOpen] = useState(false);
  const [filter, setFilter] = useState<"all" | "unread">("all");

  const visibleNotifications = useMemo(() => {
    if (filter === "unread") {
      return notifications.filter((item) => !item.read);
    }
    return notifications;
  }, [filter, notifications]);

  const handleOpenChange = (nextOpen: boolean) => {
    setOpen(nextOpen);
    if (nextOpen) {
      refreshNotifications();
    }
  };

  const handleSelectNotification = async (item: AppNotification) => {
    setOpen(false);
    if (item.type === "message" && item.conversationId) {
      await markConversationRead(item.conversationId, item.senderId);
      navigate(`/messages?conversation=${item.conversationId}`);
    } else if (item.type === "comment") {
      markCommentRead(item.id);
      navigate("/community");
    } else {
      navigate(item.link);
    }
  };

  return (
    <Popover open={open} onOpenChange={handleOpenChange}>
      <PopoverTrigger asChild>
        <Button
          type="button"
          variant="outline"
          size="icon"
          aria-label={
            unreadCount > 0 ? `Notifications (${unreadCount} unread)` : "Notifications"
          }
          className="relative h-9 w-9 rounded-lg border-border/80 bg-card hover:bg-muted/70 shrink-0"
        >
          <Bell className="h-4 w-4 text-foreground" />
          {unreadCount > 0 && (
            <span className="absolute -top-1.5 -right-1.5 min-w-[18px] h-[18px] px-1 rounded-full bg-red-600 text-white text-[10px] font-bold font-mono tabular-data flex items-center justify-center shadow-sm ring-2 ring-background">
              {unreadCount > 9 ? "9+" : unreadCount}
            </span>
          )}
        </Button>
      </PopoverTrigger>

      <PopoverContent
        align="end"
        sideOffset={8}
        className="w-[340px] sm:w-[390px] p-0 overflow-hidden rounded-xl border border-border shadow-xl bg-card"
      >
        {/* Header */}
        <div className="px-4 py-3.5 border-b border-border flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <h3 className="font-display font-semibold text-sm text-foreground">Notifications</h3>
            {unreadCount > 0 && (
              <span className="text-[11px] font-mono tabular-data font-semibold px-1.5 py-0.5 rounded-md bg-primary/10 text-primary">
                {unreadCount} new
              </span>
            )}
          </div>

          {unreadCount > 0 && (
            <button
              type="button"
              onClick={markAllRead}
              className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:text-primary/80 transition-colors"
            >
              <CheckCheck className="h-3.5 w-3.5" />
              Mark all read
            </button>
          )}
        </div>

        {/* Filter Tabs */}
        <div className="px-4 py-2 border-b border-border/70 bg-muted/35 flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setFilter("all")}
            className={cn(
              "px-2.5 py-1 rounded-md text-xs font-medium transition-colors",
              filter === "all"
                ? "bg-card text-foreground shadow-xs border border-border/70"
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            All ({notifications.length})
          </button>
          <button
            type="button"
            onClick={() => setFilter("unread")}
            className={cn(
              "px-2.5 py-1 rounded-md text-xs font-medium transition-colors",
              filter === "unread"
                ? "bg-card text-foreground shadow-xs border border-border/70"
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            Unread ({unreadCount})
          </button>
        </div>

        {/* Notification Items */}
        <ScrollArea className="max-h-[360px]">
          {visibleNotifications.length === 0 ? (
            <div className="py-12 px-6 text-center space-y-2">
              <div className="h-10 w-10 rounded-xl bg-muted/80 text-muted-foreground flex items-center justify-center mx-auto">
                <Bell className="h-4 w-4" />
              </div>
              <p className="text-sm font-medium text-foreground">
                {filter === "unread" ? "All caught up" : "No notifications yet"}
              </p>
              <p className="text-xs text-muted-foreground max-w-[230px] mx-auto">
                {filter === "unread"
                  ? "You have read all your recent messages and replies."
                  : "Incoming messages and community replies will appear here in real time."}
              </p>
            </div>
          ) : (
            <div className="divide-y divide-border/70">
              {visibleNotifications.map((item) => {
                const isMessage = item.type === "message";
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleSelectNotification(item)}
                    className={cn(
                      "w-full text-left px-4 py-3.5 transition-colors flex items-start gap-3 hover:bg-muted/60",
                      !item.read && "bg-primary/[0.045]"
                    )}
                  >
                    <div className="relative shrink-0 mt-0.5">
                      <div
                        className={cn(
                          "h-9 w-9 rounded-full flex items-center justify-center text-xs font-semibold",
                          isMessage
                            ? "bg-primary text-primary-foreground"
                            : "bg-amber-500/15 text-amber-800 dark:text-amber-300 border border-amber-500/30"
                        )}
                      >
                        {item.senderName?.[0]?.toUpperCase() || "U"}
                      </div>
                      <span
                        className={cn(
                          "absolute -bottom-0.5 -right-0.5 h-4 w-4 rounded-full flex items-center justify-center ring-2 ring-card",
                          isMessage
                            ? "bg-emerald-600 text-white"
                            : "bg-amber-600 text-white"
                        )}
                      >
                        {isMessage ? (
                          <Mail className="h-2.5 w-2.5" />
                        ) : (
                          <MessageSquare className="h-2.5 w-2.5" />
                        )}
                      </span>
                    </div>

                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-2">
                        <p
                          className={cn(
                            "text-sm truncate",
                            !item.read
                              ? "font-semibold text-foreground"
                              : "font-medium text-foreground/85"
                          )}
                        >
                          {item.title}
                        </p>
                        <span className="text-[11px] font-mono tabular-data text-muted-foreground shrink-0">
                          {formatRelativeTime(item.createdAt)}
                        </span>
                      </div>
                      <p className="text-xs text-muted-foreground line-clamp-2 mt-0.5 leading-relaxed">
                        {item.body}
                      </p>
                    </div>

                    {!item.read && (
                      <span
                        className="h-2 w-2 rounded-full bg-primary shrink-0 mt-2"
                        aria-label="Unread"
                      />
                    )}
                  </button>
                );
              })}
            </div>
          )}
        </ScrollArea>

        {/* Footer */}
        <div className="px-4 py-2.5 border-t border-border bg-muted/30 flex items-center justify-between">
          <button
            type="button"
            onClick={() => {
              setOpen(false);
              navigate("/messages");
            }}
            className="w-full inline-flex items-center justify-center gap-1.5 text-xs font-medium text-primary hover:text-primary/80 transition-colors py-1"
          >
            <span>Open Messages</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>
      </PopoverContent>
    </Popover>
  );
};
