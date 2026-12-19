import { NextResponse } from "next/server";
import { z } from "zod";
import { SupabaseConfigError } from "@/lib/supabase";
import { extractFieldErrors } from "@/lib/validators";
import type { ApiErrorResponse } from "@/types";

export function jsonError(
  status: number,
  code: string,
  message: string,
  fieldErrors?: Record<string, string>
) {
  const body: ApiErrorResponse = {
    error: {
      code,
      message,
      ...(fieldErrors && Object.keys(fieldErrors).length > 0
        ? { fieldErrors }
        : {}),
    },
  };
  return NextResponse.json(body, { status });
}

export function handleValidationError(error: z.ZodError) {
  const fieldErrors = extractFieldErrors(error);
  const firstMessage =
    Object.values(fieldErrors)[0] ?? "Validation failed. Check your input.";
  return jsonError(400, "VALIDATION_ERROR", firstMessage, fieldErrors);
}

export async function parseJsonBody(request: Request): Promise<
  | { ok: true; data: unknown }
  | { ok: false; response: NextResponse<ApiErrorResponse> }
> {
  try {
    const data = await request.json();
    if (typeof data !== "object" || data === null || Array.isArray(data)) {
      return {
        ok: false,
        response: jsonError(
          400,
          "INVALID_PAYLOAD",
          "Request body must be a JSON object."
        ),
      };
    }
    return { ok: true, data };
  } catch {
    return {
      ok: false,
      response: jsonError(
        400,
        "INVALID_JSON",
        "Malformed JSON in request body."
      ),
    };
  }
}

interface PostgrestLikeError {
  code?: string;
  message?: string;
  details?: string;
}

export function handleDatabaseError(
  err: unknown,
  context?: { duplicateField?: string; duplicateMessage?: string }
) {
  if (err instanceof SupabaseConfigError) {
    return jsonError(503, "SUPABASE_NOT_CONFIGURED", err.message);
  }

  const pgErr = err as PostgrestLikeError | null;
  const code = pgErr?.code ?? "";

  if (code === "23505") {
    const field = context?.duplicateField;
    const message =
      context?.duplicateMessage ?? "A record with this unique value already exists.";
    return jsonError(
      409,
      "CONFLICT",
      message,
      field ? { [field]: message } : undefined
    );
  }

  if (code === "23503") {
    return jsonError(
      400,
      "FOREIGN_KEY_VIOLATION",
      "Referenced record does not exist or has been removed."
    );
  }

  if (code === "23514" || code === "22P02") {
    return jsonError(
      400,
      "CONSTRAINT_VIOLATION",
      pgErr?.message ?? "Input violated a database constraint."
    );
  }

  if (code === "PGRST116") {
    return jsonError(404, "NOT_FOUND", "Requested record was not found.");
  }

  const fallbackMessage =
    pgErr?.message ??
    (err instanceof Error ? err.message : "Unexpected server error.");

  return jsonError(500, "DATABASE_ERROR", fallbackMessage);
}
