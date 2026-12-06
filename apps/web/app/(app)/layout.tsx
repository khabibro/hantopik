import type { ReactNode } from "react";
import { AppNav } from "@/components/AppNav";
import { DEFAULT_FLAGS } from "@/lib/flags";
import { strings } from "@/lib/strings";

// The app shell. P1.7 replaces DEFAULT_FLAGS with flags from GET /me.
export default function AppShellLayout({ children }: { children: ReactNode }) {
  const flags = DEFAULT_FLAGS;
  return (
    <div className="min-h-dvh md:flex">
      <a
        href="#content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-20 focus:rounded-md focus:bg-accent focus:px-4 focus:py-2.5 focus:font-medium focus:text-on-accent"
      >
        {strings.skipToContent}
      </a>
      <AppNav flags={flags} />
      <main
        id="content"
        tabIndex={-1}
        className="min-w-0 flex-1 px-4 pt-6 pb-[calc(6rem+env(safe-area-inset-bottom))] focus-visible:outline-none md:px-8 md:pt-10 md:pb-10"
      >
        <div className="mx-auto w-full max-w-3xl">{children}</div>
      </main>
    </div>
  );
}
