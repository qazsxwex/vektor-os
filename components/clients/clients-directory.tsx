"use client";

import { motion } from "framer-motion";
import {
  AlertTriangle,
  ArrowUpRight,
  Building2,
  Database,
  LayoutGrid,
  Loader2,
  Mail,
  Pencil,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
  Table2,
  Trash2,
  User,
  X,
} from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { ClientFormDrawer } from "@/components/clients/client-form-drawer";
import { BentoCard } from "@/components/ui/bento-card";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { ClientStatusBadge, SegmentBadge } from "@/components/ui/status-badge";
import { useToast } from "@/components/ui/toast-provider";
import { formatCurrency, formatFullDate } from "@/lib/format";
import { SEED_PREVIEW_CLIENTS } from "@/lib/preview-snapshot";
import {
  CLIENT_SEGMENTS,
  CLIENT_STATUSES,
  type ClientStatus,
  type ClientWithStats,
} from "@/types";

type DirectoryLayout = "bento" | "table";

export function ClientsDirectory() {
  const { pushToast } = useToast();

  const [clients, setClients] = useState<ClientWithStats[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [isSeedPreview, setIsSeedPreview] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [layoutMode, setLayoutMode] = useState<DirectoryLayout>("bento");
  const [searchQuery, setSearchQuery] = useState("");
  const [segmentFilter, setSegmentFilter] = useState<string>("all");
  const [statusFilter, setStatusFilter] = useState<string>("all");

  const [formOpen, setFormOpen] = useState(false);
  const [formMode, setFormMode] = useState<"create" | "edit">("create");
  const [editingClient, setEditingClient] = useState<ClientWithStats | null>(
    null
  );
  const [togglingId, setTogglingId] = useState<string | null>(null);
  const [deletingTarget, setDeletingTarget] =
    useState<ClientWithStats | null>(null);
  const [deletingLoading, setDeletingLoading] = useState(false);

  const loadClients = useCallback(async (isManual = false) => {
    if (isManual) {
      setRefreshing(true);
    } else {
      setLoading(true);
    }
    setErrorMsg(null);

    try {
      const res = await fetch("/api/clients", { cache: "no-store" });
      const json = await res.json();

      if (res.status === 503 && json?.error?.code === "SUPABASE_NOT_CONFIGURED") {
        setIsSeedPreview(true);
        setClients(SEED_PREVIEW_CLIENTS);
        return;
      }

      if (!res.ok) {
        throw new Error(
          json?.error?.message ?? "Failed to load clients directory."
        );
      }

      setIsSeedPreview(false);
      setClients((json.data ?? []) as ClientWithStats[]);
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : "Unexpected error loading clients."
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void loadClients(false);
  }, [loadClients]);

  const filteredClients = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return clients.filter((c) => {
      if (segmentFilter !== "all" && c.segment !== segmentFilter) return false;
      if (statusFilter !== "all" && c.status !== statusFilter) return false;
      if (q) {
        const hit =
          c.organization.toLowerCase().includes(q) ||
          c.name.toLowerCase().includes(q) ||
          c.contact_label.toLowerCase().includes(q);
        if (!hit) return false;
      }
      return true;
    });
  }, [clients, searchQuery, segmentFilter, statusFilter]);

  const summaryStats = useMemo(() => {
    const activeAccounts = clients.filter((c) => c.status === "active").length;
    const pausedAccounts = clients.length - activeAccounts;
    const totalLinkedItems = clients.reduce((s, c) => s + c.total_items, 0);
    const activeLinkedItems = clients.reduce((s, c) => s + c.active_items, 0);
    const totalPortfolioValue = clients.reduce((s, c) => s + c.total_value, 0);
    return {
      activeAccounts,
      pausedAccounts,
      totalLinkedItems,
      activeLinkedItems,
      totalPortfolioValue,
    };
  }, [clients]);

  const hasActiveFilters =
    searchQuery.trim() !== "" ||
    segmentFilter !== "all" ||
    statusFilter !== "all";

  const resetFilters = () => {
    setSearchQuery("");
    setSegmentFilter("all");
    setStatusFilter("all");
  };

  const handleOpenCreate = () => {
    setFormMode("create");
    setEditingClient(null);
    setFormOpen(true);
  };

  const handleOpenEdit = (client: ClientWithStats) => {
    setFormMode("edit");
    setEditingClient(client);
    setFormOpen(true);
  };

  const handleClientSaved = (
    saved: ClientWithStats,
    mode: "create" | "edit"
  ) => {
    if (mode === "create") {
      setClients((prev) => [saved, ...prev]);
    } else {
      setClients((prev) => prev.map((c) => (c.id === saved.id ? saved : c)));
    }
  };

  const handleToggleClientStatus = async (client: ClientWithStats) => {
    if (isSeedPreview) {
      pushToast({
        tone: "info",
        title: "Read-Only Preview Mode",
        description:
          "Configure Supabase credentials in .env.local to toggle client status.",
      });
      return;
    }

    const nextStatus: ClientStatus =
      client.status === "active" ? "paused" : "active";

    setTogglingId(client.id);
    try {
      const res = await fetch(`/api/clients/${client.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: nextStatus }),
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json?.error?.message ?? "Could not toggle status.");
      }

      const updated = json.data as ClientWithStats;
      setClients((prev) =>
        prev.map((c) => (c.id === updated.id ? updated : c))
      );
      pushToast({
        tone: "success",
        title: `${client.organization} ${
          nextStatus === "active" ? "activated" : "paused"
        }`,
        description: `Account status is now ${nextStatus}.`,
      });
    } catch (err) {
      pushToast({
        tone: "error",
        title: "Status toggle failed",
        description: err instanceof Error ? err.message : "Network error.",
      });
    } finally {
      setTogglingId(null);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deletingTarget) return;

    if (isSeedPreview) {
      pushToast({
        tone: "info",
        title: "Read-Only Preview Mode",
        description:
          "Configure Supabase credentials in .env.local to delete client accounts.",
      });
      setDeletingTarget(null);
      return;
    }

    setDeletingLoading(true);
    try {
      const res = await fetch(`/api/clients/${deletingTarget.id}`, {
        method: "DELETE",
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json?.error?.message ?? "Failed to delete client.");
      }

      const removedId = deletingTarget.id;
      const removedOrg = deletingTarget.organization;
      setClients((prev) => prev.filter((c) => c.id !== removedId));
      setDeletingTarget(null);
      pushToast({
        tone: "success",
        title: `${removedOrg} removed`,
        description:
          "Linked work items remain intact and are now marked Unassigned.",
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
    return <ClientsSkeleton />;
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
      className="space-y-5"
    >
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <div className="inline-flex items-center gap-2 rounded-full border border-white/[0.08] bg-[#0C0C0E] px-2.5 py-1">
            <Building2 className="h-3 w-3 text-zinc-300" />
            <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-zinc-300">
              03 / ACCOUNTS · CLIENT DIRECTORY
            </span>
          </div>
          <h1 className="mt-2.5 text-2xl font-semibold tracking-[-0.03em] text-[#F4F4F5] sm:text-3xl">
            Clients Directory
          </h1>
          <p className="mt-1 text-xs text-[#8E8E93] sm:text-sm">
            Organizations, account segments, relationship status, and rolled-up
            portfolio value.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {/* Bento / Table Switch (desktop) */}
          <div
            role="tablist"
            aria-label="Directory view mode"
            className="hidden rounded-xl border border-white/[0.1] bg-[#0C0C0E] p-1 md:inline-flex"
          >
            <button
              type="button"
              role="tab"
              aria-selected={layoutMode === "bento"}
              onClick={() => setLayoutMode("bento")}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                layoutMode === "bento"
                  ? "bg-[#F4F4F5] text-[#050505]"
                  : "text-[#8E8E93] hover:text-zinc-200"
              }`}
            >
              <LayoutGrid className="h-3.5 w-3.5" />
              Bento
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={layoutMode === "table"}
              onClick={() => setLayoutMode("table")}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                layoutMode === "table"
                  ? "bg-[#F4F4F5] text-[#050505]"
                  : "text-[#8E8E93] hover:text-zinc-200"
              }`}
            >
              <Table2 className="h-3.5 w-3.5" />
              Table
            </button>
          </div>

          <button
            type="button"
            disabled={refreshing}
            onClick={() => void loadClients(true)}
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
            <span>Add Client</span>
          </button>
        </div>
      </div>

      {/* Seed Preview Notice */}
      {isSeedPreview && (
        <div className="flex flex-col justify-between gap-3 rounded-2xl border border-amber-400/25 bg-amber-500/[0.05] px-4 py-3 sm:flex-row sm:items-center">
          <div className="flex items-start gap-2.5 text-xs">
            <Database className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" />
            <p className="text-[#8E8E93]">
              <span className="font-medium text-[#F4F4F5]">
                Read-only seed preview:
              </span>{" "}
              Configure <code className="font-mono">.env.local</code> with your
              Supabase URL and key to enable live client CRUD.
            </p>
          </div>
          <button
            type="button"
            onClick={() => void loadClients(true)}
            className="inline-flex shrink-0 items-center gap-1.5 self-start rounded-xl border border-white/[0.14] bg-[#0C0C0E] px-3 py-1.5 text-xs font-medium text-[#F4F4F5] hover:border-white/25 sm:self-center"
          >
            Retry Live DB
          </button>
        </div>
      )}

      {/* Error Banner */}
      {errorMsg && (
        <BentoCard spotlight="rose" className="p-5">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
            <div className="flex items-start gap-3">
              <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-rose-300" />
              <div>
                <p className="text-sm font-semibold text-[#F4F4F5]">
                  Could not load Clients Directory
                </p>
                <p className="mt-0.5 text-xs text-[#8E8E93]">{errorMsg}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => void loadClients(true)}
              className="inline-flex items-center gap-1.5 self-start rounded-xl bg-[#F4F4F5] px-3.5 py-2 text-xs font-semibold text-[#050505]"
            >
              Retry
            </button>
          </div>
        </BentoCard>
      )}

      {/* 3 Top Summary Bento Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <BentoCard spotlight="default" className="p-4">
          <span className="font-mono text-[10px] uppercase tracking-[0.15em] text-[#8E8E93]">
            TOTAL ACCOUNTS
          </span>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="font-mono text-2xl font-semibold text-[#F4F4F5] tabular-nums">
              {clients.length}
            </span>
            <span className="font-mono text-xs text-[#8E8E93]">
              {summaryStats.activeAccounts} active ·{" "}
              {summaryStats.pausedAccounts} paused
            </span>
          </div>
        </BentoCard>

        <BentoCard spotlight="default" className="p-4">
          <span className="font-mono text-[10px] uppercase tracking-[0.15em] text-[#8E8E93]">
            LINKED WORKSTREAMS
          </span>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="font-mono text-2xl font-semibold text-[#F4F4F5] tabular-nums">
              {summaryStats.totalLinkedItems}
            </span>
            <span className="font-mono text-xs text-sky-300">
              {summaryStats.activeLinkedItems} in flight
            </span>
          </div>
        </BentoCard>

        <BentoCard spotlight="emerald" className="p-4">
          <span className="font-mono text-[10px] uppercase tracking-[0.15em] text-[#8E8E93]">
            CLIENT PORTFOLIO VALUE
          </span>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="font-mono text-2xl font-semibold text-[#F4F4F5] tabular-nums">
              {formatCurrency(summaryStats.totalPortfolioValue)}
            </span>
            <span className="font-mono text-xs text-[#8E8E93]">USD</span>
          </div>
        </BentoCard>
      </div>

      {/* Search & Filters Bar */}
      <BentoCard interactive={false} className="p-4">
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-12">
          <div className="relative sm:col-span-6">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-zinc-500" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search organization, contact person, or email..."
              aria-label="Search clients"
              className="w-full rounded-xl border border-white/[0.09] bg-[#08080A] py-2 pl-9 pr-8 text-xs text-[#F4F4F5] placeholder:text-zinc-600 focus:border-white/30 focus:outline-none"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery("")}
                aria-label="Clear client search"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-zinc-500 hover:text-zinc-200"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          <div className="sm:col-span-3">
            <select
              aria-label="Filter by segment"
              value={segmentFilter}
              onChange={(e) => setSegmentFilter(e.target.value)}
              className="w-full rounded-xl border border-white/[0.09] bg-[#08080A] px-3 py-2 text-xs text-[#F4F4F5] focus:border-white/30 focus:outline-none"
            >
              <option value="all">All Segments</option>
              {CLIENT_SEGMENTS.map((seg) => (
                <option key={seg} value={seg}>
                  {seg.charAt(0).toUpperCase() + seg.slice(1)}
                </option>
              ))}
            </select>
          </div>

          <div className="sm:col-span-3">
            <select
              aria-label="Filter by account status"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="w-full rounded-xl border border-white/[0.09] bg-[#08080A] px-3 py-2 text-xs text-[#F4F4F5] focus:border-white/30 focus:outline-none"
            >
              <option value="all">All Statuses</option>
              {CLIENT_STATUSES.map((st) => (
                <option key={st} value={st}>
                  {st.charAt(0).toUpperCase() + st.slice(1)}
                </option>
              ))}
            </select>
          </div>
        </div>

        {hasActiveFilters && (
          <div className="mt-3 flex items-center justify-between border-t border-white/[0.07] pt-2.5 text-xs">
            <span className="font-mono text-[11px] text-[#8E8E93]">
              MATCHING {filteredClients.length} OF {clients.length} ACCOUNTS
            </span>
            <button
              type="button"
              onClick={resetFilters}
              className="inline-flex items-center gap-1 rounded-md border border-white/[0.1] bg-white/[0.04] px-2 py-0.5 text-[11px] text-zinc-200 hover:border-white/25"
            >
              <RotateCcw className="h-3 w-3" />
              Reset filters
            </button>
          </div>
        )}
      </BentoCard>

      {/* Directory Content */}
      {clients.length === 0 && !errorMsg ? (
        <BentoCard spotlight="default" className="px-6 py-14 text-center">
          <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-xl border border-white/[0.12] bg-[#111114] text-[#F4F4F5]">
            <Building2 className="h-5 w-5" />
          </div>
          <h2 className="mt-4 text-base font-semibold text-[#F4F4F5]">
            No Client Accounts Yet
          </h2>
          <p className="mx-auto mt-1 max-w-md text-xs leading-relaxed text-[#8E8E93]">
            Add your first client organization to link projects, delivery
            batches, and portfolio analytics.
          </p>
          <button
            type="button"
            onClick={handleOpenCreate}
            className="mt-5 inline-flex items-center gap-1.5 rounded-xl bg-[#F4F4F5] px-4 py-2 text-xs font-semibold text-[#050505] hover:bg-white"
          >
            <Plus className="h-3.5 w-3.5 stroke-[2.5]" />
            Add First Client
          </button>
        </BentoCard>
      ) : filteredClients.length === 0 ? (
        <BentoCard className="px-6 py-12 text-center">
          <p className="text-sm font-semibold text-[#F4F4F5]">
            No matching client accounts
          </p>
          <p className="mt-1 text-xs text-[#8E8E93]">
            Try clearing your search or segment/status filters.
          </p>
          <button
            type="button"
            onClick={resetFilters}
            className="mt-4 inline-flex items-center gap-1.5 rounded-xl border border-white/[0.14] bg-[#111114] px-3.5 py-2 text-xs font-medium text-[#F4F4F5] hover:border-white/25"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Clear Filters
          </button>
        </BentoCard>
      ) : (
        <>
          {/* Bento Cards Grid (always visible on mobile; visible on desktop when layoutMode === "bento") */}
          <div
            className={`grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3 ${
              layoutMode === "table" ? "md:hidden" : ""
            }`}
          >
            {filteredClients.map((client) => {
              const isToggling = togglingId === client.id;
              return (
                <BentoCard
                  key={client.id}
                  spotlight="default"
                  className="flex flex-col justify-between p-5"
                >
                  <div>
                    {/* Top Row: Segment + Interactive Active/Paused Toggle */}
                    <div className="flex items-center justify-between gap-2">
                      <SegmentBadge segment={client.segment} />
                      <button
                        type="button"
                        disabled={isToggling}
                        onClick={() => void handleToggleClientStatus(client)}
                        title="Click to toggle Active / Paused status"
                        className="inline-flex items-center gap-1.5 rounded-full transition-opacity hover:opacity-90 disabled:opacity-60"
                      >
                        {isToggling ? (
                          <span className="inline-flex items-center gap-1.5 rounded-full border border-white/[0.1] bg-white/[0.04] px-2.5 py-0.5 text-xs text-zinc-300">
                            <Loader2 className="h-3 w-3 animate-spin" />
                            Saving
                          </span>
                        ) : (
                          <ClientStatusBadge status={client.status} />
                        )}
                      </button>
                    </div>

                    {/* Organization & Contact Info */}
                    <h2 className="mt-3.5 truncate text-base font-semibold tracking-[-0.02em] text-[#F4F4F5]">
                      {client.organization}
                    </h2>
                    <div className="mt-1.5 space-y-1 text-xs text-[#8E8E93]">
                      <p className="flex items-center gap-2 truncate">
                        <User className="h-3.5 w-3.5 shrink-0 text-zinc-500" />
                        <span className="truncate text-zinc-300">
                          {client.name}
                        </span>
                      </p>
                      <p className="flex items-center gap-2 truncate font-mono text-[11px]">
                        <Mail className="h-3.5 w-3.5 shrink-0 text-zinc-500" />
                        <span className="truncate">{client.contact_label}</span>
                      </p>
                    </div>
                  </div>

                  {/* Portfolio Metrics + Actions */}
                  <div className="mt-5 space-y-3.5 border-t border-white/[0.07] pt-3.5">
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#8E8E93]">
                          LINKED ITEMS
                        </p>
                        <p className="mt-0.5 font-mono text-sm font-semibold text-[#F4F4F5]">
                          {client.total_items}{" "}
                          <span className="text-[11px] font-normal text-[#8E8E93]">
                            ({client.active_items} active)
                          </span>
                        </p>
                      </div>
                      <div className="text-right">
                        <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#8E8E93]">
                          TOTAL VALUE
                        </p>
                        <p className="mt-0.5 font-mono text-sm font-semibold text-[#F4F4F5] tabular-nums">
                          {formatCurrency(client.total_value)}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-2 border-t border-white/[0.06] pt-3">
                      <Link
                        href={`/workspace?client=${client.id}`}
                        className="inline-flex items-center gap-1 font-mono text-[11px] text-zinc-300 transition-colors hover:text-white"
                      >
                        <span>View Work Items</span>
                        <ArrowUpRight className="h-3.5 w-3.5" />
                      </Link>

                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => handleOpenEdit(client)}
                          aria-label={`Edit ${client.organization}`}
                          className="rounded-lg border border-white/[0.08] bg-[#111114] p-1.5 text-zinc-300 transition-colors hover:border-white/25 hover:text-white"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeletingTarget(client)}
                          aria-label={`Delete ${client.organization}`}
                          className="rounded-lg border border-white/[0.08] bg-[#111114] p-1.5 text-zinc-400 transition-colors hover:border-rose-500/35 hover:bg-rose-500/10 hover:text-rose-300"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                </BentoCard>
              );
            })}
          </div>

          {/* Desktop Directory Table View */}
          {layoutMode === "table" && (
            <BentoCard
              interactive={false}
              className="hidden overflow-hidden md:block"
            >
              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-left">
                  <thead>
                    <tr className="border-b border-white/[0.08] bg-[#09090B] font-mono text-[10px] uppercase tracking-[0.14em] text-[#8E8E93]">
                      <th className="px-4 py-3 font-medium">Organization</th>
                      <th className="px-4 py-3 font-medium">Primary Contact</th>
                      <th className="px-4 py-3 font-medium">Segment</th>
                      <th className="px-4 py-3 font-medium">Status Toggle</th>
                      <th className="px-4 py-3 text-right font-medium">
                        Linked Items
                      </th>
                      <th className="px-4 py-3 text-right font-medium">
                        Total Value
                      </th>
                      <th className="px-4 py-3 text-right font-medium">
                        Added
                      </th>
                      <th className="px-4 py-3 text-right font-medium">
                        Actions
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/[0.06] text-xs">
                    {filteredClients.map((client) => {
                      const isToggling = togglingId === client.id;
                      return (
                        <tr
                          key={client.id}
                          className="transition-colors hover:bg-white/[0.025]"
                        >
                          <td className="px-4 py-3.5 font-semibold text-[#F4F4F5]">
                            {client.organization}
                          </td>
                          <td className="px-4 py-3.5">
                            <p className="text-zinc-200">{client.name}</p>
                            <p className="font-mono text-[11px] text-[#8E8E93]">
                              {client.contact_label}
                            </p>
                          </td>
                          <td className="whitespace-nowrap px-4 py-3.5">
                            <SegmentBadge segment={client.segment} />
                          </td>
                          <td className="whitespace-nowrap px-4 py-3.5">
                            <button
                              type="button"
                              disabled={isToggling}
                              onClick={() =>
                                void handleToggleClientStatus(client)
                              }
                              className="inline-flex items-center"
                            >
                              {isToggling ? (
                                <span className="inline-flex items-center gap-1.5 rounded-full border border-white/[0.1] bg-white/[0.04] px-2.5 py-0.5 text-xs text-zinc-300">
                                  <Loader2 className="h-3 w-3 animate-spin" />
                                  Saving
                                </span>
                              ) : (
                                <ClientStatusBadge status={client.status} />
                              )}
                            </button>
                          </td>
                          <td className="whitespace-nowrap px-4 py-3.5 text-right font-mono">
                            <span className="font-semibold text-[#F4F4F5]">
                              {client.total_items}
                            </span>{" "}
                            <span className="text-[#8E8E93]">
                              ({client.active_items} active)
                            </span>
                          </td>
                          <td className="whitespace-nowrap px-4 py-3.5 text-right font-mono font-semibold text-[#F4F4F5] tabular-nums">
                            {formatCurrency(client.total_value)}
                          </td>
                          <td className="whitespace-nowrap px-4 py-3.5 text-right font-mono text-[11px] text-[#8E8E93]">
                            {formatFullDate(client.created_at)}
                          </td>
                          <td className="whitespace-nowrap px-4 py-3.5 text-right">
                            <div className="inline-flex items-center gap-1">
                              <Link
                                href={`/workspace?client=${client.id}`}
                                title="View client work items"
                                className="rounded-lg p-1.5 text-zinc-400 transition-colors hover:bg-white/[0.07] hover:text-white"
                              >
                                <ArrowUpRight className="h-3.5 w-3.5" />
                              </Link>
                              <button
                                type="button"
                                onClick={() => handleOpenEdit(client)}
                                aria-label={`Edit ${client.organization}`}
                                className="rounded-lg p-1.5 text-zinc-400 transition-colors hover:bg-white/[0.07] hover:text-white"
                              >
                                <Pencil className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => setDeletingTarget(client)}
                                aria-label={`Delete ${client.organization}`}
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
          )}
        </>
      )}

      {/* Create / Edit Slide-Over Drawer */}
      <ClientFormDrawer
        open={formOpen}
        mode={formMode}
        initialClient={editingClient}
        isSeedPreview={isSeedPreview}
        onClose={() => setFormOpen(false)}
        onSaved={handleClientSaved}
      />

      {/* Delete Confirmation Dialog */}
      <ConfirmDialog
        open={deletingTarget !== null}
        loading={deletingLoading}
        onCancel={() => setDeletingTarget(null)}
        onConfirm={() => void handleConfirmDelete()}
        title={
          deletingTarget
            ? `Remove ${deletingTarget.organization}?`
            : "Remove client?"
        }
        description={
          deletingTarget
            ? `This removes "${deletingTarget.organization}" (${deletingTarget.name}) from the client directory. Any ${deletingTarget.total_items} linked work items will be preserved and set to Unassigned.`
            : "This action cannot be undone."
        }
        confirmLabel="Remove Client"
      />
    </motion.div>
  );
}

function ClientsSkeleton() {
  return (
    <div className="space-y-5">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div className="space-y-2">
          <Skeleton className="h-5 w-48 rounded-full" />
          <Skeleton className="h-8 w-60" />
          <Skeleton className="h-4 w-80 max-w-full" />
        </div>
        <div className="flex gap-2">
          <Skeleton className="h-9 w-28 rounded-xl" />
          <Skeleton className="h-9 w-28 rounded-xl" />
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        {Array.from({ length: 3 }).map((_, idx) => (
          <BentoCard key={idx} interactive={false} className="space-y-2 p-4">
            <Skeleton className="h-3 w-28" />
            <Skeleton className="h-8 w-36" />
          </BentoCard>
        ))}
      </div>

      <BentoCard interactive={false} className="p-4">
        <Skeleton className="h-9 w-full rounded-xl" />
      </BentoCard>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {Array.from({ length: 5 }).map((_, idx) => (
          <BentoCard key={idx} interactive={false} className="space-y-4 p-5">
            <Skeleton className="h-5 w-24" />
            <Skeleton className="h-6 w-44" />
            <Skeleton className="h-12 w-full" />
            <Skeleton className="h-10 w-full" />
          </BentoCard>
        ))}
      </div>
    </div>
  );
}
