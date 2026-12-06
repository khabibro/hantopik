import type { Metadata } from "next";
import { PageHeader } from "@/components/PageHeader";
import { flagsFromMe } from "@/lib/me";
import { requireMe } from "@/lib/session";
import { strings } from "@/lib/strings";

const s = strings.pages.practice;

export const metadata: Metadata = { title: s.title };

// Reachable by URL even while hidden from the nav (flag off).
export default async function PracticePage() {
  const flags = flagsFromMe(await requireMe());
  return (
    <>
      <PageHeader title={s.title} intro={s.intro} />
      {!flags.practice_enabled && (
        <p className="mt-6 rounded-md border border-border bg-surface px-4 py-3 text-text-muted">
          {s.comingSoon}
        </p>
      )}
    </>
  );
}
