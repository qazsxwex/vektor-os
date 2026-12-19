"use client";

import {
  ArrowUpRight,
  Building2,
  Calendar,
  Check,
  CheckSquare,
  Loader2,
  Pencil,
  Plus,
  RefreshCw,
  Trash2,
} from "lucide-react";
import Link from "next/link";
import { useState, type FormEvent } from "react";
import { BentoCard } from "@/components/ui/bento-card";
import { SlideOverDrawer } from "@/components/ui/slide-over-drawer";
import {
  PriorityMicroBadge,
  SegmentBadge,
  WORK_STATUS_META,
} from "@/components/ui/status-badge";
import { StatusSelect } from "@/components/ui/status-select";
import { useToast } from "@/components/ui/toast-provider";
import {
  formatCurrency,
  formatDueCountdown,
  formatFullDate,
} from "@/lib/format";
import {
  createChecklistItemSchema,
  extractFieldErrors,
} from "@/lib/validators";
import { enrichWorkItem } from "@/lib/work-item-utils";
import type {
  ChecklistItem,
  WorkItemStatus,
  WorkItemWithRelations,
} from "@/types";

interface WorkItemInspectorContentProps {
  item: WorkItemWithRelations;
  isSeedPreview?: boolean;
  standalone?: boolean;
  onItemUpdated: (updated: WorkItemWithRelations) => void;
  onRequestEdit?: (item: WorkItemWithRelations) => void;
  onRequestDelete?: (item: WorkItemWithRelations) => void;
}

