export const CLIENT_SEGMENTS = ["starter", "growth", "enterprise"] as const;
export type ClientSegment = (typeof CLIENT_SEGMENTS)[number];

export const CLIENT_STATUSES = ["active", "paused"] as const;
export type ClientStatus = (typeof CLIENT_STATUSES)[number];

export const WORK_ITEM_STATUSES = [
  "backlog",
  "in_progress",
  "review",
  "completed",
  "cancelled",
] as const;
export type WorkItemStatus = (typeof WORK_ITEM_STATUSES)[number];

export const WORK_ITEM_PRIORITIES = ["low", "medium", "high"] as const;
export type WorkItemPriority = (typeof WORK_ITEM_PRIORITIES)[number];

export const DEFAULT_WORK_CATEGORIES = [
  "Product Launch",
  "Delivery Batch",
  "Website Redesign",
  "Equipment Maintenance",
  "Event Setup",
  "Consulting Sprint",
  "Project",
] as const;

export interface Client {
  id: string;
  name: string;
  organization: string;
  contact_label: string;
  segment: ClientSegment;
  status: ClientStatus;
  created_at: string;
}

export interface ClientWithStats extends Client {
  total_items: number;
  active_items: number;
  total_value: number;
}

export interface ChecklistItem {
  id: string;
  work_item_id: string;
  title: string;
  qty: number;
  unit_price: number;
  is_done: boolean;
  created_at: string;
}

export interface WorkItem {
  id: string;
  code: string;
  title: string;
  category: string;
  status: WorkItemStatus;
  priority: WorkItemPriority;
  amount: number;
  due_at: string;
  client_id: string | null;
  created_at: string;
}

export type WorkItemClientSummary = Pick<
  Client,
  "id" | "name" | "organization" | "segment" | "status"
>;

export interface WorkItemWithRelations extends WorkItem {
  client: WorkItemClientSummary | null;
  checklist_items: ChecklistItem[];
  checklist_total_count: number;
  checklist_done_count: number;
  checklist_completion_pct: number;
  checklist_calculated_amount: number;
  is_overdue: boolean;
}

export interface AnalyticsKpis {
  total_pipeline_value: number;
  active_pipeline_value: number;
  completed_value: number;
  active_work_items: number;
  total_work_items: number;
  overdue_at_risk_count: number;
  overdue_count: number;
  high_priority_active_count: number;
  average_completion_rate: number;
}

export interface StatusMetricPoint {
  status: WorkItemStatus;
  label: string;
  value: number;
  count: number;
}

export interface CategoryMetricPoint {
  category: string;
  value: number;
  count: number;
}

export interface ClientMetricPoint {
  client_id: string;
  name: string;
  organization: string;
  value: number;
  count: number;
}

export interface AnalyticsSummary {
  kpis: AnalyticsKpis;
  value_by_status: StatusMetricPoint[];
  by_category: CategoryMetricPoint[];
  by_client: ClientMetricPoint[];
  needs_attention: WorkItemWithRelations[];
}

export interface ApiErrorDetail {
  code: string;
  message: string;
  fieldErrors?: Record<string, string>;
}

export interface ApiErrorResponse {
  error: ApiErrorDetail;
}

export interface ApiSuccessResponse<T> {
  data: T;
}
