import { z } from "zod";
import {
  CLIENT_SEGMENTS,
  CLIENT_STATUSES,
  WORK_ITEM_PRIORITIES,
  WORK_ITEM_STATUSES,
} from "@/types";

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const uuidSchema = z
  .string()
  .trim()
  .regex(UUID_REGEX, "Invalid UUID identifier.");

export const optionalUuidOrNullSchema = z
  .union([z.string(), z.null(), z.undefined()])
  .transform((val) => {
    if (val === null || val === undefined) return null;
    const trimmed = val.trim();
    return trimmed === "" ? null : trimmed;
  })
  .refine((val) => val === null || UUID_REGEX.test(val), {
    message: "Selected client ID is invalid.",
  });

export function requiredIntSchema(label: string, min: number, max = 1_000_000_000) {
  return z
    .unknown()
    .refine(
      (val) => {
        if (typeof val === "number") return Number.isFinite(val);
        if (typeof val === "string") {
          const trimmed = val.trim();
          return trimmed !== "" && Number.isFinite(Number(trimmed));
        }
        return false;
      },
      { message: `${label} is required and must be a valid number.` }
    )
    .transform((val) => {
      if (typeof val === "number") return val;
      if (typeof val === "string" && val.trim() !== "") {
        return Number(val.trim());
      }
      return Number.NaN;
    })
    .refine((n) => Number.isInteger(n), {
      message: `${label} must be a whole number.`,
    })
    .refine((n) => n >= min, {
      message:
        min === 0
          ? `${label} cannot be negative.`
          : `${label} must be at least ${min}.`,
    })
    .refine((n) => n <= max, {
      message: `${label} cannot exceed ${max.toLocaleString("en-US")}.`,
    });
}

function isValidCalendarDateString(raw: string): boolean {
  const trimmed = raw.trim();
  if (!trimmed) return false;

  const ymdMatch = /^(\d{4})-(\d{2})-(\d{2})/.exec(trimmed);
  if (ymdMatch) {
    const year = Number(ymdMatch[1]);
    const month = Number(ymdMatch[2]);
    const day = Number(ymdMatch[3]);
    const probe = new Date(Date.UTC(year, month - 1, day));
    if (
      probe.getUTCFullYear() !== year ||
      probe.getUTCMonth() + 1 !== month ||
      probe.getUTCDate() !== day
    ) {
      return false;
    }
  }

  const parsed = new Date(trimmed);
  return !Number.isNaN(parsed.getTime());
}

function normalizeDateToIso(raw: string): string {
  const trimmed = raw.trim();
  // If user selected a date-only string (YYYY-MM-DD), anchor at 17:00 UTC so end-of-day deadlines behave predictably across timezones
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    return new Date(`${trimmed}T17:00:00.000Z`).toISOString();
  }
  return new Date(trimmed).toISOString();
}

export const dueAtSchema = z
  .string()
  .trim()
  .min(1, "Due date is required.")
  .refine(isValidCalendarDateString, {
    message: "Enter a valid due date.",
  })
  .transform(normalizeDateToIso);

// ---------------------------------------------------------------------------
// Client Schemas
// ---------------------------------------------------------------------------
export const createClientSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Contact name must be at least 2 characters.")
    .max(100, "Contact name must be 100 characters or fewer."),
  organization: z
    .string()
    .trim()
    .min(2, "Organization name must be at least 2 characters.")
    .max(120, "Organization name must be 120 characters or fewer."),
  contact_label: z
    .string()
    .trim()
    .min(3, "Contact email or handle is required.")
    .max(140, "Contact label must be 140 characters or fewer."),
  segment: z.enum(CLIENT_SEGMENTS).default("growth"),
  status: z.enum(CLIENT_STATUSES).default("active"),
});

export const updateClientSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(2, "Contact name must be at least 2 characters.")
      .max(100, "Contact name must be 100 characters or fewer.")
      .optional(),
    organization: z
      .string()
      .trim()
      .min(2, "Organization name must be at least 2 characters.")
      .max(120, "Organization name must be 120 characters or fewer.")
      .optional(),
    contact_label: z
      .string()
      .trim()
      .min(3, "Contact email or handle is required.")
      .max(140, "Contact label must be 140 characters or fewer.")
      .optional(),
    segment: z.enum(CLIENT_SEGMENTS).optional(),
    status: z.enum(CLIENT_STATUSES).optional(),
  })
  .refine((obj) => Object.keys(obj).length > 0, {
    message: "Provide at least one field to update.",
  });

