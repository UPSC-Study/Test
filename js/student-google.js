// =====================================================================
// STUDENT GOOGLE SIGN-IN (v13 — FORM-FIRST + MANDATORY MOBILE + DPDP)
// - New Student tab: Form (Name, @username, 10-digit Mobile*, Gender,
//   State/UT dropdown, DPDP Consent + "Why we ask this data?")
//   -> saves temporarily in sessionStorage (NO password stored!)
//   -> verifies via Google Sign-In
// - Already Registered tab: Direct 1-click "Continue with Google"
// - Client ID comes ONLY from js/leaderboard-config.js
// =====================================================================
window.StudentGoogleUI = {
  PENDING_KEY: "op_pending_google_profile_v13",
  _tempPassword: "",

  getApiBase() {
    const raw = (window.LEADERBOARD_CONFIG && window.LEADERBOARD_CONFIG.apiBaseUrl) || "";
    return raw.trim().replace(/\/$/, "");
  },
  getClientId() {
    return String(window.LEADERBOARD_CONFIG?.studentGoogleClientId || "").trim();
  },
  getToken() {
    return (
      window.AppLeaderboard?.getToken?.() ||
      localStorage.getItem("upsc_auth_token_v7") ||
      ""
    );
  },
  saveAuth(token, student) {
    if (window.AppLeaderboard?.saveSession) {
      window.AppLeaderboard.saveSession(token, student);
    } else {
      localStorage.setItem("upsc_auth_token_v7", token);
      localStorage.setItem("upsc_auth_student_v7", JSON.stringify(student));
    }
  },
  esc(s) {
    return String(s ?? "").replace(/[&<>"']/g, (c) => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
    }[c]));
  },
  savePending(obj) {
    try { sessionStorage.setItem(this.PENDING_KEY, JSON.stringify(obj)); } catch {}
  },
  loadPending() {
    try {
      const raw = sessionStorage.getItem(this.PENDING_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch { return null; }
  },
  clearPending() {
    try { sessionStorage.removeItem(this.PENDING_KEY); } catch {}
  },

  openWhyDataModal() {
    let wrap = document.getElementById("dpdp-why-modal");
    if (wrap) wrap.remove();
    wrap = document.createElement("div");
    wrap.id = "dpdp-why-modal";
    wrap.style.cssText = "position:fixed;inset:0;z-index:100050;background:rgba(15,23,42,.72);backdrop-filter:blur(4px);display:flex;align-items:center;justify-content:center;padding:16px;";
    wrap.innerHTML = `
      <div style="background:#fff;color:#0f172a;width:100%;max-width:440px;border-radius:18px;padding:22px;box-shadow:0 24px 60px rgba(0,0,0,.35);max-height:88vh;overflow:auto;">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;">
          <h3 style="margin:0;font-size:17px;font-weight:800;">ℹ️ Why we ask this data? (DPDP Notice)</h3>
          <button type="button" id="dpdp-why-close" style="border:none;background:#f1f5f9;width:30px;height:30px;border-radius:50%;cursor:pointer;font-weight:800;">✕</button>
        </div>
        <p style="font-size:12.5px;color:#475569;margin:0 0 10px;">India ke <strong>DPDP Act, 2023</strong> ke tahat hum aapko saaf bata rahe hain ki aapka data kis kaam aata hai:</p>
        <ul style="font-size:13px;color:#1e293b;padding-left:18px;margin:0 0 12px;display:flex;flex-direction:column;gap:6px;">
          <li><strong>Name &amp; @username:</strong> Aapki test profile aur leaderboard rank dikhane ke liye.</li>
          <li><strong>10-digit Mobile Number:</strong> Future test updates ya kisi technical dikkat me aapse contact karne ke liye <em>(public nahi hota)</em>.</li>
          <li><strong>Google Email, ID &amp; Photo:</strong> Secure login, duplicate account rokne, aur browser data delete hone par recovery ke liye <em>(photo sirf Admin Panel me private rehti hai)</em>.</li>
          <li><strong>Gender &amp; State / UT:</strong> Student analytics ke liye <em>(public leaderboard par nahi dikhta)</em>.</li>
        </ul>
        <div style="background:#eff6ff;border-radius:10px;padding:10px 12px;font-size:12px;color:#1e40af;margin-bottom:12px;">
          🔒 Koi data sell/share nahi hota. Data delete/update karwane ke liye <a href="privacy.html" target="_blank" style="font-weight:700;color:#1d4ed8;">Privacy Policy</a> dekhein.
        </div>
        <button type="button" id="dpdp-why-ok" style="width:100%;background:#2563eb;color:#fff;border:none;border-radius:10px;padding:10px;font-weight:700;cursor:pointer;">Samajh Gaya / Got It</button>
      </div>
    `;
    document.body.appendChild(wrap);
    const close = () => wrap.remove();
    wrap.querySelector("#dpdp-why-close").onclick = close;
    wrap.querySelector("#dpdp-why-ok").onclick = close;
    wrap.onclick = (e) => { if (e.target === wrap) close(); };
  },

  injectIntoAuthModal() {
    const modal = document.getElementById("lb-pretest-auth-modal");
    if (!modal || modal.classList.contains("hidden")) return;
    if (modal.querySelector("#sg-v13-root")) return;

    const clientId = this.getClientId();
    if (!clientId) return;

    const body = modal.querySelector(".lb-gate-body");
    const tabs = modal.querySelector(".lb-auth-tabs");
    const form = modal.querySelector("#lb-gate-form");
    if (!body || !tabs || !form) return;

    window.ensureIndiaStatesDatalist?.();

    const root = document.createElement("div");
    root.id = "sg-v13-root";
    root.style.cssText = "margin-bottom:6px;";
    root.innerHTML = `
      <!-- Panel A: New Student Form-First -> Google Verify -->
      <div id="sg-new-panel" style="display:flex;flex-direction:column;gap:9px;margin-top:6px;">
        <div id="sg-step1-fields" style="display:flex;flex-direction:column;gap:8px;">
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">
            <input id="sg-f-name" type="text" placeholder="Full Name / पूरा नाम *" maxlength="50" autocomplete="name" style="padding:10px 12px;border:1.5px solid #cbd5e1;border-radius:10px;font-size:13.5px;width:100%;" />
            <div>
              <input id="sg-f-user" type="text" placeholder="Unique @username *" maxlength="20" autocapitalize="none" spellcheck="false" style="padding:10px 12px;border:1.5px solid #cbd5e1;border-radius:10px;font-size:13.5px;width:100%;" />
              <div id="sg-f-user-msg" style="font-size:11px;min-height:13px;padding-left:2px;"></div>
            </div>
          </div>
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">
            <input id="sg-f-mobile" type="tel" maxlength="10" placeholder="10-digit Mobile No. *" autocomplete="tel" style="padding:10px 12px;border:1.5px solid #cbd5e1;border-radius:10px;font-size:13.5px;width:100%;" />
            <select id="sg-f-gender" style="padding:10px 12px;border:1.5px solid #cbd5e1;border-radius:10px;font-size:13.5px;width:100%;background:#fff;">
              <option value="Male">👨 Male</option>
              <option value="Female">👩 Female</option>
              <option value="Other">🙂 Other</option>
            </select>
          </div>
          <input id="sg-f-state" list="india-states-list" placeholder="Type or select State / UT *" autocomplete="off" style="padding:10px 12px;border:1.5px solid #cbd5e1;border-radius:10px;font-size:13.5px;width:100%;" />
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">
            <input id="sg-f-pass" type="password" minlength="6" placeholder="Password (optional, min 6)" autocomplete="new-password" style="padding:10px 12px;border:1.5px solid #cbd5e1;border-radius:10px;font-size:13px;width:100%;" />
            <input id="sg-f-pass2" type="password" minlength="6" placeholder="Confirm Password" autocomplete="new-password" style="padding:10px 12px;border:1.5px solid #cbd5e1;border-radius:10px;font-size:13px;width:100%;" />
          </div>
          <label style="display:flex;align-items:flex-start;gap:8px;font-size:12px;color:#334155;cursor:pointer;line-height:1.4;margin-top:2px;">
            <input id="sg-f-consent" type="checkbox" style="margin-top:2px;width:16px;height:16px;accent-color:#2563eb;flex-shrink:0;" />
            <span>
              Main test, rank aur updates ke liye apna data dene ki sehmati deta/deti hoon (<a href="privacy.html" target="_blank" style="color:#2563eb;font-weight:700;">Privacy Policy</a>).
              <button type="button" id="sg-why-btn" style="background:none;border:none;color:#2563eb;font-weight:800;font-size:11.5px;cursor:pointer;padding:0;text-decoration:underline;margin-left:3px;">Why we ask this data?</button>
            </span>
          </label>
          <div id="sg-f-err" style="color:#dc2626;font-size:12px;font-weight:600;min-height:15px;"></div>
          <button type="button" id="sg-step1-next" style="background:linear-gradient(90deg,#2563eb,#7c3aed);color:#fff;border:none;border-radius:10px;padding:11px;font-size:14px;font-weight:800;cursor:pointer;width:100%;">
            Next: Verify with Google →
          </button>
        </div>

        <div id="sg-step2-google" style="display:none;text-align:center;background:#f8fafc;border:1.5px dashed #93c5fd;border-radius:12px;padding:14px 10px;">
          <div style="font-size:12.5px;color:#1e3a8a;font-weight:700;margin-bottom:8px;">
            ✅ Details saved! Ab apna Google account verify karein (Password nahi lagega):
          </div>
          <div class="sg-gbtn-stage" id="sg-new-stage">
            <span class="sg-spark-l" aria-hidden="true">✨</span>
            <span class="sg-spark-r" aria-hidden="true">✨</span>
            <div class="sg-gbtn-shell">
              <div class="sg-gbtn-inner" id="sg-new-gbtn"></div>
              <span class="sg-gbtn-sheen" aria-hidden="true"></span>
            </div>
            <div class="sg-hint-row" aria-hidden="true">☝️ यहाँ क्लिक करें</div>
            <div class="sg-loading-badge" aria-live="polite"><span class="sg-spin"></span> Google verify ho raha hai...</div>
          </div>
          <div id="sg-new-gerr" style="color:#dc2626;font-size:12px;font-weight:600;margin-top:6px;"></div>
          <button type="button" id="sg-edit-details" style="margin-top:8px;background:none;border:none;color:#475569;font-size:12px;font-weight:700;cursor:pointer;text-decoration:underline;">← Edit Details</button>
        </div>
      </div>

      <!-- Panel B: Already Registered -> Direct 1-click Google button -->
      <div id="sg-login-panel" style="display:none;text-align:center;padding:8px 0 4px;">
        <div class="sg-gbtn-stage" id="sg-login-stage">
          <span class="sg-spark-l" aria-hidden="true">✨</span>
          <span class="sg-spark-r" aria-hidden="true">✨</span>
          <div class="sg-gbtn-shell">
            <div class="sg-gbtn-inner" id="sg-login-gbtn"></div>
            <span class="sg-gbtn-sheen" aria-hidden="true"></span>
          </div>
          <div class="sg-hint-row" aria-hidden="true">☝️ यहाँ क्लिक करें</div>
          <div class="sg-loading-badge" aria-live="polite"><span class="sg-spin"></span> Google verify ho raha hai...</div>
        </div>
        <div id="sg-login-gerr" style="color:#dc2626;font-size:12px;font-weight:600;margin-top:6px;"></div>
        <button type="button" id="sg-toggle-pw-login" style="margin:10px auto 4px;background:#f8fafc;border:1px solid #cbd5e1;color:#475569;border-radius:999px;padding:6px 14px;font-size:12px;font-weight:700;cursor:pointer;">Purane account (bina Google) se login karein ▾</button>
      </div>
    `;

    // Insert right after tabs, before existing #lb-gate-form
    tabs.parentElement.insertBefore(root, form);

    // Prefill from sessionStorage if user refreshed mid-way
    const saved = this.loadPending();
    if (saved) {
      root.querySelector("#sg-f-name").value = saved.full_name || "";
      root.querySelector("#sg-f-user").value = saved.username || "";
      root.querySelector("#sg-f-mobile").value = saved.mobile || "";
      if (saved.gender) root.querySelector("#sg-f-gender").value = saved.gender;
      root.querySelector("#sg-f-state").value = saved.state || "";
      root.querySelector("#sg-f-consent").checked = Boolean(saved.dpdp_consent);
    }

    // Why we ask data popup
    root.querySelector("#sg-why-btn").addEventListener("click", (e) => {
      e.preventDefault();
      e.stopPropagation();
      this.openWhyDataModal();
    });

    // Live username availability check
    const uInput = root.querySelector("#sg-f-user");
    const uMsg = root.querySelector("#sg-f-user-msg");
    let uTimer = null;
    uInput.addEventListener("input", () => {
      clearTimeout(uTimer);
      uTimer = setTimeout(async () => {
        const val = uInput.value.trim();
        if (val.length < 3) { uMsg.textContent = ""; return; }
        try {
          const r = await fetch(`${this.getApiBase()}/api/auth/check-username?u=${encodeURIComponent(val)}`);
          const d = await r.json();
          uMsg.style.color = d.available ? "#16a34a" : "#dc2626";
          uMsg.textContent = d.available ? `✅ @${d.username} available!` : `❌ ${d.error || "Taken"}`;
        } catch {}
      }, 350);
    });

    // Step 1 validation -> Save in sessionStorage -> Reveal Google button
    const step1 = root.querySelector("#sg-step1-fields");
    const step2 = root.querySelector("#sg-step2-google");
    const fErr = root.querySelector("#sg-f-err");
    root.querySelector("#sg-step1-next").addEventListener("click", () => {
      fErr.textContent = "";
      const full_name = root.querySelector("#sg-f-name").value.trim();
      const username = root.querySelector("#sg-f-user").value.trim();
      const mobile = root.querySelector("#sg-f-mobile").value.replace(/\D/g, "");
      const gender = root.querySelector("#sg-f-gender").value;
      const state = root.querySelector("#sg-f-state").value.trim();
      const dpdp_consent = root.querySelector("#sg-f-consent").checked;

      if (full_name.length < 2) { fErr.textContent = "Apna poora naam daalein (min 2 letters)."; return; }
      if (username.length < 3 || !/[a-zA-Z]/.test(username)) { fErr.textContent = "Unique @username daalein (kam se kam 3 chars & 1 letter)."; return; }
      if (!/^[6-9]\d{9}$/.test(mobile)) { fErr.textContent = "Valid 10-digit Mobile Number zaroori hai."; return; }
      if (state.length < 2) { fErr.textContent = "Apna State / UT select karein."; return; }
      if (!dpdp_consent) { fErr.textContent = "Aage badhne ke liye Privacy Notice consent box tick karein."; return; }

      const pw1 = root.querySelector("#sg-f-pass")?.value || "";
      const pw2 = root.querySelector("#sg-f-pass2")?.value || "";
      if (pw1 || pw2) {
        if (pw1.length < 6) { fErr.textContent = "Password kam se kam 6 characters ka rakhein (ya dono khaali chhodein)."; return; }
        if (pw1 !== pw2) { fErr.textContent = "Dono password match nahi ho rahe."; return; }
      }
      this._tempPassword = pw1; // Memory only — NEVER saved in sessionStorage!
      this.savePending({ full_name, username, mobile, gender, state, dpdp_consent });
      step1.style.display = "none";
      step2.style.display = "block";
      this.renderGoogleBtn("sg-new-gbtn", (cred) => this.handleGoogleCredential(cred, true, "sg-new-gerr"));
    });

    root.querySelector("#sg-edit-details").addEventListener("click", () => {
      step2.style.display = "none";
      step1.style.display = "flex";
    });

    // Sync active tab between New Student (Form-First Google) & Already Registered (Direct Google + Password)
    const syncTabs = () => {
      const activeTab = modal.querySelector(".lb-auth-tab.active");
      const isLogin = activeTab && activeTab.getAttribute("data-gate-mode") === "login";
      const newPanel = root.querySelector("#sg-new-panel");
      const loginPanel = root.querySelector("#sg-login-panel");
      const pwToggle = root.querySelector("#sg-toggle-pw-login");
      const mobInput = form.querySelector("#lb-g-mobile");
      if (mobInput && isLogin) {
        mobInput.placeholder = "Mobile Number ya Email *";
      }
      if (isLogin) {
        newPanel.style.display = "none";
        loginPanel.style.display = "block";
        form.style.display = form.dataset.sgOpen === "1" ? "" : "none";
        if (pwToggle && !pwToggle.dataset.bound) {
          pwToggle.dataset.bound = "1";
          pwToggle.addEventListener("click", () => {
            const open = form.dataset.sgOpen !== "1";
            form.dataset.sgOpen = open ? "1" : "0";
            form.style.display = open ? "" : "none";
            pwToggle.textContent = open
              ? "Password box chhupayein ▴"
              : "Purane account (bina Google) se login karein ▾";
          });
        }
        this.renderGoogleBtn("sg-login-gbtn", (cred) => this.handleGoogleCredential(cred, false, "sg-login-gerr"));
      } else {
        newPanel.style.display = "flex";
        loginPanel.style.display = "none";
        form.style.display = "none";
      }
    };

    tabs.querySelectorAll(".lb-auth-tab").forEach((btn) => {
      btn.addEventListener("click", () => setTimeout(syncTabs, 0));
    });
    syncTabs();
  },

  renderGoogleBtn(targetId, onCred) {
    const clientId = this.getClientId();
    if (!clientId) return;
    if (!window.google?.accounts?.id) {
      setTimeout(() => this.renderGoogleBtn(targetId, onCred), 300);
      return;
    }
    const target = document.getElementById(targetId);
    if (!target) return;
    target.innerHTML = "";
    try {
      window.google.accounts.id.initialize({
        client_id: clientId,
        callback: (resp) => onCred(resp.credential),
      });
      window.google.accounts.id.renderButton(target, {
        theme: "filled_blue",
        size: "large",
        text: "continue_with",
        shape: "pill",
        width: 280,
      });
    } catch {}
  },

  async handleGoogleCredential(idToken, usePending, errId) {
    const errEl = document.getElementById(errId);
    if (errEl) errEl.textContent = "";
    const stage = document.getElementById(usePending ? "sg-new-stage" : "sg-login-stage");
    if (stage) stage.classList.add("is-loading");
    const pending = usePending ? this.loadPending() : null;

    try {
      const res = await fetch(`${this.getApiBase()}/api/auth/google`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id_token: idToken,
          pending_profile: pending ? { ...pending, ...(this._tempPassword ? { password: this._tempPassword } : {}) } : undefined,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.ok) {
        if (stage) stage.classList.remove("is-loading");
        if (errEl) errEl.textContent = data.error || "Google verification failed.";
        return;
      }

      if (data.needProfile) {
        this.openCompleteProfileModal(data.signup_ticket, data.prefill || {});
        return;
      }

      this._tempPassword = "";
      this.clearPending();
      this.saveAuth(data.token, data.student);
      document.getElementById("lb-pretest-auth-modal")?.classList.add("hidden");

      if (data.needsState || data.needsMobile) {
        this.openMissingFieldsModal(data.needsState, data.needsMobile, () => window.location.reload());
      } else {
        window.location.reload();
      }
    } catch {
      if (stage) stage.classList.remove("is-loading");
      if (errEl) errEl.textContent = "Network error. Please retry.";
    }
  },

  openCompleteProfileModal(signupTicket, prefill) {
    window.ensureIndiaStatesDatalist?.();
    let wrap = document.getElementById("sg-profile-modal");
    if (wrap) wrap.remove();
    wrap = document.createElement("div");
    wrap.id = "sg-profile-modal";
    wrap.style.cssText = "position:fixed;inset:0;z-index:100000;background:rgba(15,23,42,.72);backdrop-filter:blur(4px);display:flex;align-items:center;justify-content:center;padding:16px;";
    wrap.innerHTML = `
      <form id="sg-prof-form" style="background:#fff;color:#0f172a;width:100%;max-width:420px;border-radius:18px;padding:22px;box-shadow:0 24px 60px rgba(0,0,0,.35);display:flex;flex-direction:column;gap:10px;">
        <h3 style="margin:0;font-size:19px;font-weight:800;">Complete Your Profile (1-Time)</h3>
        <small style="color:#64748b;">Verified: <strong>${this.esc(prefill.email || "")}</strong> • Password ki zaroorat nahi!</small>
        <input id="sg-name" placeholder="Full Name *" value="${this.esc(prefill.name || "")}" required style="padding:10px 12px;border:1.5px solid #cbd5e1;border-radius:10px;font-size:14px;" />
        <input id="sg-user" placeholder="Unique @username (e.g. dinesh_upsc) *" required style="padding:10px 12px;border:1.5px solid #cbd5e1;border-radius:10px;font-size:14px;" />
        <input id="sg-mobile" type="tel" maxlength="10" placeholder="10-digit Mobile Number *" required style="padding:10px 12px;border:1.5px solid #cbd5e1;border-radius:10px;font-size:14px;" />
        <select id="sg-gender" required style="padding:10px 12px;border:1.5px solid #cbd5e1;border-radius:10px;font-size:14px;">
          <option value="Male">Male</option>
          <option value="Female">Female</option>
          <option value="Other">Other</option>
        </select>
        <input id="sg-state" list="india-states-list" placeholder="Type or select State / UT *" required autocomplete="off" style="padding:10px 12px;border:1.5px solid #cbd5e1;border-radius:10px;font-size:14px;" />
        <label style="display:flex;align-items:flex-start;gap:8px;font-size:12px;color:#334155;">
          <input id="sg-consent" type="checkbox" required style="margin-top:2px;width:16px;height:16px;" />
          <span>Main apna data test, rank aur support ke liye dene ki sehmati deta/deti hoon (<a href="privacy.html" target="_blank">Privacy Policy</a>).</span>
        </label>
        <div id="sg-prof-err" style="color:#dc2626;font-size:12.5px;font-weight:600;min-height:16px;"></div>
        <button type="submit" style="background:linear-gradient(90deg,#2563eb,#7c3aed);color:#fff;border:none;border-radius:10px;padding:12px;font-size:14px;font-weight:800;cursor:pointer;">Save Profile &amp; Start Test →</button>
      </form>
    `;
    document.body.appendChild(wrap);

    document.getElementById("sg-prof-form").onsubmit = async (e) => {
      e.preventDefault();
      const err = document.getElementById("sg-prof-err");
      err.textContent = "";
      try {
        const res = await fetch(`${this.getApiBase()}/api/auth/google/complete-profile`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            signup_ticket: signupTicket,
            full_name: document.getElementById("sg-name").value.trim(),
            username: document.getElementById("sg-user").value.trim(),
            mobile: document.getElementById("sg-mobile").value.trim(),
            gender: document.getElementById("sg-gender").value,
            state: document.getElementById("sg-state").value.trim(),
            dpdp_consent: document.getElementById("sg-consent").checked,
          }),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok || !data.ok) {
          err.textContent = data.error || "Save nahi ho paaya.";
          return;
        }
        this.clearPending();
        this.saveAuth(data.token, data.student);
        wrap.remove();
        window.location.reload();
      } catch {
        err.textContent = "Network error. Please retry.";
      }
    };
  },

  openMissingFieldsModal(needsState, needsMobile, onDone) {
    window.ensureIndiaStatesDatalist?.();
    let wrap = document.getElementById("sg-state-modal");
    if (wrap) wrap.remove();
    wrap = document.createElement("div");
    wrap.id = "sg-state-modal";
    wrap.style.cssText = "position:fixed;inset:0;z-index:100000;background:rgba(15,23,42,.68);backdrop-filter:blur(4px);display:flex;align-items:center;justify-content:center;padding:16px;";
    wrap.innerHTML = `
      <form id="sg-state-form" style="background:#fff;color:#0f172a;width:100%;max-width:380px;border-radius:18px;padding:22px;box-shadow:0 24px 60px rgba(0,0,0,.35);display:flex;flex-direction:column;gap:12px;">
        <h3 style="margin:0;font-size:18px;font-weight:800;">Profile Update (1-Time)</h3>
        <small style="color:#64748b;">Aapka purana data safe hai — bas neeche di gayi khaali details bhar dein.</small>
        <input id="sg-only-state" list="india-states-list" placeholder="Type or select State / UT *" required autocomplete="off" style="padding:10px 12px;border:1.5px solid #cbd5e1;border-radius:10px;font-size:14px;" />
        ${needsMobile ? '<input id="sg-only-mobile" type="tel" maxlength="10" placeholder="10-digit Mobile Number *" required style="padding:10px 12px;border:1.5px solid #cbd5e1;border-radius:10px;font-size:14px;" />' : ""}
        <div id="sg-state-err" style="color:#dc2626;font-size:12px;font-weight:600;"></div>
        <button type="submit" style="background:#2563eb;color:#fff;border:none;border-radius:10px;padding:11px;font-size:14px;font-weight:700;cursor:pointer;">Save &amp; Continue →</button>
      </form>
    `;
    document.body.appendChild(wrap);

    document.getElementById("sg-state-form").onsubmit = async (e) => {
      e.preventDefault();
      try {
        const payload = { state: document.getElementById("sg-only-state").value.trim() };
        const mobEl = document.getElementById("sg-only-mobile");
        if (mobEl) payload.mobile = mobEl.value.trim();

        const res = await fetch(`${this.getApiBase()}/api/auth/update-state`, {
          method: "POST",
          headers: { "Content-Type": "application/json", Authorization: `Bearer ${this.getToken()}` },
          body: JSON.stringify(payload),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok || !data.ok) {
          document.getElementById("sg-state-err").textContent = data.error || "Failed";
          return;
        }
        wrap.remove();
        if (onDone) onDone(data.state);
      } catch {
        document.getElementById("sg-state-err").textContent = "Network error.";
      }
    };
  },

  init() {
    window.ensureIndiaStatesDatalist?.();
    const mo = new MutationObserver(() => this.injectIntoAuthModal());
    mo.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ["class"] });
    this.injectIntoAuthModal();
  },
};

document.addEventListener("DOMContentLoaded", () => {
  window.StudentGoogleUI.init();
});
