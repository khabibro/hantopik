"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { NEXT_KEY, SigninForm } from "@/components/auth/SigninForm";
import { buttonClass, linkClass } from "@/components/auth/ui";
import { apiFetch } from "@/lib/api";
import { type CallbackState, callbackOutcome } from "@/lib/auth";
import { strings } from "@/lib/strings";

const s = strings.callback;

function takeNext(): string | null {
  try {
    const next = sessionStorage.getItem(NEXT_KEY);
    sessionStorage.removeItem(NEXT_KEY);
    return next;
  } catch {
    return null;
  }
}

export function CallbackView({
  state,
  onRetry,
  devHint = false,
}: {
  state: CallbackState | null;
  onRetry?: () => void;
  devHint?: boolean;
}) {
  if (state === null || state.kind === "redirect") {
    return (
      <>
        <h1 className="text-2xl font-bold">{s.title}</h1>
        <p role="status">{s.checking}</p>
      </>
    );
  }
  if (state.kind === "resend") {
    const expired = state.reason === "link_expired";
    return (
      <>
        <h1 className="text-2xl font-bold">{expired ? s.expiredTitle : s.usedTitle}</h1>
        <p>{expired ? s.expiredBody : s.usedBody}</p>
        <SigninForm initialEmail={state.email} devHint={devHint} />
      </>
    );
  }
  if (state.kind === "invalid") {
    return (
      <>
        <h1 className="text-2xl font-bold">{s.invalidTitle}</h1>
        <p>{s.invalidBody}</p>
        <a href="/signin" className={linkClass}>
          {s.goToSignin}
        </a>
      </>
    );
  }
  return (
    <>
      <h1 className="text-2xl font-bold">{s.errorTitle}</h1>
      <p role="alert">{strings.form.genericError}</p>
      <button type="button" className={`${buttonClass} self-start`} onClick={onRetry}>
        {s.retry}
      </button>
    </>
  );
}

export function CallbackHandler({ token, devHint = false }: { token: string | null; devHint?: boolean }) {
  const router = useRouter();
  const [state, setState] = useState<CallbackState | null>(token ? null : { kind: "invalid" });
  const started = useRef(false);

  const verify = useCallback(async () => {
    if (!token) return;
    setState(null);
    const res = await apiFetch("/auth/verify", { method: "POST", json: { token } });
    const outcome = callbackOutcome(res.status, res.body, res.ok ? takeNext() : null);
    setState(outcome);
    if (outcome.kind === "redirect") router.replace(outcome.to);
  }, [token, router]);

  useEffect(() => {
    // A link works once: never verify twice (React strict mode runs effects twice in dev).
    if (started.current) return;
    started.current = true;
    void verify();
  }, [verify]);

  return <CallbackView state={state} onRetry={() => void verify()} devHint={devHint} />;
}
