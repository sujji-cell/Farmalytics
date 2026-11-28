import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { motion } from "framer-motion";
import { Link, useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import {
  Dialog,
  DialogContent,
  DialogTitle,
} from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";
import {
  ArrowRight,
  Bookmark,
  ImagePlus,
  Loader2,
  Mail,
  MessageSquare,
  Plus,
  ScanLine,
  Search,
  Send,
  Share2,
  Sprout,
  ThumbsUp,
  Trash2,
  TrendingUp,
  X,
} from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { useNotifications } from "@/contexts/NotificationContext";
import { ensureUserProfile } from "@/services/profileService";
import { uploadCommunityImage } from "@/services/storageService";
import {
  formatRelativeTime,
  getOrCreateConversation,
  type UserProfileSummary,
} from "@/services/messagingService";
import {
  COMMUNITY_TOPICS,
  TOPIC_LABEL_BY_ID,
  parseCommunityPost,
  serializeCommunityPost,
  type CommunityTopicId,
  type ParsedCommunityPost,
} from "@/components/community/communityPostFormat";
import { cn } from "@/lib/utils";
import communityBannerImg from "@/assets/images/community_growers_banner_1795823105329.jpg";

interface PostAuthor {
  id: string;
  full_name: string;
  role: string;
  location: string | null;
}

interface RawPostRow {
  id: string;
  content: string;
  created_at: string;
  user_id: string;
  profiles: PostAuthor | null;
}

interface EnrichedPost {
  id: string;
  created_at: string;
  author: PostAuthor;
  parsed: ParsedCommunityPost;
}

interface CommentRow {
  id: string;
  post_id: string;
  content: string;
  created_at: string;
  user_id: string;
  profiles: {
    id?: string;
    full_name: string;
    role: string;
  } | null;
}

type SortMode = "latest" | "discussed" | "saved";

function readIdSet(key: string): Set<string> {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return new Set();
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? new Set(parsed.filter((v) => typeof v === "string")) : new Set();
  } catch {
    return new Set();
  }
}

function writeIdSet(key: string, values: Set<string>) {
  try {
    localStorage.setItem(key, JSON.stringify(Array.from(values)));
  } catch {
    // Ignore storage quota errors
  }
}

