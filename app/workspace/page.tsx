import { Layers } from "lucide-react";
import Link from "next/link";
import { BentoCard } from "@/components/ui/bento-card";

export default function WorkspacePlaceholderPage() {
  return (
    <div className="space-y-6">
      <div>
        <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#8E8E93]">
          02 / WORKSPACE · PROJECTS &amp; ORDERS
        </span>
        <h1 className="mt-1 text-2xl font-semibold tracking-[-0.03em] text-[#F4F4F5]">
          Workspace
        </h1>
      </div>

      <BentoCard spotlight="default" className="p-8 text-center">
        <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-xl border border-white/[0.12] bg-[#111114] text-[#F4F4F5]">
          <Layers className="h-5 w-5" />
        </div>
        <h2 className="mt-4 text-base font-semibold text-[#F4F4F5]">
          Workspace Table, Kanban &amp; Checklist Inspector
        </h2>
        <p className="mx-auto mt-1 max-w-md text-xs leading-relaxed text-[#8E8E93]">
          Scheduled for Milestone 3 — interactive Data Table &amp; Kanban Board
          views, live search/filtering, slide-over CRUD drawers, and inline
          checklist cost calculation.
        </p>
        <Link
          href="/"
          className="mt-5 inline-flex items-center rounded-xl border border-white/[0.14] bg-[#111114] px-4 py-2 text-xs font-medium text-[#F4F4F5] hover:border-white/25"
        >
          Back to Overview
        </Link>
      </BentoCard>
    </div>
  );
}
