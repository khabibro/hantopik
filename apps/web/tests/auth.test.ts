import { describe, expect, it } from "vitest";
import { callbackOutcome, onboardingTarget, safeNext, validateSignin } from "@/lib/auth";
import { flagsFromMe, hasRequiredConsents } from "@/lib/me";
import { mergeCookies } from "@/middleware";

describe("validateSignin", () => {
  it("requires an email and the 18+ box", () => {
    expect(validateSignin("", false)).toEqual({
      email: "Enter your email address.",
      age: "You need to be 18 or older to use HanTopik.",
    });
  });
  it("rejects malformed addresses", () => {
    for (const bad of ["ana", "ana@", "@example.com", "ana@example", "a b@example.com"]) {
      expect(validateSignin(bad, true).email, bad).toMatch(/valid email/);
    }
  });
  it("accepts a valid address with the box ticked (whitespace trimmed)", () => {
    expect(validateSignin("  ana@example.com ", true)).toEqual({});
  });
});

describe("callbackOutcome", () => {
  const ok = (has_profile: boolean, has_required_consents: boolean) => ({
    user: { id: "u", email: "a@example.com", role: "learner" },
    has_profile,
    has_required_consents,
  });

  it("routes a new user to the profile step", () => {
    expect(callbackOutcome(200, ok(false, false))).toEqual({ kind: "redirect", to: "/start/profile" });
  });
  it("routes to consent when the profile exists but consents are missing", () => {
    expect(callbackOutcome(200, ok(true, false))).toEqual({ kind: "redirect", to: "/start/consent" });
  });
  it("routes an onboarded user to /today, or to a safe `next`", () => {
    expect(callbackOutcome(200, ok(true, true))).toEqual({ kind: "redirect", to: "/today" });
    expect(callbackOutcome(200, ok(true, true), "/write")).toEqual({ kind: "redirect", to: "/write" });
    expect(callbackOutcome(200, ok(true, true), "https://evil.example")).toEqual({
      kind: "redirect",
      to: "/today",
    });
    expect(callbackOutcome(200, ok(false, false), "/write")).toEqual({
      kind: "redirect",
      to: "/start/profile?next=%2Fwrite",
    });
  });
  it("shows the resend state for expired and used links, with the email if known (AC3)", () => {
    const err = (code: string, details?: object) => ({ error: { code, message: "m", details } });
    expect(callbackOutcome(410, err("link_expired", { email: "a@example.com" }))).toEqual({
      kind: "resend",
      reason: "link_expired",
      email: "a@example.com",
    });
    expect(callbackOutcome(409, err("link_used", { email: "b@example.com" }))).toEqual({
      kind: "resend",
      reason: "link_used",
      email: "b@example.com",
    });
    expect(callbackOutcome(410, err("link_expired"))).toEqual({
      kind: "resend",
      reason: "link_expired",
      email: "",
    });
  });
  it("treats invalid links and other failures separately", () => {
    expect(callbackOutcome(400, { error: { code: "link_invalid" } })).toEqual({ kind: "invalid" });
    expect(callbackOutcome(500, null)).toEqual({ kind: "error" });
    expect(callbackOutcome(0, null)).toEqual({ kind: "error" });
  });
});

describe("safeNext / onboardingTarget", () => {
  it("keeps only same-site relative paths", () => {
    expect(safeNext("/progress?x=1")).toBe("/progress?x=1");
    for (const bad of [null, undefined, "", "today", "//evil.example", "/\\evil.example", "https://x"]) {
      expect(safeNext(bad)).toBeNull();
    }
  });
  it("walks profile → consent → destination", () => {
    expect(onboardingTarget(false, true)).toBe("/start/profile");
    expect(onboardingTarget(true, false, "/write")).toBe("/start/consent?next=%2Fwrite");
    expect(onboardingTarget(true, true, "/write")).toBe("/write");
  });
});

describe("me helpers", () => {
  it("needs both required consents granted", () => {
    const c = (granted: boolean) => ({ version: "draft-1", granted, created_at: "" });
    expect(hasRequiredConsents({ consents: {} })).toBe(false);
    expect(hasRequiredConsents({ consents: { terms: c(true) } })).toBe(false);
    expect(
      hasRequiredConsents({ consents: { terms: c(true), ai_processing_overseas: c(false) } }),
    ).toBe(false);
    expect(
      hasRequiredConsents({ consents: { terms: c(true), ai_processing_overseas: c(true) } }),
    ).toBe(true);
  });
  it("overlays known boolean DB flags on the defaults", () => {
    expect(flagsFromMe(null)).toEqual({ practice_enabled: false });
    expect(flagsFromMe({ flags: { scores_numeric: false } })).toEqual({ practice_enabled: false });
    expect(flagsFromMe({ flags: { practice_enabled: true } })).toEqual({ practice_enabled: true });
    expect(flagsFromMe({ flags: { practice_enabled: "yes" } })).toEqual({ practice_enabled: false });
  });
});

describe("middleware mergeCookies", () => {
  it("replaces rotated session cookies and keeps the rest", () => {
    const merged = mergeCookies("a=1; ht_access=old; ht_refresh=oldr", [
      "ht_access=new; Path=/; HttpOnly; SameSite=lax",
      "ht_refresh=newr; Max-Age=2592000; Path=/",
    ]);
    expect(merged).toBe("a=1; ht_access=new; ht_refresh=newr");
  });
});
