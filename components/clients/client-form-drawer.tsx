"use client";

import { Loader2 } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import { SlideOverDrawer } from "@/components/ui/slide-over-drawer";
import { useToast } from "@/components/ui/toast-provider";
import {
  createClientSchema,
  extractFieldErrors,
  updateClientSchema,
} from "@/lib/validators";
import {
  CLIENT_SEGMENTS,
  CLIENT_STATUSES,
  type ClientSegment,
  type ClientStatus,
  type ClientWithStats,
} from "@/types";

interface ClientFormDrawerProps {
  open: boolean;
  mode: "create" | "edit";
  initialClient: ClientWithStats | null;
  isSeedPreview?: boolean;
  onClose: () => void;
  onSaved: (saved: ClientWithStats, mode: "create" | "edit") => void;
}

const SEGMENT_DESCRIPTIONS: Record<
  ClientSegment,
  { title: string; subtitle: string }
> = {
  starter: { title: "Starter", subtitle: "Freelance / SMB" },
  growth: { title: "Growth", subtitle: "Scaling team" },
  enterprise: { title: "Enterprise", subtitle: "Multi-workstream" },
};

export function ClientFormDrawer({
  open,
  mode,
  initialClient,
  isSeedPreview = false,
  onClose,
  onSaved,
}: ClientFormDrawerProps) {
  const { pushToast } = useToast();

  const [organization, setOrganization] = useState("");
  const [name, setName] = useState("");
  const [contactLabel, setContactLabel] = useState("");
  const [segment, setSegment] = useState<ClientSegment>("growth");
  const [status, setStatus] = useState<ClientStatus>("active");

  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!open) return;
    setFieldErrors({});
    setFormError(null);

    if (mode === "edit" && initialClient) {
      setOrganization(initialClient.organization);
      setName(initialClient.name);
      setContactLabel(initialClient.contact_label);
      setSegment(initialClient.segment);
      setStatus(initialClient.status);
    } else {
      setOrganization("");
      setName("");
      setContactLabel("");
      setSegment("growth");
      setStatus("active");
    }
  }, [open, mode, initialClient]);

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

    const rawPayload = {
      organization,
      name,
      contact_label: contactLabel,
      segment,
      status,
    };

    const parsed =
      mode === "edit"
        ? updateClientSchema.safeParse(rawPayload)
        : createClientSchema.safeParse(rawPayload);

    if (!parsed.success) {
      setFieldErrors(extractFieldErrors(parsed.error));
      setFormError("Please fix the highlighted client fields below.");
      return;
    }

    if (isSeedPreview) {
      pushToast({
        tone: "info",
        title: "Read-Only Preview Mode",
        description:
          "Configure Supabase credentials in .env.local to save client records.",
      });
      return;
    }

    setSubmitting(true);
    try {
      const endpoint =
        mode === "edit" && initialClient
          ? `/api/clients/${initialClient.id}`
          : "/api/clients";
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
          json?.error?.message ?? "Failed to save client record.";
        setFormError(message);
        pushToast({
          tone: "error",
          title: mode === "edit" ? "Update failed" : "Creation failed",
          description: message,
        });
        return;
      }

      const saved = json.data as ClientWithStats;
      pushToast({
        tone: "success",
        title:
          mode === "edit" ? "Client account updated" : "Client account added",
        description: `${saved.organization} (${saved.name})`,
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
        mode === "edit" ? "EDIT ACCOUNT · CLIENT" : "NEW ACCOUNT · CLIENT"
      }
      title={mode === "edit" ? "Edit Client Account" : "Add Client Account"}
      subtitle="Link organizations and primary contacts to projects, batches, and orders."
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
            form="client-crud-form"
            disabled={submitting}
            className="inline-flex items-center gap-2 rounded-xl bg-[#F4F4F5] px-4 py-2 text-xs font-semibold text-[#050505] transition-colors hover:bg-white disabled:opacity-60"
          >
            {submitting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
            <span>{mode === "edit" ? "Save Client" : "Create Client"}</span>
          </button>
        </div>
      }
    >
      <form
        id="client-crud-form"
        onSubmit={(e) => void handleSubmit(e)}
        noValidate
        className="space-y-4"
      >
        {formError && (
          <div className="rounded-xl border border-rose-500/30 bg-rose-500/[0.08] px-3.5 py-2.5 text-xs text-rose-200">
            {formError}
          </div>
        )}

        {/* Organization */}
        <div>
          <label
            htmlFor="client-org"
            className="block font-mono text-[10px] uppercase tracking-[0.14em] text-[#8E8E93]"
          >
            Organization Name <span className="text-rose-400">*</span>
          </label>
          <input
            id="client-org"
            type="text"
            placeholder="e.g. Northstar Studio"
            value={organization}
            onChange={(e) => {
              setOrganization(e.target.value);
              clearFieldError("organization");
            }}
            className={`${inputBase} ${borderFor("organization")}`}
          />
          {fieldErrors.organization && (
            <p className="mt-1 text-[11px] text-rose-300">
              {fieldErrors.organization}
            </p>
          )}
        </div>

        {/* Contact Name */}
        <div>
          <label
            htmlFor="client-name"
            className="block font-mono text-[10px] uppercase tracking-[0.14em] text-[#8E8E93]"
          >
            Primary Contact Name <span className="text-rose-400">*</span>
          </label>
          <input
            id="client-name"
            type="text"
            placeholder="e.g. Elena Vance"
            value={name}
            onChange={(e) => {
              setName(e.target.value);
              clearFieldError("name");
            }}
            className={`${inputBase} ${borderFor("name")}`}
          />
          {fieldErrors.name && (
            <p className="mt-1 text-[11px] text-rose-300">{fieldErrors.name}</p>
          )}
        </div>

        {/* Contact Label */}
        <div>
          <label
            htmlFor="client-contact"
            className="block font-mono text-[10px] uppercase tracking-[0.14em] text-[#8E8E93]"
          >
            Contact Email or Channel <span className="text-rose-400">*</span>
          </label>
          <input
            id="client-contact"
            type="text"
            placeholder="e.g. ops@northstar-studio.example"
            value={contactLabel}
            onChange={(e) => {
              setContactLabel(e.target.value);
              clearFieldError("contact_label");
            }}
            className={`${inputBase} font-mono ${borderFor("contact_label")}`}
          />
          {fieldErrors.contact_label && (
            <p className="mt-1 text-[11px] text-rose-300">
              {fieldErrors.contact_label}
            </p>
          )}
        </div>

        {/* Segment Tier Cards */}
        <div>
          <span className="block font-mono text-[10px] uppercase tracking-[0.14em] text-[#8E8E93]">
            Account Segment
          </span>
          <div className="mt-1.5 grid grid-cols-3 gap-2">
            {CLIENT_SEGMENTS.map((tier) => {
              const active = segment === tier;
              const desc = SEGMENT_DESCRIPTIONS[tier];
              return (
                <button
                  key={tier}
                  type="button"
                  onClick={() => setSegment(tier)}
                  className={`rounded-xl border p-2.5 text-left transition-colors ${
                    active
                      ? "border-white/30 bg-[#141418] text-[#F4F4F5]"
                      : "border-white/[0.08] bg-[#0C0C0E] text-[#8E8E93] hover:border-white/20"
                  }`}
                >
                  <p className="text-xs font-semibold text-[#F4F4F5]">
                    {desc.title}
                  </p>
                  <p className="mt-0.5 text-[10px] text-[#8E8E93]">
                    {desc.subtitle}
                  </p>
                </button>
              );
            })}
          </div>
        </div>

        {/* Account Status */}
        <div>
          <span className="block font-mono text-[10px] uppercase tracking-[0.14em] text-[#8E8E93]">
            Relationship Status
          </span>
          <div className="mt-1.5 grid grid-cols-2 gap-2">
            {CLIENT_STATUSES.map((st) => {
              const active = status === st;
              return (
                <button
                  key={st}
                  type="button"
                  onClick={() => setStatus(st)}
                  className={`flex items-center gap-2 rounded-xl border px-3 py-2.5 text-xs font-medium transition-colors ${
                    active
                      ? "border-white/30 bg-[#141418] text-[#F4F4F5]"
                      : "border-white/[0.08] bg-[#0C0C0E] text-[#8E8E93] hover:border-white/20"
                  }`}
                >
                  <span
                    className={`h-2 w-2 rounded-full ${
                      st === "active"
                        ? "bg-emerald-400 shadow-[0_0_6px_rgba(16,185,129,0.75)]"
                        : "bg-zinc-500"
                    }`}
                  />
                  <span className="capitalize">{st}</span>
                </button>
              );
            })}
          </div>
        </div>
      </form>
    </SlideOverDrawer>
  );
}
