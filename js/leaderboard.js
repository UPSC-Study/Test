/**
 * ==========================================================
 * SECURE LIVE LEADERBOARD & LOGIN-FIRST AUTH (v5 — PRIVATE R2)
 * - Forces Student Login/Register BEFORE starting BOTH Exam
 *   Mode AND Hathohath (Practice) Mode!
 * - Logs Name, 10-digit Mobile, Gender, City & exact IST
 *   Date/Time in D1 `student_login_logs` table.
 * - Mandatory attempt_uid at start & omits client time.
 * - After submit, patches server-returned answerKey + bilingual
 *   explanations onto the Result Page & PDF Export module.
 * ==========================================================
 */
window.AppLeaderboard = {
  TOKEN_KEY: "upsc_auth_token_v5",
  STUDENT_KEY: "upsc_auth_student_v5",
  ATTEMPT_PREFIX: "upsc_attempt_uid_v5_",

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
  // LOGIN-FIRST GATE MODAL (Called BEFORE Test Starts — BOTH Modes!)
  // =========================================================
  openAuthModal(onSuccess, modeLabel) {
    let modal = document.getElementById("lb-pretest-auth-modal");
    if (!modal) {
      modal = document.createElement("div");
      modal.id = "lb-pretest-auth-modal";
      modal.className = "modal-overlay lb-gate-overlay";
      document.body.appendChild(modal);
    }

    const modeHint = modeLabel === "instant" ? "⚡ Hathohath Practice Mode" : "📝 Exam Mode";

    modal.innerHTML = `
      <div class="modal-box lb-gate-box" role="dialog" aria-modal="true">
        <div class="lb-gate-head">
          <div>
            <span class="lb-pill-gold">🔐 Student Login Required • ${modeHint}</span>
            <h3>Test Start Karne Se Pehle Login Karein</h3>
            <p>Questions, score aur official rank securely backend me protected hain. Mobile number public leaderboard par nahi dikhega.</p>
          </div>
          <button type="button" class="icon-btn lb-gate-x" id="lb-gate-close" aria-label="Close">✕</button>
        </div>

        <div class="lb-gate-body">
          <div class="lb-auth-tabs">
            <button type="button" class="lb-auth-tab active" data-gate-mode="register">🆕 New Student</button>
            <button type="button" class="lb-auth-tab" data-gate-mode="login">🔑 Already Registered</button>
          </div>

          <form id="lb-gate-form" class="lb-auth-form">
            <div id="lb-gate-reg-fields" class="lb-reg-grid">
              <input type="text" id="lb-g-name" placeholder="Full Name / पूरा नाम *" maxlength="50" required />
              <div class="lb-gender-row" id="lb-g-gender-group">
                <button type="button" class="lb-gender-btn active" data-gender="Male">👨 Male</button>
                <button type="button" class="lb-gender-btn" data-gender="Female">👩 Female</button>
                <button type="button" class="lb-gender-btn" data-gender="Other">🙂 Other</button>
              </div>
              <input type="text" id="lb-g-city" placeholder="City / District (optional)" maxlength="40" />
              <input type="email" id="lb-g-email" placeholder="Email Address (optional)" maxlength="120" />
            </div>

            <input type="tel" id="lb-g-mobile" placeholder="10-digit Mobile Number *" maxlength="12" required />
            <input type="password" id="lb-g-pass" placeholder="Password (min 6 chars) *" minlength="6" required />
            <input type="password" id="lb-g-pass-confirm" placeholder="Confirm Password *" minlength="6" required />

            <div id="lb-gate-err" class="lb-auth-err"></div>

            <button type="submit" class="lb-submit-btn lb-gate-submit" id="lb-gate-submit">
              Register &amp; Start Test ▶
            </button>
          </form>
        </div>
      </div>
    `;

    modal.classList.remove("hidden");

    let mode = "register";
    let selectedGender = "Male";

    const close = () => modal.classList.add("hidden");
    modal.querySelector("#lb-gate-close").addEventListener("click", close);
    modal.addEventListener("click", (e) => { if (e.target === modal) close(); });

    modal.querySelectorAll("[data-gender]").forEach((btn) => {
      btn.addEventListener("click", () => {
        modal.querySelectorAll("[data-gender]").forEach((b) => b.classList.remove("active"));
        btn.classList.add("active");
        selectedGender = btn.getAttribute("data-gender");
      });
    });

    const regFields = modal.querySelector("#lb-gate-reg-fields");
    const nameInput = modal.querySelector("#lb-g-name");
    const submitBtn = modal.querySelector("#lb-gate-submit");
    const errEl = modal.querySelector("#lb-gate-err");

    modal.querySelectorAll("[data-gate-mode]").forEach((tab) => {
      tab.addEventListener("click", () => {
        modal.querySelectorAll("[data-gate-mode]").forEach((t) => t.classList.remove("active"));
        tab.classList.add("active");
        mode = tab.getAttribute("data-gate-mode");
        const isReg = mode === "register";
        regFields.style.display = isReg ? "flex" : "none";
        nameInput.required = isReg;
        const confirmEl = modal.querySelector("#lb-g-pass-confirm");
        if (confirmEl) {
          confirmEl.style.display = isReg ? "block" : "none";
          confirmEl.required = isReg;
          confirmEl.value = "";
        }
        submitBtn.textContent = isReg ? "Register & Start Test ▶" : "Login & Start Test ▶";
        errEl.textContent = "";
      });
    });

    modal.querySelector("#lb-gate-form").addEventListener("submit", async (e) => {
      e.preventDefault();
      errEl.textContent = "";
      submitBtn.disabled = true;

      const mobile = modal.querySelector("#lb-g-mobile").value.trim();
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
        window.AppUtils?.showToast(`Welcome ${data.student.name}! Test load ho raha hai.`);
        close();
        if (typeof onSuccess === "function") onSuccess(data.student);
      } catch {
        errEl.textContent = "Server se connect nahi ho paya. Internet check karein.";
        submitBtn.disabled = false;
      }
    });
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

    if (!this.isConfigured()) {
      mount.innerHTML = `<div class="lb-card lb-setup-hint"><div class="lb-hint-ico">🔐</div><div><strong>Leaderboard Setup Pending</strong><p><code>js/leaderboard-config.js</code> me Worker URL set karein.</p></div></div>`;
      return;
    }

    const state = window.AppState;
    if (state.mode !== "exam") {
      mount.innerHTML = `
        <div class="lb-card lb-practice-note">
          <div>
            <strong>🏆 Practice Mode (Unlimited Attempts)</strong>
            <p>Official rank sirf <b>Exam Mode</b> (1st attempt) me banta hai.</p>
          </div>
          <a href="leaderboard.html?test=${encodeURIComponent(testId)}" class="lb-btn-link">View Rank Board →</a>
        </div>
        <div id="lb-top-preview"></div>
      `;
      this.loadPreview(testId, null);
      return;
    }

    if (!this.isLoggedIn()) {
      mount.innerHTML = `
        <div class="lb-card lb-practice-note">
          <div>
            <strong>🔐 Login Required for Rank</strong>
            <p>Rank save karne ke liye login karein.</p>
          </div>
          <button type="button" class="lb-btn-link" id="lb-res-login-btn" style="border:none;cursor:pointer;">Login Now →</button>
        </div>
        <div id="lb-top-preview"></div>
      `;
      document.getElementById("lb-res-login-btn")?.addEventListener("click", () => {
        this.openAuthModal(() => this.initOnResultPage(), "exam");
      });
      this.loadPreview(testId, null);
      return;
    }

    mount.innerHTML = `<div class="lb-card lb-loading-card"><span>🔐 Server aapke answers check kar raha hai &amp; official rank nikal raha hai...</span></div>`;
    await this.submitRawAnswers(mount, testId);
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
      mount.innerHTML = `<div class="lb-card lb-practice-note"><div><strong>⚠️ Attempt verify nahi ho paya.</strong><p>Page refresh karein ya dubara login karke test dein.</p></div></div>`;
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

      // Patch official answers AND bilingual explanations back into AppState for Review + PDF Export!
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
            <h3>${esc(student?.name || "Student")}${student?.city ? ` <small>(${esc(student.city)})</small>` : ""}</h3>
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

      // Re-render full Result Hero + Stats + PDF pills + Review List with verified answers!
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
                <span class="lm-name">${esc(r.name)}${r.city ? ` <small>${esc(r.city)}</small>` : ""}</span>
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