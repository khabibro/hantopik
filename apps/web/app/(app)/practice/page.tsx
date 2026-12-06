import type { Metadata } from "next";
import { PageHeader } from "@/components/PageHeader";
import { DEFAULT_FLAGS } from "@/lib/flags";
import { strings } from "@/lib/strings";

const s = strings.pages.practice;

export const metadata: Metadata = { title: s.title };

// Reachable by URL even while hidden from the nav (flag off).
export default function PracticePage() {
  const flags = DEFAULT_FLAGS;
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
