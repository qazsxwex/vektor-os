import { NextRequest, NextResponse } from "next/server";
import {
  handleDatabaseError,
  handleValidationError,
  parseJsonBody,
} from "@/lib/api-utils";
import { getSupabaseClient } from "@/lib/supabase";
import { createClientSchema } from "@/lib/validators";
import type { Client, ClientWithStats, WorkItemStatus } from "@/types";

export const dynamic = "force-dynamic";

interface WorkItemRollupRow {
  client_id: string | null;
  status: WorkItemStatus;
  amount: number;
}

export async function GET(request: NextRequest) {
  try {
    const supabase = getSupabaseClient();
    const { searchParams } = new URL(request.url);
    const status = searchParams.get("status")?.trim();
    const segment = searchParams.get("segment")?.trim();
    const search = searchParams.get("search")?.trim().toLowerCase();

    let query = supabase
      .from("clients")
      .select("*")
      .order("created_at", { ascending: false });

    if (status && status !== "all") {
      query = query.eq("status", status);
    }
    if (segment && segment !== "all") {
      query = query.eq("segment", segment);
    }

    const [{ data: clients, error: clientsError }, { data: items, error: itemsError }] =
      await Promise.all([
        query,
        supabase
          .from("work_items")
          .select("client_id, status, amount")
          .not("client_id", "is", null),
      ]);

    if (clientsError) return handleDatabaseError(clientsError);
    if (itemsError) return handleDatabaseError(itemsError);

    const statsByClient = new Map<
      string,
      { total_items: number; active_items: number; total_value: number }
    >();

    for (const row of (items ?? []) as WorkItemRollupRow[]) {
      if (!row.client_id) continue;
      const bucket = statsByClient.get(row.client_id) ?? {
        total_items: 0,
        active_items: 0,
        total_value: 0,
      };
      bucket.total_items += 1;
      if (row.status !== "completed" && row.status !== "cancelled") {
        bucket.active_items += 1;
      }
      if (row.status !== "cancelled") {
        bucket.total_value += row.amount;
      }
      statsByClient.set(row.client_id, bucket);
    }

    let enriched: ClientWithStats[] = ((clients ?? []) as Client[]).map(
      (client) => {
        const stats = statsByClient.get(client.id) ?? {
          total_items: 0,
          active_items: 0,
          total_value: 0,
        };
        return {
          ...client,
          ...stats,
        };
      }
    );

    if (search) {
      enriched = enriched.filter(
        (c) =>
          c.name.toLowerCase().includes(search) ||
          c.organization.toLowerCase().includes(search) ||
          c.contact_label.toLowerCase().includes(search)
      );
    }

    return NextResponse.json({ data: enriched });
  } catch (err) {
    return handleDatabaseError(err);
  }
}

export async function POST(request: NextRequest) {
  try {
    const parsedBody = await parseJsonBody(request);
    if (!parsedBody.ok) return parsedBody.response;

    const validated = createClientSchema.safeParse(parsedBody.data);
    if (!validated.success) {
      return handleValidationError(validated.error);
    }

    const supabase = getSupabaseClient();
    const { data, error } = await supabase
      .from("clients")
      .insert(validated.data)
      .select("*")
      .single();

    if (error) return handleDatabaseError(error);

    const created: ClientWithStats = {
      ...(data as Client),
      total_items: 0,
      active_items: 0,
      total_value: 0,
    };

    return NextResponse.json({ data: created }, { status: 201 });
  } catch (err) {
    return handleDatabaseError(err);
  }
}
