import type { ReactNode } from "react";
import { AccountMenu } from "@/components/AccountMenu";
import { requireMe } from "@/lib/session";
import { strings } from "@/lib/strings";

// Onboarding (profile → consent). Needs a session (middleware); no app navigation yet.
export default async function StartLayout({ children }: { children: ReactNode }) {
  const me = await requireMe();
  return (
    <div className="min-h-dvh">
      <header className="mx-auto flex w-full max-w-xl items-center justify-between gap-4 px-4 pt-4">
        <p className="font-bold text-accent">{strings.appName}</p>
        <AccountMenu email={me.user.email} />
      </header>
      <main id="content" className="mx-auto flex w-full max-w-xl flex-col gap-6 px-4 pt-6 pb-12">
        {children}
      </main>
    </div>
  );
}
