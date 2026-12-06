import type { ReactNode } from "react";

/** Shared form styling for the sign-in and onboarding screens. Tokens only. */
export const inputClass =
  "block min-h-11 w-full rounded-md border border-border bg-surface px-3 py-2 text-text aria-[invalid=true]:border-danger";
export const buttonClass =
  "inline-flex min-h-11 items-center justify-center rounded-md bg-accent px-4 py-2.5 font-medium text-on-accent hover:bg-accent-hover disabled:opacity-70";
export const secondaryButtonClass =
  "inline-flex min-h-11 items-center justify-center rounded-md border border-border bg-surface px-4 py-2.5 font-medium text-text hover:bg-bg";
export const linkClass = "font-medium text-accent underline underline-offset-2 hover:text-accent-hover";

export function FieldError({ id, children }: { id: string; children?: ReactNode }) {
  if (!children) return null;
  return (
    <p id={id} className="text-sm font-medium text-danger">
      {children}
    </p>
  );
}

export function Alert({
  tone = "info",
  children,
}: {
  tone?: "info" | "danger" | "warning";
  children: ReactNode;
}) {
  const color = tone === "danger" ? "text-danger" : tone === "warning" ? "text-warning" : "text-text";
  return (
    <div role="alert" className={`rounded-md border border-border bg-surface px-4 py-3 ${color}`}>
      {children}
    </div>
  );
}

/** Centred single-column page for /signin and /auth/callback (outside the app shell). */
export function AuthPage({ children }: { children: ReactNode }) {
  return (
    <main id="content" className="mx-auto flex min-h-dvh w-full max-w-md flex-col justify-center gap-6 px-4 py-10">
      {children}
    </main>
  );
}
