import type {
  ClientSegment,
  ClientStatus,
  WorkItemPriority,
  WorkItemStatus,
} from "@/types";

export const WORK_STATUS_META: Record<
  WorkItemStatus,
  {
    label: string;
    dotClass: string;
    glowClass: string;
    textClass: string;
    pillClass: string;
    barColor: string;
  }
> = {
  backlog: {
    label: "Backlog",
    dotClass: "bg-zinc-400",
    glowClass: "",
    textClass: "text-zinc-300",
    pillClass: "bg-white/[0.03] border-white/[0.08] text-zinc-300",
    barColor: "#71717A",
  },
  in_progress: {
    label: "In Progress",
    dotClass: "bg-sky-400",
    glowClass: "shadow-[0_0_8px_rgba(56,189,248,0.65)]",
    textClass: "text-sky-300",
    pillClass: "bg-sky-500/[0.07] border-sky-400/20 text-sky-200",
    barColor: "#38BDF8",
  },
  review: {
    label: "In Review",
    dotClass: "bg-amber-400",
    glowClass: "shadow-[0_0_8px_rgba(245,158,11,0.65)]",
    textClass: "text-amber-300",
    pillClass: "bg-amber-500/[0.07] border-amber-400/20 text-amber-200",
    barColor: "#F59E0B",
  },
  completed: {
    label: "Completed",
    dotClass: "bg-emerald-400",
    glowClass: "shadow-[0_0_8px_rgba(16,185,129,0.65)]",
    textClass: "text-emerald-300",
    pillClass: "bg-emerald-500/[0.07] border-emerald-400/20 text-emerald-200",
    barColor: "#10B981",
  },
  cancelled: {
    label: "Cancelled",
    dotClass: "bg-zinc-600",
    glowClass: "",
    textClass: "text-zinc-500",
    pillClass: "bg-white/[0.02] border-white/[0.06] text-zinc-500",
    barColor: "#3F3F46",
  },
};

export const PRIORITY_META: Record<
  WorkItemPriority,
  {
    label: string;
    dotClass: string;
    badgeClass: string;
  }
> = {
  low: {
    label: "Low",
    dotClass: "bg-zinc-500",
    badgeClass: "text-zinc-400 border-white/[0.07] bg-white/[0.02]",
  },
  medium: {
    label: "Medium",
    dotClass: "bg-zinc-300",
    badgeClass: "text-zinc-200 border-white/[0.1] bg-white/[0.04]",
  },
  high: {
    label: "High",
    dotClass: "bg-rose-400 shadow-[0_0_8px_rgba(244,63,94,0.7)]",
    badgeClass: "text-rose-200 border-rose-500/25 bg-rose-500/[0.08]",
  },
};

export function StatusMicroBadge({ status }: { status: WorkItemStatus }) {
  const meta = WORK_STATUS_META[status];
  return (
    <span
      className={`inline-flex items-center gap-2 rounded-full border px-2.5 py-0.5 text-xs font-medium ${meta.pillClass}`}
    >
      <span
        className={`h-1.5 w-1.5 shrink-0 rounded-full ${meta.dotClass} ${meta.glowClass}`}
      />
      <span>{meta.label}</span>
    </span>
  );
}

export function PriorityMicroBadge({
  priority,
  isOverdue = false,
}: {
  priority: WorkItemPriority;
  isOverdue?: boolean;
}) {
  if (isOverdue) {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full border border-rose-500/30 bg-rose-500/[0.1] px-2.5 py-0.5 text-[11px] font-medium text-rose-200">
        <span className="relative flex h-1.5 w-1.5">
          <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-rose-400 opacity-75" />
          <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-rose-400" />
        </span>
        Overdue
      </span>
    );
  }

  const meta = PRIORITY_META[priority];
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${meta.badgeClass}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${meta.dotClass}`} />
      {meta.label}
    </span>
  );
}

export function ClientStatusBadge({ status }: { status: ClientStatus }) {
  const isActive = status === "active";
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium ${
        isActive
          ? "border-emerald-400/20 bg-emerald-500/[0.08] text-emerald-200"
          : "border-white/[0.08] bg-white/[0.03] text-zinc-400"
      }`}
    >
      <span
        className={`h-1.5 w-1.5 rounded-full ${
          isActive
            ? "bg-emerald-400 shadow-[0_0_8px_rgba(16,185,129,0.65)]"
            : "bg-zinc-500"
        }`}
      />
      {isActive ? "Active" : "Paused"}
    </span>
  );
}

export function SegmentBadge({ segment }: { segment: ClientSegment }) {
  const labels: Record<ClientSegment, string> = {
    starter: "Starter",
    growth: "Growth",
    enterprise: "Enterprise",
  };
  return (
    <span className="inline-flex items-center rounded-md border border-white/[0.08] bg-white/[0.03] px-2 py-0.5 font-mono text-[11px] uppercase tracking-wider text-zinc-300">
      {labels[segment]}
    </span>
  );
}
