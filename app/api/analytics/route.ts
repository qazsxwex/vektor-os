import { NextResponse } from "next/server";
import { handleDatabaseError } from "@/lib/api-utils";
import { getSupabaseClient } from "@/lib/supabase";
import {
  enrichWorkItem,
  STATUS_LABELS,
  WORK_ITEM_RELATIONS_SELECT,
  type RawWorkItemRow,
} from "@/lib/work-item-utils";
import {
  WORK_ITEM_STATUSES,
  type AnalyticsSummary,
  type CategoryMetricPoint,
  type ClientMetricPoint,
  type StatusMetricPoint,
} from "@/types";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const supabase = getSupabaseClient();
    const { data, error } = await supabase
      .from("work_items")
      .select(WORK_ITEM_RELATIONS_SELECT)
      .order("due_at", { ascending: true });

    if (error) return handleDatabaseError(error);

    const nowMs = Date.now();
    const workItems = ((data ?? []) as RawWorkItemRow[]).map((row) =>
      enrichWorkItem(row, nowMs)
    );

    const nonCancelled = workItems.filter((item) => item.status !== "cancelled");
    const activeItems = workItems.filter(
      (item) => item.status !== "completed" && item.status !== "cancelled"
    );

    const totalPipelineValue = nonCancelled.reduce(
      (sum, item) => sum + item.amount,
      0
    );
    const activePipelineValue = activeItems.reduce(
      (sum, item) => sum + item.amount,
      0
    );
    const completedValue = workItems
      .filter((item) => item.status === "completed")
      .reduce((sum, item) => sum + item.amount, 0);

    const overdueItems = activeItems.filter((item) => item.is_overdue);
    const highPriorityActiveItems = activeItems.filter(
      (item) => item.priority === "high"
    );
    const atRiskItems = activeItems.filter(
      (item) => item.is_overdue || item.priority === "high"
    );

    const averageCompletionRate =
      nonCancelled.length > 0
        ? Math.round(
            nonCancelled.reduce(
              (sum, item) => sum + item.checklist_completion_pct,
              0
            ) / nonCancelled.length
          )
        : 0;

    // Chart (a): Value by Status
    const valueByStatus: StatusMetricPoint[] = WORK_ITEM_STATUSES.map(
      (status) => {
        const matching = workItems.filter((item) => item.status === status);
        return {
          status,
          label: STATUS_LABELS[status],
          value: matching.reduce((sum, item) => sum + item.amount, 0),
          count: matching.length,
        };
      }
    );

    // Chart (b1): Value & Volume by Category (excluding cancelled)
    const categoryMap = new Map<string, CategoryMetricPoint>();
    for (const item of nonCancelled) {
      const existing = categoryMap.get(item.category) ?? {
        category: item.category,
        value: 0,
        count: 0,
      };
      existing.value += item.amount;
      existing.count += 1;
      categoryMap.set(item.category, existing);
    }
    const byCategory = Array.from(categoryMap.values()).sort(
      (a, b) => b.value - a.value
    );

    // Chart (b2): Value & Volume by Client (excluding cancelled)
    const clientMap = new Map<string, ClientMetricPoint>();
    for (const item of nonCancelled) {
      const key = item.client?.id ?? "unassigned";
      const existing = clientMap.get(key) ?? {
        client_id: key,
        name: item.client?.name ?? "Internal",
        organization: item.client?.organization ?? "Unassigned",
        value: 0,
        count: 0,
      };
      existing.value += item.amount;
      existing.count += 1;
      clientMap.set(key, existing);
    }
    const byClient = Array.from(clientMap.values()).sort(
      (a, b) => b.value - a.value
    );

    // Needs Attention: overdue first, then high-priority, earliest due date first
    const needsAttention = [...atRiskItems].sort((a, b) => {
      if (a.is_overdue !== b.is_overdue) {
        return a.is_overdue ? -1 : 1;
      }
      if (a.priority !== b.priority) {
        return a.priority === "high" ? -1 : 1;
      }
      return new Date(a.due_at).getTime() - new Date(b.due_at).getTime();
    });

    const summary: AnalyticsSummary = {
      kpis: {
        total_pipeline_value: totalPipelineValue,
        active_pipeline_value: activePipelineValue,
        completed_value: completedValue,
        active_work_items: activeItems.length,
        total_work_items: workItems.length,
        overdue_at_risk_count: atRiskItems.length,
        overdue_count: overdueItems.length,
        high_priority_active_count: highPriorityActiveItems.length,
        average_completion_rate: averageCompletionRate,
      },
      value_by_status: valueByStatus,
      by_category: byCategory,
      by_client: byClient,
      needs_attention: needsAttention,
    };

    return NextResponse.json({ data: summary });
  } catch (err) {
    return handleDatabaseError(err);
  }
}
