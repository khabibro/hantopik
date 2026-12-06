"use client";

import { useRouter } from "next/navigation";
import { type FormEvent, type ReactNode, useId, useRef, useState } from "react";
import { Alert, FieldError, buttonClass } from "@/components/auth/ui";
import { apiFetch, goToSignin } from "@/lib/api";
import { safeNext } from "@/lib/auth";
import type { ConsentKind, Me } from "@/lib/me";
import { CONSENT_DRAFT, strings } from "@/lib/strings";

const s = strings.onboarding.consent;

function ConsentItem({
  id,
  checked,
  onChange,
  label,
  detail,
  required,
  error,
  inputRef,
}: {
  id: string;
  checked: boolean;
  onChange: (v: boolean) => void;
  label: string;
  detail: ReactNode;
  required: boolean;
  error?: string;
  inputRef?: React.Ref<HTMLInputElement>;
}) {
  return (
    <li className="flex flex-col gap-1.5 rounded-md border border-border bg-surface p-4">
      <div className="flex items-start gap-3">
        <input
          ref={inputRef}
          id={id}
          type="checkbox"
          checked={checked}
          onChange={(e) => onChange(e.target.checked)}
          required={required}
          aria-required={required || undefined}
          aria-invalid={error ? true : undefined}
          aria-describedby={[`${id}-detail`, error ? `${id}-error` : ""].join(" ").trim()}
          className="mt-1 size-5 shrink-0 accent-accent"
        />
        <label htmlFor={id} className="font-medium">
          {label}{" "}
          <span className="text-sm font-normal text-text-muted">
            ({required ? strings.form.required : strings.form.optional})
          </span>
        </label>
      </div>
      <p id={`${id}-detail`} className="pl-8 text-sm text-text-muted">
        {detail}
      </p>
      <div className="pl-8">
        <FieldError id={`${id}-error`}>{error}</FieldError>
      </div>
    </li>
  );
}

export function ConsentForm({ consents, next }: { consents: Me["consents"]; next: string | null }) {
  const id = useId();
  const router = useRouter();
  const [terms, setTerms] = useState(consents.terms?.granted === true);
  const [ai, setAi] = useState(consents.ai_processing_overseas?.granted === true);
  const [research, setResearch] = useState(consents.research_use?.granted === true); // default OFF
  const [errors, setErrors] = useState<{ terms?: string; ai?: string }>({});
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState(false);
  const termsRef = useRef<HTMLInputElement>(null);
  const aiRef = useRef<HTMLInputElement>(null);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    const found = {
      terms: terms ? undefined : s.requiredError,
      ai: ai ? undefined : s.requiredError,
    };
    setErrors(found);
    if (found.terms) return termsRef.current?.focus();
    if (found.ai) return aiRef.current?.focus();

    setSaving(true);
    setFailed(false);
    const items: [ConsentKind, boolean][] = [
      ["terms", true],
      ["ai_processing_overseas", true],
      ["research_use", research],
    ];
    for (const [kind, granted] of items) {
      const res = await apiFetch("/me/consents", {
        method: "POST",
        json: { kind, version: CONSENT_DRAFT.version, granted },
      });
      if (!res.ok) {
        setSaving(false);
        if (res.status === 401) return goToSignin();
        return setFailed(true);
      }
    }
    router.push(safeNext(next) ?? "/today");
    router.refresh();
  }

  return (
    <form noValidate onSubmit={onSubmit} className="flex flex-col gap-5">
      {failed && <Alert tone="danger">{strings.form.genericError}</Alert>}
      <ul className="flex flex-col gap-3">
        <ConsentItem
          id={`${id}-terms`}
          inputRef={termsRef}
          checked={terms}
          onChange={setTerms}
          label={s.terms}
          detail={s.termsDetail}
          required
          error={errors.terms}
        />
        <ConsentItem
          id={`${id}-ai`}
          inputRef={aiRef}
          checked={ai}
          onChange={setAi}
          label={s.ai}
          detail={s.aiDetail(CONSENT_DRAFT.provider, CONSENT_DRAFT.country)}
          required
          error={errors.ai}
        />
        <ConsentItem
          id={`${id}-research`}
          checked={research}
          onChange={setResearch}
          label={s.research}
          detail={s.researchDetail}
          required={false}
        />
      </ul>
      <button type="submit" className={`${buttonClass} self-start`} disabled={saving}>
        {saving ? s.saving : s.submit}
      </button>
    </form>
  );
}
