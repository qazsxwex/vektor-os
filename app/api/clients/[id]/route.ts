import { NextRequest, NextResponse } from "next/server";
import {
  handleDatabaseError,
  handleValidationError,
  jsonError,
  parseJsonBody,
} from "@/lib/api-utils";
import { getSupabaseClient } from "@/lib/supabase";
import { updateClientSchema, uuidSchema } from "@/lib/validators";
import type { Client, ClientWithStats, WorkItemStatus } from "@/types";

export const dynamic = "force-dynamic";

interface RouteContext {
  params: Promise<{ id: string }>;
}

async function computeClientStats(clientId: string) {
  const supabase = getSupabaseClient();
  const { data: items, error } = await supabase
    .from("work_items")
    .select("status, amount")
    .eq("client_id", clientId);

  if (error) throw error;

  let total_items = 0;
  let active_items = 0;
  let total_value = 0;

  for (const item of (items ?? []) as Array<{
    status: WorkItemStatus;
    amount: number;
  }>) {
    total_items += 1;
    if (item.status !== "completed" && item.status !== "cancelled") {
      active_items += 1;
    }
    if (item.status !== "cancelled") {
      total_value += item.amount;
    }
  }

  return { total_items, active_items, total_value };
}

export async function GET(_request: NextRequest, context: RouteContext) {
  try {
    const { id } = await context.params;
    const idCheck = uuidSchema.safeParse(id);
    if (!idCheck.success) {
      return jsonError(400, "INVALID_ID", "Client ID must be a valid UUID.");
    }

    const supabase = getSupabaseClient();
    const { data, error } = await supabase
      .from("clients")
      .select("*")
      .eq("id", idCheck.data)
      .maybeSingle();

    if (error) return handleDatabaseError(error);
    if (!data) {
      return jsonError(404, "NOT_FOUND", "Client not found.");
    }

    const stats = await computeClientStats(idCheck.data);
    const enriched: ClientWithStats = {
      ...(data as Client),
      ...stats,
    };

    return NextResponse.json({ data: enriched });
  } catch (err) {
    return handleDatabaseError(err);
  }
}

export async function PATCH(request: NextRequest, context: RouteContext) {
  try {
    const { id } = await context.params;
    const idCheck = uuidSchema.safeParse(id);
    if (!idCheck.success) {
      return jsonError(400, "INVALID_ID", "Client ID must be a valid UUID.");
    }

    const parsedBody = await parseJsonBody(request);
    if (!parsedBody.ok) return parsedBody.response;

    const validated = updateClientSchema.safeParse(parsedBody.data);
    if (!validated.success) {
      return handleValidationError(validated.error);
    }

    const supabase = getSupabaseClient();
    const { data, error } = await supabase
      .from("clients")
      .update(validated.data)
      .eq("id", idCheck.data)
      .select("*")
      .maybeSingle();

    if (error) return handleDatabaseError(error);
    if (!data) {
      return jsonError(404, "NOT_FOUND", "Client not found.");
    }

    const stats = await computeClientStats(idCheck.data);
    const enriched: ClientWithStats = {
      ...(data as Client),
      ...stats,
    };

    return NextResponse.json({ data: enriched });
  } catch (err) {
    return handleDatabaseError(err);
  }
}

export async function DELETE(_request: NextRequest, context: RouteContext) {
  try {
    const { id } = await context.params;
    const idCheck = uuidSchema.safeParse(id);
    if (!idCheck.success) {
      return jsonError(400, "INVALID_ID", "Client ID must be a valid UUID.");
    }

    const supabase = getSupabaseClient();
    const { data, error } = await supabase
      .from("clients")
      .delete()
      .eq("id", idCheck.data)
      .select("id")
      .maybeSingle();

    if (error) return handleDatabaseError(error);
    if (!data) {
      return jsonError(404, "NOT_FOUND", "Client not found.");
    }

    return NextResponse.json({
      data: { id: idCheck.data, deleted: true },
    });
  } catch (err) {
    return handleDatabaseError(err);
  }
}
