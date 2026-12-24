/**
 * ==========================================================
 * SECURE LIVE LEADERBOARD & AUTH MODULE (v2 — FRONTEND)
 * - Uses server-verified Student Login/Register session token.
 * - Sends ONLY raw selected answers map to /api/submit.
 * - Server calculates official score, time, & rank.
 * - Never trusts or stores passwords or admin keys.
 * ==========================================================
 */
window.AppLeaderboard = {
  TOKEN_KEY: "upsc_auth_token_v2",
  STUDENT_KEY: "upsc_auth_student_v2",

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
    } catch {
      return null;
    }
  },

  saveSession(token, student) {
    localStorage.setItem(this.TOKEN_KEY, token);
    localStorage.setItem(this.STUDENT_KEY, JSON.stringify(student));
  },

  clearSession() {
    localStorage.removeItem(this.TOKEN_KEY);
    localStorage.removeItem(this.STUDENT_KEY);
  },

  getTestId() {
    const state = window.AppState;
    const params = new URLSearchParams(window.location.search);
    const rawFile = params.get("test") || state?.testData?.id || "day15";
    return String(rawFile)
      .replace(/^data\//i, "")
      .replace(/\.json$/i, "")
      .toLowerCase()
      .replace(/[^a-z0-9_-]/g, "_")
      .slice(0, 64);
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
        if (val !== null && val !== undefined) {
          map[String(k)] = Number(val);
        }
      });
    }
    return map;
  },

  renderMountHtml() {
    return `<div id="result-leaderboard-mount" class="lb-result-mount"></div>`;
  },

  async initOnResultPage(stats, timeUsed) {
    const mount = document.getElementById("result-leaderboard-mount");
    if (!mount) return;

    if (!this.isConfigured()) {
      mount.innerHTML = `
        <div class="lb-card lb-setup-hint">
          <div class="lb-hint-ico">🔐</div>
          <div>
            <strong>Secure Live Leaderboard (Ready to Connect)</strong>
            <p><code>operation-prelims</code> Worker URL ko <code>js/leaderboard-config.js</code> me daalte hi server-verified Rank active ho jayega.</p>
          </div>
          <a href="leaderboard.html" class="lb-btn-link">Open Leaderboard →</a>
        </div>
      `;
      return;
    }

    const state = window.AppState;
    const testId = this.getTestId();

    if (state.mode !== "exam") {
      mount.innerHTML = `
        <div class="lb-card lb-practice-note">
          <div>
            <strong>🏆 Live Rank Leaderboard</strong>
            <p>Official rank sirf <b>Exam Mode</b> (1st attempt, server-graded) me count hota hai.</p>
          </div>
          <a href="leaderboard.html?test=${encodeURIComponent(testId)}" class="lb-btn-link">View Rank Board →</a>
        </div>
        <div id="lb-top-preview"></div>
      `;
      this.loadPreview(testId, null);
      return;
    }

    const token = this.getToken();
    const student = this.getStudent();

    if (!token || !student) {
      this.renderAuthCard(mount, testId, stats, timeUsed);
      this.loadPreview(testId, null);
      return;
    }

    mount.innerHTML = `<div class="lb-card lb-loading-card"><span>🔐 Verifying session &amp; grading on server...</span></div>`;
    await this.submitRawAnswers(mount, testId, timeUsed);
  },

  renderAuthCard(mount, testId, stats, timeUsed) {
    mount.innerHTML = `
      <div class="lb-card lb-auth-card">
        <div class="lb-name-head">
          <span class="lb-pill-gold">🔐 Verified Student Rank</span>
          <h3>Official Rank ke Liye Login / Register Karein</h3>
          <p>Server aapke raw answers ko D1 answer key se verify karke asli score aur rank banata hai.</p>
        </div>

        <div class="lb-auth-tabs">
          <button type="button" class="lb-auth-tab active" data-auth-mode="login">Login</button>
          <button type="button" class="lb-auth-tab" data-auth-mode="register">New Register</button>
        </div>

        <form class="lb-auth-form" id="lb-auth-form">
          <div id="lb-reg-only" style="display:none;gap:8px;flex-wrap:wrap;">
            <input type="text" id="lb-auth-name" placeholder="Full Name" maxlength="50" />
            <input type="text" id="lb-auth-city" placeholder="City / State (optional)" maxlength="40" />
          </div>
          <input type="email" id="lb-auth-email" placeholder="Email Address" required />
          <input type="password" id="lb-auth-pass" placeholder="Password (min 8 chars)" minlength="8" required />
          <button type="submit" class="lb-submit-btn" id="lb-auth-btn">Login &amp; Verify Rank 🏆</button>
          <div id="lb-auth-err" class="lb-auth-err"></div>
        </form>
      </div>
      <div id="lb-top-preview"></div>
    `;

    let authMode = "login";
    const regOnly = document.getElementById("lb-reg-only");
    const submitBtn = document.getElementById("lb-auth-btn");
    const errEl = document.getElementById("lb-auth-err");

    mount.querySelectorAll(".lb-auth-tab").forEach((tab) => {
      tab.addEventListener("click", () => {
        mount.querySelectorAll(".lb-auth-tab").forEach((t) => t.classList.remove("active"));
        tab.classList.add("active");
        authMode = tab.getAttribute("data-auth-mode");
        regOnly.style.display = authMode === "register" ? "grid" : "none";
        submitBtn.textContent = authMode === "register" ? "Register & Verify Rank 🏆" : "Login & Verify Rank 🏆";
        errEl.textContent = "";
      });
    });

    document.getElementById("lb-auth-form").addEventListener("submit", async (e) => {
      e.preventDefault();
      errEl.textContent = "";
      submitBtn.disabled = true;

      const email = document.getElementById("lb-auth-email").value.trim();
      const password = document.getElementById("lb-auth-pass").value;
      const payload = authMode === "register"
        ? {
            full_name: document.getElementById("lb-auth-name").value.trim(),
            city: document.getElementById("lb-auth-city").value.trim(),
            email,
            password,
          }
        : { email, password };

      try {
        const res = await fetch(`${this.getApiBase()}/api/auth/${authMode}`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
        const data = await res.json();
        if (!res.ok || !data.ok) {
          errEl.textContent = data.error || "Authentication failed.";
          submitBtn.disabled = false;
          return;
        }
        this.saveSession(data.token, data.student);
        await this.submitRawAnswers(mount, testId, timeUsed);
      } catch {
        errEl.textContent = "Server se connect nahi ho paya.";
        submitBtn.disabled = false;
      }
    });
  },

  async submitRawAnswers(mount, testId, timeUsed) {
    const esc = window.AppUtils.escapeHtml;
    const token = this.getToken();
    const student = this.getStudent();

    try {
      const res = await fetch(`${this.getApiBase()}/api/submit`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          test_id: testId,
          answers: this.buildRawAnswersMap(),
          time_taken_sec: timeUsed,
        }),
      });

      if (res.status === 401) {
        this.clearSession();
        this.renderAuthCard(mount, testId, null, timeUsed);
        return;
      }

      const data = await res.json();
      if (!res.ok || !data.ok) {
        mount.innerHTML = `
          <div class="lb-card lb-practice-note">
            <div>
              <strong>🔐 Server Grading Notice</strong>
              <p>${esc(data.error || "Score submit nahi ho paya.")}</p>
            </div>
            <a href="leaderboard.html?test=${encodeURIComponent(testId)}" class="lb-btn-link">View Board →</a>
          </div>
          <div id="lb-top-preview"></div>
        `;
        this.loadPreview(testId, null);
        return;
      }

      mount.innerHTML = `
        <div class="lb-rank-hero">
          <div class="lb-rank-left">
            <span class="lb-pill-gold">${data.isFirstAttempt ? "✅ Server-Verified 1st Attempt" : "🔒 1st Attempt Locked"}</span>
            <h3>${esc(student?.name || "Student")}${student?.city ? ` <small>(${esc(student.city)})</small>` : ""}</h3>
            <p>Server-graded official score: <strong>${Number(data.officialScore).toFixed(2)}</strong></p>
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

      const logoutBtn = document.getElementById("lb-logout-btn");
      if (logoutBtn) {
        logoutBtn.addEventListener("click", async () => {
          try {
            await fetch(`${this.getApiBase()}/api/auth/logout`, {
              method: "POST",
              headers: { Authorization: `Bearer ${token}` },
            });
          } catch {}
          this.clearSession();
          window.AppUtils?.showToast("Logged out successfully.");
          this.renderAuthCard(mount, testId, null, timeUsed);
        });
      }

      this.loadPreview(testId, data.rank);
    } catch {
      mount.innerHTML = `
        <div class="lb-card lb-practice-note">
          <div>
            <strong>🏆 Leaderboard Server Offline</strong>
            <p>Abhi server connect nahi ho paya. Thodi der baad try karein.</p>
          </div>
          <a href="leaderboard.html?test=${encodeURIComponent(testId)}" class="lb-btn-link">Open Board →</a>
        </div>
      `;
    }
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
            ${data.leaderboard
              .map(
                (r) => `
              <div class="lb-mini-row ${highlightRank === r.rank ? "is-me" : ""}">
                <span class="lm-rank">${medals[r.rank] || "#" + r.rank}</span>
                <span class="lm-name">${esc(r.name)}${r.city ? ` <small>${esc(r.city)}</small>` : ""}</span>
                <span class="lm-meta">${r.accuracy}%</span>
                <span class="lm-time">${this.formatShortTime(r.time_taken_sec)}</span>
                <strong class="lm-score">${Number(r.score).toFixed(2)}</strong>
              </div>
            `
              )
              .join("")}
          </div>
        </div>
      `;
    } catch {}
  },
};
