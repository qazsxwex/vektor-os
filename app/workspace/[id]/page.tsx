"use client";

import { AlertTriangle, ArrowLeft } from "lucide-react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { Suspense, useCallback, useEffect, useState } from "react";
import { BentoCard } from "@/components/ui/bento-card";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/components/ui/toast-provider";
import { WorkItemInspectorContent } from "@/components/workspace/work-item-inspector";
import { SEED_PREVIEW_WORK_ITEMS } from "@/lib/preview-snapshot";
import type { WorkItemWithRelations } from "@/types";

function WorkItemStandaloneInner() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const { pushToast } = useToast();

  const [item, setItem] = useState<WorkItemWithRelations | null>(null);
  const [loading, setLoading] = useState(true);
  const [isSeedPreview, setIsSeedPreview] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const loadWorkItem = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await fetch(`/api/work-items/${params.id}`, {
        cache: "no-store",
      });
      const json = await res.json();

      if (res.status === 503 && json?.error?.code === "SUPABASE_NOT_CONFIGURED") {
        setIsSeedPreview(true);
        const found =
          SEED_PREVIEW_WORK_ITEMS.find((w) => w.id === params.id) ?? null;
        if (!found) {
          setErrorMsg("Work item not found in preview snapshot.");
        } else {
          setItem(found);
        }
        return;
      }

      if (!res.ok) {
        throw new Error(json?.error?.message ?? "Work item not found.");
      }

      setIsSeedPreview(false);
      setItem(json.data as WorkItemWithRelations);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Failed to load work item."
      );
    } finally {
      setLoading(false);
    }
  }, [params.id]);

  useEffect(() => {
    void loadWorkItem();
  }, [loadWorkItem]);

  const handleDelete = async () => {
    if (!item) return;
    if (isSeedPreview) {
      pushToast({
        tone: "info",
        title: "Read-Only Preview Mode",
        description: "Configure Supabase in .env.local to delete items.",
      });
      setConfirmDeleteOpen(false);
      return;
    }

    setDeleting(true);
    try {
      const res = await fetch(`/api/work-items/${item.id}`, {
        method: "DELETE",
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json?.error?.message ?? "Failed to delete work item.");
      }
      pushToast({
        tone: "success",
        title: `${item.code} deleted`,
        description: "Work item and linked checklist tasks were removed.",
      });
      router.push("/workspace");
    } catch (err) {
      pushToast({
        tone: "error",
        title: "Delete failed",
        description: err instanceof Error ? err.message : "Network error.",
      });
      setDeleting(false);
    }
  };

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <div className="flex items-center justify-between gap-3">
        <Link
          href="/workspace"
          className="inline-flex items-center gap-2 rounded-xl border border-white/[0.1] bg-[#0C0C0E] px-3 py-1.5 text-xs font-medium text-zinc-300 transition-colors hover:border-white/25 hover:text-white"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Workspace
        </Link>
      </div>

      {loading ? (
        <BentoCard interactive={false} className="space-y-4 p-6">
          <Skeleton className="h-6 w-40" />
          <Skeleton className="h-8 w-3/4" />
          <Skeleton className="h-24 w-full rounded-xl" />
          <Skeleton className="h-44 w-full rounded-xl" />
        </BentoCard>
      ) : errorMsg || !item ? (
        <BentoCard spotlight="rose" className="p-6">
          <div className="flex items-start gap-3.5">
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-rose-300" />
            <div>
              <h1 className="text-sm font-semibold text-[#F4F4F5]">
                Work Item Unavailable
              </h1>
              <p className="mt-1 text-xs text-[#8E8E93]">
                {errorMsg ?? "This work item could not be found."}
              </p>
            </div>
          </div>
        </BentoCard>
      ) : (
        <BentoCard spotlight="default" interactive={false} className="p-5 sm:p-6">
          <div className="mb-5 border-b border-white/[0.08] pb-4">
            <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#8E8E93]">
              STANDALONE ITEM INSPECTOR
            </p>
            <h1 className="mt-1 text-xl font-semibold tracking-[-0.02em] text-[#F4F4F5] sm:text-2xl">
              {item.title}
            </h1>
          </div>

          <WorkItemInspectorContent
            item={item}
            isSeedPreview={isSeedPreview}
            standalone
            onItemUpdated={(updated) => setItem(updated)}
            onRequestDelete={() => setConfirmDeleteOpen(true)}
          />
        </BentoCard>
      )}

      <ConfirmDialog
        open={confirmDeleteOpen}
        loading={deleting}
        onCancel={() => setConfirmDeleteOpen(false)}
        onConfirm={() => void handleDelete()}
        title={item ? `Delete ${item.code}?` : "Delete work item?"}
        description={
          item
            ? `This will permanently delete "${item.title}" and all ${item.checklist_total_count} linked checklist tasks.`
            : "This action cannot be undone."
        }
      />
    </div>
  );
}

export default function WorkItemStandalonePage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-3xl space-y-5">
          <Skeleton className="h-8 w-40 rounded-xl" />
          <BentoCard interactive={false} className="space-y-4 p-6">
            <Skeleton className="h-6 w-40" />
            <Skeleton className="h-8 w-3/4" />
            <Skeleton className="h-24 w-full rounded-xl" />
            <Skeleton className="h-44 w-full rounded-xl" />
          </BentoCard>
        </div>
      }
    >
      <WorkItemStandaloneInner />
    </Suspense>
  );
}
