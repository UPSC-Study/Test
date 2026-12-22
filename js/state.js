/**
 * ============================================
 * CENTRALIZED STATE & LOCAL STORAGE MANAGER
 * ============================================
 */
window.AppState = {
  testData: null,
  testFile: null,
  mode: "exam", // "exam" | "instant"
  language: "both", // "en" | "hi" | "both"
  currentIndex: 0,
  answers: {}, // { [index]: optionIndex }
  reviewSet: new Set(), // indices marked for review
  visitedSet: new Set([0]), // indices visited
  totalSeconds: 0,
  remainingSeconds: 0,
  started: false,
  finished: false,
  startedAt: null,
  finishedAt: null,

  getStorageKey() {
    if (!this.testData) return null;
    return `${window.APP_CONFIG.storagePrefix}attempt_${this.testData.id}_${this.mode}`;
  },

  init(testData, mode, durationMinutes) {
    this.testData = testData;
    this.mode = mode;
    this.currentIndex = 0;
    this.answers = {};
    this.reviewSet = new Set();
    this.visitedSet = new Set([0]);
    const mins = durationMinutes || Math.ceil(testData.questions.length * window.APP_CONFIG.timer.minutesPerQuestion);
    this.totalSeconds = mins * 60;
    this.remainingSeconds = this.totalSeconds;
    this.started = true;
    this.finished = false;
    this.startedAt = Date.now();
    this.finishedAt = null;
  },

  save() {
    if (!window.APP_CONFIG.features.autoSaveProgress || !this.testData) return;
    const key = this.getStorageKey();
    if (!key) return;
    const payload = {
      currentIndex: this.currentIndex,
      answers: this.answers,
      reviewList: Array.from(this.reviewSet),
      visitedList: Array.from(this.visitedSet),
      totalSeconds: this.totalSeconds,
      remainingSeconds: this.remainingSeconds,
      started: this.started,
      finished: this.finished,
      startedAt: this.startedAt,
      finishedAt: this.finishedAt,
    };
    try {
      localStorage.setItem(key, JSON.stringify(payload));
    } catch (e) {
      // Ignore quota errors
    }
  },

  loadSaved(testId, mode) {
    const key = `${window.APP_CONFIG.storagePrefix}attempt_${testId}_${mode}`;
    try {
      const raw = localStorage.getItem(key);
      if (!raw) return null;
      return JSON.parse(raw);
    } catch (e) {
      return null;
    }
  },

  restore(saved, testData, mode) {
    this.testData = testData;
    this.mode = mode;
    this.currentIndex = saved.currentIndex || 0;
    this.answers = saved.answers || {};
    this.reviewSet = new Set(saved.reviewList || []);
    this.visitedSet = new Set(saved.visitedList || [0]);
    this.totalSeconds = saved.totalSeconds || Math.ceil(testData.questions.length * window.APP_CONFIG.timer.minutesPerQuestion) * 60;
    this.remainingSeconds = typeof saved.remainingSeconds === "number" ? saved.remainingSeconds : this.totalSeconds;
    this.started = true;
    this.finished = !!saved.finished;
    this.startedAt = saved.startedAt || Date.now();
    this.finishedAt = saved.finishedAt || null;
  },

  clearSaved(testId, mode) {
    const key = `${window.APP_CONFIG.storagePrefix}attempt_${testId}_${mode}`;
    try {
      localStorage.removeItem(key);
    } catch (e) {
      // Ignore
    }
  },
};
