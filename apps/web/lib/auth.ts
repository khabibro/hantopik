/**
 * Pure auth/onboarding helpers (no React, no fetch): unit-tested in tests/auth.test.ts.
 */
import { strings } from "@/lib/strings";

// D-008. Defined once in the API client; the middleware uses them for its server-to-server refresh.
export { CSRF_HEADER, CSRF_VALUE } from "@hantopik/api-client";

const EMAIL_RE = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

export type SigninErrors = { email?: string; age?: string };

export function validateSignin(email: string, age18Plus: boolean): SigninErrors {
  const errors: SigninErrors = {};
  const value = email.trim();
  if (!value) errors.email = strings.signin.errors.emailMissing;
  else if (value.length > 254 || !EMAIL_RE.test(value)) errors.email = strings.signin.errors.emailInvalid;
  if (!age18Plus) errors.age = strings.signin.errors.ageRequired;
  return errors;
}

/** Only same-site relative paths; anything else (absolute URLs, //host, /\host) is dropped. */
export function safeNext(next: string | null | undefined): string | null {
  if (!next || !next.startsWith("/") || next.startsWith("//") || next.startsWith("/\\")) {
    return null;
  }
  return next;
}

function withNext(path: string, next: string | null): string {
  return next ? `${path}?next=${encodeURIComponent(next)}` : path;
}

/** Where a signed-in user goes next: profile → consent → `next` (or /today). */
export function onboardingTarget(
  hasProfile: boolean,
  hasRequiredConsents: boolean,
  next?: string | null,
): string {
  const dest = safeNext(next);
  if (!hasProfile) return withNext("/start/profile", dest);
  if (!hasRequiredConsents) return withNext("/start/consent", dest);
  return dest ?? "/today";
}

export type CallbackState =
  | { kind: "redirect"; to: string }
  | { kind: "resend"; reason: "link_expired" | "link_used"; email: string }
  | { kind: "invalid" }
  | { kind: "error" };

type ErrorBody = { error?: { code?: string; details?: { email?: unknown } } };
type VerifyBody = { has_profile?: unknown; has_required_consents?: unknown };

/** Maps the POST /auth/verify response to what /auth/callback shows. */
export function callbackOutcome(status: number, body: unknown, next?: string | null): CallbackState {
  if (status === 200) {
    const b = (body ?? {}) as VerifyBody;
    return {
      kind: "redirect",
      to: onboardingTarget(b.has_profile === true, b.has_required_consents === true, next),
    };
  }
  const err = ((body ?? {}) as ErrorBody).error;
  if ((status === 410 && err?.code === "link_expired") || (status === 409 && err?.code === "link_used")) {
    const email = typeof err.details?.email === "string" ? err.details.email : "";
    return { kind: "resend", reason: err.code, email };
  }
  if (status === 400 || status === 422) return { kind: "invalid" };
  return { kind: "error" };
}
