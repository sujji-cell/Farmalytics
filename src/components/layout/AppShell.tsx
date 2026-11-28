import React, { useEffect, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import {
  LayoutDashboard,
  ScanLine,
  ShoppingBag,
  TrendingUp,
  MessageSquare,
  Users,
  Mail,
  IdCard,
  LogOut,
  Menu,
  X,
  User as UserIcon,
  Sun,
  Moon,
} from "lucide-react";
import { supabase, isSupabaseConfigured } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { SaathiAI } from "@/components/ai/SaathiAI";
import { NotificationBell } from "./NotificationBell";
import { BrandMark } from "./BrandMark";
import { useNotifications } from "@/contexts/NotificationContext";
import { useAppTheme } from "@/contexts/ThemeContext";
import { cn } from "@/lib/utils";

interface AppShellProps {
  title: string;
  subtitle?: string;
  actions?: React.ReactNode;
  children: React.ReactNode;
  fullBleed?: boolean;
}

const NAV_ITEMS = [
  { label: "Dashboard", path: "/dashboard", icon: LayoutDashboard },
  { label: "Plant Diagnosis", path: "/diagnosis", icon: ScanLine },
  { label: "Marketplace", path: "/marketplace", icon: ShoppingBag },
  { label: "Market Analysis", path: "/market-analysis", icon: TrendingUp },
  { label: "Community", path: "/community", icon: MessageSquare },
  { label: "Directory", path: "/directory", icon: Users },
  { label: "Messages", path: "/messages", icon: Mail },
  { label: "Farmlytics ID", path: "/farmlytics-id", icon: IdCard },
];

export const AppShell: React.FC<AppShellProps> = ({
  title,
  subtitle,
  actions,
  children,
  fullBleed = false,
}) => {
  const location = useLocation();
  const navigate = useNavigate();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [userName, setUserName] = useState<string>("");
  const [userId, setUserId] = useState<string | null>(null);
  const { unreadMessageCount } = useNotifications();
  const { theme, toggleTheme } = useAppTheme();

  useEffect(() => {
    if (!isSupabaseConfigured) return;

    let active = true;
    (async () => {
      try {
        const {
          data: { user },
        } = await supabase.auth.getUser();
        if (!user || !active) return;
        setUserId(user.id);
        const { data } = await supabase
          .from("profiles")
          .select("full_name")
          .eq("id", user.id)
          .single();
        if (active && data?.full_name) {
          setUserName(data.full_name);
        }
      } catch {
        // Silent fallback if profile is unavailable
      }
    })();

    return () => {
      active = false;
    };
  }, []);

  const handleSignOut = async () => {
    await supabase.auth.signOut();
    navigate("/auth");
  };

  const renderNavLinks = (onSelect?: () => void) => (
    <nav aria-label="Workspace navigation" className="flex-1 space-y-1 px-3 py-4">
      {NAV_ITEMS.map((item) => {
        const Icon = item.icon;
        const isActive = location.pathname === item.path;
        return (
          <Link
            key={item.path}
            to={item.path}
            onClick={onSelect}
            className={cn(
              "group flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-all duration-150 whitespace-nowrap",
              isActive
                ? "bg-white/12 text-white shadow-sm"
                : "text-emerald-100/75 hover:bg-white/[0.06] hover:text-white"
            )}
          >
            <Icon
              className={cn(
                "h-4 w-4 shrink-0 transition-transform duration-150 group-hover:scale-105",
                isActive ? "text-[#E3A42B]" : "text-emerald-300/70 group-hover:text-emerald-200"
              )}
            />
            <span className="truncate flex-1">{item.label}</span>
            {item.path === "/messages" && unreadMessageCount > 0 && (
              <span className="ml-auto min-w-[20px] h-5 px-1.5 rounded-full bg-[#E3A42B] text-[#0F2417] text-[11px] font-bold font-mono tabular-data flex items-center justify-center">
                {unreadMessageCount > 9 ? "9+" : unreadMessageCount}
              </span>
            )}
          </Link>
        );
      })}
    </nav>
  );

  return (
    <div className="min-h-screen flex bg-botanical-canvas text-foreground">
      {/* Desktop Evergreen Sidebar */}
      <aside className="hidden lg:flex lg:w-64 lg:flex-col lg:fixed lg:inset-y-0 z-30 bg-evergreen-surface border-r border-white/10">
        <div className="flex h-16 items-center px-5 border-b border-white/10">
          <Link to="/dashboard" className="focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400 rounded-md">
            <BrandMark inverted />
          </Link>
        </div>

        {renderNavLinks()}

        <div className="border-t border-white/10 p-3 space-y-1">
          {userId && (
            <Link
              to={`/profile/${userId}`}
              className="flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium text-emerald-100/80 hover:bg-white/[0.06] hover:text-white transition-colors"
            >
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-emerald-500/20 border border-emerald-400/30 text-xs font-semibold text-white">
                {userName ? userName[0].toUpperCase() : <UserIcon className="h-3.5 w-3.5" />}
              </span>
              <span className="truncate">{userName || "My Profile"}</span>
            </Link>
          )}
          <button
            type="button"
            onClick={handleSignOut}
            className="w-full flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium text-emerald-100/70 hover:bg-red-500/15 hover:text-red-200 transition-colors whitespace-nowrap"
          >
            <LogOut className="h-4 w-4 shrink-0" />
            <span>Sign Out</span>
          </button>
        </div>
      </aside>

      {/* Mobile Drawer Overlay */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/55 backdrop-blur-xs"
            onClick={() => setMobileMenuOpen(false)}
          />
          <div className="relative z-10 flex w-72 max-w-[82vw] flex-col bg-evergreen-surface border-r border-white/10 shadow-2xl">
            <div className="flex h-16 items-center justify-between px-5 border-b border-white/10">
              <BrandMark inverted />
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                aria-label="Close navigation menu"
                className="rounded-lg p-2 text-emerald-100/80 hover:bg-white/10 hover:text-white transition-colors"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            {renderNavLinks(() => setMobileMenuOpen(false))}
            <div className="border-t border-white/10 p-3">
              <button
                type="button"
                onClick={handleSignOut}
                className="w-full flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium text-emerald-100/80 hover:bg-red-500/15 hover:text-red-200 transition-colors"
              >
                <LogOut className="h-4 w-4 shrink-0" />
                <span>Sign Out</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Workspace Content Column */}
      <div className="flex-1 flex flex-col lg:pl-64 min-w-0">
        {/* Contextual Sticky Top Bar */}
        <header className="sticky top-0 z-20 h-16 border-b border-border/80 bg-background/85 backdrop-blur-md">
          <div className="flex h-full items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
            <div className="flex items-center gap-3 min-w-0">
              <Button
                type="button"
                variant="ghost"
                size="icon"
                onClick={() => setMobileMenuOpen(true)}
                className="lg:hidden shrink-0"
                aria-label="Open navigation menu"
              >
                <Menu className="h-5 w-5" />
              </Button>
              <div className="flex items-center gap-2 text-sm min-w-0">
                <Link
                  to="/dashboard"
                  className="hidden sm:inline text-muted-foreground hover:text-foreground transition-colors whitespace-nowrap"
                >
                  Workspace
                </Link>
                <span className="hidden sm:inline text-muted-foreground/50" aria-hidden="true">
                  /
                </span>
                <span className="font-display font-semibold text-foreground truncate">
                  {title}
                </span>
              </div>
            </div>

            <div className="flex items-center gap-2.5 shrink-0">
              <Button
                type="button"
                variant="outline"
                size="icon"
                onClick={toggleTheme}
                aria-label={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
                title={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
                className="h-9 w-9 rounded-lg border-border/80 bg-card hover:bg-muted/70 shrink-0"
              >
                {theme === "dark" ? (
                  <Sun className="h-4 w-4 text-amber-400" />
                ) : (
                  <Moon className="h-4 w-4 text-foreground" />
                )}
              </Button>
              <NotificationBell />
              <SaathiAI />
              {actions}
            </div>
          </div>
        </header>

        {/* Animated Main Viewport */}
        <motion.main
          key={location.pathname}
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
          className={
            fullBleed
              ? "flex-1 flex flex-col min-h-0"
              : "flex-1 w-full max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8"
          }
        >
          {!fullBleed && subtitle && (
            <div className="mb-7">
              <h1 className="text-2xl sm:text-3xl font-bold text-foreground">{title}</h1>
              <p className="mt-1.5 text-sm sm:text-base text-muted-foreground max-w-2xl">
                {subtitle}
              </p>
            </div>
          )}
          {children}
        </motion.main>
      </div>
    </div>
  );
};
