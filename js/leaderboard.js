/**
 * ==========================================================
 * SECURE LIVE LEADERBOARD, UNIQUE USERNAME & GUEST MODE (v7)
 * - Unique @username right after Full Name (live check!)
 * - City is stored privately — NEVER shown on Leaderboard!
 * - Guest Mode for BOTH Exam & Practice modes:
 *     * Saves into `guest_sessions` & `guest_results` tables.
 *     * Claim Rank at the end -> copies SAME score into
 *       official `test_results` (NO retake needed!).
 * - Login accepts Mobile Number OR Email OR @username.
 * ==========================================================
 */
window.AppLeaderboard = {
  TOKEN_KEY: "upsc_auth_token_v7",
  STUDENT_KEY: "upsc_auth_student_v7",
  ATTEMPT_PREFIX: "upsc_attempt_uid_v7_",
  GUEST_PREFIX: "upsc_guest_uid_v7_",

  getApiBase() {
    const raw = (window.LEADERBOARD_CONFIG && window.LEADERBOARD_CONFIG.apiBaseUrl) || "";
    return raw.replace(/\/+$/, "");
  },

  isConfigured() {
    return Boolean(
      window.LEADERBOARD_CONFIG &&
      window.LEADERBOARD_CONFIG.enabled !== false &&
      this.getApiBase().startsWith("https://")
    );
  },

  getToken() {
    try { return localStorage.getItem(this.TOKEN_KEY) || ""; } catch { return ""; }
  },

  getStudent() {
    try {
      const raw = localStorage.getItem(this.STUDENT_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch { return null; }
  },

  isLoggedIn() {
    return Boolean(this.getToken() && this.getStudent());
  },

  saveSession(token, student) {
    localStorage.setItem(this.TOKEN_KEY, token);
    localStorage.setItem(this.STUDENT_KEY, JSON.stringify(student));
  },

  clearSession() {
    localStorage.removeItem(this.TOKEN_KEY);
    localStorage.removeItem(this.STUDENT_KEY);
  },

  getTestId(explicitId) {
    const raw = explicitId || window.AppState?.testData?.id || window.AppController?.loadedMeta?.id || window.AppController?.loadedTest?.id || "";
    if (raw) {
      return String(raw).toLowerCase().replace(/[^a-z0-9_-]/g, "_").slice(0, 64);
    }
    const params = new URLSearchParams(window.location.search);
    return String(params.get("test") || "day15")
      .replace(/^data\//i, "")
      .replace(/\.json$/i, "")
      .toLowerCase()
      .replace(/[^a-z0-9_-]/g, "_")
      .slice(0, 64);
  },

  saveAttemptUid(testId, mode, uid) {
    if (uid) localStorage.setItem(`${this.ATTEMPT_PREFIX}${testId}_${mode}`, uid);
  },
  getAttemptUid(testId, mode) {
    return localStorage.getItem(`${this.ATTEMPT_PREFIX}${testId}_${mode}`) || "";
  },
  clearAttemptUid(testId, mode) {
    localStorage.removeItem(`${this.ATTEMPT_PREFIX}${testId}_${mode}`);
  },

  saveGuestUid(testId, mode, uid) {
    if (uid) localStorage.setItem(`${this.GUEST_PREFIX}${testId}_${mode}`, uid);
  },
  getGuestUid(testId, mode) {
    return localStorage.getItem(`${this.GUEST_PREFIX}${testId}_${mode}`) || "";
  },
  clearGuestUid(testId, mode) {
    localStorage.removeItem(`${this.GUEST_PREFIX}${testId}_${mode}`);
  },

  formatShortTime(sec) {
    const s = Math.max(0, Math.floor(Number(sec) || 0));
    const m = Math.floor(s / 60);
    const r = s % 60;
    return `${m}m ${String(r).padStart(2, "0")}s`;
  },

  buildRawAnswersMap() {
    const state = window.AppState;
    const map = {};
    if (state && state.answers) {
      Object.keys(state.answers).forEach((k) => {
        const val = state.answers[k];
        if (val !== null && val !== undefined) map[String(k)] = Number(val);
      });
    }
    return map;
  },

  // =========================================================
  // AUTH + GUEST GATE MODAL
  // =========================================================
  openAuthModal(onSuccess, modeLabel, opts = {}) {
    let modal = document.getElementById("lb-pretest-auth-modal");
    if (!modal) {
      modal = document.createElement("div");
      modal.id = "lb-pretest-auth-modal";
      modal.className = "modal-overlay lb-gate-overlay";
      document.body.appendChild(modal);
    }

    const allowGuest = Boolean(opts.allowGuest && typeof opts.onGuest === "function");
    const modeHint = modeLabel === "instant" ? "⚡ Hathohath Practice Mode" : "📝 Exam Mode";
    const claimNote = opts.claimMode
      ? "Register/Login karte hi aapka abhi diya hua test score Leaderboard par jud jayega — dubara test nahi dena padega!"
      : "Questions, score aur official rank securely backend me protected hain. City/Mobile leaderboard par nahi dikhega.";

    modal.innerHTML = `
      <div class="modal-box lb-gate-box" role="dialog" aria-modal="true">
        <div class="lb-gate-head">
          <div>
            <span class="lb-pill-gold">${opts.claimMode ? "🏆 Save Your Rank" : `🔐 Login or Guest • ${modeHint}`}</span>
            <h3>${opts.claimMode ? "Rank Save Karne Ke Liye Register Karein" : "Test Start Karne Se Pehle Login Karein"}</h3>
            <p>${claimNote}</p>
          </div>
          <button type="button" class="icon-btn lb-gate-x" id="lb-gate-close" aria-label="Close">✕</button>
        </div>

        <div class="lb-gate-body">
          <div class="lb-auth-tabs">
            <button type="button" class="lb-auth-tab active" data-gate-mode="register">🆕 New Student</button>
            <button type="button" class="lb-auth-tab" data-gate-mode="login">🔑 Already Registered</button>
          </div>

          <form id="lb-gate-form" class="lb-auth-form" autocomplete="off">
            <div id="lb-gate-reg-fields" class="lb-reg-grid">
              <div class="lb-two-col">
                <input type="text" id="lb-g-name" name="full_name" placeholder="Full Name / पूरा नाम *" maxlength="50" autocomplete="name" required />
                <div>
                  <input type="text" id="lb-g-username" name="op_reg_username" placeholder="Unique @username *" maxlength="20" autocapitalize="none" autocomplete="off" spellcheck="false" required />
                  <div id="lb-g-user-status" class="lb-user-status"></div>
                </div>
              </div>
              <div class="lb-gender-row" id="lb-g-gender-group">
                <button type="button" class="lb-gender-btn active" data-gender="Male">👨 Male</button>
                <button type="button" class="lb-gender-btn" data-gender="Female">👩 Female</button>
                <button type="button" class="lb-gender-btn" data-gender="Other">🙂 Other</button>
              </div>
              <div class="lb-two-col">
                <input type="text" id="lb-g-city" name="city" placeholder="City / District (private)" maxlength="40" autocomplete="address-level2" />
                <input type="email" id="lb-g-email" name="email" placeholder="Email Address (optional)" maxlength="120" autocomplete="email" />
              </div>
            </div>

            <input type="text" id="lb-g-mobile" name="mobile_or_id" placeholder="10-digit Mobile Number *" maxlength="120" autocomplete="tel" required />
            <div class="lb-two-col lb-pass-row" id="lb-g-pass-row">
              <input type="password" id="lb-g-pass" name="password" placeholder="Password (min 6 chars) *" minlength="6" autocomplete="new-password" required />
              <input type="password" id="lb-g-pass-confirm" name="password_confirm" placeholder="Confirm Password *" minlength="6" autocomplete="new-password" required />
            </div>

            <div id="lb-gate-err" class="lb-auth-err"></div>

            <button type="submit" class="lb-submit-btn lb-gate-submit" id="lb-gate-submit">
              ${opts.claimMode ? "Register & Save My Rank ▶" : "Register & Start Test ▶"}
            </button>
          </form>

          ${
            allowGuest
              ? `<button type="button" id="lb-gate-guest-btn" class="btn btn-outline" style="width:100%;margin-top:10px;border-style:dashed;font-weight:700;">
                   👤 Continue as Guest (Bina Login Test Dein)
                 </button>`
              : ""
          }
        </div>
      </div>
    `;

    modal.classList.remove("hidden");

    let mode = "register";
    let selectedGender = "Male";
    let userCheckTimer = null;

    const close = () => modal.classList.add("hidden");
    modal.querySelector("#lb-gate-close").addEventListener("click", close);
    modal.addEventListener("click", (e) => { if (e.target === modal) close(); });

    if (allowGuest) {
      modal.querySelector("#lb-gate-guest-btn")?.addEventListener("click", () => {
        close();
        opts.onGuest();
      });
    }

    modal.querySelectorAll("[data-gender]").forEach((btn) => {
      btn.addEventListener("click", () => {
        modal.querySelectorAll("[data-gender]").forEach((b) => b.classList.remove("active"));
        btn.classList.add("active");
        selectedGender = btn.getAttribute("data-gender");
      });
    });

    const regFields = modal.querySelector("#lb-gate-reg-fields");
    const nameInput = modal.querySelector("#lb-g-name");
    const usernameInput = modal.querySelector("#lb-g-username");
    const userStatus = modal.querySelector("#lb-g-user-status");
    const mobileInput = modal.querySelector("#lb-g-mobile");
    const submitBtn = modal.querySelector("#lb-gate-submit");
    const errEl = modal.querySelector("#lb-gate-err");

    // Live unique username check
    usernameInput?.addEventListener("input", () => {
      clearTimeout(userCheckTimer);
      const raw = usernameInput.value.trim().toLowerCase().replace(/^@+/, "").replace(/[^a-z0-9_]/g, "");
      if (raw.length < 3) {
        userStatus.textContent = raw ? "Min 3 characters (a-z, 0-9, _)" : "";
        userStatus.style.color = "#d97706";
        return;
      }
      userStatus.textContent = "Checking availability...";
      userStatus.style.color = "var(--text-muted)";
      userCheckTimer = setTimeout(async () => {
        try {
          const r = await fetch(`${this.getApiBase()}/api/auth/check-username?u=${encodeURIComponent(raw)}`);
          const d = await r.json();
          if (d.available) {
            userStatus.textContent = `✔ @${d.username} available hai!`;
            userStatus.style.color = "#16a34a";
          } else {
            userStatus.textContent = d.error || `✘ @${raw} pehle se liya hua hai!`;
            userStatus.style.color = "#dc2626";
          }
        } catch {
          userStatus.textContent = "";
        }
      }, 350);
    });

    modal.querySelectorAll("[data-gate-mode]").forEach((tab) => {
      tab.addEventListener("click", () => {
        modal.querySelectorAll("[data-gate-mode]").forEach((t) => t.classList.remove("active"));
        tab.classList.add("active");
        mode = tab.getAttribute("data-gate-mode");
        const isReg = mode === "register";
        regFields.style.display = isReg ? "flex" : "none";
        nameInput.required = isReg;
        usernameInput.required = isReg;
        mobileInput.placeholder = isReg ? "10-digit Mobile Number *" : "Mobile Number / @username / Email *";
        const confirmEl = modal.querySelector("#lb-g-pass-confirm");
        const passRow = modal.querySelector("#lb-g-pass-row");
        if (passRow) passRow.classList.toggle("is-login", !isReg);
        if (confirmEl) {
          confirmEl.style.display = isReg ? "block" : "none";
          confirmEl.required = isReg;
          confirmEl.value = "";
        }
        submitBtn.textContent = isReg
          ? (opts.claimMode ? "Register & Save My Rank ▶" : "Register & Start Test ▶")
          : (opts.claimMode ? "Login & Save My Rank ▶" : "Login & Start Test ▶");
        errEl.textContent = "";
      });
    });

    modal.querySelector("#lb-gate-form").addEventListener("submit", async (e) => {
      e.preventDefault();
      errEl.textContent = "";
      submitBtn.disabled = true;

      const mobile = mobileInput.value.trim();
      const password = modal.querySelector("#lb-g-pass").value;
      const confirmPass = modal.querySelector("#lb-g-pass-confirm")?.value || "";

      if (mode === "register" && password !== confirmPass) {
        errEl.textContent = "Password aur Confirm Password match nahi kar rahe.";
        submitBtn.disabled = false;
        return;
      }

      const payload = mode === "register"
        ? {
            full_name: nameInput.value.trim(),
            username: usernameInput.value.trim(),
            gender: selectedGender,
            city: modal.querySelector("#lb-g-city").value.trim(),
            email: (modal.querySelector("#lb-g-email")?.value || "").trim(),
            mobile,
            password,
          }
        : { identifier: mobile, password };

      try {
        const res = await fetch(`${this.getApiBase()}/api/auth/${mode}`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
        const data = await res.json();
        if (!res.ok || !data.ok) {
          errEl.textContent = data.error || "Login/Register fail ho gaya.";
          submitBtn.disabled = false;
          return;
        }
        this.saveSession(data.token, data.student);
        window.AppUtils?.showToast(`Welcome ${data.student.name} (@${data.student.username || "student"})!`);
        close();
        if (typeof onSuccess === "function") onSuccess(data.student);
      } catch {
        errEl.textContent = "Server se connect nahi ho paya. Internet check karein.";
        submitBtn.disabled = false;
      }
    });
  },

  async startGuestAttempt(rawTestId, mode) {
    const testId = this.getTestId(rawTestId);
    const res = await fetch(`${this.getApiBase()}/api/guest/start`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ test_id: testId, mode }),
    });
    const data = await res.json();
    if (res.ok && data.ok && data.guest_uid) {
      this.saveGuestUid(testId, mode, data.guest_uid);
    }
    return data;
  },

  async startServerAttempt(rawTestId, mode) {
    if (!this.isConfigured()) return { ok: true, skipped: true };
    const token = this.getToken();
    if (!token) return { ok: false, needLogin: true };
    const testId = this.getTestId(rawTestId);

    try {
      const res = await fetch(`${this.getApiBase()}/api/attempts/start`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ test_id: testId, mode }),
      });
      if (res.status === 401) {
        this.clearSession();
        return { ok: false, needLogin: true };
      }
      const data = await res.json();
      if (res.ok && data.ok && data.attempt_uid) {
        this.saveAttemptUid(testId, mode, data.attempt_uid);
        return data;
      }
      if (res.status === 409 && data.alreadySubmitted) {
        return { ok: false, alreadySubmitted: true, error: data.error, officialResult: data.officialResult };
      }
      return { ok: false, error: data.error || "Attempt start nahi ho paya." };
    } catch {
      return { ok: false, offline: true };
    }
  },

  renderMountHtml() {
    return `<div id="result-leaderboard-mount" class="lb-result-mount"></div>`;
  },

  async initOnResultPage() {
    const mount = document.getElementById("result-leaderboard-mount");
    if (!mount) return;
    const testId = this.getTestId();
    const state = window.AppState;

    if (!this.isConfigured()) {
      mount.innerHTML = `<div class="lb-card lb-setup-hint"><div><strong>Leaderboard Setup Pending</strong></div></div>`;
      return;
    }

    const isGuest = Boolean(window.AppController?.isGuestRun) || !this.isLoggedIn();

    // Practice Mode (Guest or Logged-in)
    if (state.mode !== "exam") {
      let savedNote = "Official rank sirf <b>Exam Mode</b> (1st attempt) me banta hai.";
      if (isGuest) {
        const gUid = this.getGuestUid(testId, "instant");
        if (gUid) {
          fetch(`${this.getApiBase()}/api/guest/submit`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ test_id: testId, guest_uid: gUid, mode: "instant", answers: this.buildRawAnswersMap() }),
          }).catch(() => {});
          this.clearGuestUid(testId, "instant");
        }
      } else {
        // Logged-in Student: save Hathohath / Practice result to practice_results table
        try {
          const token = this.getToken();
          const timeUsed = Math.max(0, (Number(state.totalSeconds) || 0) - (Number(state.remainingSeconds) || 0));
          const attemptUid = this.getAttemptUid(testId, "instant");
          const res = await fetch(`${this.getApiBase()}/api/submit`, {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              Authorization: `Bearer ${token}`,
            },
            body: JSON.stringify({
              test_id: testId,
              attempt_uid: attemptUid || undefined,
              mode: "instant",
              time_taken_sec: timeUsed,
              anti_cheat: window.AppAntiCheat ? window.AppAntiCheat.getReport() : undefined,
              answers: this.buildRawAnswersMap(),
            }),
          });
          const data = await res.json().catch(() => ({}));
          if (res.ok && data.saved) {
            savedNote = "✅ Practice result save ho gaya hai! (Official rank sirf <b>Exam Mode</b> 1st attempt me banta hai.)";
          }
          this.clearAttemptUid(testId, "instant");
        } catch {}
      }
      mount.innerHTML = `
        <div class="lb-card lb-practice-note">
          <div>
            <strong>⚡ Practice Mode (Unlimited Attempts)</strong>
            <p>${savedNote}</p>
          </div>
          <a href="leaderboard.html?test=${encodeURIComponent(testId)}" class="lb-btn-link">View Rank Board →</a>
        </div>
        <div id="lb-top-preview"></div>
      `;
      this.loadPreview(testId, null);
      return;
    }

    // Guest Exam Mode -> grade on server into `guest_results`, then offer 1-click Claim Rank!
    if (isGuest) {
      const gUid = this.getGuestUid(testId, "exam");
      if (!gUid) {
        mount.innerHTML = `<div class="lb-card lb-practice-note"><div><strong>Guest session missing.</strong></div></div>`;
        return;
      }
      mount.innerHTML = `<div class="lb-card lb-loading-card"><span>🔐 Server aapke Guest answers check kar raha hai...</span></div>`;
      await this.submitGuestExam(mount, testId, gUid);
      return;
    }

    // Logged-in Exam Mode
    mount.innerHTML = `<div class="lb-card lb-loading-card"><span>🔐 Server aapke answers check kar raha hai &amp; official rank nikal raha hai...</span></div>`;
    await this.submitRawAnswers(mount, testId);
  },

  async submitGuestExam(mount, testId, guestUid) {
    const esc = window.AppUtils.escapeHtml;
    try {
      const res = await fetch(`${this.getApiBase()}/api/guest/submit`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          test_id: testId,
          guest_uid: guestUid,
          mode: "exam",
          anti_cheat: window.AppAntiCheat ? window.AppAntiCheat.getReport() : undefined,
          answers: this.buildRawAnswersMap(),
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        mount.innerHTML = `<div class="lb-card lb-practice-note"><div><strong>⚠️ ${esc(data.error || "Result check nahi ho paya.")}</strong></div></div>`;
        return;
      }

      if (Array.isArray(data.answerKey) && window.AppState?.testData?.questions) {
        data.answerKey.forEach((ans, idx) => {
          const q = window.AppState.testData.questions[idx];
          if (!q) return;
          q.answer = ans;
          if (Array.isArray(data.explanations) && data.explanations[idx]) {
            q.explanation = data.explanations[idx].explanation || q.explanation || "";
            q.explanationHindi = data.explanations[idx].explanationHindi || q.explanationHindi || "";
          }
        });
      }

      const claimCardHtml = `
        <div class="lb-rank-hero" style="background:linear-gradient(135deg,#0f172a,#312e81);">
          <div class="lb-rank-left">
            <span class="lb-pill-gold">👤 Guest Score Verified</span>
            <h3>Score: ${Number(data.result.score).toFixed(2)} / ${data.result.maxMarks}</h3>
            <p>Aapka result save hai! Neeche click karke Register/Login karein — <strong>wapas test nahi dena padega</strong>, yahi score Leaderboard par jud jayega!</p>
          </div>
          <div class="lb-rank-actions">
            <button type="button" class="lb-btn-white" id="lb-claim-rank-btn" style="border:none;cursor:pointer;">🏆 Add My Rank to Leaderboard</button>
            <a href="leaderboard.html?test=${encodeURIComponent(testId)}" class="lb-btn-ghost">View Board →</a>
          </div>
        </div>
        <div id="lb-top-preview"></div>
      `;

      if (window.AppResult?.refreshAfterServerGrading) {
        window.AppResult.refreshAfterServerGrading(claimCardHtml);
      } else {
        mount.innerHTML = claimCardHtml;
      }

      document.getElementById("lb-claim-rank-btn")?.addEventListener("click", () => {
        this.openAuthModal(
          async () => {
            await this.claimGuestRank(testId, guestUid);
          },
          "exam",
          { claimMode: true }
        );
      });

      this.loadPreview(testId, null);
    } catch {
      mount.innerHTML = `<div class="lb-card lb-practice-note"><div><strong>⚠️ Server se connect nahi ho paya.</strong></div></div>`;
    }
  },

  async claimGuestRank(testId, guestUid) {
    const mount = document.getElementById("result-leaderboard-mount");
    const esc = window.AppUtils.escapeHtml;
    const token = this.getToken();
    const student = this.getStudent();
    if (!mount || !token) return;

    mount.innerHTML = `<div class="lb-card lb-loading-card"><span>🏆 Aapka verified score Leaderboard par add ho raha hai...</span></div>`;
    try {
      const res = await fetch(`${this.getApiBase()}/api/guest/claim`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ guest_uid: guestUid }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        mount.innerHTML = `<div class="lb-card lb-practice-note"><div><strong>⚠️ ${esc(data.error || "Rank claim nahi ho paya.")}</strong></div><a href="leaderboard.html?test=${encodeURIComponent(testId)}" class="lb-btn-link">View Board →</a></div>`;
        return;
      }
      this.clearGuestUid(testId, "exam");
      window.AppController.isGuestRun = false;

      mount.innerHTML = `
        <div class="lb-rank-hero">
          <div class="lb-rank-left">
            <span class="lb-pill-gold">✅ Server-Verified Official Rank</span>
            <h3>${esc(student?.name || "Student")}${student?.username ? ` <small>@${esc(student.username)}</small>` : ""}</h3>
            <p>Official Score: <strong>${Number(data.officialScore).toFixed(2)}</strong> • Server Time: <strong>${this.formatShortTime(data.timeTakenSec)}</strong></p>
          </div>
          <div class="lb-rank-badge">
            <span class="rb-lbl">YOUR RANK</span>
            <strong>#${data.rank}</strong>
            <small>out of ${data.totalStudents} students</small>
          </div>
          <div class="lb-rank-actions">
            <a href="leaderboard.html?test=${encodeURIComponent(testId)}" class="lb-btn-white">Full Leaderboard →</a>
          </div>
        </div>
        <div id="lb-top-preview"></div>
      `;
      this.loadPreview(testId, data.rank);
    } catch {
      mount.innerHTML = `<div class="lb-card lb-practice-note"><div><strong>⚠️ Server error while claiming rank.</strong></div></div>`;
    }
  },

  async submitRawAnswers(mount, testId) {
    const esc = window.AppUtils.escapeHtml;
    const token = this.getToken();
    const student = this.getStudent();

    let attemptUid = this.getAttemptUid(testId, "exam");
    if (!attemptUid) {
      const started = await this.startServerAttempt(testId, "exam");
      if (started.alreadySubmitted) {
        this.renderLockedState(mount, testId, started.error);
        return;
      }
      if (started.attempt_uid) attemptUid = started.attempt_uid;
    }

    if (!attemptUid) {
      mount.innerHTML = `<div class="lb-card lb-practice-note"><div><strong>⚠️ Attempt verify nahi ho paya.</strong></div></div>`;
      return;
    }

    try {
      const res = await fetch(`${this.getApiBase()}/api/submit`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          test_id: testId,
          attempt_uid: attemptUid,
          mode: "exam",
          answers: this.buildRawAnswersMap(),
        }),
      });

      const data = await res.json();
      if (res.status === 409) {
        this.clearAttemptUid(testId, "exam");
        this.renderLockedState(mount, testId, data.error);
        return;
      }
      if (!res.ok || !data.ok) {
        mount.innerHTML = `<div class="lb-card lb-practice-note"><div><strong>⚠️ ${esc(data.error || "Rank save nahi ho paya.")}</strong></div></div>`;
        return;
      }

      if (Array.isArray(data.answerKey) && window.AppState?.testData?.questions) {
        data.answerKey.forEach((ans, idx) => {
          const q = window.AppState.testData.questions[idx];
          if (!q) return;
          q.answer = ans;
          if (Array.isArray(data.explanations) && data.explanations[idx]) {
            q.explanation = data.explanations[idx].explanation || q.explanation || "";
            q.explanationHindi = data.explanations[idx].explanationHindi || q.explanationHindi || "";
          }
        });
      }

      this.clearAttemptUid(testId, "exam");

      const rankHtml = `
        <div class="lb-rank-hero">
          <div class="lb-rank-left">
            <span class="lb-pill-gold">✅ Server-Verified Official Rank</span>
            <h3>${esc(student?.name || "Student")}${student?.username ? ` <small>@${esc(student.username)}</small>` : ""}</h3>
            <p>Official Score: <strong>${Number(data.officialScore).toFixed(2)}</strong> • Server Time: <strong>${this.formatShortTime(data.result?.timeTakenSec)}</strong></p>
          </div>
          <div class="lb-rank-badge">
            <span class="rb-lbl">YOUR RANK</span>
            <strong>#${data.rank}</strong>
            <small>out of ${data.totalStudents} students</small>
          </div>
          <div class="lb-rank-actions">
            <a href="leaderboard.html?test=${encodeURIComponent(testId)}" class="lb-btn-white">Full Leaderboard →</a>
            <button type="button" class="lb-btn-ghost" id="lb-logout-btn">Logout</button>
          </div>
        </div>
        <div id="lb-top-preview"></div>
      `;

      if (window.AppResult?.refreshAfterServerGrading) {
        window.AppResult.refreshAfterServerGrading(rankHtml);
      } else {
        mount.innerHTML = rankHtml;
      }

      document.getElementById("lb-logout-btn")?.addEventListener("click", async () => {
        try {
          await fetch(`${this.getApiBase()}/api/auth/logout`, {
            method: "POST",
            headers: { Authorization: `Bearer ${token}` },
          });
        } catch {}
        this.clearSession();
        window.AppUtils?.showToast("Logged out.");
      });

      this.loadPreview(testId, data.rank);
    } catch {
      mount.innerHTML = `<div class="lb-card lb-practice-note"><div><strong>⚠️ Server se connect nahi ho paya.</strong></div></div>`;
    }
  },

  renderLockedState(mount, testId, msg) {
    const esc = window.AppUtils.escapeHtml;
    mount.innerHTML = `
      <div class="lb-card lb-practice-note">
        <div>
          <strong>🔒 1st Official Attempt Already Locked</strong>
          <p>${esc(msg || "Aapka pehla Exam Mode score leaderboard par pehle hi saved hai.")}</p>
        </div>
        <a href="leaderboard.html?test=${encodeURIComponent(testId)}" class="lb-btn-link">View Rank Board →</a>
      </div>
      <div id="lb-top-preview"></div>
    `;
    this.loadPreview(testId, null);
  },

  async loadPreview(testId, highlightRank) {
    const el = document.getElementById("lb-top-preview");
    if (!el || !this.isConfigured()) return;
    const esc = window.AppUtils.escapeHtml;
    try {
      const res = await fetch(`${this.getApiBase()}/api/leaderboard?test_id=${encodeURIComponent(testId)}&limit=5`);
      const data = await res.json();
      if (!data.ok || !data.leaderboard || data.leaderboard.length === 0) return;

      const medals = { 1: "🥇", 2: "🥈", 3: "🥉" };
      el.innerHTML = `
        <div class="lb-preview-box">
          <div class="lb-preview-head">
            <strong>🔥 Top ${data.leaderboard.length} Rankers</strong>
            <a href="leaderboard.html?test=${encodeURIComponent(testId)}">View All (${data.totalStudents}) →</a>
          </div>
          <div class="lb-mini-list">
            ${data.leaderboard.map((r) => `
              <div class="lb-mini-row ${highlightRank === r.rank ? "is-me" : ""}">
                <span class="lm-rank">${medals[r.rank] || "#" + r.rank}</span>
                <span class="lm-name">${esc(r.name)}${r.username ? ` <small>@${esc(r.username)}</small>` : ""}</span>
                <span class="lm-meta">${r.accuracy}%</span>
                <span class="lm-time">${this.formatShortTime(r.time_taken_sec)}</span>
                <strong class="lm-score">${Number(r.score).toFixed(2)}</strong>
              </div>
            `).join("")}
          </div>
        </div>
      `;
    } catch {}
  },
};
