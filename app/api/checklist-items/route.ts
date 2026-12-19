import { NextRequest, NextResponse } from "next/server";
import {
  handleDatabaseError,
  handleValidationError,
  jsonError,
  parseJsonBody,
} from "@/lib/api-utils";
import { getSupabaseClient } from "@/lib/supabase";
import { createChecklistItemSchema, uuidSchema } from "@/lib/validators";
import { syncWorkItemAmountFromChecklist } from "@/lib/work-item-utils";
import type { ChecklistItem } from "@/types";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const workItemIdRaw = searchParams.get("work_item_id");

    if (!workItemIdRaw) {
      return jsonError(
        400,
        "MISSING_QUERY_PARAM",
        "Query parameter work_item_id is required."
      );
    }

    const idCheck = uuidSchema.safeParse(workItemIdRaw);
    if (!idCheck.success) {
      return jsonError(
        400,
        "INVALID_ID",
        "Query parameter work_item_id must be a valid UUID."
      );
    }

    const supabase = getSupabaseClient();
    const { data, error } = await supabase
      .from("checklist_items")
      .select("*")
      .eq("work_item_id", idCheck.data)
      .order("created_at", { ascending: true });

    if (error) return handleDatabaseError(error);

    const items = (data ?? []) as ChecklistItem[];
    const totalCount = items.length;
    const doneCount = items.filter((item) => item.is_done).length;
    const completionPct =
      totalCount > 0 ? Math.round((doneCount / totalCount) * 100) : 0;
    const calculatedAmount = items.reduce(
      (sum, item) => sum + item.qty * item.unit_price,
      0
    );

    return NextResponse.json({
      data: items,
      meta: {
        total_count: totalCount,
        done_count: doneCount,
        completion_pct: completionPct,
        calculated_amount: calculatedAmount,
      },
    });
  } catch (err) {
    return handleDatabaseError(err);
  }
}

export async function POST(request: NextRequest) {
  try {
    const parsedBody = await parseJsonBody(request);
    if (!parsedBody.ok) return parsedBody.response;

    const validated = createChecklistItemSchema.safeParse(parsedBody.data);
    if (!validated.success) {
      return handleValidationError(validated.error);
    }

    const { sync_amount, ...insertPayload } = validated.data;

    const supabase = getSupabaseClient();
    const { data, error } = await supabase
      .from("checklist_items")
      .insert(insertPayload)
      .select("*")
      .single();

    if (error) return handleDatabaseError(error);

    let syncedAmount: number | null = null;
    if (sync_amount) {
      syncedAmount = await syncWorkItemAmountFromChecklist(
        insertPayload.work_item_id
      );
    }

    return NextResponse.json(
      {
        data: data as ChecklistItem,
        synced_work_item_amount: syncedAmount,
      },
      { status: 201 }
    );
  } catch (err) {
    return handleDatabaseError(err);
  }
}
