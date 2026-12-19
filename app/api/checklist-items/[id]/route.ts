import { NextRequest, NextResponse } from "next/server";
import {
  handleDatabaseError,
  handleValidationError,
  jsonError,
  parseJsonBody,
} from "@/lib/api-utils";
import { getSupabaseClient } from "@/lib/supabase";
import { updateChecklistItemSchema, uuidSchema } from "@/lib/validators";
import { syncWorkItemAmountFromChecklist } from "@/lib/work-item-utils";
import type { ChecklistItem } from "@/types";

export const dynamic = "force-dynamic";

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function PATCH(request: NextRequest, context: RouteContext) {
  try {
    const { id } = await context.params;
    const idCheck = uuidSchema.safeParse(id);
    if (!idCheck.success) {
      return jsonError(
        400,
        "INVALID_ID",
        "Checklist item ID must be a valid UUID."
      );
    }

    const parsedBody = await parseJsonBody(request);
    if (!parsedBody.ok) return parsedBody.response;

    const validated = updateChecklistItemSchema.safeParse(parsedBody.data);
    if (!validated.success) {
      return handleValidationError(validated.error);
    }

    const { sync_amount, ...updatePayload } = validated.data;

    const supabase = getSupabaseClient();
    const { data, error } = await supabase
      .from("checklist_items")
      .update(updatePayload)
      .eq("id", idCheck.data)
      .select("*")
      .maybeSingle();

    if (error) return handleDatabaseError(error);
    if (!data) {
      return jsonError(404, "NOT_FOUND", "Checklist item not found.");
    }

    const updated = data as ChecklistItem;
    let syncedAmount: number | null = null;
    if (sync_amount) {
      syncedAmount = await syncWorkItemAmountFromChecklist(updated.work_item_id);
    }

    return NextResponse.json({
      data: updated,
      synced_work_item_amount: syncedAmount,
    });
  } catch (err) {
    return handleDatabaseError(err);
  }
}

export async function DELETE(request: NextRequest, context: RouteContext) {
  try {
    const { id } = await context.params;
    const idCheck = uuidSchema.safeParse(id);
    if (!idCheck.success) {
      return jsonError(
        400,
        "INVALID_ID",
        "Checklist item ID must be a valid UUID."
      );
    }

    const { searchParams } = new URL(request.url);
    const shouldSync = searchParams.get("sync_amount") === "true";

    const supabase = getSupabaseClient();
    const { data, error } = await supabase
      .from("checklist_items")
      .delete()
      .eq("id", idCheck.data)
      .select("id, work_item_id")
      .maybeSingle();

    if (error) return handleDatabaseError(error);
    if (!data) {
      return jsonError(404, "NOT_FOUND", "Checklist item not found.");
    }

    const removed = data as { id: string; work_item_id: string };
    let syncedAmount: number | null = null;
    if (shouldSync) {
      syncedAmount = await syncWorkItemAmountFromChecklist(removed.work_item_id);
    }

    return NextResponse.json({
      data: {
        id: removed.id,
        work_item_id: removed.work_item_id,
        deleted: true,
      },
      synced_work_item_amount: syncedAmount,
    });
  } catch (err) {
    return handleDatabaseError(err);
  }
}
