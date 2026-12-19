import { NextRequest, NextResponse } from "next/server";
import {
  handleDatabaseError,
  handleValidationError,
  parseJsonBody,
} from "@/lib/api-utils";
import { getSupabaseClient } from "@/lib/supabase";
import { createWorkItemSchema } from "@/lib/validators";
import {
  enrichWorkItem,
  WORK_ITEM_RELATIONS_SELECT,
  type RawWorkItemRow,
} from "@/lib/work-item-utils";

export const dynamic = "force-dynamic";

async function generateNextWorkItemCode(): Promise<string> {
  const supabase = getSupabaseClient();
  const { data } = await supabase.from("work_items").select("code");

  let maxNum = 100;
  for (const row of (data ?? []) as Array<{ code: string }>) {
    const match = /^VK-(\d+)$/i.exec(row.code.trim());
    if (match) {
      const num = Number(match[1]);
      if (Number.isFinite(num) && num > maxNum) {
        maxNum = num;
      }
    }
  }
  return `VK-${maxNum + 1}`;
}

export async function GET(request: NextRequest) {
  try {
    const supabase = getSupabaseClient();
    const { searchParams } = new URL(request.url);

    const status = searchParams.get("status")?.trim();
    const priority = searchParams.get("priority")?.trim();
    const category = searchParams.get("category")?.trim();
    const clientId = searchParams.get("client_id")?.trim();
    const search = searchParams.get("search")?.trim().toLowerCase();
    const sort = searchParams.get("sort")?.trim() ?? "due_asc";

    let query = supabase.from("work_items").select(WORK_ITEM_RELATIONS_SELECT);

    if (status && status !== "all") {
      query = query.eq("status", status);
    }
    if (priority && priority !== "all") {
      query = query.eq("priority", priority);
    }
    if (category && category !== "all") {
      query = query.eq("category", category);
    }
    if (clientId && clientId !== "all") {
      if (clientId === "unassigned") {
        query = query.is("client_id", null);
      } else {
        query = query.eq("client_id", clientId);
      }
    }

    switch (sort) {
      case "due_desc":
        query = query.order("due_at", { ascending: false });
        break;
      case "amount_desc":
        query = query.order("amount", { ascending: false });
        break;
      case "amount_asc":
        query = query.order("amount", { ascending: true });
        break;
      case "created_desc":
        query = query.order("created_at", { ascending: false });
        break;
      case "due_asc":
      default:
        query = query.order("due_at", { ascending: true });
        break;
    }

    const { data, error } = await query;
    if (error) return handleDatabaseError(error);

    const nowMs = Date.now();
    let enriched = ((data ?? []) as RawWorkItemRow[]).map((row) =>
      enrichWorkItem(row, nowMs)
    );

    if (search) {
      enriched = enriched.filter((item) => {
        const clientOrg = item.client?.organization.toLowerCase() ?? "";
        const clientName = item.client?.name.toLowerCase() ?? "";
        return (
          item.code.toLowerCase().includes(search) ||
          item.title.toLowerCase().includes(search) ||
          item.category.toLowerCase().includes(search) ||
          clientOrg.includes(search) ||
          clientName.includes(search)
        );
      });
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

    const validated = createWorkItemSchema.safeParse(parsedBody.data);
    if (!validated.success) {
      return handleValidationError(validated.error);
    }

    const code = validated.data.code ?? (await generateNextWorkItemCode());

    const supabase = getSupabaseClient();
    const { data, error } = await supabase
      .from("work_items")
      .insert({
        ...validated.data,
        code,
      })
      .select(WORK_ITEM_RELATIONS_SELECT)
      .single();

    if (error) {
      return handleDatabaseError(error, {
        duplicateField: "code",
        duplicateMessage: `Work item code "${code}" is already in use.`,
      });
    }

    return NextResponse.json(
      { data: enrichWorkItem(data as RawWorkItemRow) },
      { status: 201 }
    );
  } catch (err) {
    return handleDatabaseError(err);
  }
}