// ---------------------------------------------------------------------------
// Work Item Schemas
// ---------------------------------------------------------------------------
const workItemCodeSchema = z
  .string()
  .trim()
  .min(2, "Code must be at least 2 characters (e.g. VK-111).")
  .max(24, "Code must be 24 characters or fewer.")
  .regex(
    /^[A-Za-z0-9][A-Za-z0-9-_]*$/,
    "Code may only contain letters, numbers, hyphens, and underscores."
  )
  .transform((val) => val.toUpperCase());

export const optionalWorkItemCodeSchema = z
  .union([z.string(), z.undefined()])
  .transform((val) => {
    if (val === undefined) return undefined;
    const trimmed = val.trim();
    return trimmed === "" ? undefined : trimmed.toUpperCase();
  })
  .refine(
    (val) =>
      val === undefined ||
      (val.length >= 2 &&
        val.length <= 24 &&
        /^[A-Z0-9][A-Z0-9-_]*$/.test(val)),
    {
      message:
        "Code must be 2-24 characters using letters, numbers, or hyphens (e.g. VK-111).",
    }
  );

export const createWorkItemSchema = z.object({
  code: optionalWorkItemCodeSchema,
  title: z
    .string()
    .trim()
    .min(2, "Title is required (at least 2 characters).")
    .max(160, "Title must be 160 characters or fewer."),
  category: z
    .string()
    .trim()
    .min(2, "Category is required.")
    .max(60, "Category must be 60 characters or fewer.")
    .default("Project"),
  status: z.enum(WORK_ITEM_STATUSES).default("backlog"),
  priority: z.enum(WORK_ITEM_PRIORITIES).default("medium"),
  amount: requiredIntSchema("Amount", 0),
  due_at: dueAtSchema,
  client_id: optionalUuidOrNullSchema.default(null),
});

export const updateWorkItemSchema = z
  .object({
    code: workItemCodeSchema.optional(),
    title: z
      .string()
      .trim()
      .min(2, "Title is required (at least 2 characters).")
      .max(160, "Title must be 160 characters or fewer.")
      .optional(),
    category: z
      .string()
      .trim()
      .min(2, "Category is required.")
      .max(60, "Category must be 60 characters or fewer.")
      .optional(),
    status: z.enum(WORK_ITEM_STATUSES).optional(),
    priority: z.enum(WORK_ITEM_PRIORITIES).optional(),
    amount: requiredIntSchema("Amount", 0).optional(),
    due_at: dueAtSchema.optional(),
    client_id: optionalUuidOrNullSchema.optional(),
  })
  .refine((obj) => Object.keys(obj).length > 0, {
    message: "Provide at least one field to update.",
  });

// ---------------------------------------------------------------------------
// Checklist Item Schemas
// ---------------------------------------------------------------------------
export const createChecklistItemSchema = z.object({
  work_item_id: uuidSchema,
  title: z
    .string()
    .trim()
    .min(2, "Task title is required (at least 2 characters).")
    .max(160, "Task title must be 160 characters or fewer."),
  qty: requiredIntSchema("Quantity", 1, 1_000_000).default(1),
  unit_price: requiredIntSchema("Unit price", 0).default(0),
  is_done: z.boolean().default(false),
  sync_amount: z.boolean().optional().default(false),
});

export const updateChecklistItemSchema = z
  .object({
    title: z
      .string()
      .trim()
      .min(2, "Task title is required (at least 2 characters).")
      .max(160, "Task title must be 160 characters or fewer.")
      .optional(),
    qty: requiredIntSchema("Quantity", 1, 1_000_000).optional(),
    unit_price: requiredIntSchema("Unit price", 0).optional(),
    is_done: z.boolean().optional(),
    sync_amount: z.boolean().optional(),
  })
  .refine(
    (obj) =>
      obj.title !== undefined ||
      obj.qty !== undefined ||
      obj.unit_price !== undefined ||
      obj.is_done !== undefined,
    {
      message: "Provide at least one checklist field to update.",
    }
  );

export type CreateClientInput = z.infer<typeof createClientSchema>;
export type UpdateClientInput = z.infer<typeof updateClientSchema>;
export type CreateWorkItemInput = z.infer<typeof createWorkItemSchema>;
export type UpdateWorkItemInput = z.infer<typeof updateWorkItemSchema>;
export type CreateChecklistItemInput = z.infer<typeof createChecklistItemSchema>;
export type UpdateChecklistItemInput = z.infer<typeof updateChecklistItemSchema>;

export function extractFieldErrors(error: z.ZodError): Record<string, string> {
  const fieldErrors: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = issue.path.length > 0 ? issue.path.map(String).join(".") : "_form";
    if (!fieldErrors[key]) {
      fieldErrors[key] = issue.message;
    }
  }
  return fieldErrors;
}
