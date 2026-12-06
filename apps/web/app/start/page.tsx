import { redirect } from "next/navigation";
import { onboardingTarget } from "@/lib/auth";
import { hasRequiredConsents } from "@/lib/me";
import { requireMe } from "@/lib/session";

export default async function StartPage() {
  const me = await requireMe();
  redirect(onboardingTarget(me.profile !== null, hasRequiredConsents(me)));
}
