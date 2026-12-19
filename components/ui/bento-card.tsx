import type { ReactNode } from "react";

interface BentoCardProps {
  children: ReactNode;
  className?: string;
  spotlight?: "default" | "rose" | "emerald" | "none";
  interactive?: boolean;
}

export function BentoCard({
  children,
  className = "",
  spotlight = "none",
  interactive = true,
}: BentoCardProps) {
  const spotlightClass =
    spotlight === "default"
      ? "bento-spotlight"
      : spotlight === "rose"
        ? "bento-spotlight-rose"
        : spotlight === "emerald"
          ? "bento-spotlight-emerald"
          : "";

  return (
    <div
      className={`relative overflow-hidden rounded-2xl bento-surface ${
        interactive ? "bento-surface-interactive" : ""
      } ${spotlightClass} ${className}`}
    >
      {spotlight !== "none" && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-8 top-0 h-px bg-gradient-to-r from-transparent via-white/20 to-transparent"
        />
      )}
      {children}
    </div>
  );
}
