"use client";

import { AlertTriangle, RefreshCw } from "lucide-react";
import { useEffect } from "react";
import { BentoCard } from "@/components/ui/bento-card";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("Vektor OS boundary caught error:", error);
  }, [error]);

  return (
    <div className="mx-auto max-w-xl py-16">
      <BentoCard spotlight="rose" interactive={false} className="p-8 text-center">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl border border-rose-500/30 bg-rose-500/10 text-rose-300">
          <AlertTriangle className="h-5 w-5" />
        </div>
        <p className="mt-4 font-mono text-[11px] uppercase tracking-[0.16em] text-rose-300">
          RUNTIME EXCEPTION
        </p>
        <h1 className="mt-1.5 text-xl font-semibold tracking-[-0.02em] text-[#F4F4F5]">
          Unexpected Interface Error
        </h1>
        <p className="mx-auto mt-2 max-w-md text-xs leading-relaxed text-[#8E8E93]">
          {error.message ||
            "An unexpected issue occurred while rendering this workspace view."}
        </p>
        <button
          type="button"
          onClick={reset}
          className="mt-6 inline-flex items-center gap-2 rounded-xl bg-[#F4F4F5] px-4 py-2 text-xs font-semibold text-[#050505] transition-colors hover:bg-white"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          Reload View
        </button>
      </BentoCard>
    </div>
  );
}
