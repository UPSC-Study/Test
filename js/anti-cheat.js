/**
 * ==========================================================
 * SMART ANTI-CHEAT MODULE (v10.1 — CLEAN NO-FAB + 3-STRIKE BOTH MODES)
 * - No permanent floating pill/FAB covering question text!
 * - Warning popup appears ONLY when student tries to switch tab/app
 *   or exits fullscreen, clearly showing `Warning X / 3`.
 * - BOTH Exam Mode AND Practice (Hathohath) Mode:
 *     * 3 warnings -> Auto-Submit test!
 * - PRACTICE / HATHOHATH MODE SMART RULE:
 *     * Question NOT answered yet -> Anti-cheat ACTIVE
 *       (Cannot switch to Google/ChatGPT or copy question)
 *     * Option selected (reading answer/explanation) ->
 *       Anti-cheat AUTO-PAUSES (Google/ChatGPT/copy allowed freely!)
 * ==========================================================
 */
window.AppAntiCheat = {
  MAX_WARNINGS: 3,
  active: false,
  tabSwitches: 0,
  fullscreenExits: 0,
  warningsCount: 0,
  autoSubmitted: false,
  lastViolationTs: 0,
  onAutoSubmit: null,
  _bound: false,
  _modalEl: null,

  resetStats() {
    this.tabSwitches = 0;
    this.fullscreenExits = 0;
    this.warningsCount = 0;
    this.autoSubmitted = false;
    this.lastViolationTs = 0;
  },

  isExamMode() {
    return window.AppState && window.AppState.mode === "exam";
  },

  isCurrentQuestionAnswered() {
    const st = window.AppState;
    if (!st || !st.answers) return false;
    return st.answers[st.currentIndex] !== undefined;
  },

  // Returns true ONLY when anti-cheat rules should currently enforce
  shouldEnforceNow() {
    const st = window.AppState;
    if (!this.active || !st || !st.started || st.finished) return false;
    if (st.mode === "exam") return true;
    // Hathohath / Practice mode: enforce ONLY before student picks an answer!
    return !this.isCurrentQuestionAnswered();
  },

  ensureUi() {
    if (!this._modalEl) {
      const modal = document.createElement("div");
      modal.id = "ac-warning-modal";
      modal.style.cssText = [
        "position:fixed", "inset:0", "z-index:99999",
        "background:rgba(15,23,42,0.72)", "backdrop-filter:blur(4px)",
        "display:none", "align-items:center", "justify-content:center",
        "padding:18px"
      ].join(";");
      modal.innerHTML = `
        <div style="background:#fff;color:#0f172a;max-width:410px;width:100%;border-radius:18px;padding:24px;text-align:center;box-shadow:0 24px 60px rgba(15,23,42,0.35);">
          <div style="font-size:38px;margin-bottom:6px;">🚨</div>
          <h3 id="ac-warn-title" style="margin:0 0 8px;font-size:19px;font-weight:800;color:#b91c1c;">Warning!</h3>
          <p id="ac-warn-msg" style="margin:0 0 14px;font-size:13.5px;color:#475569;line-height:1.55;"></p>
          <div id="ac-warn-counter" style="display:inline-block;background:#fef2f2;color:#b91c1c;border:1px solid #fecaca;padding:6px 14px;border-radius:999px;font-size:13px;font-weight:800;margin-bottom:16px;"></div>
          <div>
            <button type="button" id="ac-warn-ok-btn" style="background:#2563eb;color:#fff;border:none;border-radius:10px;padding:11px 22px;font-size:14px;font-weight:700;cursor:pointer;width:100%;">Wapas Test Me Jaayein</button>
          </div>
        </div>
      `;
      document.body.appendChild(modal);
      this._modalEl = modal;

      document.getElementById("ac-warn-ok-btn").addEventListener("click", () => {
        modal.style.display = "none";
        if (this.isExamMode()) this.tryEnterFullscreen();
      });
    }
  },

  // Kept as safe no-op for backward compatibility with app.js
  updateBadge() {},

  tryEnterFullscreen() {
    try {
      const el = document.documentElement;
      if (!document.fullscreenElement && el.requestFullscreen) {
        el.requestFullscreen().catch(() => {});
      }
    } catch {}
  },

  showWarning(title, message) {
    this.ensureUi();
    document.getElementById("ac-warn-title").textContent = title;
    document.getElementById("ac-warn-msg").textContent = message;
    const left = Math.max(0, this.MAX_WARNINGS - this.warningsCount);
    document.getElementById("ac-warn-counter").textContent =
      `Warning ${this.warningsCount} / ${this.MAX_WARNINGS} • ${left} chance baki hai`;
    this._modalEl.style.display = "flex";
  },

  recordViolation(kind, reasonText) {
    if (!this.shouldEnforceNow()) return;
    const now = Date.now();
    // Debounce burst events (blur + visibilitychange firing together)
    if (now - this.lastViolationTs < 1600) return;
    this.lastViolationTs = now;

    if (kind === "tab") this.tabSwitches += 1;
    if (kind === "fullscreen") this.fullscreenExits += 1;
    this.warningsCount += 1;

    // Auto-submit on 3rd warning in BOTH Exam AND Practice (Hathohath) Mode!
    if (this.warningsCount >= this.MAX_WARNINGS) {
      this.autoSubmitted = true;
      this.active = false;
      if (this._modalEl) this._modalEl.style.display = "none";
      if (window.AppUtils?.showToast) {
        window.AppUtils.showToast("🚨 Warning 3/3 — Test auto-submit ho raha hai!", 4000);
      }
      if (typeof this.onAutoSubmit === "function") this.onAutoSubmit();
      return;
    }

    const title = kind === "fullscreen" ? "Fullscreen Exit Detected!" : "Tab / App Switch Detected!";
    this.showWarning(title, reasonText);
  },

  bindEvents() {
    if (this._bound) return;
    this._bound = true;

    document.addEventListener("visibilitychange", () => {
      if (document.hidden && this.shouldEnforceNow()) {
        this.recordViolation(
          "tab",
          this.isExamMode()
            ? "Exam ke dauran dusre tab, Google ya ChatGPT par jaana allowed nahi hai."
            : "Question ka answer select karne se pehle Google/ChatGPT kholna allowed nahi hai. Pehle option choose karein, fir explanation padhte waqt freely ja sakte hain!"
        );
      }
    });

    document.addEventListener("fullscreenchange", () => {
      if (this.isExamMode() && !document.fullscreenElement && this.shouldEnforceNow()) {
        this.recordViolation("fullscreen", "Exam Mode fullscreen me rehna zaroori hai.");
      }
    });

    const blockCopyEvent = (e) => {
      if (!this.shouldEnforceNow()) return;
      e.preventDefault();
      if (window.AppUtils?.showToast) {
        window.AppUtils.showToast(
          this.isExamMode()
            ? "🔒 Exam Mode me copy/right-click disabled hai."
            : "🔒 Pehle option select karein, fir explanation copy kar sakte hain.",
          2200
        );
      }
    };

    document.addEventListener("copy", blockCopyEvent);
    document.addEventListener("cut", blockCopyEvent);
    document.addEventListener("contextmenu", blockCopyEvent);

    document.addEventListener("keydown", (e) => {
      if (!this.shouldEnforceNow()) return;
      const k = (e.key || "").toLowerCase();
      const ctrl = e.ctrlKey || e.metaKey;
      if ((ctrl && ["c", "x", "u", "p", "s"].includes(k)) || (ctrl && e.shiftKey && ["i", "j", "c"].includes(k)) || k === "f12") {
        e.preventDefault();
      }
    });
  },

  start(onAutoSubmitCb) {
    this.resetStats();
    this.onAutoSubmit = onAutoSubmitCb || null;
    this.active = true;
    this.bindEvents();
    this.ensureUi();
    if (this.isExamMode()) {
      this.tryEnterFullscreen();
    }
  },

  onQuestionStateChanged() {},

  stop() {
    this.active = false;
    if (this._modalEl) this._modalEl.style.display = "none";
    try {
      if (document.fullscreenElement && document.exitFullscreen) {
        document.exitFullscreen().catch(() => {});
      }
    } catch {}
  },

  getReport() {
    return {
      tab_switches: this.tabSwitches,
      fullscreen_exits: this.fullscreenExits,
      warnings_count: this.warningsCount,
      auto_submitted: this.autoSubmitted ? 1 : 0,
    };
  },
};
