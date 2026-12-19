import { Building2 } from "lucide-react";
import Link from "next/link";
import { BentoCard } from "@/components/ui/bento-card";

export default function ClientsPlaceholderPage() {
  return (
    <div className="space-y-6">
      <div>
        <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#8E8E93]">
          03 / ACCOUNTS · DIRECTORY
        </span>
        <h1 className="mt-1 text-2xl font-semibold tracking-[-0.03em] text-[#F4F4F5]">
          Clients Directory
        </h1>
      </div>

      <BentoCard spotlight="default" className="p-8 text-center">
        <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-xl border border-white/[0.12] bg-[#111114] text-[#F4F4F5]">
          <Building2 className="h-5 w-5" />
        </div>
        <h2 className="mt-4 text-base font-semibold text-[#F4F4F5]">
          Client Accounts &amp; Portfolio Value
        </h2>
        <p className="mx-auto mt-1 max-w-md text-xs leading-relaxed text-[#8E8E93]">
          Scheduled for Milestone 4 — client organization directory, segment
          badges, active status toggle, rolled-up portfolio value, and Zod CRUD
          drawers.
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
