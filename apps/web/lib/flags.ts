/**
 * Web feature flags. DEFAULT_FLAGS are the fallback; the shell overlays the DB flags from GET /me
 * (lib/me.ts flagsFromMe, D-010).
 */
export type Flags = {
  practice_enabled: boolean;
};

export const DEFAULT_FLAGS: Flags = { practice_enabled: false };

export type NavKey = "today" | "write" | "library" | "practice" | "progress";

export type NavItem = {
  key: NavKey;
  href: `/${NavKey}`;
  /** If set, the item is shown only when this flag is true. */
  flag?: keyof Flags;
};

const NAV_ITEMS: readonly NavItem[] = [
  { key: "today", href: "/today" },
  { key: "write", href: "/write" },
  { key: "library", href: "/library" },
  { key: "practice", href: "/practice", flag: "practice_enabled" },
  { key: "progress", href: "/progress" },
];

export function getNavItems(flags: Flags): NavItem[] {
  return NAV_ITEMS.filter((item) => item.flag === undefined || flags[item.flag]);
}
