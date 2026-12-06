import { redirect } from "next/navigation";
import type { ReactNode } from "react";
import { AccountMenu } from "@/components/AccountMenu";
import { AppNav } from "@/components/AppNav";
import { onboardingTarget } from "@/lib/auth";
import { flagsFromMe, hasRequiredConsents } from "@/lib/me";
import { requireMe } from "@/lib/session";
import { strings } from "@/lib/strings";

// The app shell. Needs a session (middleware); flags come from GET /me (D-005 superseded, D-010).
export default async function AppShellLayout({ children }: { children: ReactNode }) {
  const me = await requireMe();
  // Onboarding first: profile, then the required consents.
  if (!me.profile || !hasRequiredConsents(me)) {
    redirect(onboardingTarget(me.profile !== null, hasRequiredConsents(me)));
  }
  const flags = flagsFromMe(me);
  return (
    <div className="min-h-dvh md:flex">
      <a
        href="#content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-30 focus:rounded-md focus:bg-accent focus:px-4 focus:py-2.5 focus:font-medium focus:text-on-accent"
      >
        {strings.skipToContent}
      </a>
      <AppNav flags={flags} />
      <main
        id="content"
        tabIndex={-1}
        className="min-w-0 flex-1 px-4 pt-4 pb-[calc(6rem+env(safe-area-inset-bottom))] focus-visible:outline-none md:px-8 md:pt-6 md:pb-10"
      >
        <div className="mx-auto w-full max-w-3xl">
          <div className="mb-4 flex justify-end">
            <AccountMenu email={me.user.email} />
          </div>
          {children}
        </div>
      </main>
    </div>
  );
}
