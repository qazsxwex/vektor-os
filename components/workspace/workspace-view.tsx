"use client";

import { motion } from "framer-motion";
import {
  AlertTriangle,
  ArrowUpDown,
  CheckSquare,
  Database,
  Kanban,
  Layers,
  Pencil,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
  Table2,
  Trash2,
  X,
} from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import { BentoCard } from "@/components/ui/bento-card";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Skeleton } from "@/components/ui/skeleton";
import {
  PRIORITY_META,
  PriorityMicroBadge,
  WORK_STATUS_META,
} from "@/components/ui/status-badge";
import { StatusSelect } from "@/components/ui/status-select";
import { useToast } from "@/components/ui/toast-provider";
import { WorkItemFormDrawer } from "@/components/workspace/work-item-form-drawer";
import { WorkItemInspectorDrawer } from "@/components/workspace/work-item-inspector";
import {
  formatCurrency,
  formatDueCountdown,
  formatShortDate,
} from "@/lib/format";
import {
  SEED_PREVIEW_CLIENTS,
  SEED_PREVIEW_WORK_ITEMS,
} from "@/lib/preview-snapshot";
import {
  DEFAULT_WORK_CATEGORIES,
  WORK_ITEM_PRIORITIES,
  WORK_ITEM_STATUSES,
  type ClientWithStats,
  type WorkItemStatus,
  type WorkItemWithRelations,
} from "@/types";

type ViewMode = "table" | "kanban";
type SortOption = "due_asc" | "due_desc" | "amount_desc" | "amount_asc";

