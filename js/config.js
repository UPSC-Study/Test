/**
 * ============================================
 * CENTRAL CONFIGURATION & FEATURE FLAGS
 * Future features can be toggled/configured here
 * without touching core engine files.
 * ============================================
 */
window.APP_CONFIG = {
  // Official UPSC Prelims GS Paper-I Marking Scheme
  scoring: {
    correctMarks: 2,
    negativeMarks: 2 / 3, // -0.6667 (one-third of 2 marks)
    unattemptedMarks: 0,
    decimals: 2,
  },

  // Countdown Timer (Ulta Ginti)
  timer: {
    minutesPerQuestion: 1.2, // 100 Q = 120 min (UPSC standard) -> 40 Q = 48 min
    warningThresholdSeconds: 300, // 5 min left -> Amber
    dangerThresholdSeconds: 60, // 1 min left -> Red pulsing
    allowPauseInInstantMode: true,
    allowPauseInExamMode: true,
  },

  // Defaults
  defaults: {
    language: "both", // "en" | "hi" | "both"
    mode: "exam", // "exam" (result after finish) | "instant" (hathohath mode)
    theme: "light", // "light" | "dark"
    defaultTestFile: "data/day15.json",
  },

  // Option labels
  optionLetters: ["A", "B", "C", "D", "E"],

  // Storage key prefix (change version to reset saved attempts)
  storagePrefix: "upsc_test_v1_",

  // Future-ready feature flags
  features: {
    keyboardShortcuts: true, // A/B/C/D, Left/Right arrows
    autoSaveProgress: true,
    allowChangeAnswerInInstantMode: false, // Locked after reveal in hathohath mode
    showTimeSpentSummary: true,
  },
};
