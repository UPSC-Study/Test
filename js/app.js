/**
 * ============================================
 * MAIN APPLICATION CONTROLLER
 * Coordinates loader, setup, runner, timer & result
 * ============================================
 */
window.AppController = {
  selectedMode: "exam",
  loadedTest: null,
  loadedMeta: null,

  async init() {
    window.AppUtils.initTheme();
    this.bindGlobalControls();

    const params = window.AppLoader.getParams();
    if (params.mode === "instant" || params.mode === "exam") {
      this.selectedMode = params.mode;
    }

    try {
      const { file, meta } = await window.AppLoader.resolveTestFile();
      this.loadedMeta = meta;
      this.loadedTest = await window.AppLoader.loadTest(file);
      this.showSetupScreen();
    } catch (err) {
      this.showUploadFallback(err.message);
    }
  },

  bindGlobalControls() {
    document.getElementById("theme-toggle-btn")?.addEventListener("click", () => {
      window.AppUtils.toggleTheme();
    });

    // Language Switcher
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

    // Navigation & Runner buttons
    document.getElementById("prev-btn")?.addEventListener("click", () => this.goTo(window.AppState.currentIndex - 1));
    document.getElementById("next-btn")?.addEventListener("click", () => {
      const total = window.AppState.testData.questions.length;
      if (window.AppState.currentIndex < total - 1) {
        this.goTo(window.AppState.currentIndex + 1);
      } else {
        this.openSubmitModal();
      }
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

    // Timer pause
    document.getElementById("timer-pause-btn")?.addEventListener("click", () => {
      window.AppTimer.togglePause();
    });

    // Mobile palette drawer
    document.getElementById("palette-toggle-btn")?.addEventListener("click", () => {
      window.AppPalette.openDrawer();
    });
    document.getElementById("palette-backdrop")?.addEventListener("click", () => {
      window.AppPalette.closeDrawer();
    });
    document.getElementById("palette-close-btn")?.addEventListener("click", () => {
      window.AppPalette.closeDrawer();
    });

    // Submit modal
    document.getElementById("modal-cancel-btn")?.addEventListener("click", () => {
      document.getElementById("submit-modal").classList.add("hidden");
    });
    document.getElementById("modal-confirm-btn")?.addEventListener("click", () => {
      document.getElementById("submit-modal").classList.add("hidden");
      this.finishTest(false);
    });

    // Keyboard shortcuts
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
        if (q && q.options && optIdx < q.options.length) {
          this.handleSelectOption(optIdx);
        }
      }
    });
  },

  setView(viewId) {
    ["setup-view", "runner-view", "result-view", "fallback-view"].forEach((id) => {
      const el = document.getElementById(id);
      if (el) el.classList.toggle("hidden", id !== viewId);
    });

    const inRunner = viewId === "runner-view";
    document.getElementById("timer-pill")?.classList.toggle("hidden", !inRunner);
    document.getElementById("finish-btn")?.classList.toggle("hidden", !inRunner);
    document.getElementById("palette-toggle-btn")?.classList.toggle("hidden", !inRunner);
  },

  showSetupScreen() {
    const test = this.loadedTest;
    const cfg = window.APP_CONFIG;
    const mins = this.loadedMeta?.durationMinutes || Math.ceil(test.questions.length * cfg.timer.minutesPerQuestion);
    const maxMarks = test.questions.length * cfg.scoring.correctMarks;

    document.getElementById("nav-test-title").textContent = test.source || "UPSC Prelims Test";
    document.getElementById("setup-title").textContent = test.title;
    document.getElementById("setup-subject").textContent = test.subject || "General Studies";
    document.getElementById("setup-qcount").textContent = `${test.questions.length} Questions`;
    document.getElementById("setup-duration").textContent = `${mins} Minutes`;
    document.getElementById("setup-maxmarks").textContent = `${maxMarks} Marks`;
    document.getElementById("setup-marking").textContent = `+${cfg.scoring.correctMarks} / -${cfg.scoring.negativeMarks.toFixed(2)}`;

    // Mode card bindings
    const syncModeCards = () => {
      document.querySelectorAll(".mode-option").forEach((card) => {
        card.classList.toggle("selected", card.getAttribute("data-mode") === this.selectedMode);
      });
      this.checkSavedAttempt(mins);
    };

    document.querySelectorAll(".mode-option").forEach((card) => {
      card.onclick = () => {
        this.selectedMode = card.getAttribute("data-mode");
        syncModeCards();
      };
    });

    document.getElementById("start-test-btn").onclick = () => {
      window.AppState.clearSaved(test.id, this.selectedMode);
      this.startFresh(mins);
    };

    syncModeCards();
    this.setView("setup-view");
  },

  checkSavedAttempt(mins) {
    const saved = window.AppState.loadSaved(this.loadedTest.id, this.selectedMode);
    const resumeBtn = document.getElementById("resume-test-btn");
    if (saved && saved.started && !saved.finished && Object.keys(saved.answers || {}).length > 0) {
      resumeBtn.classList.remove("hidden");
      resumeBtn.onclick = () => {
        window.AppState.restore(saved, this.loadedTest, this.selectedMode);
        this.enterRunner();
      };
    } else {
      resumeBtn.classList.add("hidden");
    }
  },

  startFresh(mins) {
    window.AppState.init(this.loadedTest, this.selectedMode, mins);
    window.AppState.save();
    this.enterRunner();
  },

  enterRunner() {
    this.setView("runner-view");
    const modeTag = document.getElementById("runner-mode-badge");
    if (modeTag) {
      modeTag.textContent =
        window.AppState.mode === "instant" ? "⚡ Hathohath Mode" : "📝 Exam Mode";
    }
    this.renderCurrent();
    window.AppTimer.start(() => this.finishTest(true));
  },

  renderCurrent() {
    window.AppRenderer.renderActiveQuestion((optIdx) => this.handleSelectOption(optIdx));
    window.AppPalette.render((idx) => this.goTo(idx));
  },

  handleSelectOption(optIdx) {
    const state = window.AppState;
    const isAnswered = state.answers[state.currentIndex] !== undefined;
    if (state.mode === "instant" && isAnswered && !window.APP_CONFIG.features.allowChangeAnswerInInstantMode) {
      return;
    }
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
    const left = total - answered;

    document.getElementById("modal-total").textContent = total;
    document.getElementById("modal-answered").textContent = answered;
    document.getElementById("modal-unattempted").textContent = left;
    document.getElementById("modal-review").textContent = review;
    document.getElementById("submit-modal").classList.remove("hidden");
  },

  finishTest(autoExpired) {
    window.AppTimer.stop();
    window.AppState.finished = true;
    window.AppState.finishedAt = Date.now();
    window.AppState.save();

    if (autoExpired) {
      window.AppUtils.showToast("⏰ Time is up! Test auto-submitted.", 3200);
    }

    this.setView("result-view");
    window.AppResult.render(
      () => {
        window.AppState.clearSaved(this.loadedTest.id, this.selectedMode);
        this.showSetupScreen();
      },
      () => {
        window.location.href = "index.html";
      }
    );
    window.scrollTo({ top: 0, behavior: "smooth" });
  },

  showUploadFallback(errMsg) {
    const msgEl = document.getElementById("fallback-error-msg");
    if (msgEl) msgEl.textContent = errMsg || "Could not auto-fetch JSON over file:// protocol.";
    const input = document.getElementById("fallback-file-input");
    if (input) {
      input.onchange = async (e) => {
        const file = e.target.files?.[0];
        if (!file) return;
        try {
          this.loadedTest = await window.AppLoader.parseUploadedFile(file);
          this.loadedMeta = null;
          this.showSetupScreen();
        } catch (parseErr) {
          window.AppUtils.showToast(parseErr.message, 3000);
        }
      };
    }
    this.setView("fallback-view");
  },
};

document.addEventListener("DOMContentLoaded", () => {
  window.AppController.init();
});
