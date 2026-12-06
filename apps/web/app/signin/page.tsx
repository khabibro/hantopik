import type { Metadata } from "next";
import { SigninForm } from "@/components/auth/SigninForm";
import { AuthPage } from "@/components/auth/ui";
import { safeNext } from "@/lib/auth";
import { strings } from "@/lib/strings";

const s = strings.signin;

export const metadata: Metadata = { title: s.title };

export default async function SigninPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string | string[] }>;
}) {
  const { next } = await searchParams;
  // Dev-only outbox hint: shown only when the server runs with APP_ENV=local (D-009).
  const devHint = process.env.APP_ENV === "local";
  return (
    <AuthPage>
      <header className="flex flex-col gap-2">
        <p className="font-bold text-accent">{strings.appName}</p>
        <h1 className="text-2xl font-bold">{s.title}</h1>
        <p className="text-text-muted">{s.intro}</p>
      </header>
      <SigninForm next={safeNext(typeof next === "string" ? next : null)} devHint={devHint} />
    </AuthPage>
  );
}