const Community = () => {
  const navigate = useNavigate();
  const { toast } = useToast();
  const {
    currentUserId: contextUserId,
    currentUserName,
    onlineUserIds,
    emitCommentSent,
  } = useNotifications();

  const [localUserId, setLocalUserId] = useState<string | null>(null);
  const currentUserId = contextUserId || localUserId;

  // Feed & members data
  const [posts, setPosts] = useState<EnrichedPost[]>([]);
  const [postComments, setPostComments] = useState<Record<string, CommentRow[]>>({});
  const [members, setMembers] = useState<UserProfileSummary[]>([]);
  const [loadingFeed, setLoadingFeed] = useState(true);

  // Filters & sort
  const [searchQuery, setSearchQuery] = useState("");
  const [activeTopic, setActiveTopic] = useState<CommunityTopicId | "all">("all");
  const [sortMode, setSortMode] = useState<SortMode>("latest");

  // Composer state
  const [composerOpen, setComposerOpen] = useState(false);
  const [postTitle, setPostTitle] = useState("");
  const [postBody, setPostBody] = useState("");
  const [postTopic, setPostTopic] = useState<CommunityTopicId>("crop-advice");
  const [postCrop, setPostCrop] = useState("");
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [photoPreviewUrl, setPhotoPreviewUrl] = useState<string | null>(null);
  const [publishing, setPublishing] = useState(false);

  // Per-post interactive states
  const [commentContent, setCommentContent] = useState<Record<string, string>>({});
  const [submittingCommentId, setSubmittingCommentId] = useState<string | null>(null);
  const [expandedComments, setExpandedComments] = useState<Record<string, boolean>>({});
  const [helpfulPostIds, setHelpfulPostIds] = useState<Set<string>>(() => new Set());
  const [savedPostIds, setSavedPostIds] = useState<Set<string>>(() => new Set());
  const [brokenImages, setBrokenImages] = useState<Record<string, boolean>>({});
  const [messagingUserId, setMessagingUserId] = useState<string | null>(null);
  const [lightboxImage, setLightboxImage] = useState<{ url: string; caption: string } | null>(null);

  const composerSectionRef = useRef<HTMLElement | null>(null);
  const composerTitleInputRef = useRef<HTMLInputElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Hydrate current user & persisted helpful/saved sets
  useEffect(() => {
    if (contextUserId) {
      setLocalUserId(contextUserId);
      return;
    }
    supabase.auth.getUser().then(({ data }) => {
      setLocalUserId(data.user?.id ?? null);
    });
  }, [contextUserId]);

  useEffect(() => {
    if (!currentUserId) return;
    setHelpfulPostIds(readIdSet(`farmlytics_helpful_posts_${currentUserId}`));
    setSavedPostIds(readIdSet(`farmlytics_saved_posts_${currentUserId}`));
  }, [currentUserId]);

  // Clean up object URL on photo preview change
  useEffect(() => {
    return () => {
      if (photoPreviewUrl) URL.revokeObjectURL(photoPreviewUrl);
    };
  }, [photoPreviewUrl]);

  const fetchCommunityData = useCallback(async () => {
    try {
      const [postsRes, commentsRes, profilesRes] = await Promise.all([
        supabase
          .from("community_posts")
          .select(
            `
            id,
            content,
            created_at,
            user_id,
            profiles:user_id (
              id,
              full_name,
              role,
              location
            )
          `
          )
          .order("created_at", { ascending: false }),
        supabase
          .from("post_comments")
          .select(
            `
            id,
            post_id,
            content,
            created_at,
            user_id,
            profiles:user_id (
              id,
              full_name,
              role
            )
          `
          )
          .order("created_at", { ascending: true }),
        supabase
          .from("profiles")
          .select("id, full_name, role, location")
          .order("created_at", { ascending: false })
          .limit(24),
      ]);

      if (postsRes.error) throw postsRes.error;

      const enriched: EnrichedPost[] = ((postsRes.data || []) as unknown as RawPostRow[]).map(
        (row) => ({
          id: row.id,
          created_at: row.created_at || new Date().toISOString(),
          author: row.profiles || {
            id: row.user_id,
            full_name: "Farmlytics Member",
            role: "farmer",
            location: null,
          },
          parsed: parseCommunityPost(row.content),
        })
      );
      setPosts(enriched);

      if (!commentsRes.error && commentsRes.data) {
        const grouped: Record<string, CommentRow[]> = {};
        for (const row of commentsRes.data as unknown as CommentRow[]) {
          if (!grouped[row.post_id]) grouped[row.post_id] = [];
          grouped[row.post_id].push(row);
        }
        setPostComments(grouped);
      }

      if (!profilesRes.error && profilesRes.data) {
        setMembers(
          profilesRes.data.map((m) => ({
            id: m.id,
            full_name: m.full_name || "Farmlytics Member",
            role: m.role || "farmer",
            location: m.location ?? null,
          }))
        );
      }
    } catch {
      toast({
        title: "Unable to load community feed",
        description: "Please refresh to try again.",
        variant: "destructive",
      });
    } finally {
      setLoadingFeed(false);
    }
  }, [toast]);

  useEffect(() => {
    fetchCommunityData();

    const channel = supabase
      .channel("community-forum-live")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "community_posts" },
        () => fetchCommunityData()
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "post_comments" },
        () => fetchCommunityData()
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [fetchCommunityData]);

  const openAndFocusComposer = (triggerPhotoPicker = false) => {
    setComposerOpen(true);
    window.setTimeout(() => {
      composerSectionRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
      if (triggerPhotoPicker) {
        fileInputRef.current?.click();
      } else {
        composerTitleInputRef.current?.focus();
      }
    }, 80);
  };

  const handlePhotoChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      toast({
        title: "Invalid file",
        description: "Please pick a PNG, JPG, or WEBP photo.",
        variant: "destructive",
      });
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      toast({
        title: "Photo too large",
        description: "Please choose an image smaller than 5 MB.",
        variant: "destructive",
      });
      return;
    }
    if (photoPreviewUrl) URL.revokeObjectURL(photoPreviewUrl);
    setPhotoFile(file);
    setPhotoPreviewUrl(URL.createObjectURL(file));
    setComposerOpen(true);
  };

  const clearSelectedPhoto = () => {
    if (photoPreviewUrl) URL.revokeObjectURL(photoPreviewUrl);
    setPhotoFile(null);
    setPhotoPreviewUrl(null);
  };

  const resetComposer = () => {
    setPostTitle("");
    setPostBody("");
    setPostCrop("");
    setPostTopic("crop-advice");
    clearSelectedPhoto();
    setComposerOpen(false);
  };

  const handlePublishPost = async () => {
    if (!postBody.trim() && !postTitle.trim()) return;

    setPublishing(true);
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) {
        navigate("/auth");
        return;
      }

      await ensureUserProfile(user);

      let uploadedImageUrl: string | null = null;
      if (photoFile) {
        uploadedImageUrl = await uploadCommunityImage(photoFile, user.id);
      }

      const serialized = serializeCommunityPost({
        title: postTitle.trim(),
        body: postBody.trim() || postTitle.trim(),
        topic: postTopic,
        crop: postCrop.trim(),
        imageUrl: uploadedImageUrl,
      });

      const { error } = await supabase
        .from("community_posts")
        .insert({ user_id: user.id, content: serialized });

      if (error) throw error;

      toast({
        title: "Discussion published",
        description: "Your post is now live for the Farmlytics community.",
      });
      resetComposer();
      await fetchCommunityData();
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : "Could not publish discussion.";
      toast({
        title: "Publish failed",
        description: message,
        variant: "destructive",
      });
    } finally {
      setPublishing(false);
    }
  };

  const handleDeletePost = async (postId: string) => {
    const { error } = await supabase.from("community_posts").delete().eq("id", postId);
    if (error) {
      toast({ title: "Could not delete post", variant: "destructive" });
    } else {
      setPosts((prev) => prev.filter((p) => p.id !== postId));
      toast({ title: "Discussion removed" });
    }
  };

  const handleDeleteComment = async (postId: string, commentId: string) => {
    const { error } = await supabase.from("post_comments").delete().eq("id", commentId);
    if (error) {
      toast({ title: "Could not delete reply", variant: "destructive" });
    } else {
      setPostComments((prev) => ({
        ...prev,
        [postId]: (prev[postId] || []).filter((c) => c.id !== commentId),
      }));
    }
  };

  const handleCreateComment = async (post: EnrichedPost) => {
    const text = (commentContent[post.id] || "").trim();
    if (!text) return;

    setSubmittingCommentId(post.id);
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) {
        navigate("/auth");
        return;
      }

      await ensureUserProfile(user);

      const { data: inserted, error } = await supabase
        .from("post_comments")
        .insert({ post_id: post.id, user_id: user.id, content: text })
        .select("id, created_at")
        .single();

      if (error) throw error;

      if (post.author.id && post.author.id !== user.id) {
        emitCommentSent({
          recipientId: post.author.id,
          postId: post.id,
          commentId: inserted?.id || `${Date.now()}`,
          content: text,
          createdAt: inserted?.created_at || new Date().toISOString(),
        });
      }

      setCommentContent((prev) => ({ ...prev, [post.id]: "" }));
      setExpandedComments((prev) => ({ ...prev, [post.id]: true }));
      await fetchCommunityData();
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : "Could not add reply.";
      toast({ title: "Reply failed", description: message, variant: "destructive" });
    } finally {
      setSubmittingCommentId(null);
    }
  };

  const handleMessageMember = async (targetUserId: string) => {
    if (!targetUserId || targetUserId === currentUserId) return;
    setMessagingUserId(targetUserId);
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) {
        navigate("/auth");
        return;
      }
      const conversationId = await getOrCreateConversation(user, targetUserId);
      navigate(`/messages?conversation=${conversationId}`);
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : "Could not open chat.";
      toast({ title: "Unable to start chat", description: message, variant: "destructive" });
    } finally {
      setMessagingUserId(null);
    }
  };

  const toggleHelpful = (postId: string) => {
    setHelpfulPostIds((prev) => {
      const next = new Set(prev);
      if (next.has(postId)) next.delete(postId);
      else next.add(postId);
      if (currentUserId) writeIdSet(`farmlytics_helpful_posts_${currentUserId}`, next);
      return next;
    });
  };

  const toggleSaved = (postId: string) => {
    setSavedPostIds((prev) => {
      const next = new Set(prev);
      const added = !next.has(postId);
      if (added) next.add(postId);
      else next.delete(postId);
      if (currentUserId) writeIdSet(`farmlytics_saved_posts_${currentUserId}`, next);
      toast({
        title: added ? "Saved to bookmarks" : "Removed from bookmarks",
      });
      return next;
    });
  };

  const handleSharePost = async (post: EnrichedPost) => {
    const shareText = post.parsed.title
      ? `${post.parsed.title} — Farmlytics Community`
      : `Discussion by ${post.author.full_name} on Farmlytics Community`;
    try {
      await navigator.clipboard.writeText(`${shareText}\n${window.location.href}`);
      toast({ title: "Link copied", description: "Ready to share with fellow growers." });
    } catch {
      toast({ title: "Community URL ready", description: window.location.href });
    }
  };

  // Derived metrics & filtered lists
  const totalReplies = useMemo(
    () => Object.values(postComments).reduce((sum, list) => sum + list.length, 0),
    [postComments]
  );

  const topicCounts = useMemo(() => {
    const counts: Record<CommunityTopicId, number> = {
      "crop-advice": 0,
      "pest-disease": 0,
      "market-mandi": 0,
      "soil-irrigation": 0,
      "harvest-update": 0,
    };
    for (const p of posts) {
      counts[p.parsed.topic] = (counts[p.parsed.topic] || 0) + 1;
    }
    return counts;
  }, [posts]);

  const visiblePosts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    let list = posts.filter((post) => {
      if (activeTopic !== "all" && post.parsed.topic !== activeTopic) return false;
      if (sortMode === "saved" && !savedPostIds.has(post.id)) return false;
      if (!q) return true;
      return (
        post.parsed.title.toLowerCase().includes(q) ||
        post.parsed.body.toLowerCase().includes(q) ||
        post.parsed.crop.toLowerCase().includes(q) ||
        post.author.full_name.toLowerCase().includes(q) ||
        (post.author.location || "").toLowerCase().includes(q)
      );
    });

    if (sortMode === "discussed") {
      list = [...list].sort(
        (a, b) => (postComments[b.id]?.length || 0) - (postComments[a.id]?.length || 0)
      );
    }
    return list;
  }, [activeTopic, postComments, posts, savedPostIds, searchQuery, sortMode]);

  const sidebarMembers = useMemo(() => {
    const others = members.filter((m) => m.id !== currentUserId);
    // Prioritize online members first
    return [...others]
      .sort((a, b) => {
        const aOn = onlineUserIds.has(a.id) ? 1 : 0;
        const bOn = onlineUserIds.has(b.id) ? 1 : 0;
        return bOn - aOn;
      })
      .slice(0, 6);
  }, [currentUserId, members, onlineUserIds]);

  const activeOnlineCount = Math.max(onlineUserIds.size, currentUserId ? 1 : 0);

  return (
    <AppShell
      title="Community"
      actions={
        <Button
          size="sm"
          onClick={() => openAndFocusComposer(false)}
          className="btn-lift whitespace-nowrap shrink-0"
        >
          <Plus className="h-4 w-4 mr-1.5" />
          New Discussion
        </Button>
      }
    >
      {/* Hidden file input for field photo upload */}
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        onChange={handlePhotoChange}
        className="hidden"
      />

      <div className="space-y-6">
        {/* Editorial Community Hero Strip */}
        <section className="relative overflow-hidden rounded-xl border border-border min-h-[200px] sm:min-h-[224px] flex items-end bg-evergreen-surface">
          <img
            src={communityBannerImg}
            alt="Farmers inspecting seasonal tomato and wheat crops together in morning light"
            referrerPolicy="no-referrer"
            className="absolute inset-0 h-full w-full object-cover object-center opacity-70"
          />
          <div className="absolute inset-0 bg-hero-scrim" aria-hidden="true" />

          <div className="relative z-10 w-full p-6 sm:p-8 flex flex-col md:flex-row md:items-end justify-between gap-5">
            <div className="max-w-2xl space-y-2.5">
              <p className="text-xs font-medium text-emerald-200/90 tracking-wide">
                Farmlytics Grower &amp; Buyer Exchange
              </p>
              <h1 className="text-2xl sm:text-3xl font-bold text-white leading-tight">
                Field notes, crop advice, and local harvest talk.
              </h1>
              <p className="text-sm sm:text-[15px] text-emerald-50/85 leading-relaxed max-w-xl">
                Ask experienced growers about crop health, compare local mandi demand, and share
                field photos with verified members across regions.
              </p>
              <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 pt-1 text-xs text-emerald-100/85 font-mono tabular-data">
                <span>{posts.length} discussions</span>
                <span aria-hidden="true">·</span>
                <span>{totalReplies} replies</span>
                <span aria-hidden="true">·</span>
                <span>{members.length} members</span>
                <span aria-hidden="true">·</span>
                <span className="text-emerald-200">{activeOnlineCount} online now</span>
              </div>
            </div>

            <div className="shrink-0">
              <Button
                onClick={() => openAndFocusComposer(false)}
                className="bg-white text-[#0B1E14] hover:bg-emerald-50 font-semibold btn-lift whitespace-nowrap"
              >
                <Plus className="h-4 w-4 mr-1.5" />
                Start a Discussion
              </Button>
            </div>
          </div>
        </section>

        {/* Main 12-Column Community Layout */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Primary Feed Column (8 cols) */}
          <div className="lg:col-span-8 space-y-5 min-w-0">
            {/* Discussion Composer */}
            <section
              ref={composerSectionRef}
              className="bg-card border border-border rounded-xl p-5 transition-colors"
            >
              {!composerOpen ? (
                <div className="flex items-center gap-3">
                  <Avatar className="h-10 w-10 shrink-0">
                    <AvatarFallback className="bg-primary text-primary-foreground text-sm font-semibold">
                      {currentUserName ? currentUserName[0].toUpperCase() : "F"}
                    </AvatarFallback>
                  </Avatar>
                  <button
                    type="button"
                    onClick={() => openAndFocusComposer(false)}
                    className="flex-1 text-left h-11 px-4 rounded-lg border border-border bg-background/70 hover:bg-muted/60 text-sm text-muted-foreground transition-colors truncate"
                  >
                    Share a field update, ask a crop question, or post local mandi observations...
                  </button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => openAndFocusComposer(true)}
                    className="h-11 px-3.5 whitespace-nowrap shrink-0"
                  >
                    <ImagePlus className="h-4 w-4 sm:mr-1.5 text-primary" />
                    <span className="hidden sm:inline">Photo</span>
                  </Button>
                </div>
              ) : (
                <div className="space-y-4">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <Avatar className="h-8 w-8 shrink-0">
                        <AvatarFallback className="bg-primary text-primary-foreground text-xs font-semibold">
                          {currentUserName ? currentUserName[0].toUpperCase() : "F"}
                        </AvatarFallback>
                      </Avatar>
                      <div>
                        <p className="text-sm font-semibold text-foreground">
                          {currentUserName || "Create a Discussion"}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          Choose a topic so nearby growers and buyers can find your post
                        </p>
                      </div>
                    </div>

                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      onClick={resetComposer}
                      aria-label="Close composer"
                      className="h-8 w-8 text-muted-foreground"
                    >
                      <X className="h-4 w-4" />
                    </Button>
                  </div>

                  {/* Topic Selector Buttons */}
                  <div
                    role="radiogroup"
                    aria-label="Select discussion topic"
                    className="flex flex-wrap gap-1.5"
                  >
                    {COMMUNITY_TOPICS.map((topic) => {
                      const active = postTopic === topic.id;
                      return (
                        <button
                          key={topic.id}
                          type="button"
                          role="radio"
                          aria-checked={active}
                          onClick={() => setPostTopic(topic.id)}
                          className={cn(
                            "px-3 py-1.5 text-xs font-medium rounded-md border transition-colors whitespace-nowrap shrink-0",
                            active
                              ? "bg-primary text-primary-foreground border-primary"
                              : "bg-background text-muted-foreground border-border hover:text-foreground hover:bg-muted/60"
                          )}
                        >
                          {topic.label}
                        </button>
                      );
                    })}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div className="sm:col-span-2">
                      <Input
                        ref={composerTitleInputRef}
                        placeholder="Title (optional) — e.g., Early blight spots on Kharif tomatoes"
                        value={postTitle}
                        onChange={(e) => setPostTitle(e.target.value)}
                        className="h-10 bg-background"
                      />
                    </div>
                    <div>
                      <Input
                        placeholder="Crop (optional) — e.g., Tomato"
                        value={postCrop}
                        onChange={(e) => setPostCrop(e.target.value)}
                        className="h-10 bg-background"
                      />
                    </div>
                  </div>

                  <Textarea
                    placeholder="Share details like crop age, weather conditions, fertilizer or spray tried, or local mandi price..."
                    value={postBody}
                    onChange={(e) => setPostBody(e.target.value)}
                    className="min-h-[112px] bg-background resize-y text-sm leading-relaxed"
                  />

                  {photoPreviewUrl && (
                    <div className="relative overflow-hidden rounded-lg border border-border bg-muted max-h-72">
                      <img
                        src={photoPreviewUrl}
                        alt="Selected field photo preview"
                        className="w-full max-h-72 object-cover"
                      />
                      <button
                        type="button"
                        onClick={clearSelectedPhoto}
                        aria-label="Remove photo"
                        className="absolute top-2.5 right-2.5 h-8 w-8 rounded-lg bg-black/70 text-white hover:bg-black/85 flex items-center justify-center transition-colors"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    </div>
                  )}

                  <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-border/70">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => fileInputRef.current?.click()}
                      disabled={publishing}
                      className="whitespace-nowrap"
                    >
                      <ImagePlus className="h-4 w-4 mr-1.5 text-primary" />
                      {photoFile ? "Change Field Photo" : "Attach Field Photo"}
                    </Button>

                    <div className="flex items-center gap-2">
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={resetComposer}
                        disabled={publishing}
                      >
                        Cancel
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        onClick={handlePublishPost}
                        disabled={publishing || (!postBody.trim() && !postTitle.trim())}
                        className="btn-lift px-4 whitespace-nowrap"
                      >
                        {publishing ? (
                          <>
                            <Loader2 className="h-4 w-4 mr-1.5 animate-spin" />
                            Publishing...
                          </>
                        ) : (
                          <>
                            <Send className="h-3.5 w-3.5 mr-1.5" />
                            Publish Discussion
                          </>
                        )}
                      </Button>
                    </div>
                  </div>
                </div>
              )}
            </section>

            {/* Search, Sort & Topic Filter Toolbar */}
            <section className="bg-card border border-border rounded-xl p-4 space-y-3.5">
              <div className="flex flex-col sm:flex-row sm:items-center gap-3">
                <div className="relative flex-1">
                  <Search className="h-4 w-4 text-muted-foreground absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <Input
                    placeholder="Search discussions, crops, or growers..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="pl-10 h-10 bg-background"
                  />
                </div>

                {/* Sort Segmented Control */}
                <div
                  role="tablist"
                  aria-label="Sort discussions"
                  className="inline-flex items-center gap-1 p-1 rounded-lg bg-muted/80 self-start sm:self-auto shrink-0"
                >
                  {(
                    [
                      { id: "latest", label: "Latest" },
                      { id: "discussed", label: "Most Discussed" },
                      { id: "saved", label: "Saved" },
                    ] as { id: SortMode; label: string }[]
                  ).map((option) => {
                    const active = sortMode === option.id;
                    return (
                      <button
                        key={option.id}
                        type="button"
                        role="tab"
                        aria-selected={active}
                        onClick={() => setSortMode(option.id)}
                        className={cn(
                          "px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0",
                          active
                            ? "bg-card text-foreground shadow-xs"
                            : "text-muted-foreground hover:text-foreground"
                        )}
                      >
                        {option.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Topic Filter Tabs */}
              <div
                role="tablist"
                aria-label="Filter by topic"
                className="flex items-center gap-1.5 overflow-x-auto pb-0.5"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeTopic === "all"}
                  onClick={() => setActiveTopic("all")}
                  className={cn(
                    "px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0",
                    activeTopic === "all"
                      ? "bg-primary text-primary-foreground"
                      : "bg-muted/70 text-muted-foreground hover:text-foreground hover:bg-muted"
                  )}
                >
                  All Topics
                </button>
                {COMMUNITY_TOPICS.map((topic) => {
                  const active = activeTopic === topic.id;
                  return (
                    <button
                      key={topic.id}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => setActiveTopic(topic.id)}
                      className={cn(
                        "px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0",
                        active
                          ? "bg-primary text-primary-foreground"
                          : "bg-muted/70 text-muted-foreground hover:text-foreground hover:bg-muted"
                      )}
                    >
                      {topic.shortLabel}
                    </button>
                  );
                })}
              </div>
            </section>

            {/* Discussions Stream */}
            {loadingFeed ? (
              <div className="space-y-4">
                {[1, 2, 3].map((i) => (
                  <div
                    key={i}
                    className="bg-card border border-border rounded-xl p-6 space-y-4 animate-pulse"
                  >
                    <div className="flex items-center gap-3">
                      <div className="h-10 w-10 rounded-full bg-muted" />
                      <div className="space-y-2 flex-1">
                        <div className="h-3.5 w-40 rounded bg-muted" />
                        <div className="h-3 w-64 rounded bg-muted" />
                      </div>
                    </div>
                    <div className="space-y-2">
                      <div className="h-4 w-3/4 rounded bg-muted" />
                      <div className="h-4 w-full rounded bg-muted" />
                      <div className="h-4 w-5/6 rounded bg-muted" />
                    </div>
                  </div>
                ))}
              </div>
            ) : visiblePosts.length === 0 ? (
              <div className="bg-card border border-border rounded-xl py-16 px-6 text-center space-y-3">
                <div className="h-12 w-12 rounded-xl bg-muted text-muted-foreground flex items-center justify-center mx-auto">
                  <MessageSquare className="h-5 w-5" />
                </div>
                <h3 className="text-base font-semibold text-foreground">
                  {sortMode === "saved"
                    ? "No saved discussions yet"
                    : searchQuery || activeTopic !== "all"
                      ? "No discussions matched your filters"
                      : "Start the first community discussion"}
                </h3>
                <p className="text-sm text-muted-foreground max-w-md mx-auto">
                  {sortMode === "saved"
                    ? "Bookmark useful crop advice or market threads to revisit them here."
                    : searchQuery || activeTopic !== "all"
                      ? "Try clearing your search or switching back to All Topics."
                      : "Share a crop photo, ask about pest management, or check in on regional mandi rates."}
                </p>
                <div className="pt-1 flex items-center justify-center gap-2">
                  {(searchQuery || activeTopic !== "all" || sortMode !== "latest") && (
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        setSearchQuery("");
                        setActiveTopic("all");
                        setSortMode("latest");
                      }}
                    >
                      Reset Filters
                    </Button>
                  )}
                  <Button size="sm" onClick={() => openAndFocusComposer(false)} className="btn-lift">
                    <Plus className="h-4 w-4 mr-1.5" />
                    Start a Discussion
                  </Button>
                </div>
              </div>
            ) : (
              <div className="space-y-4">
                {visiblePosts.map((post, index) => {
                  const comments = postComments[post.id] || [];
                  const isExpanded = Boolean(expandedComments[post.id]);
                  const isOwnPost = currentUserId === post.author.id;
                  const isAuthorOnline = onlineUserIds.has(post.author.id);
                  const isHelpful = helpfulPostIds.has(post.id);
                  const isSaved = savedPostIds.has(post.id);
                  const latestReply = comments.length > 0 ? comments[comments.length - 1] : null;
                  const imageFailed = Boolean(brokenImages[post.id]);

                  return (
                    <motion.article
                      key={post.id}
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{
                        duration: 0.2,
                        delay: Math.min(index * 0.03, 0.18),
                        ease: [0.16, 1, 0.3, 1],
                      }}
                      className="bg-card border border-border rounded-xl overflow-hidden transition-colors hover:border-primary/30"
                    >
                      <div className="p-5 sm:p-6 space-y-4">
                        {/* Author & Unboxed Metadata Header */}
                        <div className="flex items-start justify-between gap-3">
                          <div className="flex items-start gap-3 min-w-0">
                            <div className="relative shrink-0">
                              <Avatar
                                className="h-10 w-10 cursor-pointer"
                                onClick={() => navigate(`/profile/${post.author.id}`)}
                              >
                                <AvatarFallback className="bg-primary text-primary-foreground text-sm font-semibold">
                                  {post.author.full_name?.[0]?.toUpperCase() || "U"}
                                </AvatarFallback>
                              </Avatar>
                              {isAuthorOnline && (
                                <span
                                  className="absolute bottom-0 right-0 h-2.5 w-2.5 rounded-full bg-emerald-500 ring-2 ring-card"
                                  aria-label="Online"
                                />
                              )}
                            </div>

                            <div className="min-w-0">
                              <button
                                type="button"
                                onClick={() => navigate(`/profile/${post.author.id}`)}
                                className="font-semibold text-sm sm:text-[15px] text-foreground hover:text-primary transition-colors text-left truncate block"
                              >
                                {post.author.full_name}
                              </button>
                              <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-muted-foreground mt-0.5">
                                <span className="capitalize font-medium text-primary">
                                  {post.author.role}
                                </span>
                                {post.author.location && (
                                  <>
                                    <span aria-hidden="true">·</span>
                                    <span>{post.author.location}</span>
                                  </>
                                )}
                                <span aria-hidden="true">·</span>
                                <span className="font-mono tabular-data">
                                  {formatRelativeTime(post.created_at)}
                                </span>
                                <span aria-hidden="true">·</span>
                                <span className="text-foreground/75">
                                  {TOPIC_LABEL_BY_ID[post.parsed.topic]}
                                </span>
                                {post.parsed.crop && (
                                  <>
                                    <span aria-hidden="true">·</span>
                                    <span className="text-foreground/75">{post.parsed.crop}</span>
                                  </>
                                )}
                              </div>
                            </div>
                          </div>

                          <div className="flex items-center gap-1 shrink-0">
                            {isOwnPost && (
                              <Button
                                type="button"
                                variant="ghost"
                                size="icon"
                                onClick={() => handleDeletePost(post.id)}
                                aria-label="Delete discussion"
                                className="h-8 w-8 text-muted-foreground hover:text-destructive"
                              >
                                <Trash2 className="h-4 w-4" />
                              </Button>
                            )}
                          </div>
                        </div>

                        {/* Discussion Headline & Body Prose */}
                        <div className="space-y-2">
                          {post.parsed.title && (
                            <h2 className="text-lg font-bold text-foreground leading-snug">
                              {post.parsed.title}
                            </h2>
                          )}
                          <p className="text-[15px] text-foreground/90 whitespace-pre-wrap leading-relaxed max-w-[72ch]">
                            {post.parsed.body}
                          </p>
                        </div>

                        {/* Attached Field Photo (if present) */}
                        {post.parsed.imageUrl && (
                          <div className="overflow-hidden rounded-lg border border-border bg-muted">
                            {!imageFailed ? (
                              <button
                                type="button"
                                onClick={() =>
                                  setLightboxImage({
                                    url: post.parsed.imageUrl!,
                                    caption:
                                      post.parsed.title ||
                                      `Field photo shared by ${post.author.full_name}`,
                                  })
                                }
                                className="block w-full text-left group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                              >
                                <img
                                  src={post.parsed.imageUrl}
                                  alt={post.parsed.title || "Community field photo"}
                                  referrerPolicy="no-referrer"
                                  onError={() =>
                                    setBrokenImages((prev) => ({ ...prev, [post.id]: true }))
                                  }
                                  className="w-full max-h-[380px] object-cover image-zoom"
                                />
                              </button>
                            ) : (
                              <div className="h-44 flex flex-col items-center justify-center gap-2 text-muted-foreground bg-gradient-to-br from-emerald-950/10 via-muted to-amber-500/10">
                                <Sprout className="h-6 w-6 text-primary/60" />
                                <span className="text-xs font-medium">
                                  Field photo unavailable
                                </span>
                              </div>
                            )}
                          </div>
                        )}

                        {/* Action Bar */}
                        <div className="pt-3 border-t border-border/70 flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-1">
                            <Button
                              type="button"
                              variant="ghost"
                              size="sm"
                              onClick={() => toggleHelpful(post.id)}
                              className={cn(
                                "h-8 px-2.5 text-xs font-medium whitespace-nowrap",
                                isHelpful
                                  ? "text-primary bg-primary/10 hover:bg-primary/15 hover:text-primary"
                                  : "text-muted-foreground hover:text-foreground"
                              )}
                            >
                              <ThumbsUp className="h-3.5 w-3.5 mr-1.5" />
                              Helpful{isHelpful ? " (1)" : ""}
                            </Button>

                            <Button
                              type="button"
                              variant="ghost"
                              size="sm"
                              onClick={() =>
                                setExpandedComments((prev) => ({
                                  ...prev,
                                  [post.id]: !prev[post.id],
                                }))
                              }
                              className={cn(
                                "h-8 px-2.5 text-xs font-medium whitespace-nowrap",
                                isExpanded
                                  ? "text-foreground bg-muted/70"
                                  : "text-muted-foreground hover:text-foreground"
                              )}
                            >
                              <MessageSquare className="h-3.5 w-3.5 mr-1.5" />
                              <span className="tabular-data">
                                {comments.length} {comments.length === 1 ? "Reply" : "Replies"}
                              </span>
                            </Button>

                            {!isOwnPost && (
                              <Button
                                type="button"
                                variant="ghost"
                                size="sm"
                                disabled={messagingUserId === post.author.id}
                                onClick={() => handleMessageMember(post.author.id)}
                                className="h-8 px-2.5 text-xs font-medium text-muted-foreground hover:text-primary whitespace-nowrap"
                              >
                                {messagingUserId === post.author.id ? (
                                  <Loader2 className="h-3.5 w-3.5 mr-1.5 animate-spin" />
                                ) : (
                                  <Mail className="h-3.5 w-3.5 mr-1.5" />
                                )}
                                Message
                              </Button>
                            )}
                          </div>

                          <div className="flex items-center gap-1">
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon"
                              onClick={() => toggleSaved(post.id)}
                              aria-label={isSaved ? "Remove bookmark" : "Save discussion"}
                              className={cn(
                                "h-8 w-8",
                                isSaved
                                  ? "text-primary"
                                  : "text-muted-foreground hover:text-foreground"
                              )}
                            >
                              <Bookmark className={cn("h-4 w-4", isSaved && "fill-current")} />
                            </Button>
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon"
                              onClick={() => handleSharePost(post)}
                              aria-label="Share discussion"
                              className="h-8 w-8 text-muted-foreground hover:text-foreground"
                            >
                              <Share2 className="h-4 w-4" />
                            </Button>
                          </div>
                        </div>

                        {/* Latest Reply Preview when collapsed */}
                        {!isExpanded && latestReply && (
                          <button
                            type="button"
                            onClick={() =>
                              setExpandedComments((prev) => ({ ...prev, [post.id]: true }))
                            }
                            className="w-full text-left pt-3 border-t border-border/60 flex items-start gap-2.5 group"
                          >
                            <Avatar className="h-6 w-6 shrink-0 mt-0.5">
                              <AvatarFallback className="bg-secondary text-secondary-foreground text-[11px] font-semibold">
                                {latestReply.profiles?.full_name?.[0]?.toUpperCase() || "U"}
                              </AvatarFallback>
                            </Avatar>
                            <div className="min-w-0 flex-1">
                              <p className="text-xs text-muted-foreground truncate">
                                <span className="font-semibold text-foreground">
                                  {latestReply.profiles?.full_name || "Member"}
                                </span>{" "}
                                replied: {latestReply.content}
                              </p>
                              {comments.length > 1 && (
                                <span className="text-xs font-medium text-primary group-hover:underline mt-0.5 inline-block">
                                  View all {comments.length} replies
                                </span>
                              )}
                            </div>
                          </button>
                        )}
                      </div>

                      {/* Expanded Threaded Replies Section */}
                      {isExpanded && (
                        <div className="px-5 sm:px-6 py-4 bg-background/60 border-t border-border space-y-4">
                          {comments.length === 0 ? (
                            <p className="text-xs text-muted-foreground">
                              No replies yet. Be the first to share advice or follow up.
                            </p>
                          ) : (
                            <div className="space-y-3.5">
                              {comments.map((comment) => {
                                const isOwnComment = currentUserId === comment.user_id;
                                return (
                                  <div key={comment.id} className="flex items-start gap-3">
                                    <Avatar
                                      className="h-7 w-7 shrink-0 cursor-pointer mt-0.5"
                                      onClick={() => navigate(`/profile/${comment.user_id}`)}
                                    >
                                      <AvatarFallback className="bg-secondary text-secondary-foreground text-xs font-semibold">
                                        {comment.profiles?.full_name?.[0]?.toUpperCase() || "U"}
                                      </AvatarFallback>
                                    </Avatar>
                                    <div className="flex-1 min-w-0">
                                      <div className="flex items-center justify-between gap-2">
                                        <div className="flex flex-wrap items-center gap-x-2 text-xs">
                                          <button
                                            type="button"
                                            onClick={() => navigate(`/profile/${comment.user_id}`)}
                                            className="font-semibold text-foreground hover:text-primary transition-colors"
                                          >
                                            {comment.profiles?.full_name || "Member"}
                                          </button>
                                          <span aria-hidden="true" className="text-muted-foreground">
                                            ·
                                          </span>
                                          <span className="capitalize text-muted-foreground">
                                            {comment.profiles?.role || "farmer"}
                                          </span>
                                          <span aria-hidden="true" className="text-muted-foreground">
                                            ·
                                          </span>
                                          <span className="font-mono tabular-data text-muted-foreground">
                                            {formatRelativeTime(comment.created_at)}
                                          </span>
                                        </div>

                                        {isOwnComment && (
                                          <button
                                            type="button"
                                            onClick={() => handleDeleteComment(post.id, comment.id)}
                                            aria-label="Delete reply"
                                            className="text-muted-foreground hover:text-destructive p-1 transition-colors"
                                          >
                                            <Trash2 className="h-3.5 w-3.5" />
                                          </button>
                                        )}
                                      </div>
                                      <p className="text-sm text-foreground/85 whitespace-pre-wrap leading-relaxed mt-1">
                                        {comment.content}
                                      </p>
                                    </div>
                                  </div>
                                );
                              })}
                            </div>
                          )}

                          {/* Inline Reply Composer */}
                          <div className="flex items-end gap-2.5 pt-2 border-t border-border/70">
                            <Textarea
                              placeholder="Write a helpful reply... (Press Enter to send)"
                              value={commentContent[post.id] || ""}
                              onChange={(e) =>
                                setCommentContent((prev) => ({
                                  ...prev,
                                  [post.id]: e.target.value,
                                }))
                              }
                              onKeyDown={(e) => {
                                if (e.key === "Enter" && !e.shiftKey) {
                                  e.preventDefault();
                                  handleCreateComment(post);
                                }
                              }}
                              className="min-h-[44px] max-h-32 bg-card text-sm py-2.5 resize-none"
                              rows={1}
                            />
                            <Button
                              type="button"
                              size="icon"
                              disabled={
                                submittingCommentId === post.id ||
                                !(commentContent[post.id] || "").trim()
                              }
                              onClick={() => handleCreateComment(post)}
                              className="h-11 w-11 shrink-0 btn-lift"
                              aria-label="Send reply"
                            >
                              {submittingCommentId === post.id ? (
                                <Loader2 className="h-4 w-4 animate-spin" />
                              ) : (
                                <Send className="h-4 w-4" />
                              )}
                            </Button>
                          </div>
                        </div>
                      )}
                    </motion.article>
                  );
                })}
              </div>
            )}
          </div>

          {/* Right Community Rail (4 cols, sticky on desktop) */}
          <aside className="lg:col-span-4 space-y-5 lg:sticky lg:top-24">
            {/* Live Community Snapshot */}
            <section className="bg-card border border-border rounded-xl p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="font-display font-semibold text-sm text-foreground">
                  Community Pulse
                </h2>
                <span className="text-xs font-mono tabular-data text-emerald-700 dark:text-emerald-400 font-medium">
                  {activeOnlineCount} online
                </span>
              </div>

              <div className="grid grid-cols-2 border-t border-border/70 pt-4 gap-y-4 gap-x-6">
                <div>
                  <p className="font-mono text-2xl font-bold text-foreground tabular-data">
                    {posts.length}
                  </p>
                  <p className="text-xs text-muted-foreground mt-0.5">Discussions</p>
                </div>
                <div>
                  <p className="font-mono text-2xl font-bold text-foreground tabular-data">
                    {totalReplies}
                  </p>
                  <p className="text-xs text-muted-foreground mt-0.5">Peer Replies</p>
                </div>
                <div>
                  <p className="font-mono text-2xl font-bold text-foreground tabular-data">
                    {members.length}
                  </p>
                  <p className="text-xs text-muted-foreground mt-0.5">Registered Members</p>
                </div>
                <div>
                  <p className="font-mono text-2xl font-bold text-foreground tabular-data">
                    {savedPostIds.size}
                  </p>
                  <p className="text-xs text-muted-foreground mt-0.5">Saved by You</p>
                </div>
              </div>
            </section>

            {/* Active Members Directory Preview */}
            <section className="bg-card border border-border rounded-xl p-5 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-display font-semibold text-sm text-foreground">
                  Growers &amp; Buyers
                </h2>
                <Link
                  to="/directory"
                  className="text-xs font-medium text-primary hover:underline inline-flex items-center gap-1 whitespace-nowrap"
                >
                  All members
                  <ArrowRight className="h-3 w-3" />
                </Link>
              </div>

              {sidebarMembers.length === 0 ? (
                <p className="text-xs text-muted-foreground py-2">
                  Invite other growers and wholesale buyers to join Farmlytics.
                </p>
              ) : (
                <div className="divide-y divide-border/70">
                  {sidebarMembers.map((member) => {
                    const isOnline = onlineUserIds.has(member.id);
                    return (
                      <div
                        key={member.id}
                        className="py-2.5 first:pt-0 last:pb-0 flex items-center justify-between gap-3"
                      >
                        <button
                          type="button"
                          onClick={() => navigate(`/profile/${member.id}`)}
                          className="flex items-center gap-2.5 min-w-0 text-left group"
                        >
                          <div className="relative shrink-0">
                            <Avatar className="h-8 w-8">
                              <AvatarFallback className="bg-secondary text-secondary-foreground text-xs font-semibold">
                                {member.full_name?.[0]?.toUpperCase() || "U"}
                              </AvatarFallback>
                            </Avatar>
                            {isOnline && (
                              <span
                                className="absolute bottom-0 right-0 h-2 w-2 rounded-full bg-emerald-500 ring-2 ring-card"
                                aria-label="Online"
                              />
                            )}
                          </div>
                          <div className="min-w-0">
                            <p className="text-sm font-medium text-foreground group-hover:text-primary transition-colors truncate">
                              {member.full_name}
                            </p>
                            <p className="text-xs text-muted-foreground truncate">
                              <span className="capitalize">{member.role}</span>
                              {member.location ? ` · ${member.location}` : ""}
                            </p>
                          </div>
                        </button>

                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          disabled={messagingUserId === member.id}
                          onClick={() => handleMessageMember(member.id)}
                          aria-label={`Message ${member.full_name}`}
                          className="h-8 w-8 text-muted-foreground hover:text-primary shrink-0"
                        >
                          {messagingUserId === member.id ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : (
                            <Mail className="h-3.5 w-3.5" />
                          )}
                        </Button>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>

            {/* Browse Topics with Real Counts */}
            <section className="bg-card border border-border rounded-xl p-5 space-y-3">
              <h2 className="font-display font-semibold text-sm text-foreground">
                Browse Topics
              </h2>
              <div className="divide-y divide-border/60">
                {COMMUNITY_TOPICS.map((topic) => {
                  const isActive = activeTopic === topic.id;
                  return (
                    <button
                      key={topic.id}
                      type="button"
                      onClick={() => setActiveTopic(isActive ? "all" : topic.id)}
                      className={cn(
                        "w-full py-2.5 first:pt-1 last:pb-0 flex items-center justify-between gap-3 text-left transition-colors group",
                        isActive ? "text-primary" : "text-foreground hover:text-primary"
                      )}
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-medium truncate">{topic.label}</p>
                        <p className="text-xs text-muted-foreground truncate">
                          {topic.description}
                        </p>
                      </div>
                      <span className="text-xs font-mono tabular-data text-muted-foreground shrink-0">
                        {topicCounts[topic.id] || 0}
                      </span>
                    </button>
                  );
                })}
              </div>
            </section>

            {/* Farmlytics Companion Tools */}
            <section className="bg-card border border-border rounded-xl p-5 space-y-3">
              <h2 className="font-display font-semibold text-sm text-foreground">
                Field Tools
              </h2>
              <div className="divide-y divide-border/70">
                <Link
                  to="/diagnosis"
                  className="py-2.5 first:pt-1 flex items-center justify-between gap-3 group"
                >
                  <div className="flex items-start gap-2.5 min-w-0">
                    <ScanLine className="h-4 w-4 text-primary shrink-0 mt-0.5" />
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-foreground group-hover:text-primary transition-colors">
                        AI Plant Diagnosis
                      </p>
                      <p className="text-xs text-muted-foreground">
                        Scan affected leaves before spraying
                      </p>
                    </div>
                  </div>
                  <ArrowRight className="h-3.5 w-3.5 text-muted-foreground group-hover:text-primary shrink-0" />
                </Link>

                <Link
                  to="/market-analysis"
                  className="py-2.5 last:pb-0 flex items-center justify-between gap-3 group"
                >
                  <div className="flex items-start gap-2.5 min-w-0">
                    <TrendingUp className="h-4 w-4 text-primary shrink-0 mt-0.5" />
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-foreground group-hover:text-primary transition-colors">
                        Live Mandi Rates
                      </p>
                      <p className="text-xs text-muted-foreground">
                        Compare APMC trends before selling
                      </p>
                    </div>
                  </div>
                  <ArrowRight className="h-3.5 w-3.5 text-muted-foreground group-hover:text-primary shrink-0" />
                </Link>
              </div>
            </section>
          </aside>
        </div>
      </div>

      {/* Lightbox Modal for Attached Field Photos */}
      <Dialog open={Boolean(lightboxImage)} onOpenChange={(open) => !open && setLightboxImage(null)}>
        <DialogContent className="sm:max-w-3xl p-2 overflow-hidden bg-card">
          <DialogTitle className="sr-only">
            {lightboxImage?.caption || "Community field photo"}
          </DialogTitle>
          {lightboxImage && (
            <div className="space-y-2">
              <img
                src={lightboxImage.url}
                alt={lightboxImage.caption}
                referrerPolicy="no-referrer"
                className="w-full max-h-[78vh] object-contain rounded-lg bg-black/90"
              />
              <p className="px-2 pb-1 text-xs text-muted-foreground">{lightboxImage.caption}</p>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </AppShell>
  );
};

export default Community;