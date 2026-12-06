import type { Metadata } from "next";
import { ConsentForm } from "@/components/auth/ConsentForm";
import { safeNext } from "@/lib/auth";
import { requireMe } from "@/lib/session";
import { strings } from "@/lib/strings";

const s = strings.onboarding.consent;

export const metadata: Metadata = { title: s.title };

export default async function ConsentPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string | string[] }>;
}) {
  const me = await requireMe();
  const { next } = await searchParams;
  return (
    <>
      <header className="flex flex-col gap-2">
        <p className="text-sm font-medium text-text-muted">{strings.onboarding.stepLabel(2, 2)}</p>
        <h1 className="text-2xl font-bold md:text-3xl">{s.title}</h1>
        <p className="text-text-muted">{s.intro}</p>
      </header>
      {/* Legal text pending review (P0 legal slot). */}
      <p role="note" className="rounded-md border-2 border-warning bg-surface px-4 py-3 font-medium text-warning">
        {s.draftBanner}
      </p>
      <ConsentForm consents={me.consents} next={safeNext(typeof next === "string" ? next : null)} />
    </>
  );
}
