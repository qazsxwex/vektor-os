"use client";

import { motion } from "framer-motion";
import {
  AlertTriangle,
  ArrowRight,
  ArrowUpRight,
  CheckCircle2,
  Database,
  Plus,
  RefreshCw,
} from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { AnalyticsCharts } from "@/components/overview/analytics-charts";
import { BentoCard } from "@/components/ui/bento-card";
import { Skeleton } from "@/components/ui/skeleton";
import {
  PriorityMicroBadge,
  WORK_STATUS_META,
} from "@/components/ui/status-badge";
import { StatusSelect } from "@/components/ui/status-select";
import { useToast } from "@/components/ui/toast-provider";
import {
  formatCurrency,
  formatDueCountdown,
  formatShortDate,
} from "@/lib/format";
import { SEED_PREVIEW_ANALYTICS } from "@/lib/preview-snapshot";
import type { AnalyticsSummary, WorkItemStatus } from "@/types";

export function OverviewDashboard() {
  const { pushToast } = useToast();
  const [summary, setSummary] = useState<AnalyticsSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [isSeedPreview, setIsSeedPreview] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [updatingId, setUpdatingId] = useState<string | null>(null);

  const loadAnalytics = useCallback(async (isManualRefresh = false) => {
    if (isManualRefresh) {
      setRefreshing(true);
    } else {
      setLoading(true);
    }
    setErrorMsg(null);

    try {
      const res = await fetch("/api/analytics", { cache: "no-store" });
      const json = await res.json();

      if (res.status === 503 && json?.error?.code === "SUPABASE_NOT_CONFIGURED") {
        setIsSeedPreview(true);
        setSummary(SEED_PREVIEW_ANALYTICS);
        return;
      }

      if (!res.ok) {
        throw new Error(
          json?.error?.message ?? "Failed to load executive analytics."
        );
      }

      setIsSeedPreview(false);
      setSummary(json.data as AnalyticsSummary);
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : "Unexpected network error loading analytics."
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void loadAnalytics(false);
  }, [loadAnalytics]);

  const handleQuickStatusChange = async (
    workItemId: string,
    code: string,
    nextStatus: WorkItemStatus
  ) => {
    if (isSeedPreview) {
      pushToast({
        tone: "info",
        title: "Read-Only Preview Mode",
        description:
          "Configure NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY in .env.local to persist changes.",
      });
      return;
    }

    setUpdatingId(workItemId);
    try {
      const res = await fetch(`/api/work-items/${workItemId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: nextStatus }),
      });
      const json = await res.json();

      if (!res.ok) {
        throw new Error(json?.error?.message ?? "Could not update status.");
      }

      pushToast({
        tone: "success",
        title: `${code} status updated`,
        description: `Moved to ${WORK_STATUS_META[nextStatus].label}.`,
      });
      await loadAnalytics(true);
    } catch (err) {
      pushToast({
        tone: "error",
        title: "Status update failed",
        description:
          err instanceof Error ? err.message : "Could not reach server.",
      });
    } finally {
      setUpdatingId(null);
    }
  };

  if (loading) {
    return <OverviewSkeleton />;
  }

  if (errorMsg || !summary) {
    return (
      <div className="space-y-6">
        <HeaderBar
          onRefresh={() => void loadAnalytics(true)}
          refreshing={refreshing}
        />
        <BentoCard spotlight="rose" className="p-6">
          <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-center">
            <div className="flex items-start gap-3.5">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-rose-500/30 bg-rose-500/10 text-rose-300">
                <AlertTriangle className="h-5 w-5" />
              </div>
              <div>
                <h2 className="text-sm font-semibold text-[#F4F4F5]">
                  Analytics Feed Unavailable
                </h2>
                <p className="mt-1 max-w-xl text-xs leading-relaxed text-[#8E8E93]">
                  {errorMsg ??
                    "Unable to query Supabase tables. Verify that supabase/schema.sql has been executed in your Supabase SQL Editor."}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => void loadAnalytics(true)}
              className="inline-flex items-center gap-2 rounded-xl bg-[#F4F4F5] px-3.5 py-2 text-xs font-semibold text-[#050505] transition-colors hover:bg-white"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Retry Query
            </button>
          </div>
        </BentoCard>
      </div>
    );
  }

  const { kpis, value_by_status, by_category, by_client, needs_attention } =
    summary;

  const totalPipelineSafe = Math.max(1, kpis.total_pipeline_value);
  const completedRatioPct = Math.min(
    100,
    Math.round((kpis.completed_value / totalPipelineSafe) * 100)
  );
  const filledMatrixSegments = Math.round(
    (kpis.average_completion_rate / 100) * 16
  );

  const inProgressCount =
    value_by_status.find((s) => s.status === "in_progress")?.count ?? 0;
  const reviewCount =
    value_by_status.find((s) => s.status === "review")?.count ?? 0;
  const backlogCount =
    value_by_status.find((s) => s.status === "backlog")?.count ?? 0;

  return (
    <motion.div
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
      className="space-y-6"
    >
      <HeaderBar
        onRefresh={() => void loadAnalytics(true)}
        refreshing={refreshing}
      />

      {/* Setup Banner when .env.local is not configured yet */}
      {isSeedPreview && (
        <div className="flex flex-col justify-between gap-3 rounded-2xl border border-amber-400/25 bg-amber-500/[0.05] px-4 py-3.5 sm:flex-row sm:items-center">
          <div className="flex items-start gap-3">
            <Database className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" />
            <div className="text-xs">
              <p className="font-medium text-[#F4F4F5]">
                Supabase credentials not detected in{" "}
                <code className="rounded bg-white/[0.07] px-1.5 py-0.5 font-mono text-[11px]">
                  .env.local
                </code>{" "}
                — showing read-only seed snapshot
              </p>
              <p className="mt-0.5 text-[#8E8E93]">
                Add <code className="font-mono">NEXT_PUBLIC_SUPABASE_URL</code>{" "}
                &amp;{" "}
                <code className="font-mono">NEXT_PUBLIC_SUPABASE_ANON_KEY</code>{" "}
                and run{" "}
                <code className="font-mono">supabase/schema.sql</code> +{" "}
                <code className="font-mono">supabase/seed.sql</code> for live
                persistence.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => void loadAnalytics(true)}
            className="inline-flex shrink-0 items-center gap-1.5 self-start rounded-xl border border-white/[0.14] bg-[#0C0C0E] px-3 py-1.5 text-xs font-medium text-[#F4F4F5] transition-colors hover:border-white/25 sm:self-center"
          >
            <RefreshCw
              className={`h-3.5 w-3.5 ${refreshing ? "animate-spin" : ""}`}
            />
            Check Connection
          </button>
        </div>
      )}

      {/* 4 Primary Bento KPI Cards */}
      <section
        aria-label="Key Performance Indicators"
        className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4"
      >
        {/* KPI 1: Total Pipeline Value */}
        <BentoCard spotlight="default" className="flex flex-col justify-between p-5">
          <div className="flex items-center justify-between gap-2">
            <span className="whitespace-nowrap font-mono text-[10px] uppercase tracking-[0.12em] text-[#8E8E93]">
              01 / PIPELINE VALUE
            </span>
            <span className="shrink-0 rounded-md border border-white/[0.08] bg-white/[0.03] px-1.5 py-0.5 font-mono text-[10px] text-zinc-300">
              USD
            </span>
          </div>
          <div className="my-4">
            <p className="font-mono text-2xl font-semibold tracking-[-0.03em] text-[#F4F4F5] tabular-nums sm:text-3xl">
              {formatCurrency(kpis.total_pipeline_value)}
            </p>
            <p className="mt-1 text-xs text-[#8E8E93]">
              Active {formatCurrency(kpis.active_pipeline_value)} · Realized{" "}
              {formatCurrency(kpis.completed_value)}
            </p>
          </div>
          <div>
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/[0.07]">
              <div
                className="h-full rounded-full bg-[#F4F4F5] transition-all duration-500"
                style={{ width: `${Math.max(6, completedRatioPct)}%` }}
              />
            </div>
            <div className="mt-1.5 flex items-center justify-between font-mono text-[10px] text-[#8E8E93]">
              <span>REALIZED SHARE</span>
              <span className="text-zinc-300">{completedRatioPct}%</span>
            </div>
          </div>
        </BentoCard>

        {/* KPI 2: Active Work Items */}
        <BentoCard spotlight="default" className="flex flex-col justify-between p-5">
          <div className="flex items-center justify-between gap-2">
            <span className="whitespace-nowrap font-mono text-[10px] uppercase tracking-[0.12em] text-[#8E8E93]">
              02 / ACTIVE ITEMS
            </span>
            <span className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap font-mono text-[10px] text-sky-300">
              <span className="h-1.5 w-1.5 rounded-full bg-sky-400 shadow-[0_0_6px_rgba(56,189,248,0.7)]" />
              IN FLIGHT
            </span>
          </div>
          <div className="my-4 flex items-baseline gap-2">
            <p className="font-mono text-2xl font-semibold tracking-[-0.03em] text-[#F4F4F5] tabular-nums sm:text-3xl">
              {kpis.active_work_items}
            </p>
            <span className="font-mono text-xs text-[#8E8E93]">
              / {kpis.total_work_items} total
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-3 border-t border-white/[0.07] pt-3 font-mono text-[11px] text-zinc-300">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-1.5 w-1.5 rounded-full bg-sky-400" />
              {inProgressCount} active
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-1.5 w-1.5 rounded-full bg-amber-400" />
              {reviewCount} review
            </span>
            <span className="inline-flex items-center gap-1.5 text-[#8E8E93]">
              <span className="h-1.5 w-1.5 rounded-full bg-zinc-500" />
              {backlogCount} backlog
            </span>
          </div>
        </BentoCard>

        {/* KPI 3: Overdue / At-Risk Count */}
        <BentoCard
          spotlight={kpis.overdue_count > 0 ? "rose" : "default"}
          className="flex flex-col justify-between p-5"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="whitespace-nowrap font-mono text-[10px] uppercase tracking-[0.12em] text-[#8E8E93]">
              03 / AT-RISK QUEUE
            </span>
            {kpis.overdue_count > 0 ? (
              <span className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border border-rose-500/30 bg-rose-500/[0.1] px-2 py-0.5 font-mono text-[10px] text-rose-200">
                <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-rose-400" />
                ALERT
              </span>
            ) : (
              <span className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap font-mono text-[10px] text-emerald-300">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                NOMINAL
              </span>
            )}
          </div>
          <div className="my-4 flex items-baseline gap-2">
            <p className="font-mono text-2xl font-semibold tracking-[-0.03em] text-[#F4F4F5] tabular-nums sm:text-3xl">
              {kpis.overdue_at_risk_count}
            </p>
            <span className="text-xs text-[#8E8E93]">flagged items</span>
          </div>
          <div className="flex items-center justify-between border-t border-white/[0.07] pt-3 font-mono text-[11px]">
            <span
              className={
                kpis.overdue_count > 0 ? "text-rose-300" : "text-[#8E8E93]"
              }
            >
              {kpis.overdue_count} overdue
            </span>
            <span className="text-zinc-400">
              {kpis.high_priority_active_count} high priority
            </span>
          </div>
        </BentoCard>

        {/* KPI 4: Average Completion Rate (%) with Nothing-OS Dot-Matrix Meter */}
        <BentoCard spotlight="emerald" className="flex flex-col justify-between p-5">
          <div className="flex items-center justify-between gap-2">
            <span className="whitespace-nowrap font-mono text-[10px] uppercase tracking-[0.12em] text-[#8E8E93]">
              04 / COMPLETION
            </span>
            <span className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap font-mono text-[10px] text-emerald-300">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 shadow-[0_0_6px_rgba(16,185,129,0.7)]" />
              AVG RATE
            </span>
          </div>
          <div className="my-4">
            <p className="font-mono text-2xl font-semibold tracking-[-0.03em] text-[#F4F4F5] tabular-nums sm:text-3xl">
              {kpis.average_completion_rate}%
            </p>
            <p className="mt-1 text-xs text-[#8E8E93]">
              Weighted across task checklists
            </p>
          </div>
          <div>
            <div
              aria-hidden="true"
              className="grid grid-cols-16 gap-1"
            >
              {Array.from({ length: 16 }).map((_, idx) => (
                <span
                  key={idx}
                  className={`h-2.5 rounded-[2px] transition-colors ${
                    idx < filledMatrixSegments
                      ? "bg-[#F4F4F5]"
                      : "bg-white/[0.08]"
                  }`}
                />
              ))}
            </div>
          </div>
        </BentoCard>
      </section>

      {/* 2 Interactive Recharts Visualizations */}
      <section aria-label="Operational Analytics Charts">
        <AnalyticsCharts
          valueByStatus={value_by_status}
          byCategory={by_category}
          byClient={by_client}
        />
      </section>

      {/* "Needs Attention" Live Bento Action Panel */}
      <section aria-label="Needs Attention Risk Queue">
        <BentoCard
          spotlight={kpis.overdue_count > 0 ? "rose" : "none"}
          className="p-5 sm:p-6"
        >
          <div className="flex flex-col justify-between gap-3 border-b border-white/[0.08] pb-4 sm:flex-row sm:items-center">
            <div>
              <div className="flex items-center gap-2">
                <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#8E8E93]">
                  DECISION QUEUE · LIVE TRIAGE
                </span>
                <span className="rounded-full border border-white/[0.1] bg-white/[0.04] px-2 py-0.5 font-mono text-[10px] text-[#F4F4F5]">
                  {needs_attention.length}
                </span>
              </div>
              <h2 className="mt-1 text-base font-semibold tracking-[-0.02em] text-[#F4F4F5]">
                Needs Attention
              </h2>
              <p className="mt-0.5 text-xs text-[#8E8E93]">
                Overdue deadlines and high-priority deliverables requiring
                immediate managerial action.
              </p>
            </div>

            <Link
              href="/workspace"
              className="inline-flex items-center gap-1.5 self-start rounded-xl border border-white/[0.12] bg-[#111114] px-3.5 py-2 text-xs font-medium text-[#F4F4F5] transition-colors hover:border-white/25 sm:self-center"
            >
              Open Full Workspace
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          {needs_attention.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-12 text-center">
              <div className="flex h-10 w-10 items-center justify-center rounded-full border border-emerald-400/25 bg-emerald-500/10 text-emerald-300">
                <CheckCircle2 className="h-5 w-5" />
              </div>
              <p className="mt-3 text-sm font-medium text-[#F4F4F5]">
                All Clear — Zero At-Risk Items
              </p>
              <p className="mt-1 max-w-md text-xs text-[#8E8E93]">
                Every active deliverable is currently on schedule with no
                high-risk bottlenecks.
              </p>
            </div>
          ) : (
            <div className="mt-4 divide-y divide-white/[0.06]">
              {needs_attention.map((item) => {
                const dueInfo = formatDueCountdown(item.due_at, item.status);
                return (
                  <div
                    key={item.id}
                    className="flex flex-col justify-between gap-4 py-4 first:pt-1 last:pb-1 lg:flex-row lg:items-center"
                  >
                    {/* Left: Code, Title, Client & Category */}
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="rounded-md border border-white/[0.1] bg-[#111114] px-2 py-0.5 font-mono text-xs font-medium text-[#F4F4F5]">
                          {item.code}
                        </span>
                        <PriorityMicroBadge
                          priority={item.priority}
                          isOverdue={item.is_overdue}
                        />
                        <span className="rounded-md border border-white/[0.07] bg-white/[0.02] px-2 py-0.5 text-[11px] text-[#8E8E93]">
                          {item.category}
                        </span>
                      </div>

                      <div className="mt-2 flex flex-wrap items-baseline gap-x-2.5 gap-y-1">
                        <Link
                          href={`/workspace?inspect=${item.id}`}
                          className="text-sm font-medium text-[#F4F4F5] transition-colors hover:text-white hover:underline"
                        >
                          {item.title}
                        </Link>
                        {item.client && (
                          <span className="text-xs text-[#8E8E93]">
                            · {item.client.organization}
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Right: Progress, Due Countdown, Value, & Instant Status Switch */}
                    <div className="flex flex-wrap items-center justify-between gap-3 sm:gap-5 lg:justify-end">
                      {/* Checklist Progress */}
                      <div className="min-w-[104px]">
                        <div className="flex items-center justify-between font-mono text-[11px]">
                          <span className="text-[#8E8E93]">Progress</span>
                          <span className="text-zinc-200">
                            {item.checklist_completion_pct}%
                          </span>
                        </div>
                        <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-white/[0.07]">
                          <div
                            className={`h-full rounded-full transition-all ${
                              item.is_overdue ? "bg-rose-400" : "bg-[#F4F4F5]"
                            }`}
                            style={{
                              width: `${Math.max(4, item.checklist_completion_pct)}%`,
                            }}
                          />
                        </div>
                      </div>

                      {/* Due Date & Countdown */}
                      <div className="text-left sm:text-right">
                        <p
                          className={`font-mono text-xs font-medium ${
                            dueInfo.tone === "overdue"
                              ? "text-rose-300"
                              : dueInfo.tone === "urgent"
                                ? "text-amber-300"
                                : "text-zinc-200"
                          }`}
                        >
                          {dueInfo.label}
                        </p>
                        <p className="font-mono text-[10px] text-[#8E8E93]">
                          DUE {formatShortDate(item.due_at)}
                        </p>
                      </div>

                      {/* Financial Value */}
                      <div className="min-w-[78px] text-left sm:text-right">
                        <p className="font-mono text-xs font-semibold text-[#F4F4F5] tabular-nums">
                          {formatCurrency(item.amount)}
                        </p>
                        <p className="font-mono text-[10px] text-[#8E8E93]">
                          {item.checklist_done_count}/{item.checklist_total_count}{" "}
                          tasks
                        </p>
                      </div>

                      {/* Instant Status Switcher + Inspect link */}
                      <div className="flex items-center gap-2">
                        <StatusSelect
                          compact
                          value={item.status}
                          loading={updatingId === item.id}
                          onChange={(next) =>
                            void handleQuickStatusChange(
                              item.id,
                              item.code,
                              next
                            )
                          }
                          ariaLabel={`Update status for ${item.code}`}
                        />
                        <Link
                          href={`/workspace?inspect=${item.id}`}
                          aria-label={`Inspect ${item.code}`}
                          className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-white/[0.1] bg-[#111114] text-zinc-300 transition-colors hover:border-white/25 hover:text-white"
                        >
                          <ArrowUpRight className="h-3.5 w-3.5" />
                        </Link>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </BentoCard>
      </section>
    </motion.div>
  );
}

function HeaderBar({
  onRefresh,
  refreshing,
}: {
  onRefresh: () => void;
  refreshing: boolean;
}) {
  return (
    <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
      <div>
        <div className="inline-flex items-center gap-2 rounded-full border border-white/[0.08] bg-[#0C0C0E] px-2.5 py-1">
          <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 shadow-[0_0_8px_rgba(16,185,129,0.8)]" />
          <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-zinc-300">
            EXECUTIVE OVERVIEW · REAL-TIME TELEMETRY
          </span>
        </div>
        <h1 className="mt-2.5 text-2xl font-semibold tracking-[-0.03em] text-[#F4F4F5] sm:text-3xl">
          Operations Command
        </h1>
        <p className="mt-1 text-xs text-[#8E8E93] sm:text-sm">
          Live pipeline value, workflow velocity, and risk triage across all
          client engagements and orders.
        </p>
      </div>

      <div className="flex items-center gap-2.5">
        <button
          type="button"
          onClick={onRefresh}
          disabled={refreshing}
          className="inline-flex items-center gap-2 rounded-xl border border-white/[0.1] bg-[#0C0C0E] px-3.5 py-2 text-xs font-medium text-[#F4F4F5] transition-colors hover:border-white/25 disabled:opacity-60"
        >
          <RefreshCw
            className={`h-3.5 w-3.5 text-zinc-400 ${
              refreshing ? "animate-spin" : ""
            }`}
          />
          <span>Sync</span>
        </button>
        <Link
          href="/workspace?new=1"
          className="inline-flex items-center gap-1.5 rounded-xl bg-[#F4F4F5] px-3.5 py-2 text-xs font-semibold text-[#050505] transition-colors hover:bg-white"
        >
          <Plus className="h-3.5 w-3.5 stroke-[2.5]" />
          <span>New Work Item</span>
        </Link>
      </div>
    </div>
  );
}

function OverviewSkeleton() {
  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div className="space-y-2">
          <Skeleton className="h-5 w-52 rounded-full" />
          <Skeleton className="h-8 w-64" />
          <Skeleton className="h-4 w-80 max-w-full" />
        </div>
        <div className="flex gap-2">
          <Skeleton className="h-9 w-20 rounded-xl" />
          <Skeleton className="h-9 w-32 rounded-xl" />
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 4 }).map((_, idx) => (
          <BentoCard key={idx} interactive={false} className="space-y-4 p-5">
            <Skeleton className="h-3 w-28" />
            <Skeleton className="h-9 w-36" />
            <Skeleton className="h-3 w-full" />
          </BentoCard>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <BentoCard interactive={false} className="p-5 lg:col-span-6">
          <Skeleton className="h-4 w-40" />
          <Skeleton className="mt-5 h-[265px] w-full rounded-xl" />
        </BentoCard>
        <BentoCard interactive={false} className="p-5 lg:col-span-6">
          <Skeleton className="h-4 w-44" />
          <Skeleton className="mt-5 h-[265px] w-full rounded-xl" />
        </BentoCard>
      </div>

      <BentoCard interactive={false} className="space-y-4 p-6">
        <Skeleton className="h-5 w-48" />
        {Array.from({ length: 3 }).map((_, idx) => (
          <Skeleton key={idx} className="h-16 w-full rounded-xl" />
        ))}
      </BentoCard>
    </div>
  );
}
