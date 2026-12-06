import type { Metadata } from "next";
import { PageHeader } from "@/components/PageHeader";
import { strings } from "@/lib/strings";

const s = strings.pages.library;

export const metadata: Metadata = { title: s.title };

export default function LibraryPage() {
  return <PageHeader title={s.title} intro={s.intro} />;
}
