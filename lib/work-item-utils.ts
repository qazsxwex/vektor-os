import { getSupabaseClient } from "@/lib/supabase";
import type {
  ChecklistItem,
  WorkItem,
  WorkItemClientSummary,
  WorkItemStatus,
  WorkItemWithRelations,
} from "@/types";

export const WORK_ITEM_RELATIONS_SELECT = `
  *,
  client:clients(id, name, organization, segment, status),
  checklist_items(id, work_item_id, title, qty, unit_price, is_done, created_at)
`;

export const STATUS_LABELS: Record<WorkItemStatus, string> = {
  backlog: "Backlog",
  in_progress: "In Progress",
  review: "In Review",
  completed: "Completed",
  cancelled: "Cancelled",
};

const FALLBACK_STATUS_PROGRESS: Record<WorkItemStatus, number> = {
  backlog: 0,
  in_progress: 45,
  review: 75,
  completed: 100,
  cancelled: 0,
};

export interface RawWorkItemRow extends WorkItem {
  client?: WorkItemClientSummary | WorkItemClientSummary[] | null;
  checklist_items?: ChecklistItem[] | null;
}

export function isWorkItemOverdue(
  status: WorkItemStatus,
  dueAt: string,
  nowMs = Date.now()
): boolean {
  if (status === "completed" || status === "cancelled") {
    return false;
  }
  const dueMs = new Date(dueAt).getTime();
  return Number.isFinite(dueMs) && dueMs < nowMs;
}

export function enrichWorkItem(
  row: RawWorkItemRow,
  nowMs = Date.now()
): WorkItemWithRelations {
  const clientRelation = Array.isArray(row.client)
    ? row.client[0] ?? null
    : row.client ?? null;

  const sortedChecklist = [...(row.checklist_items ?? [])].sort(
    (a, b) =>
      new Date(a.created_at).getTime() - new Date(b.created_at).getTime()
  );

  const totalCount = sortedChecklist.length;
  const doneCount = sortedChecklist.filter((item) => item.is_done).length;

  let completionPct: number;
  if (row.status === "completed") {
    completionPct = 100;
  } else if (totalCount > 0) {
    completionPct = Math.round((doneCount / totalCount) * 100);
  } else {
    completionPct = FALLBACK_STATUS_PROGRESS[row.status];
  }

  const calculatedAmount = sortedChecklist.reduce(
    (sum, item) => sum + item.qty * item.unit_price,
    0
  );

  return {
    id: row.id,
    code: row.code,
    title: row.title,
    category: row.category,
    status: row.status,
    priority: row.priority,
    amount: row.amount,
    due_at: row.due_at,
    client_id: row.client_id,
    created_at: row.created_at,
    client: clientRelation,
    checklist_items: sortedChecklist,
    checklist_total_count: totalCount,
    checklist_done_count: doneCount,
    checklist_completion_pct: completionPct,
    checklist_calculated_amount: calculatedAmount,
    is_overdue: isWorkItemOverdue(row.status, row.due_at, nowMs),
  };
}

export async function syncWorkItemAmountFromChecklist(
  workItemId: string
): Promise<number> {
  const supabase = getSupabaseClient();
  const { data: items, error: fetchError } = await supabase
    .from("checklist_items")
    .select("qty, unit_price")
    .eq("work_item_id", workItemId);

  if (fetchError) throw fetchError;

  const summedAmount = (
    (items ?? []) as Array<{ qty: number; unit_price: number }>
  ).reduce((sum, item) => sum + item.qty * item.unit_price, 0);

  const { error: updateError } = await supabase
    .from("work_items")
    .update({ amount: summedAmount })
    .eq("id", workItemId);

  if (updateError) throw updateError;
  return summedAmount;
}
