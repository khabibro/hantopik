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
  home: {
    // Korean product line; rendered with lang="ko".
    taglineKo: "TOPIK II 쓰기 점수를 올리는 연습: 피드백 → 연결된 문법 → 다시 쓰기 → 새 문제로 확인.",
    devNote: "Development build. Nothing here is live yet.",
    openApp: "Open the app",
  },
} as const;

export type Strings = typeof en;
export const strings: Strings = en;
