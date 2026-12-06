export const WIDTHS = [360, 768, 1280] as const;

export const SHELL_PAGES = [
  { path: "/today", h1: "Today", label: "Today" },
  { path: "/write", h1: "Write", label: "Write" },
  { path: "/library", h1: "Library", label: "Library" },
  { path: "/progress", h1: "Progress", label: "Progress" },
] as const;

export const NAV_LABELS = ["Today", "Write", "Library", "Progress"] as const;
