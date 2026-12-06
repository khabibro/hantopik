"use client";

import { type FormEvent, useId, useRef, useState } from "react";
import { Alert, FieldError, buttonClass, inputClass, linkClass, secondaryButtonClass } from "@/components/auth/ui";
import { apiFetch } from "@/lib/api";
import { safeNext, type SigninErrors, validateSignin } from "@/lib/auth";
import { strings } from "@/lib/strings";

const s = strings.signin;
export const NEXT_KEY = "ht_next";

type Status = "idle" | "submitting" | "sent" | "rate_limited" | "error";

export function SigninForm({
  initialEmail = "",
  next = null,
  devHint = false,
  submitLabel = s.submit,
}: {
  initialEmail?: string;
  next?: string | null;
  devHint?: boolean;
  submitLabel?: string;
}) {
  const id = useId();
  const [email, setEmail] = useState(initialEmail);
  const [age, setAge] = useState(false);
  const [errors, setErrors] = useState<SigninErrors>({});
  const [status, setStatus] = useState<Status>("idle");
  const emailRef = useRef<HTMLInputElement>(null);
  const ageRef = useRef<HTMLInputElement>(null);
  const sentRef = useRef<HTMLHeadingElement>(null);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    const found = validateSignin(email, age);
    setErrors(found);
    if (found.email) return emailRef.current?.focus();
    if (found.age) return ageRef.current?.focus();

    setStatus("submitting");
    const dest = safeNext(next);
    try {
      if (dest) sessionStorage.setItem(NEXT_KEY, dest);
    } catch {
      /* storage unavailable: the user lands on /today instead */
    }
    const res = await apiFetch("/auth/magic-link", {
      method: "POST",
      json: { email: email.trim(), age_18_plus: age },
    });
    if (res.status === 202) {
      setStatus("sent");
      requestAnimationFrame(() => sentRef.current?.focus());
    } else if (res.status === 429) {
      setStatus("rate_limited");
    } else if (res.error?.code === "age_required") {
      setErrors({ age: s.errors.ageRequired });
      setStatus("idle");
    } else if (res.error?.code === "validation_error") {
      setErrors({ email: s.errors.emailInvalid });
      setStatus("idle");
    } else {
      setStatus("error");
    }
  }

  if (status === "sent") {
    const outbox = `/api/v1/dev/outbox?email=${encodeURIComponent(email.trim())}`;
    return (
      <section aria-labelledby={`${id}-sent`} className="flex flex-col gap-4">
        <h2 id={`${id}-sent`} ref={sentRef} tabIndex={-1} className="text-xl font-bold">
          {s.sentTitle}
        </h2>
        <p>{s.sentBody(email.trim())}</p>
        <p className="text-text-muted">{s.sentSpam}</p>
        {devHint && (
          <p className="rounded-md border border-dashed border-border px-4 py-3 text-sm">
            {s.devHint}{" "}
            <a className={linkClass} href={outbox} target="_blank" rel="noreferrer">
              {s.devOutbox}
            </a>
          </p>
        )}
        <button type="button" className={`${secondaryButtonClass} self-start`} onClick={() => setStatus("idle")}>
          {s.useDifferentEmail}
        </button>
      </section>
    );
  }

  const emailErr = `${id}-email-error`;
  const ageErr = `${id}-age-error`;
  return (
    <form noValidate onSubmit={onSubmit} className="flex flex-col gap-5">
      {status === "rate_limited" && <Alert tone="warning">{s.rateLimited}</Alert>}
      {status === "error" && <Alert tone="danger">{strings.form.genericError}</Alert>}

      <div className="flex flex-col gap-1.5">
        <label htmlFor={`${id}-email`} className="font-medium">
          {s.email}
        </label>
        <p id={`${id}-email-hint`} className="text-sm text-text-muted">
          {s.emailHint}
        </p>
        <input
          ref={emailRef}
          id={`${id}-email`}
          name="email"
          type="email"
          inputMode="email"
          autoComplete="email"
          required
          aria-required="true"
          aria-invalid={errors.email ? true : undefined}
          aria-describedby={[`${id}-email-hint`, errors.email ? emailErr : ""].join(" ").trim()}
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          className={inputClass}
        />
        <FieldError id={emailErr}>{errors.email}</FieldError>
      </div>

      <div className="flex flex-col gap-1.5">
        <div className="flex items-start gap-3">
          <input
            ref={ageRef}
            id={`${id}-age`}
            name="age_18_plus"
            type="checkbox"
            required
            aria-required="true"
            aria-invalid={errors.age ? true : undefined}
            aria-describedby={errors.age ? ageErr : undefined}
            checked={age}
            onChange={(e) => setAge(e.target.checked)}
            className="mt-1 size-5 shrink-0 accent-accent"
          />
          <label htmlFor={`${id}-age`} className="font-medium">
            {s.age}
          </label>
        </div>
        <FieldError id={ageErr}>{errors.age}</FieldError>
      </div>

      <button type="submit" className={buttonClass} disabled={status === "submitting"}>
        {status === "submitting" ? s.submitting : submitLabel}
      </button>
    </form>
  );
}