export function WorkItemInspectorContent({
  item,
  isSeedPreview = false,
  standalone = false,
  onItemUpdated,
  onRequestEdit,
  onRequestDelete,
}: WorkItemInspectorContentProps) {
  const { pushToast } = useToast();

  const [title, setTitle] = useState("");
  const [qty, setQty] = useState("1");
  const [unitPrice, setUnitPrice] = useState("0");
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [autoSyncAmount, setAutoSyncAmount] = useState(true);

  const [addingTask, setAddingTask] = useState(false);
  const [busyTaskId, setBusyTaskId] = useState<string | null>(null);
  const [updatingStatus, setUpdatingStatus] = useState(false);
  const [syncingBudget, setSyncingBudget] = useState(false);

  const dueInfo = formatDueCountdown(item.due_at, item.status);
  const hasPricedChecklist = item.checklist_calculated_amount > 0;
  const budgetDiffers =
    hasPricedChecklist && item.checklist_calculated_amount !== item.amount;

  const rebuildItem = (
    nextChecklist: ChecklistItem[],
    overrideFields?: Partial<WorkItemWithRelations>
  ): WorkItemWithRelations => {
    return enrichWorkItem({
      ...item,
      ...overrideFields,
      client: item.client,
      checklist_items: nextChecklist,
    });
  };

  const guardPreview = (): boolean => {
    if (!isSeedPreview) return false;
    pushToast({
      tone: "info",
      title: "Read-Only Preview Mode",
      description:
        "Configure Supabase keys in .env.local to save checklist and status changes.",
    });
    return true;
  };

  const handleStatusChange = async (nextStatus: WorkItemStatus) => {
    if (guardPreview()) return;
    setUpdatingStatus(true);
    try {
      const res = await fetch(`/api/work-items/${item.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: nextStatus }),
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json?.error?.message ?? "Failed to update status.");
      }
      onItemUpdated(json.data as WorkItemWithRelations);
      pushToast({
        tone: "success",
        title: `${item.code} updated`,
        description: `Status changed to ${WORK_STATUS_META[nextStatus].label}.`,
      });
    } catch (err) {
      pushToast({
        tone: "error",
        title: "Could not update status",
        description: err instanceof Error ? err.message : "Network error.",
      });
    } finally {
      setUpdatingStatus(false);
    }
  };

  const handleManualSyncBudget = async () => {
    if (guardPreview()) return;
    setSyncingBudget(true);
    try {
      const res = await fetch(`/api/work-items/${item.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ amount: item.checklist_calculated_amount }),
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json?.error?.message ?? "Could not sync budget.");
      }
      onItemUpdated(json.data as WorkItemWithRelations);
      pushToast({
        tone: "success",
        title: "Budget synchronized",
        description: `${item.code} amount updated to ${formatCurrency(
          item.checklist_calculated_amount
        )}.`,
      });
    } catch (err) {
      pushToast({
        tone: "error",
        title: "Budget sync failed",
        description: err instanceof Error ? err.message : "Network error.",
      });
    } finally {
      setSyncingBudget(false);
    }
  };

  const handleToggleChecklist = async (task: ChecklistItem) => {
    if (guardPreview()) return;
    setBusyTaskId(task.id);
    try {
      const res = await fetch(`/api/checklist-items/${task.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ is_done: !task.is_done }),
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json?.error?.message ?? "Could not update task.");
      }
      const updatedTask = json.data as ChecklistItem;
      const nextList = item.checklist_items.map((t) =>
        t.id === updatedTask.id ? updatedTask : t
      );
      onItemUpdated(rebuildItem(nextList));
    } catch (err) {
      pushToast({
        tone: "error",
        title: "Checklist update failed",
        description: err instanceof Error ? err.message : "Network error.",
      });
    } finally {
      setBusyTaskId(null);
    }
  };

  const handleDeleteChecklist = async (task: ChecklistItem) => {
    if (guardPreview()) return;
    setBusyTaskId(task.id);
    try {
      const remainingSum = item.checklist_items
        .filter((t) => t.id !== task.id)
        .reduce((sum, t) => sum + t.qty * t.unit_price, 0);
      const shouldSync =
        autoSyncAmount && (remainingSum > 0 || task.unit_price > 0);

      const res = await fetch(
        `/api/checklist-items/${task.id}?sync_amount=${shouldSync}`,
        { method: "DELETE" }
      );
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json?.error?.message ?? "Could not delete task.");
      }

      const nextList = item.checklist_items.filter((t) => t.id !== task.id);
      const syncedAmount =
        typeof json.synced_work_item_amount === "number"
          ? json.synced_work_item_amount
          : item.amount;

      onItemUpdated(rebuildItem(nextList, { amount: syncedAmount }));
      pushToast({
        tone: "success",
        title: "Task removed",
        description: `"${task.title}" removed from ${item.code}.`,
      });
    } catch (err) {
      pushToast({
        tone: "error",
        title: "Could not delete task",
        description: err instanceof Error ? err.message : "Network error.",
      });
    } finally {
      setBusyTaskId(null);
    }
  };

  const handleAddChecklist = async (event: FormEvent) => {
    event.preventDefault();
    setFieldErrors({});

    const parsedPrice = Number(unitPrice.trim() === "" ? "NaN" : unitPrice);
    const shouldSync =
      autoSyncAmount &&
      ((Number.isFinite(parsedPrice) && parsedPrice > 0) ||
        item.checklist_calculated_amount > 0);

    const candidate = {
      work_item_id: item.id,
      title,
      qty,
      unit_price: unitPrice,
      is_done: false,
      sync_amount: shouldSync,
    };

    const validated = createChecklistItemSchema.safeParse(candidate);
    if (!validated.success) {
      setFieldErrors(extractFieldErrors(validated.error));
      return;
    }

    if (guardPreview()) return;

    setAddingTask(true);
    try {
      const res = await fetch("/api/checklist-items", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(validated.data),
      });
      const json = await res.json();

      if (!res.ok) {
        if (json?.error?.fieldErrors) {
          setFieldErrors(json.error.fieldErrors);
        }
        throw new Error(json?.error?.message ?? "Failed to add task.");
      }

      const created = json.data as ChecklistItem;
      const nextList = [...item.checklist_items, created];
      const syncedAmount =
        typeof json.synced_work_item_amount === "number"
          ? json.synced_work_item_amount
          : item.amount;

      onItemUpdated(rebuildItem(nextList, { amount: syncedAmount }));
      setTitle("");
      setQty("1");
      setUnitPrice("0");
      pushToast({
        tone: "success",
        title: "Checklist item added",
        description: shouldSync
          ? `Added to ${item.code} and synced total budget.`
          : `Added to ${item.code}.`,
      });
    } catch (err) {
      pushToast({
        tone: "error",
        title: "Could not add checklist item",
        description: err instanceof Error ? err.message : "Network error.",
      });
    } finally {
      setAddingTask(false);
    }
  };

  const filledSegments = Math.round((item.checklist_completion_pct / 100) * 16);

  return (
    <div className="space-y-5">
      {/* Top Status, Badges & Quick Controls */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-2">
          <span className="rounded-md border border-white/[0.12] bg-[#111114] px-2.5 py-1 font-mono text-xs font-semibold text-[#F4F4F5]">
            {item.code}
          </span>
          <span className="rounded-md border border-white/[0.08] bg-white/[0.03] px-2.5 py-1 text-xs text-zinc-300">
            {item.category}
          </span>
          <PriorityMicroBadge
            priority={item.priority}
            isOverdue={item.is_overdue}
          />
        </div>

        <div className="flex items-center gap-2">
          <StatusSelect
            value={item.status}
            loading={updatingStatus}
            onChange={(next) => void handleStatusChange(next)}
            ariaLabel={`Change status for ${item.code}`}
          />
          {!standalone && (
            <Link
              href={`/workspace/${item.id}`}
              title="Open dedicated inspector page"
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-white/[0.1] bg-[#111114] text-zinc-300 transition-colors hover:border-white/25 hover:text-white"
            >
              <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
          )}
        </div>
      </div>

      {/* Linked Client & Due Countdown Grid */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <BentoCard interactive={false} className="p-3.5">
          <div className="flex items-center gap-2 text-[10px] font-mono uppercase tracking-[0.14em] text-[#8E8E93]">
            <Building2 className="h-3.5 w-3.5" />
            <span>LINKED CLIENT</span>
          </div>
          {item.client ? (
            <div className="mt-2">
              <div className="flex items-center justify-between gap-2">
                <p className="truncate text-xs font-semibold text-[#F4F4F5]">
                  {item.client.organization}
                </p>
                <SegmentBadge segment={item.client.segment} />
              </div>
              <p className="mt-0.5 truncate text-xs text-[#8E8E93]">
                {item.client.name}
              </p>
            </div>
          ) : (
            <p className="mt-2 text-xs text-[#8E8E93]">
              Internal / Unassigned Work Item
            </p>
          )}
        </BentoCard>

        <BentoCard
          interactive={false}
          spotlight={item.is_overdue ? "rose" : "none"}
          className="p-3.5"
        >
          <div className="flex items-center gap-2 text-[10px] font-mono uppercase tracking-[0.14em] text-[#8E8E93]">
            <Calendar className="h-3.5 w-3.5" />
            <span>DEADLINE &amp; COUNTDOWN</span>
          </div>
          <div className="mt-2 flex items-baseline justify-between gap-2">
            <p
              className={`font-mono text-xs font-semibold ${
                dueInfo.tone === "overdue"
                  ? "text-rose-300"
                  : dueInfo.tone === "urgent"
                    ? "text-amber-300"
                    : dueInfo.tone === "done"
                      ? "text-emerald-300"
                      : "text-[#F4F4F5]"
              }`}
            >
              {dueInfo.label}
            </p>
            <span className="font-mono text-[11px] text-[#8E8E93]">
              {formatFullDate(item.due_at)}
            </span>
          </div>
        </BentoCard>
      </div>

      {/* Calculated Progress Bar & Financial Reconciliation */}
      <BentoCard spotlight="default" interactive={false} className="p-4 space-y-4">
        {/* Progress Header */}
        <div>
          <div className="flex items-center justify-between">
            <span className="font-mono text-[10px] uppercase tracking-[0.15em] text-[#8E8E93]">
              EXECUTION PROGRESS
            </span>
            <span className="font-mono text-xs font-semibold text-[#F4F4F5]">
              {item.checklist_done_count}/{item.checklist_total_count} tasks ·{" "}
              {item.checklist_completion_pct}%
            </span>
          </div>
          <div
            aria-hidden="true"
            className="mt-2.5 grid grid-cols-16 gap-1"
          >
            {Array.from({ length: 16 }).map((_, idx) => (
              <span
                key={idx}
                className={`h-2 rounded-[2px] transition-colors ${
                  idx < filledSegments
                    ? item.status === "completed"
                      ? "bg-emerald-400"
                      : "bg-[#F4F4F5]"
                    : "bg-white/[0.08]"
                }`}
              />
            ))}
          </div>
        </div>

        {/* Budget vs Auto-Summed Checklist Cost */}
        <div className="grid grid-cols-2 gap-3 border-t border-white/[0.08] pt-3.5">
          <div>
            <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#8E8E93]">
              WORK ITEM BUDGET
            </p>
            <p className="mt-1 font-mono text-lg font-semibold text-[#F4F4F5] tabular-nums">
              {formatCurrency(item.amount)}
            </p>
          </div>
          <div className="text-right">
            <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#8E8E93]">
              CHECKLIST AUTO-SUM
            </p>
            <p className="mt-1 font-mono text-lg font-semibold text-zinc-200 tabular-nums">
              {formatCurrency(item.checklist_calculated_amount)}
            </p>
          </div>
        </div>

        {/* Auto-sync toggle + manual sync button */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/[0.08] pt-3">
          <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-[#8E8E93] select-none">
            <input
              type="checkbox"
              checked={autoSyncAmount}
              onChange={(e) => setAutoSyncAmount(e.target.checked)}
              className="h-3.5 w-3.5 rounded border-white/20 bg-[#111114] accent-white"
            />
            <span>Auto-sync budget when priced tasks change</span>
          </label>

          {budgetDiffers && (
            <button
              type="button"
              disabled={syncingBudget}
              onClick={() => void handleManualSyncBudget()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/[0.14] bg-[#111114] px-2.5 py-1 font-mono text-[11px] font-medium text-[#F4F4F5] transition-colors hover:border-white/30 disabled:opacity-60"
            >
              <RefreshCw
                className={`h-3 w-3 ${syncingBudget ? "animate-spin" : ""}`}
              />
              Sync to {formatCurrency(item.checklist_calculated_amount)}
            </button>
          )}
        </div>
      </BentoCard>

      {/* Checklist Items Section */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <CheckSquare className="h-4 w-4 text-zinc-400" />
            <h3 className="text-xs font-semibold uppercase tracking-[0.12em] text-[#F4F4F5]">
              Deliverable Checklist &amp; Line Items
            </h3>
          </div>
          <span className="font-mono text-[11px] text-[#8E8E93]">
            {item.checklist_total_count}{" "}
            {item.checklist_total_count === 1 ? "line" : "lines"}
          </span>
        </div>

        {item.checklist_items.length === 0 ? (
          <div className="rounded-xl border border-dashed border-white/[0.1] bg-[#0C0C0E]/60 px-4 py-7 text-center">
            <p className="text-xs font-medium text-zinc-300">
              No checklist tasks added yet
            </p>
            <p className="mt-1 text-[11px] text-[#8E8E93]">
              Add tasks or billable line items below to track execution progress
              and auto-calculate cost.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-white/[0.06] overflow-hidden rounded-xl border border-white/[0.08] bg-[#0C0C0E]">
            {item.checklist_items.map((task) => {
              const lineTotal = task.qty * task.unit_price;
              const isBusy = busyTaskId === task.id;
              return (
                <div
                  key={task.id}
                  className="flex items-center justify-between gap-3 px-3.5 py-3 transition-colors hover:bg-white/[0.02]"
                >
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => void handleToggleChecklist(task)}
                    className="flex min-w-0 flex-1 items-start gap-3 text-left"
                  >
                    <span
                      className={`mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded border transition-colors ${
                        task.is_done
                          ? "border-emerald-400 bg-emerald-400 text-[#050505]"
                          : "border-white/25 bg-[#111114] hover:border-white/45"
                      }`}
                    >
                      {isBusy ? (
                        <Loader2 className="h-2.5 w-2.5 animate-spin text-zinc-300" />
                      ) : task.is_done ? (
                        <Check className="h-3 w-3 stroke-[3]" />
                      ) : null}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p
                        className={`text-xs font-medium leading-snug ${
                          task.is_done
                            ? "text-[#8E8E93] line-through"
                            : "text-[#F4F4F5]"
                        }`}
                      >
                        {task.title}
                      </p>
                      <p className="mt-0.5 font-mono text-[11px] text-[#8E8E93]">
                        {task.unit_price > 0
                          ? `${task.qty} × ${formatCurrency(task.unit_price)}`
                          : `Qty ${task.qty} · Non-billable task`}
                      </p>
                    </div>
                  </button>

                  <div className="flex shrink-0 items-center gap-2.5">
                    {lineTotal > 0 && (
                      <span
                        className={`font-mono text-xs font-medium tabular-nums ${
                          task.is_done ? "text-[#8E8E93]" : "text-[#F4F4F5]"
                        }`}
                      >
                        {formatCurrency(lineTotal)}
                      </span>
                    )}
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => void handleDeleteChecklist(task)}
                      aria-label={`Delete checklist item ${task.title}`}
                      className="rounded-lg p-1.5 text-zinc-500 transition-colors hover:bg-rose-500/10 hover:text-rose-300 disabled:opacity-50"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Inline Add Checklist Item Form */}
        <form
          onSubmit={(e) => void handleAddChecklist(e)}
          noValidate
          className="rounded-xl border border-white/[0.09] bg-[#0C0C0E] p-3.5 space-y-3"
        >
          <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#8E8E93]">
            ADD CHECKLIST LINE ITEM
          </p>

          <div>
            <label
              htmlFor="checklist-title-input"
              className="sr-only"
            >
              Task title
            </label>
            <input
              id="checklist-title-input"
              type="text"
              placeholder="Task or billable deliverable title..."
              value={title}
              onChange={(e) => {
                setTitle(e.target.value);
                if (fieldErrors.title) {
                  setFieldErrors((prev) => ({ ...prev, title: "" }));
                }
              }}
              className="w-full rounded-lg border border-white/[0.1] bg-[#08080A] px-3 py-2 text-xs text-[#F4F4F5] placeholder:text-zinc-600 focus:border-white/30 focus:outline-none"
            />
            {fieldErrors.title && (
              <p className="mt-1 text-[11px] text-rose-300">
                {fieldErrors.title}
              </p>
            )}
          </div>

          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-12">
            <div className="sm:col-span-4">
              <label
                htmlFor="checklist-qty-input"
                className="block font-mono text-[10px] uppercase tracking-wider text-[#8E8E93]"
              >
                Qty
              </label>
              <input
                id="checklist-qty-input"
                type="number"
                min={1}
                step={1}
                value={qty}
                onChange={(e) => {
                  setQty(e.target.value);
                  if (fieldErrors.qty) {
                    setFieldErrors((prev) => ({ ...prev, qty: "" }));
                  }
                }}
                className="mt-1 w-full rounded-lg border border-white/[0.1] bg-[#08080A] px-2.5 py-1.5 font-mono text-xs text-[#F4F4F5] focus:border-white/30 focus:outline-none"
              />
              {fieldErrors.qty && (
                <p className="mt-1 text-[11px] text-rose-300">
                  {fieldErrors.qty}
                </p>
              )}
            </div>

            <div className="sm:col-span-5">
              <label
                htmlFor="checklist-price-input"
                className="block font-mono text-[10px] uppercase tracking-wider text-[#8E8E93]"
              >
                Unit Price ($)
              </label>
              <input
                id="checklist-price-input"
                type="number"
                min={0}
                step={1}
                value={unitPrice}
                onChange={(e) => {
                  setUnitPrice(e.target.value);
                  if (fieldErrors.unit_price) {
                    setFieldErrors((prev) => ({ ...prev, unit_price: "" }));
                  }
                }}
                className="mt-1 w-full rounded-lg border border-white/[0.1] bg-[#08080A] px-2.5 py-1.5 font-mono text-xs text-[#F4F4F5] focus:border-white/30 focus:outline-none"
              />
              {fieldErrors.unit_price && (
                <p className="mt-1 text-[11px] text-rose-300">
                  {fieldErrors.unit_price}
                </p>
              )}
            </div>

            <div className="col-span-2 flex items-end sm:col-span-3">
              <button
                type="submit"
                disabled={addingTask}
                className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-[#F4F4F5] px-3 py-1.5 text-xs font-semibold text-[#050505] transition-colors hover:bg-white disabled:opacity-60"
              >
                {addingTask ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Plus className="h-3.5 w-3.5 stroke-[2.5]" />
                )}
                <span>Add</span>
              </button>
            </div>
          </div>
        </form>
      </div>

      {/* Optional Edit / Delete action strip when inside drawer */}
      {(onRequestEdit || onRequestDelete) && (
        <div className="flex items-center justify-between gap-3 border-t border-white/[0.08] pt-4">
          {onRequestDelete ? (
            <button
              type="button"
              onClick={() => onRequestDelete(item)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-rose-500/25 bg-rose-500/[0.07] px-3 py-2 text-xs font-medium text-rose-200 transition-colors hover:border-rose-500/45 hover:bg-rose-500/15"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Delete Work Item
            </button>
          ) : (
            <span />
          )}

          {onRequestEdit && (
            <button
              type="button"
              onClick={() => onRequestEdit(item)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-white/[0.14] bg-[#111114] px-3.5 py-2 text-xs font-medium text-[#F4F4F5] transition-colors hover:border-white/30"
            >
              <Pencil className="h-3.5 w-3.5" />
              Edit Details
            </button>
          )}
        </div>
      )}
    </div>
  );
}

interface WorkItemInspectorDrawerProps {
  item: WorkItemWithRelations | null;
  isSeedPreview?: boolean;
  onClose: () => void;
  onItemUpdated: (updated: WorkItemWithRelations) => void;
  onRequestEdit: (item: WorkItemWithRelations) => void;
  onRequestDelete: (item: WorkItemWithRelations) => void;
}

export function WorkItemInspectorDrawer({
  item,
  isSeedPreview = false,
  onClose,
  onItemUpdated,
  onRequestEdit,
  onRequestDelete,
}: WorkItemInspectorDrawerProps) {
  return (
    <SlideOverDrawer
      open={item !== null}
      onClose={onClose}
      eyebrow={item ? `ITEM INSPECTOR · ${item.code}` : "ITEM INSPECTOR"}
      title={item?.title ?? ""}
      subtitle={
        item?.client
          ? `${item.client.organization} · ${item.category}`
          : item?.category
      }
      widthClass="sm:max-w-xl"
    >
      {item && (
        <WorkItemInspectorContent
          key={item.id}
          item={item}
          isSeedPreview={isSeedPreview}
          onItemUpdated={onItemUpdated}
          onRequestEdit={onRequestEdit}
          onRequestDelete={onRequestDelete}
        />
      )}
    </SlideOverDrawer>
  );
}
