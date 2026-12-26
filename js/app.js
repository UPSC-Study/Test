/**
 * ============================================
 * MAIN APPLICATION CONTROLLER (v7 — GUEST + LOGIN)
 * Supports BOTH:
 *  - Logged-in Student Mode (Exam & Practice)
 *  - Guest Mode (Exam & Practice -> Claim Rank at end!)
 * ============================================
 */
window.AppController = {
  selectedMode: "exam",
  loadedTest: null,
  loadedMeta: null,
  isGuestRun: false,

  async init() {
    window.AppUtils.initTheme();
    this.bindGlobalControls();

    const params = window.AppLoader.getParams();
    if (params.mode === "instant" || params.mode === "exam") {
      this.selectedMode = params.mode;
    }

    try {
      const meta = await window.AppLoader.resolveTestMeta();
      this.loadedMeta = meta;
      this.loadedTest = {
        id: meta.id,
        title: meta.title,
        subject: meta.subject,
        source: meta.source,
        questionsCount: meta.questionsCount,
        durationMinutes: meta.durationMinutes,
        questions: [],
      };
      this.showSetupScreen();
    } catch (err) {
      this.showError(err.message);
    }
  },

  bindGlobalControls() {
    document.getElementById("theme-toggle-btn")?.addEventListener("click", () => {
      window.AppUtils.toggleTheme();
    });

    document.querySelectorAll("#lang-switcher button").forEach((btn) => {
      btn.addEventListener("click", () => {
        const lang = btn.getAttribute("data-lang");
        window.AppState.language = lang;
        document.querySelectorAll("#lang-switcher button").forEach((b) => b.classList.remove("active"));
        btn.classList.add("active");
        if (window.AppState.started && !window.AppState.finished) {
          this.renderCurrent();
        } else if (window.AppState.finished) {
          window.AppResult.renderReviewList();
        }
      });
    });

    document.getElementById("prev-btn")?.addEventListener("click", () => this.goTo(window.AppState.currentIndex - 1));
    document.getElementById("next-btn")?.addEventListener("click", () => {
      const total = window.AppState.testData.questions.length;
      if (window.AppState.currentIndex < total - 1) this.goTo(window.AppState.currentIndex + 1);
      else this.openSubmitModal();
    });

    document.getElementById("clear-btn")?.addEventListener("click", () => {
      delete window.AppState.answers[window.AppState.currentIndex];
      window.AppState.save();
      this.renderCurrent();
      window.AppUtils.showToast("Response cleared");
    });

    document.getElementById("review-btn")?.addEventListener("click", () => {
      const idx = window.AppState.currentIndex;
      if (window.AppState.reviewSet.has(idx)) {
        window.AppState.reviewSet.delete(idx);
        window.AppUtils.showToast("Removed from review");
      } else {
        window.AppState.reviewSet.add(idx);
        window.AppUtils.showToast("Marked for review");
      }
      window.AppState.save();
      this.renderCurrent();
    });

    document.getElementById("finish-btn")?.addEventListener("click", () => this.openSubmitModal());
    document.getElementById("sidebar-finish-btn")?.addEventListener("click", () => {
      window.AppPalette.closeDrawer();
      this.openSubmitModal();
    });

    document.getElementById("timer-pause-btn")?.addEventListener("click", () => window.AppTimer.togglePause());
    document.getElementById("palette-toggle-btn")?.addEventListener("click", () => window.AppPalette.openDrawer());
    document.getElementById("palette-backdrop")?.addEventListener("click", () => window.AppPalette.closeDrawer());
    document.getElementById("palette-close-btn")?.addEventListener("click", () => window.AppPalette.closeDrawer());

    document.getElementById("modal-cancel-btn")?.addEventListener("click", () => {
      document.getElementById("submit-modal").classList.add("hidden");
    });
    document.getElementById("modal-confirm-btn")?.addEventListener("click", () => {
      document.getElementById("submit-modal").classList.add("hidden");
      this.finishTest(false);
    });

    document.addEventListener("keydown", (e) => {
      if (!window.APP_CONFIG.features.keyboardShortcuts) return;
      if (!window.AppState.started || window.AppState.finished) return;
      if (e.target.tagName === "INPUT" || e.target.tagName === "TEXTAREA") return;
      const key = e.key.toLowerCase();
      if (key === "arrowright") this.goTo(window.AppState.currentIndex + 1);
      else if (key === "arrowleft") this.goTo(window.AppState.currentIndex - 1);
      else if (["a", "b", "c", "d"].includes(key)) {
        const optIdx = key.charCodeAt(0) - 97;
        const q = window.AppState.testData.questions[window.AppState.currentIndex];
        if (q && q.options && optIdx < q.options.length) this.handleSelectOption(optIdx);
      }
    });
  },

  setView(viewId) {
    ["test-loading-view", "setup-view", "runner-view", "result-view", "error-view"].forEach((id) => {
      const el = document.getElementById(id);
      if (el) el.classList.toggle("hidden", id !== viewId);
    });
    const inRunner = viewId === "runner-view";
    document.getElementById("timer-pill")?.classList.toggle("hidden", !inRunner);
    document.getElementById("finish-btn")?.classList.toggle("hidden", !inRunner);
    document.getElementById("palette-toggle-btn")?.classList.toggle("hidden", !inRunner);
  },

  showSetupScreen() {
    const meta = this.loadedMeta;
    const cfg = window.APP_CONFIG;
    const qCount = meta.questionsCount || 0;
    const mins = meta.durationMinutes || Math.ceil(qCount * cfg.timer.minutesPerQuestion);
    const maxMarks = qCount * (meta.marksPerCorrect || cfg.scoring.correctMarks);

    document.getElementById("nav-test-title").textContent = meta.source || "UPSC Prelims Test";
    document.getElementById("setup-title").textContent = meta.title;
    document.getElementById("setup-subject").textContent = meta.subject || "General Studies";
    document.getElementById("setup-qcount").textContent = `${qCount} Questions`;
    document.getElementById("setup-duration").textContent = `${mins} Minutes`;
    document.getElementById("setup-maxmarks").textContent = `${maxMarks} Marks`;
    document.getElementById("setup-marking").textContent = `+${cfg.scoring.correctMarks} / -${cfg.scoring.negativeMarks.toFixed(2)}`;

    const syncModeCards = () => {
      document.querySelectorAll(".mode-option").forEach((card) => {
        card.classList.toggle("selected", card.getAttribute("data-mode") === this.selectedMode);
      });
      this.checkSavedAttempt();
    };

    document.querySelectorAll(".mode-option").forEach((card) => {
      card.onclick = () => {
        this.selectedMode = card.getAttribute("data-mode");
        syncModeCards();
      };
    });

    document.getElementById("start-test-btn").onclick = async () => {
      await this.requireLoginOrGuest(this.selectedMode, mins, false);
    };

    const guestBtn = document.getElementById("start-guest-btn");
    if (guestBtn) {
      const lb = window.AppLeaderboard;
      if (lb && lb.isLoggedIn()) {
        guestBtn.classList.add("hidden");
      } else {
        guestBtn.classList.remove("hidden");
        guestBtn.onclick = async () => {
          this.isGuestRun = true;
          await this.beginGuestTest(this.selectedMode, mins, false);
        };
      }
    }

    syncModeCards();
    this.setView("setup-view");
  },

  async requireLoginOrGuest(mode, mins, isResume) {
    const lb = window.AppLeaderboard;
    if (!lb || !lb.isLoggedIn()) {
      lb.openAuthModal(
        async () => {
          this.isGuestRun = false;
          await this.beginProtectedTest(mode, mins, isResume);
        },
        mode,
        {
          allowGuest: true,
          onGuest: async () => {
            this.isGuestRun = true;
            await this.beginGuestTest(mode, mins, isResume);
          },
        }
      );
      return;
    }
    this.isGuestRun = false;
    await this.beginProtectedTest(mode, mins, isResume);
  },

  async beginGuestTest(mode, mins, isResume) {
    const lb = window.AppLeaderboard;
    const testId = this.loadedMeta.id;
    const activeBtn = isResume ? document.getElementById("resume-test-btn") : document.getElementById("start-test-btn");
    const oldTxt = activeBtn ? activeBtn.textContent : "";
    if (activeBtn) { activeBtn.disabled = true; activeBtn.textContent = "Starting Guest Mode..."; }

    try {
      let guestUid = isResume ? lb.getGuestUid(testId, mode) : "";
      if (!guestUid) {
        const started = await lb.startGuestAttempt(testId, mode);
        if (!started.ok || !started.guest_uid) {
          throw new Error(started.error || "Guest session start nahi ho paya.");
        }
        guestUid = started.guest_uid;
      }

      const loaded = await window.AppLoader.loadGuestTest(testId, guestUid, mode);
      this.loadedTest = loaded.test;
      this.loadedMeta = loaded.meta || this.loadedMeta;
      this.isGuestRun = true;

      if (activeBtn) { activeBtn.disabled = false; activeBtn.textContent = oldTxt; }

      if (isResume) {
        const saved = window.AppState.loadSaved(testId, mode);
        if (saved && saved.started && !saved.finished) {
          window.AppState.restore(saved, this.loadedTest, mode);
          this.enterRunner();
          return;
        }
      }

      window.AppState.clearSaved(testId, mode);
      this.startFresh(mins, mode);
    } catch (err) {
      if (activeBtn) { activeBtn.disabled = false; activeBtn.textContent = oldTxt; }
      window.AppUtils.showToast(err?.message || "Guest test load nahi ho paya.", 3600);
    }
  },

  async beginProtectedTest(mode, mins, isResume) {
    const lb = window.AppLeaderboard;
    const testId = this.loadedMeta.id;
    const activeBtn = isResume ? document.getElementById("resume-test-btn") : document.getElementById("start-test-btn");
    const oldTxt = activeBtn ? activeBtn.textContent : "";
    if (activeBtn) { activeBtn.disabled = true; activeBtn.textContent = "Loading securely..."; }

    try {
      const attempt = await lb.startServerAttempt(testId, mode);
      if (attempt && attempt.needLogin) {
        if (activeBtn) { activeBtn.disabled = false; activeBtn.textContent = oldTxt; }
        await this.requireLoginOrGuest(mode, mins, isResume);
        return;
      }

      if (mode === "exam" && attempt && attempt.alreadySubmitted) {
        if (activeBtn) { activeBtn.disabled = false; activeBtn.textContent = oldTxt; }
        window.AppUtils.showToast("Aapka 1st Official Attempt lock ho chuka hai! Hathohath Mode try karein.", 3800);
        window.location.href = `leaderboard.html?test=${encodeURIComponent(lb.getTestId(testId))}`;
        return;
      }

      const loaded = await window.AppLoader.loadProtectedTest(testId, mode);
      this.loadedTest = loaded.test;
      this.loadedMeta = loaded.meta || this.loadedMeta;
      this.isGuestRun = false;

      if (activeBtn) { activeBtn.disabled = false; activeBtn.textContent = oldTxt; }

      if (isResume) {
        const saved = window.AppState.loadSaved(testId, mode);
        if (saved && saved.started && !saved.finished) {
          window.AppState.restore(saved, this.loadedTest, mode);
          this.enterRunner();
          return;
        }
      }

      window.AppState.clearSaved(testId, mode);
      this.startFresh(mins, mode);
    } catch (err) {
      if (activeBtn) { activeBtn.disabled = false; activeBtn.textContent = oldTxt; }
      if (err && err.needLogin) {
        await this.requireLoginOrGuest(mode, mins, isResume);
        return;
      }
      window.AppUtils.showToast(err?.message || "Test load nahi ho paya. Dobara try karein.", 3600);
    }
  },

  checkSavedAttempt() {
    const saved = window.AppState.loadSaved(this.loadedMeta.id, this.selectedMode);
    const resumeBtn = document.getElementById("resume-test-btn");
    if (saved && saved.started && !saved.finished && Object.keys(saved.answers || {}).length > 0) {
      resumeBtn.classList.remove("hidden");
      resumeBtn.onclick = async () => {
        const mins = this.loadedMeta.durationMinutes || Math.ceil((this.loadedMeta.questionsCount || 40) * window.APP_CONFIG.timer.minutesPerQuestion);
        if (window.AppLeaderboard?.getGuestUid(this.loadedMeta.id, this.selectedMode) && !window.AppLeaderboard?.isLoggedIn()) {
          await this.beginGuestTest(this.selectedMode, mins, true);
        } else {
          await this.requireLoginOrGuest(this.selectedMode, mins, true);
        }
      };
    } else {
      resumeBtn.classList.add("hidden");
    }
  },

  startFresh(mins, mode) {
    window.AppState.init(this.loadedTest, mode || this.selectedMode, mins);
    window.AppState.save();
    this.enterRunner();
  },

  enterRunner() {
    this.setView("runner-view");
    const modeTag = document.getElementById("runner-mode-badge");
    if (modeTag) {
      const prefix = this.isGuestRun ? "👤 Guest • " : "";
      modeTag.textContent = prefix + (window.AppState.mode === "instant" ? "⚡ Hathohath Mode" : "📝 Exam Mode");
    }
    this.renderCurrent();
    if (window.AppAntiCheat) {
      window.AppAntiCheat.start(() => this.finishTest(false, true));
    }
    window.AppTimer.start(() => this.finishTest(true));
  },

  renderCurrent() {
    window.AppRenderer.renderActiveQuestion((optIdx) => this.handleSelectOption(optIdx));
    window.AppPalette.render((idx) => this.goTo(idx));
    if (window.AppAntiCheat) window.AppAntiCheat.onQuestionStateChanged();
  },

  handleSelectOption(optIdx) {
    const state = window.AppState;
    const isAnswered = state.answers[state.currentIndex] !== undefined;
    if (state.mode === "instant" && isAnswered && !window.APP_CONFIG.features.allowChangeAnswerInInstantMode) return;
    state.answers[state.currentIndex] = optIdx;
    state.save();
    this.renderCurrent();
  },

  goTo(idx) {
    const total = window.AppState.testData.questions.length;
    if (idx < 0 || idx >= total) return;
    window.AppState.currentIndex = idx;
    window.AppState.visitedSet.add(idx);
    window.AppState.save();
    this.renderCurrent();
    window.scrollTo({ top: 0, behavior: "smooth" });
  },

  openSubmitModal() {
    const total = window.AppState.testData.questions.length;
    const answered = Object.keys(window.AppState.answers).length;
    const review = window.AppState.reviewSet.size;
    document.getElementById("modal-total").textContent = total;
    document.getElementById("modal-answered").textContent = answered;
    document.getElementById("modal-unattempted").textContent = total - answered;
    document.getElementById("modal-review").textContent = review;
    document.getElementById("submit-modal").classList.remove("hidden");
  },

  finishTest(autoExpired, autoCheatSubmit) {
    window.AppTimer.stop();
    if (window.AppAntiCheat && !autoCheatSubmit) {
      window.AppAntiCheat.stop();
    } else if (window.AppAntiCheat) {
      window.AppAntiCheat._pillEl && (window.AppAntiCheat._pillEl.style.display = "none");
      try { if (document.fullscreenElement && document.exitFullscreen) document.exitFullscreen().catch(() => {}); } catch {}
    }
    window.AppState.finished = true;
    window.AppState.finishedAt = Date.now();
    window.AppState.save();
    if (autoExpired) window.AppUtils.showToast("⏰ Time is up! Test auto-submitted.", 3200);

    this.setView("result-view");
    window.AppResult.render(
      () => {
        window.AppState.clearSaved(this.loadedMeta.id, this.selectedMode);
        this.showSetupScreen();
      },
      () => { window.location.href = "index.html"; }
    );
    window.scrollTo({ top: 0, behavior: "smooth" });
  },

  showError(errMsg) {
    const msgEl = document.getElementById("error-msg");
    if (msgEl) msgEl.textContent = errMsg || "Test load nahi ho paya.";
    this.setView("error-view");
  },
};

document.addEventListener("DOMContentLoaded", () => {
  window.AppController.init();
});