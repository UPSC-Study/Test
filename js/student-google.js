// =========================================================
// STUDENT GOOGLE SIGN-IN + 1-TIME PROFILE + STATE (v12.1 FIX)
// Reads Client ID ONLY from js/leaderboard-config.js!
// Fixed: #lb-pretest-auth-modal, saveSession(), v7 token keys
// =========================================================
window.StudentGoogleUI = {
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
      localStorage.getItem("upsc_auth_token_v2") ||
      ""
    );
  },
  saveAuth(token, student) {
    if (window.AppLeaderboard?.saveSession) {
      window.AppLeaderboard.saveSession(token, student);
    } else if (window.AppLeaderboard?.saveAuth) {
      window.AppLeaderboard.saveAuth(token, student);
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

  injectIntoAuthModal() {
    const modal =
      document.getElementById("lb-pretest-auth-modal") ||
      document.getElementById("lb-auth-modal");
    if (!modal || modal.classList.contains("hidden")) return;
    if (modal.querySelector("#sg-auth-mount")) return;

    const clientId = this.getClientId();
    if (!clientId) return; // Set studentGoogleClientId in js/leaderboard-config.js

    const body = modal.querySelector(".lb-gate-body");
    const tabs = modal.querySelector(".lb-auth-tabs");
    const form = modal.querySelector("form");
    const mountParent = body || (form && form.parentElement);
    if (!mountParent) return;

    const box = document.createElement("div");
    box.id = "sg-auth-mount";
    box.style.cssText = "padding:4px 0 10px;text-align:center;";
    box.innerHTML = `
      <div id="sg-btn-target" style="display:flex;justify-content:center;min-height:44px;"></div>
      <div id="sg-err" style="color:#dc2626;font-size:12px;font-weight:600;margin-top:6px;"></div>
      <div style="font-size:11px;font-weight:700;color:#94a3b8;margin:10px 0 2px;letter-spacing:0.3px;">— YA MANUAL DETAILS SE LOGIN / REGISTER —</div>
    `;

    if (body && tabs) {
      body.insertBefore(box, tabs);
    } else if (form && form.parentElement) {
      form.parentElement.insertBefore(box, form);
    } else {
      mountParent.prepend(box);
    }

    this.renderGoogleBtn("sg-btn-target", (cred) => this.handleGoogleCredential(cred));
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
        width: 290,
      });
    } catch (e) {
      const errEl = document.getElementById("sg-err");
      if (errEl) errEl.textContent = "Google button load error. Refresh page.";
    }
  },

  async handleGoogleCredential(idToken) {
    const errEl = document.getElementById("sg-err");
    if (errEl) errEl.textContent = "";
    try {
      const res = await fetch(`${this.getApiBase()}/api/auth/google`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id_token: idToken }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.ok) {
        if (errEl) errEl.textContent = data.error || "Google login failed.";
        return;
      }

      if (data.needProfile) {
        this.openCompleteProfileModal(data.signup_ticket, data.prefill || {});
        return;
      }

      this.saveAuth(data.token, data.student);
      document.getElementById("lb-pretest-auth-modal")?.classList.add("hidden");
      document.getElementById("lb-auth-modal")?.classList.add("hidden");

      if (data.needsState) {
        this.openStateOnlyModal(() => window.location.reload());
      } else {
        window.location.reload();
      }
    } catch {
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
        <div id="sg-user-msg" style="font-size:11.5px;min-height:14px;"></div>
        <input id="sg-mobile" type="tel" maxlength="10" placeholder="10-digit Mobile Number (optional)" style="padding:10px 12px;border:1.5px solid #cbd5e1;border-radius:10px;font-size:14px;" />
        <select id="sg-gender" required style="padding:10px 12px;border:1.5px solid #cbd5e1;border-radius:10px;font-size:14px;">
          <option value="Male">Male</option>
          <option value="Female">Female</option>
          <option value="Other">Other</option>
        </select>
        <input id="sg-state" list="india-states-list" placeholder="Type or select State / UT *" required autocomplete="off" style="padding:10px 12px;border:1.5px solid #cbd5e1;border-radius:10px;font-size:14px;" />
        <div id="sg-prof-err" style="color:#dc2626;font-size:12.5px;font-weight:600;min-height:16px;"></div>
        <button type="submit" style="background:linear-gradient(90deg,#2563eb,#7c3aed);color:#fff;border:none;border-radius:10px;padding:12px;font-size:14px;font-weight:800;cursor:pointer;">Save Profile &amp; Start Test →</button>
      </form>
    `;
    document.body.appendChild(wrap);

    const uInput = document.getElementById("sg-user");
    const uMsg = document.getElementById("sg-user-msg");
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
          uMsg.textContent = d.available ? `✅ @${d.username} available!` : `❌ ${d.error || "Already taken"}`;
        } catch {}
      }, 350);
    });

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
          }),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok || !data.ok) {
          err.textContent = data.error || "Save nahi ho paaya.";
          return;
        }
        this.saveAuth(data.token, data.student);
        wrap.remove();
        window.location.reload();
      } catch {
        err.textContent = "Network error. Please retry.";
      }
    };
  },

  openStateOnlyModal(onDone) {
    window.ensureIndiaStatesDatalist?.();
    let wrap = document.getElementById("sg-state-modal");
    if (wrap) wrap.remove();
    wrap = document.createElement("div");
    wrap.id = "sg-state-modal";
    wrap.style.cssText = "position:fixed;inset:0;z-index:100000;background:rgba(15,23,42,.68);backdrop-filter:blur(4px);display:flex;align-items:center;justify-content:center;padding:16px;";
    wrap.innerHTML = `
      <form id="sg-state-form" style="background:#fff;color:#0f172a;width:100%;max-width:380px;border-radius:18px;padding:22px;box-shadow:0 24px 60px rgba(0,0,0,.35);display:flex;flex-direction:column;gap:12px;">
        <h3 style="margin:0;font-size:18px;font-weight:800;">Apna State Select Karein (1-Time)</h3>
        <small style="color:#64748b;">Aapka purana data safe hai — bas apna State update kar dein.</small>
        <input id="sg-only-state" list="india-states-list" placeholder="Type or select State / UT *" required autocomplete="off" style="padding:10px 12px;border:1.5px solid #cbd5e1;border-radius:10px;font-size:14px;" />
        <div id="sg-state-err" style="color:#dc2626;font-size:12px;font-weight:600;"></div>
        <button type="submit" style="background:#2563eb;color:#fff;border:none;border-radius:10px;padding:11px;font-size:14px;font-weight:700;cursor:pointer;">Save State →</button>
      </form>
    `;
    document.body.appendChild(wrap);

    document.getElementById("sg-state-form").onsubmit = async (e) => {
      e.preventDefault();
      try {
        const res = await fetch(`${this.getApiBase()}/api/auth/update-state`, {
          method: "POST",
          headers: { "Content-Type": "application/json", Authorization: `Bearer ${this.getToken()}` },
          body: JSON.stringify({ state: document.getElementById("sg-only-state").value.trim() }),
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
