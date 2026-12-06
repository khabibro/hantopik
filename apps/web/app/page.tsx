import Link from "next/link";
import { strings } from "@/lib/strings";

// Public placeholder, outside the app shell. Becomes the landing page in P1.6.
export default function Home() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-xl flex-col justify-center gap-4 p-6">
      <h1 className="text-3xl font-bold">{strings.appName}</h1>
      <p lang="ko">{strings.home.taglineKo}</p>
      <p className="text-sm text-text-muted">{strings.home.devNote}</p>
      <Link
        href="/today"
        className="inline-flex min-h-11 items-center self-start rounded-md bg-accent px-4 py-2.5 font-medium text-on-accent hover:bg-accent-hover"
      >
        {strings.home.openApp}
      </Link>
    </main>
  );
}
