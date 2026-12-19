"use client";

import { Loader2 } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import { SlideOverDrawer } from "@/components/ui/slide-over-drawer";
import { PRIORITY_META, WORK_STATUS_META } from "@/components/ui/status-badge";
import { useToast } from "@/components/ui/toast-provider";
import { toDateInputValue } from "@/lib/format";
import {
  createWorkItemSchema,
  extractFieldErrors,
  updateWorkItemSchema,
} from "@/lib/validators";
import {
  DEFAULT_WORK_CATEGORIES,
  WORK_ITEM_PRIORITIES,
  WORK_ITEM_STATUSES,
  type ClientWithStats,
  type WorkItemPriority,
  type WorkItemStatus,
  type WorkItemWithRelations,
} from "@/types";

interface WorkItemFormDrawerProps {
  open: boolean;
  mode: "create" | "edit";
  initialItem: WorkItemWithRelations | null;
  clients: ClientWithStats[];
  isSeedPreview?: boolean;
  onClose: () => void;
  onSaved: (saved: WorkItemWithRelations, mode: "create" | "edit") => void;
}

export function WorkItemFormDrawer({
  open,
  mode,
  initialItem,
  clients,
  isSeedPreview = false,
  onClose,
  onSaved,
}: WorkItemFormDrawerProps) {
  const { pushToast } = useToast();

  const [code, setCode] = useState("");
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState("Product Launch");
  const [clientId, setClientId] = useState("");
  const [status, setStatus] = useState<WorkItemStatus>("backlog");
  const [priority, setPriority] = useState<WorkItemPriority>("medium");
  const [amount, setAmount] = useState("0");
  const [dueAt, setDueAt] = useState(toDateInputValue(null));

  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!open) return;
    setFieldErrors({});
    setFormError(null);

    if (mode === "edit" && initialItem) {
      setCode(initialItem.code);
      setTitle(initialItem.title);
      setCategory(initialItem.category);
      setClientId(initialItem.client_id ?? "");
      setStatus(initialItem.status);
      setPriority(initialItem.priority);
      setAmount(String(initialItem.amount));
      setDueAt(toDateInputValue(initialItem.due_at));
    } else {
      setCode("");
      setTitle("");
      setCategory("Product Launch");
      setClientId("");
      setStatus("backlog");
      setPriority("medium");
      setAmount("");
      setDueAt(toDateInputValue(null));
    }
  }, [open, mode, initialItem]);

  const clearFieldError = (key: string) => {
    if (fieldErrors[key]) {
      setFieldErrors((prev) => {
        const next = { ...prev };
        delete next[key];
        return next;
      });
    }
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setFieldErrors({});
    setFormError(null);

    const rawPayload =
      mode === "edit"
        ? {
            code,
            title,
            category,
            client_id: clientId || null,
            status,
            priority,
            amount,
            due_at: dueAt,
          }
        : {
            code: code.trim() === "" ? undefined : code,
            title,
            category,
            client_id: clientId || null,
            status,
            priority,
            amount,
            due_at: dueAt,
          };

    const parsed =
      mode === "edit"
        ? updateWorkItemSchema.safeParse(rawPayload)
        : createWorkItemSchema.safeParse(rawPayload);

    if (!parsed.success) {
      const errors = extractFieldErrors(parsed.error);
      setFieldErrors(errors);
      setFormError("Please fix the highlighted fields below.");
      return;
    }

    if (isSeedPreview) {
      pushToast({
        tone: "info",
        title: "Read-Only Preview Mode",
        description:
          "Configure NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY in .env.local to save records.",
      });
      return;
    }

    setSubmitting(true);
    try {
      const endpoint =
        mode === "edit" && initialItem
          ? `/api/work-items/${initialItem.id}`
          : "/api/work-items";
      const method = mode === "edit" ? "PATCH" : "POST";

      const res = await fetch(endpoint, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(parsed.data),
      });
      const json = await res.json();

      if (!res.ok) {
        if (json?.error?.fieldErrors) {
          setFieldErrors(json.error.fieldErrors);
        }
        const message =
          json?.error?.message ?? "Failed to save work item.";
        setFormError(message);
        pushToast({
          tone: "error",
          title: mode === "edit" ? "Update failed" : "Creation failed",
          description: message,
        });
        return;
      }

      const saved = json.data as WorkItemWithRelations;
      pushToast({
        tone: "success",
        title:
          mode === "edit"
            ? `${saved.code} updated`
            : `${saved.code} created`,
        description: saved.title,
      });
      onSaved(saved, mode);
      onClose();
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "Unexpected network error.";
      setFormError(message);
      pushToast({
        tone: "error",
        title: "Network error",
        description: message,
      });
    } finally {
      setSubmitting(false);
    }
  };

  const inputBase =
    "mt-1.5 w-full rounded-xl border bg-[#0C0C0E] px-3.5 py-2.5 text-xs text-[#F4F4F5] placeholder:text-zinc-600 transition-colors focus:outline-none";

  const borderFor = (field: string) =>
    fieldErrors[field]
      ? "border-rose-500/60 focus:border-rose-400"
      : "border-white/[0.1] focus:border-white/30";

  return (
    <SlideOverDrawer
      open={open}
      onClose={onClose}
      eyebrow={
        mode === "edit"
          ? `EDIT WORK ITEM · ${initialItem?.code ?? ""}`
          : "NEW WORK ITEM · RECORD"
      }
      title={mode === "edit" ? "Edit Project / Order" : "Create Work Item"}
      subtitle="Track a project, order, delivery batch, maintenance job, or sprint."
      footer={
        <div className="flex items-center justify-end gap-2.5">
          <button
            type="button"
            disabled={submitting}
            onClick={onClose}
            className="rounded-xl border border-white/[0.1] bg-[#111114] px-4 py-2 text-xs font-medium text-zinc-200 transition-colors hover:border-white/25 disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            type="submit"
            form="work-item-crud-form"
            disabled={submitting}
            className="inline-flex items-center gap-2 rounded-xl bg-[#F4F4F5] px-4 py-2 text-xs font-semibold text-[#050505] transition-colors hover:bg-white disabled:opacity-60"
          >
            {submitting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
            <span>
              {mode === "edit" ? "Save Changes" : "Create Work Item"}
            </span>
          </button>
        </div>
      }
    >
      <form
        id="work-item-crud-form"
        onSubmit={(e) => void handleSubmit(e)}
        noValidate
        className="space-y-4"
      >
        {formError && (
          <div className="rounded-xl border border-rose-500/30 bg-rose-500/[0.08] px-3.5 py-2.5 text-xs text-rose-200">
            {formError}
          </div>
        )}

        {/* Title */}
        <div>
          <label
            htmlFor="wi-title"
            className="block font-mono text-[10px] uppercase tracking-[0.14em] text-[#8E8E93]"
          >
            Title <span className="text-rose-400">*</span>
          </label>
          <input
            id="wi-title"
            type="text"
            placeholder="e.g. Q2 Storefront Launch or Freight Batch #19"
            value={title}
            onChange={(e) => {
              setTitle(e.target.value);
              clearFieldError("title");
            }}
            className={`${inputBase} ${borderFor("title")}`}
          />
          {fieldErrors.title && (
            <p className="mt-1 text-[11px] text-rose-300">
              {fieldErrors.title}
            </p>
          )}
        </div>

        {/* Code + Client */}
        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-12">
          <div className="sm:col-span-5">
            <label
              htmlFor="wi-code"
              className="block font-mono text-[10px] uppercase tracking-[0.14em] text-[#8E8E93]"
            >
              Item Code {mode === "create" && "(Auto if empty)"}
            </label>
            <input
              id="wi-code"
              type="text"
              placeholder="VK-111"
              value={code}
              onChange={(e) => {
                setCode(e.target.value.toUpperCase());
                clearFieldError("code");
              }}
              className={`${inputBase} font-mono uppercase ${borderFor("code")}`}
            />
            {fieldErrors.code && (
              <p className="mt-1 text-[11px] text-rose-300">
                {fieldErrors.code}
              </p>
            )}
          </div>

          <div className="sm:col-span-7">
            <label
              htmlFor="wi-client"
              className="block font-mono text-[10px] uppercase tracking-[0.14em] text-[#8E8E93]"
            >
              Client Account
            </label>
            <select
              id="wi-client"
              value={clientId}
              onChange={(e) => {
                setClientId(e.target.value);
                clearFieldError("client_id");
              }}
              className={`${inputBase} ${borderFor("client_id")}`}
            >
              <option value="">Internal / Unassigned</option>
              {clients.map((cl) => (
                <option key={cl.id} value={cl.id}>
                  {cl.organization} — {cl.name}
                </option>
              ))}
            </select>
            {fieldErrors.client_id && (
              <p className="mt-1 text-[11px] text-rose-300">
                {fieldErrors.client_id}
              </p>
            )}
          </div>
        </div>

        {/* Category + Preset Pills */}
        <div>
          <label
            htmlFor="wi-category"
            className="block font-mono text-[10px] uppercase tracking-[0.14em] text-[#8E8E93]"
          >
            Category <span className="text-rose-400">*</span>
          </label>
          <input
            id="wi-category"
            type="text"
            placeholder="Select below or type custom category..."
            value={category}
            onChange={(e) => {
              setCategory(e.target.value);
              clearFieldError("category");
            }}
            className={`${inputBase} ${borderFor("category")}`}
          />
          {fieldErrors.category && (
            <p className="mt-1 text-[11px] text-rose-300">
              {fieldErrors.category}
            </p>
          )}
          <div className="mt-2 flex flex-wrap gap-1.5">
            {DEFAULT_WORK_CATEGORIES.map((preset) => {
              const active = category === preset;
              return (
                <button
                  key={preset}
                  type="button"
                  onClick={() => {
                    setCategory(preset);
                    clearFieldError("category");
                  }}
                  className={`rounded-lg border px-2 py-1 text-[11px] transition-colors ${
                    active
                      ? "border-white/30 bg-white/[0.1] text-[#F4F4F5]"
                      : "border-white/[0.07] bg-white/[0.02] text-[#8E8E93] hover:border-white/20 hover:text-zinc-200"
                  }`}
                >
                  {preset}
                </button>
              );
            })}
          </div>
        </div>

        {/* Status + Priority */}
        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
          <div>
            <label
              htmlFor="wi-status"
              className="block font-mono text-[10px] uppercase tracking-[0.14em] text-[#8E8E93]"
            >
              Workflow Status
            </label>
            <select
              id="wi-status"
              value={status}
              onChange={(e) => setStatus(e.target.value as WorkItemStatus)}
              className={`${inputBase} ${borderFor("status")}`}
            >
              {WORK_ITEM_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {WORK_STATUS_META[s].label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="wi-priority"
              className="block font-mono text-[10px] uppercase tracking-[0.14em] text-[#8E8E93]"
            >
              Priority Level
            </label>
            <select
              id="wi-priority"
              value={priority}
              onChange={(e) => setPriority(e.target.value as WorkItemPriority)}
              className={`${inputBase} ${borderFor("priority")}`}
            >
              {WORK_ITEM_PRIORITIES.map((p) => (
                <option key={p} value={p}>
                  {PRIORITY_META[p].label}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Budget Amount + Due Date */}
        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
          <div>
            <label
              htmlFor="wi-amount"
              className="block font-mono text-[10px] uppercase tracking-[0.14em] text-[#8E8E93]"
            >
              Budget / Value (USD) <span className="text-rose-400">*</span>
            </label>
            <input
              id="wi-amount"
              type="number"
              step={1}
              placeholder="e.g. 8500"
              value={amount}
              onChange={(e) => {
                setAmount(e.target.value);
                clearFieldError("amount");
              }}
              className={`${inputBase} font-mono ${borderFor("amount")}`}
            />
            {fieldErrors.amount && (
              <p className="mt-1 text-[11px] text-rose-300">
                {fieldErrors.amount}
              </p>
            )}
          </div>

          <div>
            <label
              htmlFor="wi-due"
              className="block font-mono text-[10px] uppercase tracking-[0.14em] text-[#8E8E93]"
            >
              Due Date <span className="text-rose-400">*</span>
            </label>
            <input
              id="wi-due"
              type="date"
              value={dueAt}
              onChange={(e) => {
                setDueAt(e.target.value);
                clearFieldError("due_at");
              }}
              className={`${inputBase} font-mono ${borderFor("due_at")}`}
            />
            {fieldErrors.due_at && (
              <p className="mt-1 text-[11px] text-rose-300">
                {fieldErrors.due_at}
              </p>
            )}
          </div>
        </div>
      </form>
    </SlideOverDrawer>
  );
}
