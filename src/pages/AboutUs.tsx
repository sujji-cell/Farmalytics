import React from "react";
import { useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PublicHeader } from "@/components/layout/PublicHeader";
import { BrandMark } from "@/components/layout/BrandMark";

import marketplaceImg from "@/assets/images/feature_harvest_marketplace_1795814334916.jpg";

const MARKETPLACE_IMG = marketplaceImg;

const PILLARS = [
  {
    number: "01.",
    title: "Verified Direct Marketplaces",
    description:
      "We partner with regional agricultural bodies to establish transparent digital marketplaces that let farmers sell directly to consumers and wholesalers without losing margin to intermediaries.",
  },
  {
    number: "02.",
    title: "Permanent Farmlytics Digital ID",
    description:
      "Every registered farmer receives a structured Farmlytics ID linked to their ULPIN land record, simplifying verification for trade, procurement, and institutional programs.",
  },
  {
    number: "03.",
    title: "Accessible AI Agronomy",
    description:
      "Combining instant leaf-photo plant disease diagnosis with multilingual Saathi AI voice and chat guidance ensures actionable agronomic advice is available in the field.",
  },
];

const AboutUs: React.FC = () => {
  const navigate = useNavigate();

  return (
    <div className="min-h-screen bg-botanical-canvas text-foreground flex flex-col">
      <PublicHeader />

      <main className="flex-1 container mx-auto px-4 sm:px-6 py-14 sm:py-20 max-w-5xl space-y-16">
        <motion.section
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
          className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-stretch"
        >
          <div className="lg:col-span-7 flex flex-col justify-center space-y-5">
            <p className="text-sm font-medium text-primary">About The Farmer's Stand</p>
            <h1 className="text-3xl sm:text-5xl font-bold leading-tight text-foreground">
              Building a transparent digital path from farm to table.
            </h1>
            <p className="text-base sm:text-lg text-muted-foreground leading-relaxed">
              We are <span className="font-semibold text-foreground">The Farmer's Stand</span>, the team behind Farmlytics. Our mission is to give growers fair market access, practical crop health diagnostics, and reliable pricing visibility—while bringing consumers fresher produce sourced directly from verified local farms.
            </p>
            <div className="pt-2">
              <Button size="lg" onClick={() => navigate("/auth")} className="btn-lift">
                Join Farmlytics
                <ArrowRight className="ml-2 h-4 w-4" />
              </Button>
            </div>
          </div>

          <div className="lg:col-span-5 group overflow-hidden rounded-2xl border border-border bg-card min-h-[280px]">
            <img
              src={MARKETPLACE_IMG}
              alt="Fresh local Indian produce displayed in wooden farm crates"
              referrerPolicy="no-referrer"
              className="h-full w-full object-cover image-zoom"
            />
          </div>
        </motion.section>

        <section className="space-y-8 pt-6 border-t border-border">
          <div className="max-w-2xl">
            <h2 className="text-2xl sm:text-3xl font-bold text-foreground">
              How our ecosystem supports growers and buyers
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {PILLARS.map((pillar) => (
              <div key={pillar.number} className="interactive-card p-7 space-y-3">
                <p className="font-mono text-sm font-semibold text-primary">{pillar.number}</p>
                <h3 className="text-xl font-bold text-foreground">{pillar.title}</h3>
                <p className="text-sm text-muted-foreground leading-relaxed">{pillar.description}</p>
              </div>
            ))}
          </div>
        </section>
      </main>

      <footer className="border-t border-border bg-card py-10">
        <div className="container mx-auto px-4 sm:px-6 flex flex-col sm:flex-row items-center justify-between gap-4">
          <BrandMark />
          <p className="text-xs text-muted-foreground">
            The Farmer's Stand · Farmlytics Agriculture Ecosystem
          </p>
        </div>
      </footer>
    </div>
  );
};

export default AboutUs;
