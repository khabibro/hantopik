"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ComponentType } from "react";
import {
  type IconProps,
  LibraryIcon,
  PracticeIcon,
  ProgressIcon,
  TodayIcon,
  WriteIcon,
} from "@/components/icons";
import { type Flags, type NavKey, getNavItems } from "@/lib/flags";
import { strings } from "@/lib/strings";

const ICONS: Record<NavKey, ComponentType<IconProps>> = {
  today: TodayIcon,
  write: WriteIcon,
  library: LibraryIcon,
  practice: PracticeIcon,
  progress: ProgressIcon,
};

export function isActive(pathname: string | null, href: string): boolean {
  return pathname === href || (pathname?.startsWith(`${href}/`) ?? false);
}

/**
 * The one navigation. Same markup, three layouts:
 *  - < 768px: fixed bottom tab bar, icon + label, 56px-tall targets
 *  - ≥ 768px: left side rail, icons (labels kept for screen readers)
 *  - ≥ 1280px: wider rail with visible labels
 */
export function AppNav({ flags }: { flags: Flags }) {
  const pathname = usePathname();
  const items = getNavItems(flags);

  return (
    <nav
      aria-label={strings.nav.label}
      className="fixed inset-x-0 bottom-0 z-10 border-t border-border bg-surface pb-[env(safe-area-inset-bottom)] md:sticky md:top-0 md:h-dvh md:w-20 md:shrink-0 md:border-t-0 md:border-r md:pb-0 xl:w-56"
    >
      <ul className="flex gap-1 p-1 md:flex-col md:p-2 xl:p-3">
        {items.map((item) => {
          const active = isActive(pathname, item.href);
          const ItemIcon = ICONS[item.key];
          return (
            <li key={item.key} className="flex-1 md:flex-none">
              <Link
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={[
                  "flex min-h-14 flex-col items-center justify-center gap-0.5 rounded-md px-1 py-1.5 text-xs font-medium",
                  "xl:min-h-11 xl:flex-row xl:justify-start xl:gap-3 xl:px-3 xl:text-base",
                  active
                    ? "bg-accent-subtle text-accent"
                    : "text-text-muted hover:bg-bg hover:text-text",
                ].join(" ")}
              >
                <ItemIcon className="size-6 shrink-0" />
                <span className="md:sr-only xl:not-sr-only">{strings.nav[item.key]}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
