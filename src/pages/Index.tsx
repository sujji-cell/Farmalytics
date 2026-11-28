import { Link, useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { ArrowRight, ScanLine, ShoppingBag, MessageSquare, TrendingUp, IdCard, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PublicHeader } from "@/components/layout/PublicHeader";
import { BrandMark } from "@/components/layout/BrandMark";

import heroImg from "@/assets/images/hero_indian_agriculture_1795814334201.jpg";
import diagnosisImg from "@/assets/images/feature_crop_diagnosis_1795814334262.jpg";
import marketplaceImg from "@/assets/images/feature_harvest_marketplace_1795814334916.jpg";

const HERO_IMG = heroImg;
const DIAGNOSIS_IMG = diagnosisImg;
const MARKETPLACE_IMG = marketplaceImg;

const Index = () => {
  const navigate = useNavigate();

  return (
    <div className="min-h-screen bg-botanical-canvas text-foreground">
      {/* Cinematic Full-Bleed Hero */}
      <section className="relative min-h-[88vh] flex flex-col justify-center overflow-hidden bg-[#0B1E14]">
        <PublicHeader transparent />

        <img
          src={HERO_IMG}
          alt="Terraced Indian agricultural fields at golden hour sunrise"
          referrerPolicy="no-referrer"
          className="absolute inset-0 h-full w-full object-cover object-center scale-[1.01]"
        />
        <div className="absolute inset-0 bg-hero-scrim" />

        <div className="relative z-10 container mx-auto px-4 sm:px-6 pt-28 pb-20">
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
            className="max-w-3xl space-y-6"
          >
            <p className="text-sm font-medium text-emerald-200/90 tracking-wide">
              Verified Digital Agriculture Network · Direct Farm-to-Market
            </p>
            <h1 className="font-display text-[clamp(2.5rem,5vw,4.35rem)] font-bold leading-[1.06] text-white">
              Smarter crop decisions and direct harvest trade, built for Indian agriculture.
            </h1>
            <p className="text-base sm:text-lg text-emerald-50/85 max-w-2xl leading-relaxed">
              Farmlytics connects growers, wholesalers, and consumers in one transparent ecosystem—combining instant AI crop diagnostics, multilingual agronomy guidance, and direct produce listings.
            </p>

            <div className="flex flex-wrap items-center gap-4 pt-3">
              <Button
                size="lg"
                onClick={() => navigate("/auth")}
                className="btn-lift h-12 px-7 text-base font-semibold bg-primary hover:bg-[#115230] text-white"
              >
                Start Using Farmlytics
                <ArrowRight className="ml-2 h-4 w-4" />
              </Button>
              <Link
                to="/about"
                className="inline-flex h-12 items-center px-4 text-sm font-medium text-white/90 hover:text-white nav-link-glide"
              >
                Explore our mission
              </Link>
            </div>
          </motion.div>
        </div>
      </section>

      {/* Capabilities Asymmetric Bento Grid */}
      <section id="capabilities" className="py-20 sm:py-24">
        <div className="container mx-auto px-4 sm:px-6">
          <div className="max-w-2xl mb-12">
            <p className="text-sm font-medium text-primary mb-2">Core Capabilities</p>
            <h2 className="text-3xl sm:text-4xl font-bold text-foreground">
              Four practical tools designed for daily farm and market operations.
            </h2>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* 01. AI Plant Diagnosis — Wide Feature Card */}
            <motion.article
              initial={{ opacity: 0, y: 14 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.2 }}
              transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
              onClick={() => navigate("/auth")}
              className="group interactive-card lg:col-span-2 overflow-hidden cursor-pointer flex flex-col justify-between"
            >
              <div className="grid grid-cols-1 md:grid-cols-2 h-full items-stretch">
                <div className="p-7 sm:p-8 flex flex-col justify-between gap-6">
                  <div className="space-y-3">
                    <div className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
                      <ScanLine className="h-4 w-4 text-primary" />
                      <span>01. Agronomy Intelligence</span>
                    </div>
                    <h3 className="text-2xl font-bold text-foreground group-hover:text-primary transition-colors">
                      AI Plant Disease Diagnosis
                    </h3>
                    <p className="text-sm sm:text-base text-muted-foreground leading-relaxed">
                      Upload a photo of affected leaves or stems to identify diseases, pests, and nutrient deficiencies with both organic and chemical dosage recommendations.
                    </p>
                  </div>
                  <span className="inline-flex items-center text-sm font-semibold text-primary">
                    Try crop diagnosis
                    <ArrowRight className="ml-1.5 h-4 w-4 transition-transform duration-150 group-hover:translate-x-1" />
                  </span>
                </div>
                <div className="relative min-h-[240px] md:min-h-full overflow-hidden bg-muted">
                  <img
                    src={DIAGNOSIS_IMG}
                    alt="Close-up of healthy dewy crop leaves in sunlit field"
                    referrerPolicy="no-referrer"
                    className="h-full w-full object-cover image-zoom"
                  />
                </div>
              </div>
            </motion.article>

            {/* 02. Saathi AI — Focused Editorial Card */}
            <motion.article
              initial={{ opacity: 0, y: 14 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.2 }}
              transition={{ duration: 0.35, delay: 0.06, ease: [0.16, 1, 0.3, 1] }}
              onClick={() => navigate("/auth")}
              className="group interactive-card p-7 sm:p-8 cursor-pointer flex flex-col justify-between bg-evergreen-surface text-white border-white/10 hover:border-emerald-400/40"
            >
              <div className="space-y-4">
                <div className="flex items-center gap-2 text-xs font-medium text-emerald-200/85">
                  <MessageSquare className="h-4 w-4 text-[#E3A42B]" />
                  <span>02. Voice & Text Guidance</span>
                </div>
                <h3 className="text-2xl font-bold text-white">Saathi AI Assistant</h3>
                <p className="text-sm sm:text-base text-emerald-100/80 leading-relaxed">
                  Ask questions in Hindi, English, or regional languages about seasonal crop care, soil health, and government farmer schemes—by chat or hands-free voice.
                </p>
              </div>
              <div className="pt-6 mt-6 border-t border-white/10 flex items-center justify-between text-sm font-medium text-emerald-200">
                <span>Available 24/7 in workspace</span>
                <ArrowRight className="h-4 w-4 transition-transform duration-150 group-hover:translate-x-1" />
              </div>
            </motion.article>

            {/* 03. Market Price Analytics */}
            <motion.article
              initial={{ opacity: 0, y: 14 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.2 }}
              transition={{ duration: 0.35, delay: 0.1, ease: [0.16, 1, 0.3, 1] }}
              onClick={() => navigate("/auth")}
              className="group interactive-card p-7 sm:p-8 cursor-pointer flex flex-col justify-between"
            >
              <div className="space-y-4">
                <div className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
                  <TrendingUp className="h-4 w-4 text-primary" />
                  <span>03. Price Discovery</span>
                </div>
                <h3 className="text-2xl font-bold text-foreground group-hover:text-primary transition-colors">
                  Market Analysis
                </h3>
                <p className="text-sm sm:text-base text-muted-foreground leading-relaxed">
                  Compare live average category pricing, listing supply volumes, and movement trends before setting your harvest rates or bulk procurement orders.
                </p>
              </div>
              <div className="pt-6 mt-6 border-t border-border flex items-center justify-between text-xs text-muted-foreground tabular-data">
                <span>Real-time listing aggregation</span>
                <ArrowRight className="h-4 w-4 text-primary transition-transform duration-150 group-hover:translate-x-1" />
              </div>
            </motion.article>

            {/* 04. Direct Marketplace — Wide Feature Card */}
            <motion.article
              initial={{ opacity: 0, y: 14 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.2 }}
              transition={{ duration: 0.35, delay: 0.14, ease: [0.16, 1, 0.3, 1] }}
              onClick={() => navigate("/auth")}
              className="group interactive-card lg:col-span-2 overflow-hidden cursor-pointer flex flex-col justify-between"
            >
              <div className="grid grid-cols-1 md:grid-cols-2 h-full items-stretch">
                <div className="relative min-h-[240px] md:min-h-full overflow-hidden bg-muted order-2 md:order-1">
                  <img
                    src={MARKETPLACE_IMG}
                    alt="Freshly harvested produce in wooden crates at a local farmers stand"
                    referrerPolicy="no-referrer"
                    className="h-full w-full object-cover image-zoom"
                  />
                </div>
                <div className="p-7 sm:p-8 flex flex-col justify-between gap-6 order-1 md:order-2">
                  <div className="space-y-3">
                    <div className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
                      <ShoppingBag className="h-4 w-4 text-primary" />
                      <span>04. Direct Trade</span>
                    </div>
                    <h3 className="text-2xl font-bold text-foreground group-hover:text-primary transition-colors">
                      Direct Farm Marketplace
                    </h3>
                    <p className="text-sm sm:text-base text-muted-foreground leading-relaxed">
                      List vegetables, grains, pulses, and organic harvests directly to local consumers and bulk wholesalers with transparent unit pricing and direct messaging.
                    </p>
                  </div>
                  <span className="inline-flex items-center text-sm font-semibold text-primary">
                    Browse marketplace
                    <ArrowRight className="ml-1.5 h-4 w-4 transition-transform duration-150 group-hover:translate-x-1" />
                  </span>
                </div>
              </div>
            </motion.article>
          </div>
        </div>
      </section>

      {/* Ecosystem Roles Section */}
      <section id="ecosystem" className="py-20 border-t border-border/80 bg-card/60">
        <div className="container mx-auto px-4 sm:px-6">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-12">
            <div className="max-w-xl">
              <p className="text-sm font-medium text-primary mb-2">Built for Every Participant</p>
              <h2 className="text-3xl sm:text-4xl font-bold text-foreground">
                One verified network connecting growers, buyers, and communities.
              </h2>
            </div>
            <Button onClick={() => navigate("/auth")} variant="outline" className="self-start md:self-auto whitespace-nowrap">
              Create your account
              <ArrowRight className="ml-2 h-4 w-4" />
            </Button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {[
              {
                index: "01",
                role: "Farmers",
                icon: IdCard,
                summary:
                  "Generate a permanent digital Farmlytics ID tied to your land ULPIN, diagnose crop issues early, and list harvests directly at fair prices.",
              },
              {
                index: "02",
                role: "Wholesalers",
                icon: TrendingUp,
                summary:
                  "Discover verified regional suppliers in the directory, review live category supply trends, and negotiate bulk procurement directly via messaging.",
              },
              {
                index: "03",
                role: "Consumers & Community",
                icon: Users,
                summary:
                  "Purchase fresh local produce directly from growers, exchange seasonal cultivation advice in the forum, and support transparent regional food chains.",
              },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <div key={item.role} className="interactive-card p-7 flex flex-col justify-between gap-5">
                  <div className="space-y-3">
                    <div className="flex items-center justify-between text-xs text-muted-foreground font-mono">
                      <span>{item.index}</span>
                      <Icon className="h-4 w-4 text-primary" />
                    </div>
                    <h3 className="text-xl font-bold text-foreground">{item.role}</h3>
                    <p className="text-sm text-muted-foreground leading-relaxed">{item.summary}</p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Quiet Editorial Footer */}
      <footer className="border-t border-border bg-card py-12">
        <div className="container mx-auto px-4 sm:px-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
          <div className="space-y-2">
            <BrandMark />
            <p className="text-xs text-muted-foreground">
              The Farmer's Stand · Transparent Digital Agriculture Ecosystem
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-6 text-sm text-muted-foreground">
            <a href="#capabilities" className="hover:text-foreground transition-colors">
              Capabilities
            </a>
            <Link to="/about" className="hover:text-foreground transition-colors">
              About Us
            </Link>
            <Link to="/auth" className="hover:text-foreground transition-colors">
              Sign In
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
};

export default Index;
