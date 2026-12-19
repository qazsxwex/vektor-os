import { NextRequest, NextResponse } from "next/server";
import {
  handleDatabaseError,
  handleValidationError,
  jsonError,
  parseJsonBody,
} from "@/lib/api-utils";
import { getSupabaseClient } from "@/lib/supabase";
import { updateWorkItemSchema, uuidSchema } from "@/lib/validators";
import {
  enrichWorkItem,
  WORK_ITEM_RELATIONS_SELECT,
  type RawWorkItemRow,
} from "@/lib/work-item-utils";

export const dynamic = "force-dynamic";

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function GET(_request: NextRequest, context: RouteContext) {
  try {
    const { id } = await context.params;
    const idCheck = uuidSchema.safeParse(id);
    if (!idCheck.success) {
      return jsonError(400, "INVALID_ID", "Work item ID must be a valid UUID.");
    }

    const supabase = getSupabaseClient();
    const { data, error } = await supabase
      .from("work_items")
      .select(WORK_ITEM_RELATIONS_SELECT)
      .eq("id", idCheck.data)
      .maybeSingle();

    if (error) return handleDatabaseError(error);
    if (!data) {
      return jsonError(404, "NOT_FOUND", "Work item not found.");
    }

    return NextResponse.json({
      data: enrichWorkItem(data as RawWorkItemRow),
    });
  } catch (err) {
    return handleDatabaseError(err);
  }
}

export async function PATCH(request: NextRequest, context: RouteContext) {
  try {
    const { id } = await context.params;
    const idCheck = uuidSchema.safeParse(id);
    if (!idCheck.success) {
      return jsonError(400, "INVALID_ID", "Work item ID must be a valid UUID.");
    }

    const parsedBody = await parseJsonBody(request);
    if (!parsedBody.ok) return parsedBody.response;

    const validated = updateWorkItemSchema.safeParse(parsedBody.data);
    if (!validated.success) {
      return handleValidationError(validated.error);
    }

    const supabase = getSupabaseClient();
    const { data, error } = await supabase
      .from("work_items")
      .update(validated.data)
      .eq("id", idCheck.data)
      .select(WORK_ITEM_RELATIONS_SELECT)
      .maybeSingle();

    if (error) {
      return handleDatabaseError(error, {
        duplicateField: "code",
        duplicateMessage: validated.data.code
          ? `Work item code "${validated.data.code}" is already in use.`
          : "Work item code is already in use.",
      });
    }
    if (!data) {
      return jsonError(404, "NOT_FOUND", "Work item not found.");
    }

    return NextResponse.json({
      data: enrichWorkItem(data as RawWorkItemRow),
    });
  } catch (err) {
    return handleDatabaseError(err);
  }
}

export async function DELETE(_request: NextRequest, context: RouteContext) {
  try {
    const { id } = await context.params;
    const idCheck = uuidSchema.safeParse(id);
    if (!idCheck.success) {
      return jsonError(400, "INVALID_ID", "Work item ID must be a valid UUID.");
    }

    const supabase = getSupabaseClient();
    const { data, error } = await supabase
      .from("work_items")
      .delete()
      .eq("id", idCheck.data)
      .select("id")
      .maybeSingle();

    if (error) return handleDatabaseError(error);
    if (!data) {
      return jsonError(404, "NOT_FOUND", "Work item not found.");
    }

    return NextResponse.json({
      data: { id: idCheck.data, deleted: true },
    });
  } catch (err) {
    return handleDatabaseError(err);
  }
}