export function WorkspaceView() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { pushToast } = useToast();

  const [items, setItems] = useState<WorkItemWithRelations[]>([]);
  const [clients, setClients] = useState<ClientWithStats[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [isSeedPreview, setIsSeedPreview] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // View + Filter + Sort State
  const [viewMode, setViewMode] = useState<ViewMode>("table");
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [priorityFilter, setPriorityFilter] = useState<string>("all");
  const [categoryFilter, setCategoryFilter] = useState<string>("all");
  const [clientFilter, setClientFilter] = useState<string>("all");
  const [sortBy, setSortBy] = useState<SortOption>("due_asc");

  // Drawers & Modals State
  const [formOpen, setFormOpen] = useState(false);
  const [formMode, setFormMode] = useState<"create" | "edit">("create");
  const [editingItem, setEditingItem] =
    useState<WorkItemWithRelations | null>(null);
  const [inspectedId, setInspectedId] = useState<string | null>(null);
  const [deletingTarget, setDeletingTarget] =
    useState<WorkItemWithRelations | null>(null);
  const [deletingLoading, setDeletingLoading] = useState(false);
  const [updatingStatusId, setUpdatingStatusId] = useState<string | null>(null);

  const loadWorkspaceData = useCallback(async (isManual = false) => {
    if (isManual) {
      setRefreshing(true);
    } else {
      setLoading(true);
    }
    setErrorMsg(null);

    try {
      const [itemsRes, clientsRes] = await Promise.all([
        fetch("/api/work-items", { cache: "no-store" }),
        fetch("/api/clients", { cache: "no-store" }),
      ]);

      const [itemsJson, clientsJson] = await Promise.all([
        itemsRes.json(),
        clientsRes.json(),
      ]);

      if (
        itemsRes.status === 503 &&
        itemsJson?.error?.code === "SUPABASE_NOT_CONFIGURED"
      ) {
        setIsSeedPreview(true);
        setItems(SEED_PREVIEW_WORK_ITEMS);
        setClients(SEED_PREVIEW_CLIENTS);
        return;
      }

      if (!itemsRes.ok) {
        throw new Error(
          itemsJson?.error?.message ?? "Failed to fetch work items."
        );
      }
      if (!clientsRes.ok) {
        throw new Error(
          clientsJson?.error?.message ?? "Failed to fetch client directory."
        );
      }

      setIsSeedPreview(false);
      setItems((itemsJson.data ?? []) as WorkItemWithRelations[]);
      setClients((clientsJson.data ?? []) as ClientWithStats[]);
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : "Unexpected error loading workspace."
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void loadWorkspaceData(false);
  }, [loadWorkspaceData]);

  // Honor ?new=1, ?inspect=<id>, and ?client=<id> deep links
  useEffect(() => {
    if (loading) return;
    const wantsNew = searchParams.get("new");
    const inspectParam = searchParams.get("inspect");
    const clientParam = searchParams.get("client");

    if (wantsNew === "1") {
      setFormMode("create");
      setEditingItem(null);
      setFormOpen(true);
      router.replace("/workspace", { scroll: false });
    } else if (inspectParam) {
      const match = items.find((i) => i.id === inspectParam);
      if (match) {
        setInspectedId(match.id);
      }
      router.replace("/workspace", { scroll: false });
    } else if (clientParam) {
      setClientFilter(clientParam);
      router.replace("/workspace", { scroll: false });
    }
  }, [loading, searchParams, items, router]);

  const inspectedItem = useMemo(
    () => items.find((i) => i.id === inspectedId) ?? null,
    [items, inspectedId]
  );

  const availableCategories = useMemo(() => {
    const set = new Set<string>(DEFAULT_WORK_CATEGORIES);
    for (const item of items) {
      if (item.category) set.add(item.category);
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [items]);

  const hasActiveFilters =
    searchQuery.trim() !== "" ||
    statusFilter !== "all" ||
    priorityFilter !== "all" ||
    categoryFilter !== "all" ||
    clientFilter !== "all";

  const resetFilters = () => {
    setSearchQuery("");
    setStatusFilter("all");
    setPriorityFilter("all");
    setCategoryFilter("all");
    setClientFilter("all");
  };

  const filteredAndSortedItems = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();

    const filtered = items.filter((item) => {
      if (statusFilter !== "all" && item.status !== statusFilter) return false;
      if (priorityFilter !== "all" && item.priority !== priorityFilter) {
        return false;
      }
      if (categoryFilter !== "all" && item.category !== categoryFilter) {
        return false;
      }
      if (clientFilter !== "all") {
        if (clientFilter === "unassigned") {
          if (item.client_id !== null) return false;
        } else if (item.client_id !== clientFilter) {
          return false;
        }
      }

      if (query) {
        const clientOrg = item.client?.organization.toLowerCase() ?? "";
        const clientName = item.client?.name.toLowerCase() ?? "";
        const matches =
          item.code.toLowerCase().includes(query) ||
          item.title.toLowerCase().includes(query) ||
          item.category.toLowerCase().includes(query) ||
          clientOrg.includes(query) ||
          clientName.includes(query);
        if (!matches) return false;
      }

      return true;
    });

    return filtered.sort((a, b) => {
      switch (sortBy) {
        case "due_desc":
          return new Date(b.due_at).getTime() - new Date(a.due_at).getTime();
        case "amount_desc":
          return b.amount - a.amount;
        case "amount_asc":
          return a.amount - b.amount;
        case "due_asc":
        default:
          return new Date(a.due_at).getTime() - new Date(b.due_at).getTime();
      }
    });
  }, [
    items,
    searchQuery,
    statusFilter,
    priorityFilter,
    categoryFilter,
    clientFilter,
    sortBy,
  ]);

  const filteredTotalValue = useMemo(
    () =>
      filteredAndSortedItems
        .filter((i) => i.status !== "cancelled")
        .reduce((sum, i) => sum + i.amount, 0),
    [filteredAndSortedItems]
  );

  const handleOpenCreate = () => {
    setFormMode("create");
    setEditingItem(null);
    setFormOpen(true);
  };

  const handleOpenEdit = (item: WorkItemWithRelations) => {
    setFormMode("edit");
    setEditingItem(item);
    setFormOpen(true);
  };

  const handleItemSaved = (
    saved: WorkItemWithRelations,
    mode: "create" | "edit"
  ) => {
    if (mode === "create") {
      setItems((prev) => [saved, ...prev]);
    } else {
      setItems((prev) => prev.map((i) => (i.id === saved.id ? saved : i)));
    }
  };

  const handleItemUpdatedInline = (updated: WorkItemWithRelations) => {
    setItems((prev) => prev.map((i) => (i.id === updated.id ? updated : i)));
  };

  const handleInstantStatusChange = async (
    item: WorkItemWithRelations,
    nextStatus: WorkItemStatus
  ) => {
    if (isSeedPreview) {
      pushToast({
        tone: "info",
        title: "Read-Only Preview Mode",
        description:
          "Configure Supabase credentials in .env.local to save status changes.",
      });
      return;
    }

    setUpdatingStatusId(item.id);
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

      const updated = json.data as WorkItemWithRelations;
      setItems((prev) => prev.map((i) => (i.id === updated.id ? updated : i)));
      pushToast({
        tone: "success",
        title: `${item.code} moved`,
        description: `Status updated to ${WORK_STATUS_META[nextStatus].label}.`,
      });
    } catch (err) {
      pushToast({
        tone: "error",
        title: "Status update failed",
        description: err instanceof Error ? err.message : "Network error.",
      });
    } finally {
      setUpdatingStatusId(null);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deletingTarget) return;

    if (isSeedPreview) {
      pushToast({
        tone: "info",
        title: "Read-Only Preview Mode",
        description:
          "Configure Supabase credentials in .env.local to delete items.",
      });
      setDeletingTarget(null);
      return;
    }

    setDeletingLoading(true);
    try {
      const res = await fetch(`/api/work-items/${deletingTarget.id}`, {
        method: "DELETE",
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json?.error?.message ?? "Could not delete work item.");
      }

      const removedId = deletingTarget.id;
      const removedCode = deletingTarget.code;
      setItems((prev) => prev.filter((i) => i.id !== removedId));
      if (inspectedId === removedId) {
        setInspectedId(null);
      }
      setDeletingTarget(null);
      pushToast({
        tone: "success",
        title: `${removedCode} deleted`,
        description: "Work item and linked checklist tasks were removed.",
      });
    } catch (err) {
      pushToast({
        tone: "error",
        title: "Delete failed",
        description: err instanceof Error ? err.message : "Network error.",
      });
    } finally {
      setDeletingLoading(false);
    }
  };

  if (loading) {
    return <WorkspaceSkeleton />;
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
      className="space-y-5"
    >
      {/* Page Header */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <div className="inline-flex items-center gap-2 rounded-full border border-white/[0.08] bg-[#0C0C0E] px-2.5 py-1">
            <Layers className="h-3 w-3 text-zinc-300" />
            <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-zinc-300">
              02 / WORKSPACE · PROJECTS &amp; ORDERS
            </span>
          </div>
          <h1 className="mt-2.5 text-2xl font-semibold tracking-[-0.03em] text-[#F4F4F5] sm:text-3xl">
            Operations Workspace
          </h1>
          <p className="mt-1 text-xs text-[#8E8E93] sm:text-sm">
            Manage deliverables, switch statuses inline, and inspect billable
            checklists across Table and Kanban views.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {/* Table / Kanban Toggle */}
          <div
            role="tablist"
            aria-label="Workspace layout mode"
            className="inline-flex rounded-xl border border-white/[0.1] bg-[#0C0C0E] p-1"
          >
            <button
              type="button"
              role="tab"
              aria-selected={viewMode === "table"}
              onClick={() => setViewMode("table")}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                viewMode === "table"
                  ? "bg-[#F4F4F5] text-[#050505]"
                  : "text-[#8E8E93] hover:text-zinc-200"
              }`}
            >
              <Table2 className="h-3.5 w-3.5" />
              <span>Table</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={viewMode === "kanban"}
              onClick={() => setViewMode("kanban")}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                viewMode === "kanban"
                  ? "bg-[#F4F4F5] text-[#050505]"
                  : "text-[#8E8E93] hover:text-zinc-200"
              }`}
            >
              <Kanban className="h-3.5 w-3.5" />
              <span>Kanban</span>
            </button>
          </div>

          <button
            type="button"
            disabled={refreshing}
            onClick={() => void loadWorkspaceData(true)}
            aria-label="Refresh workspace"
            className="inline-flex items-center gap-1.5 rounded-xl border border-white/[0.1] bg-[#0C0C0E] px-3 py-2 text-xs font-medium text-zinc-200 transition-colors hover:border-white/25 disabled:opacity-60"
          >
            <RefreshCw
              className={`h-3.5 w-3.5 text-zinc-400 ${
                refreshing ? "animate-spin" : ""
              }`}
            />
            <span className="hidden sm:inline">Sync</span>
          </button>

          <button
            type="button"
            onClick={handleOpenCreate}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#F4F4F5] px-3.5 py-2 text-xs font-semibold text-[#050505] transition-colors hover:bg-white"
          >
            <Plus className="h-3.5 w-3.5 stroke-[2.5]" />
            <span>New Work Item</span>
          </button>
        </div>
      </div>

      {/* Seed Preview Banner if .env.local not configured */}
      {isSeedPreview && (
        <div className="flex flex-col justify-between gap-3 rounded-2xl border border-amber-400/25 bg-amber-500/[0.05] px-4 py-3 sm:flex-row sm:items-center">
          <div className="flex items-start gap-2.5 text-xs">
            <Database className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" />
            <p className="text-[#8E8E93]">
              <span className="font-medium text-[#F4F4F5]">
                Read-only seed preview:
              </span>{" "}
              Add Supabase keys in <code className="font-mono">.env.local</code>{" "}
              to enable live database CRUD and checklist persistence.
            </p>
          </div>
          <button
            type="button"
            onClick={() => void loadWorkspaceData(true)}
            className="inline-flex shrink-0 items-center gap-1.5 self-start rounded-xl border border-white/[0.14] bg-[#0C0C0E] px-3 py-1.5 text-xs font-medium text-[#F4F4F5] hover:border-white/25 sm:self-center"
          >
            Retry Live DB
          </button>
        </div>
      )}

      {/* Error State */}
      {errorMsg && (
        <BentoCard spotlight="rose" className="p-5">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
            <div className="flex items-start gap-3">
              <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-rose-300" />
              <div>
                <p className="text-sm font-semibold text-[#F4F4F5]">
                  Could not load Workspace records
                </p>
                <p className="mt-0.5 text-xs text-[#8E8E93]">{errorMsg}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => void loadWorkspaceData(true)}
              className="inline-flex items-center gap-1.5 self-start rounded-xl bg-[#F4F4F5] px-3.5 py-2 text-xs font-semibold text-[#050505]"
            >
              Retry
            </button>
          </div>
        </BentoCard>
      )}

      {/* Search, Filters & Sort Control Bar */}
      <BentoCard interactive={false} className="p-4 space-y-3.5">
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-12">
          {/* Live Search */}
          <div className="relative sm:col-span-2 lg:col-span-4">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-zinc-500" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search code, title, category, or client..."
              aria-label="Search work items"
              className="w-full rounded-xl border border-white/[0.09] bg-[#08080A] py-2 pl-9 pr-8 text-xs text-[#F4F4F5] placeholder:text-zinc-600 focus:border-white/30 focus:outline-none"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery("")}
                aria-label="Clear search"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-zinc-500 hover:text-zinc-200"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          {/* Status Filter */}
          <div className="lg:col-span-2">
            <select
              aria-label="Filter by status"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="w-full rounded-xl border border-white/[0.09] bg-[#08080A] px-3 py-2 text-xs text-[#F4F4F5] focus:border-white/30 focus:outline-none"
            >
              <option value="all">All Statuses</option>
              {WORK_ITEM_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {WORK_STATUS_META[s].label}
                </option>
              ))}
            </select>
          </div>

          {/* Priority Filter */}
          <div className="lg:col-span-2">
            <select
              aria-label="Filter by priority"
              value={priorityFilter}
              onChange={(e) => setPriorityFilter(e.target.value)}
              className="w-full rounded-xl border border-white/[0.09] bg-[#08080A] px-3 py-2 text-xs text-[#F4F4F5] focus:border-white/30 focus:outline-none"
            >
              <option value="all">All Priorities</option>
              {WORK_ITEM_PRIORITIES.map((p) => (
                <option key={p} value={p}>
                  {PRIORITY_META[p].label} Priority
                </option>
              ))}
            </select>
          </div>

          {/* Category Filter */}
          <div className="lg:col-span-2">
            <select
              aria-label="Filter by category"
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="w-full rounded-xl border border-white/[0.09] bg-[#08080A] px-3 py-2 text-xs text-[#F4F4F5] focus:border-white/30 focus:outline-none"
            >
              <option value="all">All Categories</option>
              {availableCategories.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>

          {/* Client Filter */}
          <div className="lg:col-span-2">
            <select
              aria-label="Filter by client"
              value={clientFilter}
              onChange={(e) => setClientFilter(e.target.value)}
              className="w-full rounded-xl border border-white/[0.09] bg-[#08080A] px-3 py-2 text-xs text-[#F4F4F5] focus:border-white/30 focus:outline-none"
            >
              <option value="all">All Clients</option>
              <option value="unassigned">Internal / Unassigned</option>
              {clients.map((cl) => (
                <option key={cl.id} value={cl.id}>
                  {cl.organization}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Bottom Metadata & Sort Strip */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/[0.07] pt-3">
          <div className="flex flex-wrap items-center gap-2.5 font-mono text-[11px] text-[#8E8E93]">
            <span>
              SHOWING{" "}
              <strong className="text-[#F4F4F5]">
                {filteredAndSortedItems.length}
              </strong>{" "}
              OF {items.length}
            </span>
            <span>·</span>
            <span>
              ACTIVE VALUE{" "}
              <strong className="text-[#F4F4F5]">
                {formatCurrency(filteredTotalValue)}
              </strong>
            </span>
            {hasActiveFilters && (
              <button
                type="button"
                onClick={resetFilters}
                className="inline-flex items-center gap-1 rounded-md border border-white/[0.1] bg-white/[0.04] px-2 py-0.5 font-sans text-[11px] text-zinc-200 hover:border-white/25"
              >
                <RotateCcw className="h-3 w-3" />
                Reset filters
              </button>
            )}
          </div>

          <div className="flex items-center gap-2">
            <ArrowUpDown className="h-3.5 w-3.5 text-zinc-500" />
            <select
              aria-label="Sort work items"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as SortOption)}
              className="rounded-lg border border-white/[0.09] bg-[#08080A] px-2.5 py-1 text-xs text-zinc-200 focus:border-white/30 focus:outline-none"
            >
              <option value="due_asc">Due Date: Earliest first</option>
              <option value="due_desc">Due Date: Latest first</option>
              <option value="amount_desc">Value: Highest first</option>
              <option value="amount_asc">Value: Lowest first</option>
            </select>
          </div>
        </div>
      </BentoCard>

      {/* Main Content: Empty States vs Table vs Kanban */}
      {items.length === 0 && !errorMsg ? (
        <BentoCard spotlight="default" className="px-6 py-14 text-center">
          <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-xl border border-white/[0.12] bg-[#111114] text-[#F4F4F5]">
            <Layers className="h-5 w-5" />
          </div>
          <h2 className="mt-4 text-base font-semibold text-[#F4F4F5]">
            No Work Items Yet
          </h2>
          <p className="mx-auto mt-1 max-w-md text-xs leading-relaxed text-[#8E8E93]">
            Create your first project, delivery batch, order, or sprint to start
            tracking deadlines, checklists, and pipeline value.
          </p>
          <button
            type="button"
            onClick={handleOpenCreate}
            className="mt-5 inline-flex items-center gap-1.5 rounded-xl bg-[#F4F4F5] px-4 py-2 text-xs font-semibold text-[#050505] hover:bg-white"
          >
            <Plus className="h-3.5 w-3.5 stroke-[2.5]" />
            Create First Work Item
          </button>
        </BentoCard>
      ) : filteredAndSortedItems.length === 0 ? (
        <BentoCard className="px-6 py-12 text-center">
          <p className="text-sm font-semibold text-[#F4F4F5]">
            No matching work items
          </p>
          <p className="mt-1 text-xs text-[#8E8E93]">
            Adjust your search query or clear active filters to view records.
          </p>
          <button
            type="button"
            onClick={resetFilters}
            className="mt-4 inline-flex items-center gap-1.5 rounded-xl border border-white/[0.14] bg-[#111114] px-3.5 py-2 text-xs font-medium text-[#F4F4F5] hover:border-white/25"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Clear Search &amp; Filters
          </button>
        </BentoCard>
      ) : viewMode === "table" ? (
        <DataTableSection
          items={filteredAndSortedItems}
          updatingStatusId={updatingStatusId}
          onInspect={(item) => setInspectedId(item.id)}
          onEdit={handleOpenEdit}
          onDelete={(item) => setDeletingTarget(item)}
          onStatusChange={handleInstantStatusChange}
        />
      ) : (
        <KanbanBoardSection
          items={filteredAndSortedItems}
          updatingStatusId={updatingStatusId}
          onInspect={(item) => setInspectedId(item.id)}
          onEdit={handleOpenEdit}
          onDelete={(item) => setDeletingTarget(item)}
          onStatusChange={handleInstantStatusChange}
        />
      )}

      {/* Slide-Over Create / Edit Form Drawer */}
      <WorkItemFormDrawer
        open={formOpen}
        mode={formMode}
        initialItem={editingItem}
        clients={clients}
        isSeedPreview={isSeedPreview}
        onClose={() => setFormOpen(false)}
        onSaved={handleItemSaved}
      />

      {/* Slide-Over Item Inspector & Checklist Drawer */}
      <WorkItemInspectorDrawer
        item={inspectedItem}
        isSeedPreview={isSeedPreview}
        onClose={() => setInspectedId(null)}
        onItemUpdated={handleItemUpdatedInline}
        onRequestEdit={(item) => {
          setInspectedId(null);
          handleOpenEdit(item);
        }}
        onRequestDelete={(item) => setDeletingTarget(item)}
      />

      {/* Delete Confirmation Modal */}
      <ConfirmDialog
        open={deletingTarget !== null}
        loading={deletingLoading}
        onCancel={() => setDeletingTarget(null)}
        onConfirm={() => void handleConfirmDelete()}
        title={
          deletingTarget
            ? `Delete ${deletingTarget.code}?`
            : "Delete work item?"
        }
        description={
          deletingTarget
            ? `Permanently remove "${deletingTarget.title}" and its ${deletingTarget.checklist_total_count} linked checklist tasks. This action cannot be undone.`
            : "This action cannot be undone."
        }
      />
    </motion.div>
  );
}

interface SectionProps {
  items: WorkItemWithRelations[];
  updatingStatusId: string | null;
  onInspect: (item: WorkItemWithRelations) => void;
  onEdit: (item: WorkItemWithRelations) => void;
  onDelete: (item: WorkItemWithRelations) => void;
  onStatusChange: (
    item: WorkItemWithRelations,
    nextStatus: WorkItemStatus
  ) => Promise<void>;
}

function DataTableSection({
  items,
  updatingStatusId,
  onInspect,
  onEdit,
  onDelete,
  onStatusChange,
}: SectionProps) {
  return (
    <>
      {/* Desktop / Tablet Data Table */}
      <BentoCard interactive={false} className="hidden overflow-hidden md:block">
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left">
            <thead>
              <tr className="border-b border-white/[0.08] bg-[#09090B] font-mono text-[10px] uppercase tracking-[0.14em] text-[#8E8E93]">
                <th className="px-4 py-3 font-medium">Code</th>
                <th className="px-4 py-3 font-medium">Deliverable &amp; Client</th>
                <th className="px-4 py-3 font-medium">Category</th>
                <th className="px-4 py-3 font-medium">Status</th>
                <th className="px-4 py-3 font-medium">Priority</th>
                <th className="px-4 py-3 font-medium">Checklist</th>
                <th className="px-4 py-3 text-right font-medium">Value</th>
                <th className="px-4 py-3 text-right font-medium">Due</th>
                <th className="px-4 py-3 text-right font-medium">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.06] text-xs">
              {items.map((item) => {
                const dueInfo = formatDueCountdown(item.due_at, item.status);
                return (
                  <tr
                    key={item.id}
                    onClick={() => onInspect(item)}
                    className="group cursor-pointer transition-colors hover:bg-white/[0.025]"
                  >
                    <td className="whitespace-nowrap px-4 py-3.5">
                      <span className="rounded-md border border-white/[0.1] bg-[#111114] px-2 py-0.5 font-mono text-xs font-medium text-[#F4F4F5]">
                        {item.code}
                      </span>
                    </td>

                    <td className="max-w-[270px] px-4 py-3.5">
                      <p className="truncate font-medium text-[#F4F4F5] group-hover:text-white">
                        {item.title}
                      </p>
                      <p className="mt-0.5 truncate text-[11px] text-[#8E8E93]">
                        {item.client
                          ? `${item.client.organization} · ${item.client.name}`
                          : "Internal / Unassigned"}
                      </p>
                    </td>

                    <td className="whitespace-nowrap px-4 py-3.5">
                      <span className="rounded-md border border-white/[0.07] bg-white/[0.02] px-2 py-0.5 text-[11px] text-zinc-300">
                        {item.category}
                      </span>
                    </td>

                    <td
                      className="whitespace-nowrap px-4 py-3.5"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <StatusSelect
                        compact
                        value={item.status}
                        loading={updatingStatusId === item.id}
                        onChange={(next) => void onStatusChange(item, next)}
                        ariaLabel={`Change status for ${item.code}`}
                      />
                    </td>

                    <td className="whitespace-nowrap px-4 py-3.5">
                      <PriorityMicroBadge
                        priority={item.priority}
                        isOverdue={item.is_overdue}
                      />
                    </td>

                    <td className="whitespace-nowrap px-4 py-3.5">
                      <div className="w-24">
                        <div className="flex items-center justify-between font-mono text-[10px]">
                          <span className="text-[#8E8E93]">
                            {item.checklist_done_count}/
                            {item.checklist_total_count}
                          </span>
                          <span className="text-zinc-200">
                            {item.checklist_completion_pct}%
                          </span>
                        </div>
                        <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-white/[0.07]">
                          <div
                            className={`h-full rounded-full ${
                              item.status === "completed"
                                ? "bg-emerald-400"
                                : item.is_overdue
                                  ? "bg-rose-400"
                                  : "bg-[#F4F4F5]"
                            }`}
                            style={{
                              width: `${Math.max(5, item.checklist_completion_pct)}%`,
                            }}
                          />
                        </div>
                      </div>
                    </td>

                    <td className="whitespace-nowrap px-4 py-3.5 text-right font-mono font-semibold text-[#F4F4F5] tabular-nums">
                      {formatCurrency(item.amount)}
                    </td>

                    <td className="whitespace-nowrap px-4 py-3.5 text-right">
                      <p
                        className={`font-mono text-xs font-medium ${
                          dueInfo.tone === "overdue"
                            ? "text-rose-300"
                            : dueInfo.tone === "urgent"
                              ? "text-amber-300"
                              : dueInfo.tone === "done"
                                ? "text-emerald-300"
                                : "text-zinc-200"
                        }`}
                      >
                        {dueInfo.label}
                      </p>
                      <p className="font-mono text-[10px] text-[#8E8E93]">
                        {formatShortDate(item.due_at)}
                      </p>
                    </td>

                    <td
                      className="whitespace-nowrap px-4 py-3.5 text-right"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => onInspect(item)}
                          title="Inspect checklist"
                          aria-label={`Inspect checklist for ${item.code}`}
                          className="rounded-lg p-1.5 text-zinc-400 transition-colors hover:bg-white/[0.07] hover:text-white"
                        >
                          <CheckSquare className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onEdit(item)}
                          title="Edit work item"
                          aria-label={`Edit ${item.code}`}
                          className="rounded-lg p-1.5 text-zinc-400 transition-colors hover:bg-white/[0.07] hover:text-white"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDelete(item)}
                          title="Delete work item"
                          aria-label={`Delete ${item.code}`}
                          className="rounded-lg p-1.5 text-zinc-500 transition-colors hover:bg-rose-500/15 hover:text-rose-300"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </BentoCard>

      {/* Mobile Stacked Bento Cards (<768px, optimized for 375px viewport) */}
      <div className="space-y-3 md:hidden">
        {items.map((item) => {
          const dueInfo = formatDueCountdown(item.due_at, item.status);
          return (
            <BentoCard
              key={item.id}
              spotlight={item.is_overdue ? "rose" : "none"}
              className="p-4"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="rounded-md border border-white/[0.1] bg-[#111114] px-2 py-0.5 font-mono text-xs font-semibold text-[#F4F4F5]">
                    {item.code}
                  </span>
                  <PriorityMicroBadge
                    priority={item.priority}
                    isOverdue={item.is_overdue}
                  />
                </div>
                <span className="font-mono text-sm font-semibold text-[#F4F4F5] tabular-nums">
                  {formatCurrency(item.amount)}
                </span>
              </div>

              <button
                type="button"
                onClick={() => onInspect(item)}
                className="mt-2.5 block w-full text-left"
              >
                <p className="text-sm font-semibold leading-snug text-[#F4F4F5]">
                  {item.title}
                </p>
                <p className="mt-1 text-xs text-[#8E8E93]">
                  {item.client
                    ? `${item.client.organization} · ${item.category}`
                    : `Internal · ${item.category}`}
                </p>
              </button>

              {/* Progress + Due Strip */}
              <div className="mt-3 flex items-center justify-between gap-3 border-t border-white/[0.06] pt-3">
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between font-mono text-[10px]">
                    <span className="text-[#8E8E93]">
                      {item.checklist_done_count}/{item.checklist_total_count}{" "}
                      tasks
                    </span>
                    <span className="text-zinc-200">
                      {item.checklist_completion_pct}%
                    </span>
                  </div>
                  <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-white/[0.07]">
                    <div
                      className={`h-full rounded-full ${
                        item.is_overdue ? "bg-rose-400" : "bg-[#F4F4F5]"
                      }`}
                      style={{
                        width: `${Math.max(5, item.checklist_completion_pct)}%`,
                      }}
                    />
                  </div>
                </div>

                <div className="shrink-0 text-right font-mono">
                  <p
                    className={`text-[11px] font-medium ${
                      dueInfo.tone === "overdue"
                        ? "text-rose-300"
                        : dueInfo.tone === "urgent"
                          ? "text-amber-300"
                          : "text-zinc-200"
                    }`}
                  >
                    {dueInfo.label}
                  </p>
                  <p className="text-[10px] text-[#8E8E93]">
                    {formatShortDate(item.due_at)}
                  </p>
                </div>
              </div>

              {/* Mobile Action Bar */}
              <div className="mt-3 flex items-center justify-between gap-2 border-t border-white/[0.06] pt-3">
                <StatusSelect
                  compact
                  value={item.status}
                  loading={updatingStatusId === item.id}
                  onChange={(next) => void onStatusChange(item, next)}
                  ariaLabel={`Change status for ${item.code}`}
                />
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => onInspect(item)}
                    className="inline-flex items-center gap-1 rounded-lg border border-white/[0.1] bg-[#111114] px-2.5 py-1 text-[11px] font-medium text-zinc-200"
                  >
                    <CheckSquare className="h-3 w-3" />
                    Checklist
                  </button>
                  <button
                    type="button"
                    onClick={() => onEdit(item)}
                    aria-label={`Edit ${item.code}`}
                    className="rounded-lg border border-white/[0.08] bg-[#111114] p-1.5 text-zinc-300"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onDelete(item)}
                    aria-label={`Delete ${item.code}`}
                    className="rounded-lg border border-white/[0.08] bg-[#111114] p-1.5 text-rose-300"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            </BentoCard>
          );
        })}
      </div>
    </>
  );
}

