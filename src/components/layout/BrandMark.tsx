import React from "react";
import { cn } from "@/lib/utils";

interface BrandMarkProps {
  inverted?: boolean;
  className?: string;
}

export const BrandMark: React.FC<BrandMarkProps> = ({ inverted = false, className }) => {
  return (
    <span className={cn("inline-flex items-center gap-2.5 whitespace-nowrap shrink-0", className)}>
      <svg
        width="26"
        height="26"
        viewBox="0 0 28 28"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className="shrink-0"
      >
        <rect
          width="28"
          height="28"
          rx="7"
          fill={inverted ? "#1E7F4B" : "#15663C"}
        />
        <path
          d="M8.5 19.5C8.5 13.8 12.6 9.2 19.5 8.5C18.9 15.1 15.2 19.5 8.5 19.5Z"
          fill="#FFFFFF"
          fillOpacity="0.95"
        />
        <path
          d="M8.5 19.5L15.2 12.8"
          stroke={inverted ? "#1E7F4B" : "#15663C"}
          strokeWidth="1.7"
          strokeLinecap="round"
        />
        <circle cx="19.2" cy="18.8" r="2.1" fill="#E3A42B" />
      </svg>
      <span
        className={cn(
          "font-display text-lg font-bold tracking-tight whitespace-nowrap",
          inverted ? "text-white" : "text-foreground"
        )}
      >
        Farmlytics
      </span>
    </span>
  );
};
