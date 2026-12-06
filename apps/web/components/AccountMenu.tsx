"use client";

import { useState } from "react";
import { apiFetch } from "@/lib/api";
import { strings } from "@/lib/strings";

const s = strings.account;

/** Small disclosure menu: the signed-in email and Sign out. Native <details> for keyboard/AT. */
export function AccountMenu({ email }: { email: string }) {
  const [busy, setBusy] = useState(false);

  async function signOut() {
    setBusy(true);
    await apiFetch("/auth/logout", { method: "POST" });
    window.location.assign("/signin"); // full reload: drops any cached session state
  }

  return (
    <details className="relative">
      <summary className="flex min-h-11 cursor-pointer list-none items-center rounded-md border border-border bg-surface px-3 py-2 text-sm font-medium text-text hover:bg-bg [&::-webkit-details-marker]:hidden">
        {s.menu}
      </summary>
      <div className="absolute right-0 z-20 mt-2 flex w-64 max-w-[calc(100vw-2rem)] flex-col gap-3 rounded-md border border-border bg-surface p-4 shadow-md">
        <p className="text-sm">
          <span className="block text-text-muted">{s.signedInAs}</span>
          <span className="block font-medium break-all">{email}</span>
        </p>
        <button
          type="button"
          onClick={signOut}
          disabled={busy}
          className="inline-flex min-h-11 items-center justify-center rounded-md border border-border px-4 py-2 font-medium text-text hover:bg-bg"
        >
          {busy ? s.signingOut : s.signOut}
        </button>
      </div>
    </details>
  );
}