function KanbanBoardSection({
  items,
  updatingStatusId,
  onInspect,
  onEdit,
  onDelete,
  onStatusChange,
}: SectionProps) {
  return (
    <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-5">
      {WORK_ITEM_STATUSES.map((statusKey) => {
        const meta = WORK_STATUS_META[statusKey];
        const columnItems = items.filter((i) => i.status === statusKey);
        const columnValue = columnItems.reduce((sum, i) => sum + i.amount, 0);

        return (
          <div
            key={statusKey}
            className="flex flex-col rounded-2xl border border-white/[0.08] bg-[#08080A]/90 p-3"
          >
            {/* Column Header */}
            <div className="flex items-center justify-between border-b border-white/[0.07] px-1 pb-2.5">
              <div className="flex items-center gap-2">
                <span
                  className={`h-2 w-2 rounded-full ${meta.dotClass} ${meta.glowClass}`}
                />
                <h2 className="text-xs font-semibold text-[#F4F4F5]">
                  {meta.label}
                </h2>
                <span className="rounded-full border border-white/[0.08] bg-white/[0.03] px-1.5 py-0.5 font-mono text-[10px] text-zinc-400">
                  {columnItems.length}
                </span>
              </div>
              <span className="font-mono text-[11px] text-[#8E8E93] tabular-nums">
                {formatCurrency(columnValue)}
              </span>
            </div>

            {/* Cards Stack */}
            <div className="mt-3 flex-1 space-y-2.5">
              {columnItems.length === 0 ? (
                <div className="flex h-24 items-center justify-center rounded-xl border border-dashed border-white/[0.06] text-[11px] text-zinc-600">
                  No items
                </div>
              ) : (
                columnItems.map((item) => {
                  const dueInfo = formatDueCountdown(item.due_at, item.status);
                  return (
                    <BentoCard
                      key={item.id}
                      spotlight={item.is_overdue ? "rose" : "none"}
                      className="p-3.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="rounded border border-white/[0.1] bg-[#111114] px-1.5 py-0.5 font-mono text-[11px] font-medium text-[#F4F4F5]">
                          {item.code}
                        </span>
                        <div className="flex items-center gap-1">
                          <PriorityMicroBadge
                            priority={item.priority}
                            isOverdue={item.is_overdue}
                          />
                          <button
                            type="button"
                            onClick={() => onEdit(item)}
                            aria-label={`Edit ${item.code}`}
                            className="rounded p-1 text-zinc-500 hover:bg-white/[0.06] hover:text-zinc-200"
                          >
                            <Pencil className="h-3 w-3" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onDelete(item)}
                            aria-label={`Delete ${item.code}`}
                            className="rounded p-1 text-zinc-500 hover:bg-rose-500/15 hover:text-rose-300"
                          >
                            <Trash2 className="h-3 w-3" />
                          </button>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => onInspect(item)}
                        className="mt-2.5 block w-full text-left"
                      >
                        <p className="line-clamp-2 text-xs font-semibold leading-snug text-[#F4F4F5] hover:text-white">
                          {item.title}
                        </p>
                        <p className="mt-1 truncate text-[11px] text-[#8E8E93]">
                          {item.client
                            ? item.client.organization
                            : "Internal / Unassigned"}
                        </p>
                        <span className="mt-2 inline-block rounded border border-white/[0.07] bg-white/[0.02] px-1.5 py-0.5 text-[10px] text-zinc-400">
                          {item.category}
                        </span>
                      </button>

                      {/* Checklist Progress Bar */}
                      <div className="mt-3">
                        <div className="flex items-center justify-between font-mono text-[10px]">
                          <span className="text-[#8E8E93]">
                            {item.checklist_done_count}/
                            {item.checklist_total_count} tasks
                          </span>
                          <span className="text-zinc-300">
                            {item.checklist_completion_pct}%
                          </span>
                        </div>
                        <div className="mt-1 h-1 w-full overflow-hidden rounded-full bg-white/[0.07]">
                          <div
                            className={`h-full rounded-full ${
                              item.status === "completed"
                                ? "bg-emerald-400"
                                : item.is_overdue
                                  ? "bg-rose-400"
                                  : "bg-[#F4F4F5]"
                            }`}
                            style={{
                              width: `${Math.max(5, item.checklist_completion_pct)}%`,
                            }}
                          />
                        </div>
                      </div>

                      {/* Card Footer: Amount, Due & Instant Status Switch */}
                      <div className="mt-3 flex items-center justify-between gap-2 border-t border-white/[0.06] pt-2.5">
                        <div>
                          <p className="font-mono text-xs font-semibold text-[#F4F4F5] tabular-nums">
                            {formatCurrency(item.amount)}
                          </p>
                          <p
                            className={`font-mono text-[10px] ${
                              dueInfo.tone === "overdue"
                                ? "text-rose-300"
                                : dueInfo.tone === "urgent"
                                  ? "text-amber-300"
                                  : "text-[#8E8E93]"
                            }`}
                          >
                            {dueInfo.label}
                          </p>
                        </div>

                        <StatusSelect
                          compact
                          value={item.status}
                          loading={updatingStatusId === item.id}
                          onChange={(next) => void onStatusChange(item, next)}
                          ariaLabel={`Move ${item.code} to status`}
                        />
                      </div>
                    </BentoCard>
                  );
                })
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}

export function WorkspaceSkeleton() {
  return (
    <div className="space-y-5">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div className="space-y-2">
          <Skeleton className="h-5 w-48 rounded-full" />
          <Skeleton className="h-8 w-64" />
          <Skeleton className="h-4 w-80 max-w-full" />
        </div>
        <div className="flex gap-2">
          <Skeleton className="h-9 w-36 rounded-xl" />
          <Skeleton className="h-9 w-32 rounded-xl" />
        </div>
      </div>

      <BentoCard interactive={false} className="space-y-3 p-4">
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-12">
          <Skeleton className="h-9 lg:col-span-4" />
          <Skeleton className="h-9 lg:col-span-2" />
          <Skeleton className="h-9 lg:col-span-2" />
          <Skeleton className="h-9 lg:col-span-2" />
          <Skeleton className="h-9 lg:col-span-2" />
        </div>
        <Skeleton className="h-5 w-64" />
      </BentoCard>

      <BentoCard interactive={false} className="space-y-3 p-4">
        {Array.from({ length: 6 }).map((_, idx) => (
          <Skeleton key={idx} className="h-14 w-full rounded-xl" />
        ))}
      </BentoCard>
    </div>
  );
}
