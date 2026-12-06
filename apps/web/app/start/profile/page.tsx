import type { Metadata } from "next";
import { ProfileForm } from "@/components/auth/ProfileForm";
import { safeNext } from "@/lib/auth";
import { hasRequiredConsents } from "@/lib/me";
import { requireMe } from "@/lib/session";
import { strings } from "@/lib/strings";

const s = strings.onboarding.profile;

export const metadata: Metadata = { title: s.title };

export default async function ProfilePage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string | string[] }>;
}) {
  const me = await requireMe();
  const { next } = await searchParams;
  return (
    <>
      <header className="flex flex-col gap-2">
        <p className="text-sm font-medium text-text-muted">{strings.onboarding.stepLabel(1, 2)}</p>
        <h1 className="text-2xl font-bold md:text-3xl">{s.title}</h1>
        <p className="text-text-muted">{s.intro}</p>
      </header>
      <ProfileForm
        profile={me.profile}
        hasRequiredConsents={hasRequiredConsents(me)}
        next={safeNext(typeof next === "string" ? next : null)}
      />
    </>
  );
}
