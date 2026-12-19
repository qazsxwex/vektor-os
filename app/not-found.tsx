import { Compass } from "lucide-react";
import Link from "next/link";
import { BentoCard } from "@/components/ui/bento-card";

export default function NotFound() {
  return (
    <div className="mx-auto max-w-xl py-16">
      <BentoCard spotlight="default" interactive={false} className="p-8 text-center">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl border border-white/[0.12] bg-[#111114] text-[#F4F4F5]">
          <Compass className="h-5 w-5" />
        </div>
        <p className="mt-4 font-mono text-[11px] uppercase tracking-[0.16em] text-[#8E8E93]">
          ERROR 404 · ROUTE NOT FOUND
        </p>
        <h1 className="mt-1.5 text-xl font-semibold tracking-[-0.02em] text-[#F4F4F5]">
          Coordinate Outside Workspace
        </h1>
        <p className="mx-auto mt-2 max-w-sm text-xs leading-relaxed text-[#8E8E93]">
          The page or record you requested does not exist or has been relocated.
        </p>
        <div className="mt-6 flex flex-wrap items-center justify-center gap-2.5">
          <Link
            href="/"
            className="rounded-xl bg-[#F4F4F5] px-4 py-2 text-xs font-semibold text-[#050505] transition-colors hover:bg-white"
          >
            Return to Overview
          </Link>
          <Link
            href="/workspace"
            className="rounded-xl border border-white/[0.12] bg-[#111114] px-4 py-2 text-xs font-medium text-[#F4F4F5] transition-colors hover:border-white/25"
          >
            Open Workspace
          </Link>
        </div>
      </BentoCard>
    </div>
  );
}
