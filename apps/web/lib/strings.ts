/**
 * Every UI string, in one place. English only for now; a Korean table can be added later with
 * the same keys (`Strings`). No i18n framework (P1.3 decision).
 */
export const LOCALE = "en";

const en = {
  appName: "HanTopik",
  meta: {
    description: "TOPIK II writing coach: feedback, linked lessons, rewrite, transfer.",
  },
  skipToContent: "Skip to content",
  nav: {
    label: "Main",
    today: "Today",
    write: "Write",
    library: "Library",
    practice: "Practice",
    progress: "Progress",
  },
  pages: {
    today: { title: "Today", intro: "Your plan for today will appear here." },
    write: { title: "Write", intro: "Answer a TOPIK II writing question and get feedback." },
    library: { title: "Library", intro: "Lessons and grammar structures linked to your errors." },
    practice: {
      title: "Practice",
      intro: "Short drills on the structures you are learning.",
      comingSoon: "Coming soon. Practice is not available yet.",
    },
    progress: { title: "Progress", intro: "Your estimated band and how it changes over time." },
  },
  account: {
    menu: "Account",
    signedInAs: "Signed in as",
    signOut: "Sign out",
    signingOut: "Signing out…",
  },
  form: {
    required: "required",
    optional: "optional",
    genericError: "Something went wrong. Please try again.",
    sessionExpired: "Your session has ended. Please sign in again.",
  },
  signin: {
    title: "Sign in",
    intro: "Enter your email and we will send you a sign-in link. No password needed.",
    email: "Email",
    emailHint: "We only use it to sign you in.",
    age: "I am 18 or older",
    submit: "Send sign-in link",
    submitting: "Sending…",
    errors: {
      emailMissing: "Enter your email address.",
      emailInvalid: "Enter a valid email address, like name@example.com.",
      ageRequired: "You need to be 18 or older to use HanTopik.",
    },
    rateLimited:
      "You have asked for several links in a short time. Please wait a while (up to an hour) and try again, or use the newest link we sent.",
    sentTitle: "Check your email",
    sentBody: (email: string) =>
      `We sent a sign-in link to ${email}. It works once and expires in 15 minutes.`,
    sentSpam: "Nothing there? Check your spam folder, or try again in a minute.",
    useDifferentEmail: "Use a different email",
    devHint: "Development only: the email is not really sent.",
    devOutbox: "Open the dev outbox",
  },
  callback: {
    title: "Signing in",
    checking: "Signing you in…",
    expiredTitle: "This link has expired",
    expiredBody: "Sign-in links work for 15 minutes. Ask for a new one below.",
    usedTitle: "This link was already used",
    usedBody: "Each sign-in link works once. Ask for a new one below.",
    invalidTitle: "This link does not work",
    invalidBody: "The link may be incomplete. Copy the whole link from the email, or ask for a new one.",
    errorTitle: "We could not sign you in",
    retry: "Try again",
    goToSignin: "Go to sign in",
    resendIntro: "We will send a new link to this address.",
  },
  onboarding: {
    stepLabel: (n: number, total: number) => `Step ${n} of ${total}`,
    profile: {
      title: "Your exam",
      intro: "This helps us plan your practice. You can change it later.",
      format: "Exam format",
      formatValue: "TOPIK II PBT",
      formatNote: "Fixed for now.",
      examDate: "Exam date",
      examDateHint: "Leave empty if you have not booked yet.",
      targetWriting: "Target writing score (0–100)",
      targetWritingHint: "The writing section is scored out of 100.",
      minutesPerDay: "Minutes per day (10–240)",
      minutesPerDayHint: "How long you can practise on a normal day.",
      uiLanguage: "Interface language",
      languages: { en: "English", ko: "한국어 (Korean)" },
      submit: "Continue",
      saving: "Saving…",
      errors: {
        targetWriting: "Enter a whole number from 0 to 100.",
        minutesPerDay: "Enter a whole number from 10 to 240.",
        examDate: "Enter a valid date.",
      },
    },
    consent: {
      title: "Your consent",
      intro: "Please read each item. You can change optional choices later.",
      draftBanner:
        "DRAFT: the legal text on this page is a placeholder pending legal review. It is not final.",
      draftLabel: "DRAFT",
      terms: "I agree to the Terms of Service and the Privacy Notice.",
      termsDetail: "Required to use HanTopik.",
      ai: "I agree that my essays are processed outside my country to generate feedback.",
      aiDetail: (provider: string, country: string) =>
        `Your essays are sent to ${provider} in ${country} to generate feedback.`,
      research: "You may use my essays, anonymised, to improve HanTopik (research use).",
      researchDetail: "Optional. Off unless you turn it on. Your feedback is the same either way.",
      requiredError: "This item is required to continue.",
      submit: "Agree and continue",
      saving: "Saving…",
    },
  },
  home: {
    // Korean product line; rendered with lang="ko".
    taglineKo: "TOPIK II 쓰기 점수를 올리는 연습: 피드백 → 연결된 문법 → 다시 쓰기 → 새 문제로 확인.",
    devNote: "Development build. Nothing here is live yet.",
    openApp: "Open the app",
  },
} as const;

/**
 * DRAFT placeholders for the overseas AI processing notice. Replace once the provider and its
 * processing country are confirmed and the legal text is reviewed (P0 legal slot).
 */
export const CONSENT_DRAFT = {
  version: "draft-1",
  provider: "[AI provider — DRAFT]",
  country: "[country — DRAFT]",
} as const;

export type Strings = typeof en;
export const strings: Strings = en;
