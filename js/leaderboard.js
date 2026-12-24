/**
 * ============================================
 * LIVE LEADERBOARD & RANK MODULE (FRONTEND)
 * Talks securely to Cloudflare Worker + D1 API.
 * Only sends anonymous student_key, never phone/email.
 * ============================================
 */
window.AppLeaderboard = {
  PROFILE_KEY: "upsc_lb_profile_v1",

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

  getOrCreateStudentKey() {
    const profile = this.getProfile();
    if (profile && profile.key) return profile.key;
    const rand = "st_" + Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-5);
    return rand;
  },

  getProfile() {
    try {
      const raw = localStorage.getItem(this.PROFILE_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  },

  saveProfile(name, city) {
    const cleanName = String(name || "").trim().slice(0, 50);
    const cleanCity = String(city || "").trim().slice(0, 40);
    const existing = this.getProfile();
    const profile = {
      name: cleanName,
      city: cleanCity,
      key: (existing && existing.key) || this.getOrCreateStudentKey(),
      updatedAt: Date.now(),
    };
    localStorage.setItem(this.PROFILE_KEY, JSON.stringify(profile));
    return profile;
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

  renderMountHtml() {
    return `<div id="result-leaderboard-mount" class="lb-result-mount"></div>`;
  },

  async initOnResultPage(stats, timeUsed) {
    const mount = document.getElementById("result-leaderboard-mount");
    if (!mount) return;

    if (!this.isConfigured()) {
      mount.innerHTML = `
        <div class="lb-card lb-setup-hint">
          <div class="lb-hint-ico">🏆</div>
          <div>
            <strong>Live Rank Leaderboard (Ready to Connect)</strong>
            <p>Cloudflare Worker URL <code>js/leaderboard-config.js</code> me paste karte hi yahan Live Rank aur Top 10 Leaderboard dikhne lagega.</p>
          </div>
          <a href="leaderboard.html" class="lb-btn-link">Open Leaderboard →</a>
        </div>
      `;
      return;
    }

    const state = window.AppState;
    const testId = this.getTestId();
    const profile = this.getProfile();

    // Hathohath mode -> show leaderboard preview without submitting official rank
    if (state.mode !== "exam") {
      mount.innerHTML = `
        <div class="lb-card lb-practice-note">
          <div>
            <strong>🏆 Live Rank Leaderboard</strong>
            <p>Official rank sirf <b>Exam Mode</b> (1st attempt) me count hota hai. Practice complete — ab Exam Mode try karein!</p>
          </div>
          <a href="leaderboard.html?test=${encodeURIComponent(testId)}" class="lb-btn-link">View Rank Board →</a>
        </div>
        <div id="lb-top-preview"></div>
      `;
      this.loadPreview(testId, null);
      return;
    }

    // Exam Mode: if student hasn't entered Name yet, show inline compact form
    if (!profile || !profile.name) {
      mount.innerHTML = `
        <div class="lb-card lb-name-card">
          <div class="lb-name-head">
            <span class="lb-pill-gold">🏆 Official Live Rank</span>
            <h3>Apni Rank Dekhne ke Liye Naam Daalein</h3>
            <p>Ye sirf ek baar pucha jayega. Phone/email bilkul private rehta hai.</p>
          </div>
          <form class="lb-name-form" id="lb-inline-form">
            <input type="text" id="lb-input-name" placeholder="Apna Naam (e.g. Dinesh)" maxlength="50" required />
            <input type="text" id="lb-input-city" placeholder="City / State (optional, e.g. Jodhpur)" maxlength="40" />
            <button type="submit" class="lb-submit-btn" id="lb-submit-btn">Save &amp; See My Rank 🏆</button>
          </form>
        </div>
        <div id="lb-top-preview"></div>
      `;

      const form = document.getElementById("lb-inline-form");
      form.addEventListener("submit", async (e) => {
        e.preventDefault();
        const nameVal = document.getElementById("lb-input-name").value.trim();
        const cityVal = document.getElementById("lb-input-city").value.trim();
        if (nameVal.length < 2) {
          window.AppUtils?.showToast("Kam se kam 2 letters ka naam daalein.");
          return;
        }
        const savedProfile = this.saveProfile(nameVal, cityVal);
        const btn = document.getElementById("lb-submit-btn");
        btn.disabled = true;
        btn.textContent = "Checking Rank...";
        await this.submitAndRender(mount, savedProfile, testId, stats, timeUsed);
      });

      this.loadPreview(testId, null);
      return;
    }

    mount.innerHTML = `
      <div class="lb-card lb-loading-card">
        <span>⏳ Calculating your live rank...</span>
      </div>
    `;
    await this.submitAndRender(mount, profile, testId, stats, timeUsed);
  },

  async submitAndRender(mount, profile, testId, stats, timeUsed) {
    const state = window.AppState;
    const esc = window.AppUtils.escapeHtml;
    const base = this.getApiBase();

    try {
      const res = await fetch(`${base}/api/submit`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          test_id: testId,
          test_title: state.testData?.title || testId,
          student_name: profile.name,
          city: profile.city || "",
          student_key: profile.key,
          correct: stats.correct,
          wrong: stats.wrong,
          skipped: stats.skipped,
          total_questions: stats.totalQuestions,
          max_marks: stats.maxMarks,
          time_taken_sec: timeUsed,
          mode: "exam",
        }),
      });
      const data = await res.json();

      if (!res.ok || !data.ok) {
        mount.innerHTML = `
          <div class="lb-card lb-practice-note">
            <div>
              <strong>🏆 Live Leaderboard</strong>
              <p>${esc(data.error || "Score submit nahi ho paya.")}</p>
            </div>
            <a href="leaderboard.html?test=${encodeURIComponent(testId)}" class="lb-btn-link">View Board →</a>
          </div>
          <div id="lb-top-preview"></div>
        `;
        this.loadPreview(testId, null);
        return;
      }

      const rankText = data.rank ? `#${data.rank}` : "—";
      const subText = data.isFirstAttempt
        ? "1st attempt saved officially on Live Leaderboard!"
        : `Your 1st attempt score (${data.officialScore}) is locked for fair ranking.`;

      mount.innerHTML = `
        <div class="lb-rank-hero">
          <div class="lb-rank-left">
            <span class="lb-pill-gold">${data.isFirstAttempt ? "🎉 Official Rank Saved" : "🔒 1st Attempt Locked"}</span>
            <h3>${esc(profile.name)}${profile.city ? ` <small>(${esc(profile.city)})</small>` : ""}</h3>
            <p>${esc(subText)}</p>
          </div>
          <div class="lb-rank-badge">
            <span class="rb-lbl">YOUR RANK</span>
            <strong>${rankText}</strong>
            <small>out of ${data.totalStudents} students</small>
          </div>
          <div class="lb-rank-actions">
            <a href="leaderboard.html?test=${encodeURIComponent(testId)}" class="lb-btn-white">Full Leaderboard →</a>
            <button type="button" class="lb-btn-ghost" id="lb-edit-name-btn">Change Name</button>
          </div>
        </div>
        <div id="lb-top-preview"></div>
      `;

      const editBtn = document.getElementById("lb-edit-name-btn");
      if (editBtn) {
        editBtn.addEventListener("click", () => {
          const newName = prompt("Apna naya naam daalein:", profile.name);
          if (!newName || newName.trim().length < 2) return;
          const newCity = prompt("City / State (optional):", profile.city || "");
          this.saveProfile(newName.trim(), (newCity || "").trim());
          window.AppUtils?.showToast("Naam update ho gaya (next test me apply hoga).");
        });
      }

      this.loadPreview(testId, data.rank);
    } catch {
      mount.innerHTML = `
        <div class="lb-card lb-practice-note">
          <div>
            <strong>🏆 Live Leaderboard Offline</strong>
            <p>Abhi server connect nahi ho paya. Thodi der baad dubara check karein.</p>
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
    } catch {
      // silent fallback
    }
  },
};
