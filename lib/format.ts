import type { WorkItemStatus } from "@/types";

const currencyFormatter = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  maximumFractionDigits: 0,
});

export function formatCurrency(amount: number): string {
  return currencyFormatter.format(Number.isFinite(amount) ? amount : 0);
}

export function formatCompactCurrency(amount: number): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  if (Math.abs(safe) >= 1_000_000) {
    return `$${(safe / 1_000_000).toFixed(1)}M`;
  }
  if (Math.abs(safe) >= 1_000) {
    const k = safe / 1_000;
    return `$${k % 1 === 0 ? k.toFixed(0) : k.toFixed(1)}k`;
  }
  return `$${safe}`;
}

export function formatShortDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "—";
  return date
    .toLocaleDateString("en-US", {
      month: "short",
      day: "2-digit",
    })
    .toUpperCase();
}

export function formatFullDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleDateString("en-US", {
    year: "numeric",
    month: "short",
    day: "2-digit",
  });
}

export function toDateInputValue(iso?: string | null): string {
  if (!iso) {
    const future = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
    return future.toISOString().slice(0, 10);
  }
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) {
    return new Date().toISOString().slice(0, 10);
  }
  return date.toISOString().slice(0, 10);
}

export interface DueCountdownInfo {
  label: string;
  tone: "overdue" | "urgent" | "normal" | "done" | "muted";
}

export function formatDueCountdown(
  dueAt: string,
  status: WorkItemStatus,
  nowMs = Date.now()
): DueCountdownInfo {
  if (status === "completed") {
    return { label: "Completed", tone: "done" };
  }
  if (status === "cancelled") {
    return { label: "Cancelled", tone: "muted" };
  }

  const dueMs = new Date(dueAt).getTime();
  if (!Number.isFinite(dueMs)) {
    return { label: "No date", tone: "muted" };
  }

  const diffMs = dueMs - nowMs;
  const absHours = Math.round(Math.abs(diffMs) / (1000 * 60 * 60));
  const absDays = Math.floor(Math.abs(diffMs) / (1000 * 60 * 60 * 24));

  if (diffMs < 0) {
    if (absHours < 24) {
      return {
        label: `${Math.max(1, absHours)}h overdue`,
        tone: "overdue",
      };
    }
    return {
      label: `${absDays}d overdue`,
      tone: "overdue",
    };
  }

  if (absHours <= 24) {
    return {
      label: absHours <= 1 ? "Due <1h" : `Due in ${absHours}h`,
      tone: "urgent",
    };
  }

  if (absDays <= 3) {
    return {
      label: `In ${absDays}d`,
      tone: "urgent",
    };
  }

  return {
    label: `In ${absDays}d`,
    tone: "normal",
  };
}
