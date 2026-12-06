"use client";

import { useRouter } from "next/navigation";
import { type FormEvent, useId, useRef, useState } from "react";
import { Alert, FieldError, buttonClass, inputClass } from "@/components/auth/ui";
import { apiFetch, goToSignin } from "@/lib/api";
import { onboardingTarget } from "@/lib/auth";
import type { Profile } from "@/lib/me";
import { strings } from "@/lib/strings";

const s = strings.onboarding.profile;

type Errors = Partial<Record<"exam_date" | "target_writing" | "minutes_per_day", string>>;

export function parseWhole(value: string, min: number, max: number): number | null {
  if (!/^\d+$/.test(value.trim())) return null;
  const n = Number(value);
  return n >= min && n <= max ? n : null;
}

export function ProfileForm({
  profile,
  hasRequiredConsents,
  next,
}: {
  profile: Profile | null;
  hasRequiredConsents: boolean;
  next: string | null;
}) {
  const id = useId();
  const router = useRouter();
  const [examDate, setExamDate] = useState(profile?.exam_date ?? "");
  const [target, setTarget] = useState(profile?.target_writing?.toString() ?? "");
  const [minutes, setMinutes] = useState(profile?.minutes_per_day?.toString() ?? "");
  const [lang, setLang] = useState<"en" | "ko">(profile?.ui_language ?? "en");
  const [errors, setErrors] = useState<Errors>({});
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState(false);
  const refs = {
    exam_date: useRef<HTMLInputElement>(null),
    target_writing: useRef<HTMLInputElement>(null),
    minutes_per_day: useRef<HTMLInputElement>(null),
  };

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    const found: Errors = {};
    const targetN = parseWhole(target, 0, 100);
    const minutesN = parseWhole(minutes, 10, 240);
    if (examDate && Number.isNaN(Date.parse(examDate))) found.exam_date = s.errors.examDate;
    if (targetN === null) found.target_writing = s.errors.targetWriting;
    if (minutesN === null) found.minutes_per_day = s.errors.minutesPerDay;
    setErrors(found);
    const first = (Object.keys(refs) as (keyof Errors)[]).find((k) => found[k]);
    if (first) return refs[first].current?.focus();

    setSaving(true);
    setFailed(false);
    const res = await apiFetch("/me/profile", {
      method: "PUT",
      json: {
        exam_date: examDate || null,
        target_writing: targetN,
        minutes_per_day: minutesN,
        ui_language: lang,
      },
    });
    if (res.ok) {
      router.push(onboardingTarget(true, hasRequiredConsents, next));
      router.refresh();
      return;
    }
    setSaving(false);
    if (res.status === 401) return goToSignin();
    setFailed(true);
  }

  const field = (key: keyof Errors, hintId: string) => ({
    "aria-invalid": errors[key] ? true : undefined,
    "aria-describedby": [hintId, errors[key] ? `${id}-${key}-error` : ""].join(" ").trim(),
  });

  return (
    <form noValidate onSubmit={onSubmit} className="flex flex-col gap-5">
      {failed && <Alert tone="danger">{strings.form.genericError}</Alert>}

      <p className="flex flex-col gap-1">
        <span className="font-medium">{s.format}</span>
        <span>
          <strong>{s.formatValue}</strong> <span className="text-sm text-text-muted">· {s.formatNote}</span>
        </span>
      </p>

      <div className="flex flex-col gap-1.5">
        <label htmlFor={`${id}-exam_date`} className="font-medium">
          {s.examDate} <span className="text-sm font-normal text-text-muted">({strings.form.optional})</span>
        </label>
        <p id={`${id}-exam_date-hint`} className="text-sm text-text-muted">
          {s.examDateHint}
        </p>
        <input
          ref={refs.exam_date}
          id={`${id}-exam_date`}
          type="date"
          value={examDate}
          onChange={(e) => setExamDate(e.target.value)}
          className={inputClass}
          {...field("exam_date", `${id}-exam_date-hint`)}
        />
        <FieldError id={`${id}-exam_date-error`}>{errors.exam_date}</FieldError>
      </div>

      <div className="flex flex-col gap-1.5">
        <label htmlFor={`${id}-target_writing`} className="font-medium">
          {s.targetWriting}
        </label>
        <p id={`${id}-target_writing-hint`} className="text-sm text-text-muted">
          {s.targetWritingHint}
        </p>
        <input
          ref={refs.target_writing}
          id={`${id}-target_writing`}
          type="number"
          inputMode="numeric"
          min={0}
          max={100}
          step={1}
          required
          aria-required="true"
          value={target}
          onChange={(e) => setTarget(e.target.value)}
          className={inputClass}
          {...field("target_writing", `${id}-target_writing-hint`)}
        />
        <FieldError id={`${id}-target_writing-error`}>{errors.target_writing}</FieldError>
      </div>

      <div className="flex flex-col gap-1.5">
        <label htmlFor={`${id}-minutes_per_day`} className="font-medium">
          {s.minutesPerDay}
        </label>
        <p id={`${id}-minutes_per_day-hint`} className="text-sm text-text-muted">
          {s.minutesPerDayHint}
        </p>
        <input
          ref={refs.minutes_per_day}
          id={`${id}-minutes_per_day`}
          type="number"
          inputMode="numeric"
          min={10}
          max={240}
          step={5}
          required
          aria-required="true"
          value={minutes}
          onChange={(e) => setMinutes(e.target.value)}
          className={inputClass}
          {...field("minutes_per_day", `${id}-minutes_per_day-hint`)}
        />
        <FieldError id={`${id}-minutes_per_day-error`}>{errors.minutes_per_day}</FieldError>
      </div>

      <div className="flex flex-col gap-1.5">
        <label htmlFor={`${id}-ui_language`} className="font-medium">
          {s.uiLanguage}
        </label>
        <select
          id={`${id}-ui_language`}
          value={lang}
          onChange={(e) => setLang(e.target.value === "ko" ? "ko" : "en")}
          className={inputClass}
        >
          <option value="en">{s.languages.en}</option>
          <option value="ko" lang="ko">
            {s.languages.ko}
          </option>
        </select>
      </div>

      <button type="submit" className={`${buttonClass} self-start`} disabled={saving}>
        {saving ? s.saving : s.submit}
      </button>
    </form>
  );
}
