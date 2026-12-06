import { describe, expect, it } from "vitest";
import { DEFAULT_FLAGS, getNavItems } from "@/lib/flags";

describe("getNavItems", () => {
  it("hides Practice by default", () => {
    expect(DEFAULT_FLAGS.practice_enabled).toBe(false);
    expect(getNavItems(DEFAULT_FLAGS).map((i) => i.key)).toEqual([
      "today",
      "write",
      "library",
      "progress",
    ]);
  });

  it("shows Practice, in order, when the flag is on", () => {
    expect(getNavItems({ practice_enabled: true }).map((i) => i.key)).toEqual([
      "today",
      "write",
      "library",
      "practice",
      "progress",
    ]);
  });
});
