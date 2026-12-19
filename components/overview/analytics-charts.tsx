"use client";

import { useEffect, useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { BentoCard } from "@/components/ui/bento-card";
import { Skeleton } from "@/components/ui/skeleton";
import { WORK_STATUS_META } from "@/components/ui/status-badge";
import { formatCompactCurrency, formatCurrency } from "@/lib/format";
import type {
  CategoryMetricPoint,
  ClientMetricPoint,
  StatusMetricPoint,
} from "@/types";

interface AnalyticsChartsProps {
  valueByStatus: StatusMetricPoint[];
  byCategory: CategoryMetricPoint[];
  byClient: ClientMetricPoint[];
}

interface StatusTooltipProps {
  active?: boolean;
  payload?: Array<{ payload: StatusMetricPoint }>;
}

function StatusDarkTooltip({ active, payload }: StatusTooltipProps) {
  if (!active || !payload || payload.length === 0) return null;
  const item = payload[0].payload;
  const meta = WORK_STATUS_META[item.status];

  return (
    <div className="rounded-xl border border-white/[0.16] bg-[#0C0C0E]/95 px-3.5 py-2.5 shadow-2xl backdrop-blur-md">
      <div className="flex items-center gap-2">
        <span
          className={`h-2 w-2 rounded-full ${meta.dotClass} ${meta.glowClass}`}
        />
        <span className="text-xs font-medium text-[#F4F4F5]">{item.label}</span>
      </div>
      <div className="mt-2 space-y-1 border-t border-white/[0.08] pt-2 font-mono text-xs">
        <div className="flex items-center justify-between gap-5">
          <span className="text-[#8E8E93]">Value</span>
          <span className="font-semibold text-[#F4F4F5]">
            {formatCurrency(item.value)}
          </span>
        </div>
        <div className="flex items-center justify-between gap-5">
          <span className="text-[#8E8E93]">Volume</span>
          <span className="text-zinc-300">
            {item.count} {item.count === 1 ? "item" : "items"}
          </span>
        </div>
      </div>
    </div>
  );
}

interface AllocationDatum {
  name: string;
  shortName: string;
  subtitle?: string;
  value: number;
  count: number;
}

interface AllocationTooltipProps {
  active?: boolean;
  payload?: Array<{ payload: AllocationDatum }>;
}

function AllocationDarkTooltip({ active, payload }: AllocationTooltipProps) {
  if (!active || !payload || payload.length === 0) return null;
  const item = payload[0].payload;
  const avg = item.count > 0 ? Math.round(item.value / item.count) : 0;

  return (
    <div className="rounded-xl border border-white/[0.16] bg-[#0C0C0E]/95 px-3.5 py-2.5 shadow-2xl backdrop-blur-md">
      <p className="text-xs font-semibold text-[#F4F4F5]">{item.name}</p>
      {item.subtitle && (
        <p className="text-[11px] text-[#8E8E93]">{item.subtitle}</p>
      )}
      <div className="mt-2 space-y-1 border-t border-white/[0.08] pt-2 font-mono text-xs">
        <div className="flex items-center justify-between gap-5">
          <span className="text-[#8E8E93]">Pipeline</span>
          <span className="font-semibold text-[#F4F4F5]">
            {formatCurrency(item.value)}
          </span>
        </div>
        <div className="flex items-center justify-between gap-5">
          <span className="text-[#8E8E93]">Volume</span>
          <span className="text-zinc-300">
            {item.count} {item.count === 1 ? "item" : "items"}
          </span>
        </div>
        <div className="flex items-center justify-between gap-5">
          <span className="text-[#8E8E93]">Avg / Item</span>
          <span className="text-zinc-300">{formatCurrency(avg)}</span>
        </div>
      </div>
    </div>
  );
}

function truncateLabel(text: string, max = 16): string {
  if (text.length <= max) return text;
  return `${text.slice(0, max - 1)}…`;
}

export function AnalyticsCharts({
  valueByStatus,
  byCategory,
  byClient,
}: AnalyticsChartsProps) {
  const [mounted, setMounted] = useState(false);
  const [dimension, setDimension] = useState<"category" | "client">("category");

  useEffect(() => {
    setMounted(true);
  }, []);

  const allocationData: AllocationDatum[] =
    dimension === "category"
      ? byCategory.slice(0, 6).map((c) => ({
          name: c.category,
          shortName: truncateLabel(c.category, 17),
          value: c.value,
          count: c.count,
        }))
      : byClient.slice(0, 6).map((cl) => ({
          name: cl.organization,
          shortName: truncateLabel(cl.organization, 17),
          subtitle: cl.name,
          value: cl.value,
          count: cl.count,
        }));

  const hasStatusValue = valueByStatus.some((s) => s.value > 0 || s.count > 0);

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
      {/* Chart (a): Value by Status */}
      <BentoCard className="flex flex-col p-5 lg:col-span-6">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#8E8E93]">
              CHART A · WORKFLOW DISTRIBUTION
            </p>
            <h2 className="mt-1 text-base font-semibold tracking-[-0.02em] text-[#F4F4F5]">
              Value by Status
            </h2>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {valueByStatus
              .filter((s) => s.status !== "cancelled")
              .map((s) => (
                <span
                  key={s.status}
                  className="inline-flex items-center gap-1.5 rounded-full border border-white/[0.06] bg-white/[0.02] px-2 py-0.5 font-mono text-[10px] text-zinc-400"
                >
                  <span
                    className={`h-1.5 w-1.5 rounded-full ${WORK_STATUS_META[s.status].dotClass}`}
                  />
                  {s.count}
                </span>
              ))}
          </div>
        </div>

        <div className="mt-5 h-[265px] w-full min-w-0">
          {!mounted ? (
            <Skeleton className="h-full w-full rounded-xl" />
          ) : !hasStatusValue ? (
            <div className="flex h-full items-center justify-center rounded-xl border border-dashed border-white/[0.08] text-xs text-[#8E8E93]">
              No work items recorded yet.
            </div>
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={valueByStatus}
                margin={{ top: 8, right: 8, left: -12, bottom: 4 }}
              >
                <CartesianGrid
                  stroke="rgba(255,255,255,0.05)"
                  strokeDasharray="3 3"
                  vertical={false}
                />
                <XAxis
                  dataKey="label"
                  tick={{
                    fill: "#8E8E93",
                    fontSize: 11,
                  }}
                  axisLine={{ stroke: "rgba(255,255,255,0.08)" }}
                  tickLine={false}
                />
                <YAxis
                  tickFormatter={(v: number) => formatCompactCurrency(v)}
                  tick={{
                    fill: "#8E8E93",
                    fontSize: 11,
                    fontFamily: "var(--font-jetbrains-mono)",
                  }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  cursor={{ fill: "rgba(255,255,255,0.035)" }}
                  content={<StatusDarkTooltip />}
                />
                <Bar dataKey="value" radius={[6, 6, 2, 2]} maxBarSize={44}>
                  {valueByStatus.map((entry) => (
                    <Cell
                      key={entry.status}
                      fill={WORK_STATUS_META[entry.status].barColor}
                      fillOpacity={entry.status === "cancelled" ? 0.45 : 0.85}
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          )}
        </div>
      </BentoCard>

      {/* Chart (b): Value & Volume by Category or Client (Horizontal Bar Chart) */}
      <BentoCard className="flex flex-col p-5 lg:col-span-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#8E8E93]">
              CHART B · PORTFOLIO CONCENTRATION
            </p>
            <h2 className="mt-1 text-base font-semibold tracking-[-0.02em] text-[#F4F4F5]">
              Value &amp; Volume by{" "}
              {dimension === "category" ? "Category" : "Client"}
            </h2>
          </div>

          <div
            role="tablist"
            aria-label="Breakdown dimension"
            className="inline-flex rounded-xl border border-white/[0.08] bg-[#08080A] p-0.5 text-xs"
          >
            <button
              type="button"
              role="tab"
              aria-selected={dimension === "category"}
              onClick={() => setDimension("category")}
              className={`rounded-lg px-2.5 py-1 text-xs font-medium transition-colors ${
                dimension === "category"
                  ? "bg-[#F4F4F5] text-[#050505]"
                  : "text-[#8E8E93] hover:text-zinc-200"
              }`}
            >
              By Category
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={dimension === "client"}
              onClick={() => setDimension("client")}
              className={`rounded-lg px-2.5 py-1 text-xs font-medium transition-colors ${
                dimension === "client"
                  ? "bg-[#F4F4F5] text-[#050505]"
                  : "text-[#8E8E93] hover:text-zinc-200"
              }`}
            >
              By Client
            </button>
          </div>
        </div>

        <div className="mt-5 h-[265px] w-full min-w-0">
          {!mounted ? (
            <Skeleton className="h-full w-full rounded-xl" />
          ) : allocationData.length === 0 ? (
            <div className="flex h-full items-center justify-center rounded-xl border border-dashed border-white/[0.08] text-xs text-[#8E8E93]">
              No active portfolio records to visualize.
            </div>
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={allocationData}
                layout="vertical"
                margin={{ top: 4, right: 16, left: 4, bottom: 4 }}
              >
                <CartesianGrid
                  stroke="rgba(255,255,255,0.05)"
                  strokeDasharray="3 3"
                  horizontal={false}
                />
                <XAxis
                  type="number"
                  tickFormatter={(v: number) => formatCompactCurrency(v)}
                  tick={{
                    fill: "#8E8E93",
                    fontSize: 11,
                    fontFamily: "var(--font-jetbrains-mono)",
                  }}
                  axisLine={{ stroke: "rgba(255,255,255,0.08)" }}
                  tickLine={false}
                />
                <YAxis
                  type="category"
                  dataKey="shortName"
                  width={118}
                  tick={{
                    fill: "#D4D4D8",
                    fontSize: 11,
                  }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  cursor={{ fill: "rgba(255,255,255,0.035)" }}
                  content={<AllocationDarkTooltip />}
                />
                <Bar dataKey="value" radius={[2, 6, 6, 2]} maxBarSize={24}>
                  {allocationData.map((entry, idx) => (
                    <Cell
                      key={entry.name}
                      fill={idx === 0 ? "#F4F4F5" : "#A1A1AA"}
                      fillOpacity={Math.max(0.35, 0.92 - idx * 0.11)}
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          )}
        </div>
      </BentoCard>
    </div>
  );
}
