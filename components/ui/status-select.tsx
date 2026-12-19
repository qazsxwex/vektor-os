"use client";

import { ChevronDown, Loader2 } from "lucide-react";
import { WORK_STATUS_META } from "@/components/ui/status-badge";
import { WORK_ITEM_STATUSES, type WorkItemStatus } from "@/types";

interface StatusSelectProps {
  value: WorkItemStatus;
  onChange: (next: WorkItemStatus) => void;
  disabled?: boolean;
  loading?: boolean;
  compact?: boolean;
  ariaLabel?: string;
}

export function StatusSelect({
  value,
  onChange,
  disabled = false,
  loading = false,
  compact = false,
  ariaLabel = "Change work item status",
}: StatusSelectProps) {
  const meta = WORK_STATUS_META[value];

  return (
    <div className="relative inline-flex items-center">
      <span
        aria-hidden="true"
        className={`pointer-events-none absolute left-2.5 h-1.5 w-1.5 rounded-full ${meta.dotClass} ${meta.glowClass}`}
      />
      <select
        aria-label={ariaLabel}
        value={value}
        disabled={disabled || loading}
        onChange={(e) => onChange(e.target.value as WorkItemStatus)}
        onClick={(e) => e.stopPropagation()}
        className={`no-native-arrow appearance-none rounded-full border transition-colors focus:border-white/30 focus:outline-none disabled:cursor-not-allowed disabled:opacity-60 ${
          compact
            ? "py-1 pl-6 pr-6 text-[11px]"
            : "py-1.5 pl-6 pr-7 text-xs"
        } font-medium ${meta.pillClass} hover:border-white/25 cursor-pointer`}
      >
        {WORK_ITEM_STATUSES.map((statusKey) => (
          <option key={statusKey} value={statusKey}>
            {WORK_STATUS_META[statusKey].label}
          </option>
        ))}
      </select>
      <span
        aria-hidden="true"
        className="pointer-events-none absolute right-2 text-zinc-400"
      >
        {loading ? (
          <Loader2 className="h-3 w-3 animate-spin" />
        ) : (
          <ChevronDown className="h-3 w-3" />
        )}
      </span>
    </div>
  );
}
