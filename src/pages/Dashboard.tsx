import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { supabase } from "@/integrations/supabase/client";
import { ensureUserProfile } from "@/services/profileService";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import {
  Leaf,
  ShoppingCart,
  ScanLine,
  TrendingUp,
  MessageSquare,
  UserSearch,
  IdCard,
  Mail,
  ArrowRight,
} from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";

import diagnosisImg from "@/assets/images/feature_crop_diagnosis_1795814334262.jpg";
import marketplaceImg from "@/assets/images/feature_harvest_marketplace_1795814334916.jpg";

const DIAGNOSIS_IMG = diagnosisImg;
const MARKETPLACE_IMG = marketplaceImg;

interface Profile {
  role: "farmer" | "user" | "wholesaler";
  full_name: string;
}

interface FeatureItem {
  title: string;
  description: string;
  category: string;
  icon: typeof Leaf;
  image?: string;
  action: () => void;
  featured?: boolean;
}

const Dashboard = () => {
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();
  const { toast } = useToast();

  useEffect(() => {
    fetchProfile();
  }, []);

  const fetchProfile = async () => {
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) throw new Error("Not authenticated");
      const data = await ensureUserProfile(user);
      setProfile(data);
    } catch (error: any) {
      toast({
        variant: "destructive",
        title: "Error loading profile",
        description: error.message,
      });
    } finally {
      setLoading(false);
    }
  };

  const getDashboardContent = (): {
    title: string;
    subtitle: string;
    roleLabel: string;
    features: FeatureItem[];
  } => {
    switch (profile?.role) {
      case "farmer":
        return {
          title: "Farmer Workspace",
          subtitle: "Diagnose crop health, manage produce listings, and monitor market rates.",
          roleLabel: "Farmer Account",
          features: [
            {
              title: "Plant Diagnosis",
              category: "AI Agronomy",
              description: "Upload crop leaf photos for instant disease identification and treatment plans.",
              icon: ScanLine,
              image: DIAGNOSIS_IMG,
              featured: true,
              action: () => navigate("/diagnosis"),
            },
            {
              title: "My Marketplace Listings",
              category: "Direct Trade",
              description: "List harvests, update available quantities, and reach local buyers directly.",
              icon: Leaf,
              image: MARKETPLACE_IMG,
              featured: true,
              action: () => navigate("/marketplace"),
            },
            {
              title: "Farmlytics ID",
              category: "Verification",
              description: "Generate and view your permanent ULPIN-linked digital Farmer ID card.",
              icon: IdCard,
              action: () => navigate("/farmlytics-id"),
            },
            {
              title: "Market Analysis",
              category: "Price Trends",
              description: "Review average category prices and supply trends across active listings.",
              icon: TrendingUp,
              action: () => navigate("/market-analysis"),
            },
            {
              title: "Community Forum",
              category: "Peer Network",
              description: "Share cultivation tips and discuss regional farming updates with peers.",
              icon: MessageSquare,
              action: () => navigate("/community"),
            },
            {
              title: "User Directory",
              category: "Connections",
              description: "Find verified wholesalers and fellow growers across your region.",
              icon: UserSearch,
              action: () => navigate("/directory"),
            },
            {
              title: "Direct Messages",
              category: "Inbox",
              description: "Continue private trade conversations with buyers and wholesalers.",
              icon: Mail,
              action: () => navigate("/messages"),
            },
          ],
        };
      case "wholesaler":
        return {
          title: "Wholesaler Workspace",
          subtitle: "Source bulk harvests from verified farmers and track category supply.",
          roleLabel: "Wholesaler Account",
          features: [
            {
              title: "Browse Marketplace",
              category: "Procurement",
              description: "Explore fresh harvests and bulk quantities listed directly by farmers.",
              icon: ShoppingCart,
              image: MARKETPLACE_IMG,
              featured: true,
              action: () => navigate("/marketplace"),
            },
            {
              title: "Market Analysis",
              category: "Pricing",
              description: "Compare category averages and supply volumes across active listings.",
              icon: TrendingUp,
              action: () => navigate("/market-analysis"),
            },
            {
              title: "Supplier Directory",
              category: "Network",
              description: "Search and message farmers by location, crop types, and business focus.",
              icon: UserSearch,
              action: () => navigate("/directory"),
            },
            {
              title: "Community Forum",
              category: "Discussions",
              description: "Stay close to harvest schedules and regional grower updates.",
              icon: MessageSquare,
              action: () => navigate("/community"),
            },
            {
              title: "Direct Messages",
              category: "Inbox",
              description: "Coordinate bulk orders and delivery schedules with suppliers.",
              icon: Mail,
              action: () => navigate("/messages"),
            },
          ],
        };
      default:
        return {
          title: "Consumer Workspace",
          subtitle: "Discover fresh local produce and connect directly with farmers.",
          roleLabel: "Consumer Account",
          features: [
            {
              title: "Fresh Marketplace",
              category: "Direct Purchase",
              description: "Browse seasonal produce listed directly by verified regional farmers.",
              icon: ShoppingCart,
              image: MARKETPLACE_IMG,
              featured: true,
              action: () => navigate("/marketplace"),
            },
            {
              title: "Plant Diagnosis",
              category: "AI Agronomy",
              description: "Identify plant diseases and get home-garden or crop treatment advice.",
              icon: ScanLine,
              image: DIAGNOSIS_IMG,
              featured: true,
              action: () => navigate("/diagnosis"),
            },
            {
              title: "Community Forum",
              category: "Community",
              description: "Learn from farmers and join seasonal agriculture conversations.",
              icon: MessageSquare,
              action: () => navigate("/community"),
            },
            {
              title: "Find Farmers",
              category: "Directory",
              description: "Discover local growers in your area and message them directly.",
              icon: UserSearch,
              action: () => navigate("/directory"),
            },
            {
              title: "Direct Messages",
              category: "Inbox",
              description: "Message growers directly about produce availability and pickups.",
              icon: Mail,
              action: () => navigate("/messages"),
            },
          ],
        };
    }
  };

  if (loading) {
    return (
      <AppShell title="Dashboard">
        <div className="space-y-6 animate-pulse">
          <div className="h-44 rounded-2xl bg-muted" />
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {[1, 2, 3, 4, 5, 6].map((i) => (
              <div key={i} className="h-48 rounded-xl bg-muted" />
            ))}
          </div>
        </div>
      </AppShell>
    );
  }

  const content = getDashboardContent();
  const featuredItems = content.features.filter((f) => f.featured);
  const secondaryItems = content.features.filter((f) => !f.featured);

  return (
    <AppShell title="Dashboard">
      <div className="space-y-8">
        {/* Evergreen Welcome Banner */}
        <section className="rounded-2xl bg-evergreen-surface text-white p-7 sm:p-9 border border-white/10 overflow-hidden relative">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
            <div className="space-y-2.5 max-w-2xl">
              <p className="text-xs font-medium text-emerald-200/85">
                {content.roleLabel} · {content.title}
              </p>
              <h1 className="text-3xl sm:text-4xl font-bold text-white">
                Namaste, {profile?.full_name || "Farmer"}
              </h1>
              <p className="text-sm sm:text-base text-emerald-100/80 leading-relaxed">
                {content.subtitle}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3 shrink-0">
              <Button
                onClick={() => navigate("/diagnosis")}
                className="btn-lift bg-white text-[#0B1E14] hover:bg-emerald-50 font-semibold whitespace-nowrap"
              >
                <ScanLine className="mr-2 h-4 w-4" />
                Diagnose Plant
              </Button>
              <Button
                variant="outline"
                onClick={() => navigate("/marketplace")}
                className="border-white/25 bg-white/5 text-white hover:bg-white/15 hover:text-white whitespace-nowrap"
              >
                Open Marketplace
              </Button>
            </div>
          </div>
        </section>

        {/* Flagship Visual Modules */}
        {featuredItems.length > 0 && (
          <section className="space-y-4">
            <h2 className="text-lg font-semibold text-foreground">Primary Workflows</h2>
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {featuredItems.map((feature, idx) => {
                const Icon = feature.icon;
                return (
                  <motion.article
                    key={feature.title}
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.28, delay: idx * 0.06, ease: [0.16, 1, 0.3, 1] }}
                    onClick={feature.action}
                    className="group interactive-card overflow-hidden cursor-pointer grid grid-cols-1 sm:grid-cols-12 items-stretch"
                  >
                    <div className="sm:col-span-7 p-6 flex flex-col justify-between gap-5">
                      <div className="space-y-2.5">
                        <div className="flex items-center gap-2 text-xs text-muted-foreground">
                          <Icon className="h-4 w-4 text-primary" />
                          <span>{feature.category}</span>
                        </div>
                        <h3 className="text-xl font-bold text-foreground group-hover:text-primary transition-colors">
                          {feature.title}
                        </h3>
                        <p className="text-sm text-muted-foreground leading-relaxed">
                          {feature.description}
                        </p>
                      </div>
                      <span className="inline-flex items-center text-sm font-semibold text-primary">
                        Open tool
                        <ArrowRight className="ml-1.5 h-4 w-4 transition-transform duration-150 group-hover:translate-x-1" />
                      </span>
                    </div>
                    {feature.image && (
                      <div className="sm:col-span-5 relative min-h-[180px] sm:min-h-full overflow-hidden bg-muted">
                        <img
                          src={feature.image}
                          alt={feature.title}
                          referrerPolicy="no-referrer"
                          className="h-full w-full object-cover image-zoom"
                        />
                      </div>
                    )}
                  </motion.article>
                );
              })}
            </div>
          </section>
        )}

        {/* Secondary Tools Grid */}
        <section className="space-y-4">
          <h2 className="text-lg font-semibold text-foreground">Workspace Modules</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {secondaryItems.map((feature, idx) => {
              const Icon = feature.icon;
              return (
                <motion.button
                  key={feature.title}
                  type="button"
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.25, delay: 0.1 + idx * 0.04, ease: [0.16, 1, 0.3, 1] }}
                  onClick={feature.action}
                  className="group interactive-card p-6 text-left flex flex-col justify-between gap-5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                >
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-medium text-muted-foreground">
                        {feature.category}
                      </span>
                      <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary/[0.08] text-primary transition-colors group-hover:bg-primary group-hover:text-white">
                        <Icon className="h-4 w-4" />
                      </div>
                    </div>
                    <h3 className="text-lg font-bold text-foreground group-hover:text-primary transition-colors">
                      {feature.title}
                    </h3>
                    <p className="text-sm text-muted-foreground leading-relaxed">
                      {feature.description}
                    </p>
                  </div>
                  <span className="inline-flex items-center text-xs font-semibold text-primary">
                    Open module
                    <ArrowRight className="ml-1.5 h-3.5 w-3.5 transition-transform duration-150 group-hover:translate-x-1" />
                  </span>
                </motion.button>
              );
            })}
          </div>
        </section>
      </div>
    </AppShell>
  );
};

export default Dashboard;
