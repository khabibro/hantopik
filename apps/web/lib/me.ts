import type { Schema } from "@hantopik/types";
import { DEFAULT_FLAGS, type Flags } from "@/lib/flags";

// Derived from the generated API types (@hantopik/types), so a renamed or removed field fails tsc.
// The response models type `ui_language`, `exam_format` and the consent keys as plain strings; the
// web narrows them to the literals the API accepts on input (ProfileUpdate, ConsentIn).
export type ConsentKind = Schema<"ConsentIn">["kind"];

export type Profile = Pick<
  Schema<"ProfileOut">,
  "exam_date" | "target_writing" | "minutes_per_day" | "diagnostic_step"
> & {
  exam_format: "TOPIK_II_PBT";
  ui_language: Schema<"ProfileUpdate">["ui_language"];
};

export type Me = {
  user: Pick<Schema<"UserOut">, "id" | "email" | "role">;
  profile: Profile | null;
  consents: Partial<Record<ConsentKind, Pick<Schema<"ConsentState">, "version" | "granted" | "created_at">>>;
  flags: Schema<"MeOut">["flags"];
};

/** Same as the API's REQUIRED_FOR_WRITING. */
export const REQUIRED_CONSENTS: readonly ConsentKind[] = ["terms", "ai_processing_overseas"];

export function hasRequiredConsents(me: Pick<Me, "consents">): boolean {
  return REQUIRED_CONSENTS.every((k) => me.consents[k]?.granted === true);
}

/** DB flags (GET /me) over the web defaults (D-005); only known boolean keys are taken. */
export function flagsFromMe(me: Pick<Me, "flags"> | null): Flags {
  const flags: Flags = { ...DEFAULT_FLAGS };
  for (const key of Object.keys(DEFAULT_FLAGS) as (keyof Flags)[]) {
    const value = me?.flags[key];
    if (typeof value === "boolean") flags[key] = value;
  }
  return flags;
}

/** The middleware passes GET /me to server components in this request header. */
export const ME_HEADER = "x-ht-me";

export function encodeMe(me: Me): string {
  return encodeURIComponent(JSON.stringify(me));
}

export function decodeMe(raw: string | null): Me | null {
  if (!raw) return null;
  try {
    return JSON.parse(decodeURIComponent(raw)) as Me;
  } catch {
    return null;
  }
}
