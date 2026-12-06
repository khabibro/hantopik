import type { Metadata } from "next";
import { CallbackHandler } from "@/components/auth/CallbackHandler";
import { AuthPage } from "@/components/auth/ui";
import { strings } from "@/lib/strings";

export const metadata: Metadata = { title: strings.callback.title, referrer: "no-referrer" };

export default async function CallbackPage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string | string[] }>;
}) {
  const { token } = await searchParams;
  return (
    <AuthPage>
      <CallbackHandler
        token={typeof token === "string" && token ? token : null}
        devHint={process.env.APP_ENV === "local"}
      />
    </AuthPage>
  );
}
