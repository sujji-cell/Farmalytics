import React from "react";
import { Link, useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { BrandMark } from "./BrandMark";

interface PublicHeaderProps {
  transparent?: boolean;
}

export const PublicHeader: React.FC<PublicHeaderProps> = ({ transparent = false }) => {
  const navigate = useNavigate();

  return (
    <header
      className={
        transparent
          ? "absolute top-0 inset-x-0 z-30 border-b border-white/10 bg-[#0B1E14]/35 backdrop-blur-md"
          : "sticky top-0 z-30 border-b border-border bg-background/85 backdrop-blur-md"
      }
    >
      <div className="container mx-auto flex h-16 items-center justify-between gap-8 px-4 sm:px-6">
        <Link to="/" className="focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary rounded-md">
          <BrandMark inverted={transparent} />
        </Link>

        <nav
          aria-label="Primary navigation"
          className={`hidden md:flex items-center gap-7 text-sm font-medium ${
            transparent ? "text-white/85" : "text-muted-foreground"
          }`}
        >
          <a
            href="/#capabilities"
            className={`nav-link-glide ${transparent ? "hover:text-white" : "hover:text-foreground"}`}
          >
            Capabilities
          </a>
          <a
            href="/#ecosystem"
            className={`nav-link-glide ${transparent ? "hover:text-white" : "hover:text-foreground"}`}
          >
            Ecosystem
          </a>
          <Link
            to="/about"
            className={`nav-link-glide ${transparent ? "hover:text-white" : "hover:text-foreground"}`}
          >
            About
          </Link>
          <Link
            to="/auth"
            className={`nav-link-glide ${transparent ? "hover:text-white" : "hover:text-foreground"}`}
          >
            Sign In
          </Link>
        </nav>

        <div className="shrink-0">
          <Button
            onClick={() => navigate("/auth")}
            className="btn-lift whitespace-nowrap shrink-0 px-5"
          >
            Get Started
          </Button>
        </div>
      </div>
    </header>
  );
};
