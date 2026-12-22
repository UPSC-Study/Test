/**
 * ============================================
 * UTILITY HELPERS
 * Pure helper functions reused across modules
 * ============================================
 */
window.AppUtils = {
  escapeHtml(str) {
    if (str === null || str === undefined) return "";
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  },

  formatTime(totalSeconds) {
    const safe = Math.max(0, Math.floor(totalSeconds));
    const hrs = Math.floor(safe / 3600);
    const mins = Math.floor((safe % 3600) / 60);
    const secs = safe % 60;
    const pad = (n) => String(n).padStart(2, "0");
    return hrs > 0 ? `${pad(hrs)}:${pad(mins)}:${pad(secs)}` : `${pad(mins)}:${pad(secs)}`;
  },

  formatScore(num) {
    const dec = window.APP_CONFIG.scoring.decimals;
    const rounded = Number(num.toFixed(dec));
    return Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(dec);
  },

  calculateResult(questions, answers) {
    const { correctMarks, negativeMarks, unattemptedMarks } = window.APP_CONFIG.scoring;
    let correct = 0;
    let wrong = 0;
    let skipped = 0;

    questions.forEach((q, idx) => {
      const chosen = answers[idx];
      if (chosen === null || chosen === undefined) {
        skipped++;
      } else if (chosen === q.answer) {
        correct++;
      } else {
        wrong++;
      }
    });

    const positiveScore = correct * correctMarks;
    const negativeDeducted = wrong * negativeMarks;
    const totalScore = positiveScore - negativeDeducted + skipped * unattemptedMarks;
    const maxMarks = questions.length * correctMarks;
    const attempted = correct + wrong;
    const accuracy = attempted > 0 ? (correct / attempted) * 100 : 0;
    const percentage = maxMarks > 0 ? Math.max(0, (totalScore / maxMarks) * 100) : 0;

    return {
      totalQuestions: questions.length,
      correct,
      wrong,
      skipped,
      attempted,
      positiveScore,
      negativeDeducted,
      totalScore,
      maxMarks,
      accuracy,
      percentage,
    };
  },

  showToast(message, duration = 2200) {
    let el = document.getElementById("app-toast");
    if (!el) {
      el = document.createElement("div");
      el.id = "app-toast";
      el.className = "toast";
      document.body.appendChild(el);
    }
    el.textContent = message;
    el.classList.add("show");
    clearTimeout(window.__toastTimer);
    window.__toastTimer = setTimeout(() => el.classList.remove("show"), duration);
  },

  initTheme() {
    const saved = localStorage.getItem(window.APP_CONFIG.storagePrefix + "theme");
    const theme = saved || window.APP_CONFIG.defaults.theme;
    document.documentElement.setAttribute("data-theme", theme);
    this.updateThemeIcon(theme);
  },

  toggleTheme() {
    const current = document.documentElement.getAttribute("data-theme") || "light";
    const next = current === "dark" ? "light" : "dark";
    document.documentElement.setAttribute("data-theme", next);
    localStorage.setItem(window.APP_CONFIG.storagePrefix + "theme", next);
    this.updateThemeIcon(next);
  },

  updateThemeIcon(theme) {
    const btn = document.getElementById("theme-toggle-btn");
    if (btn) btn.textContent = theme === "dark" ? "☀️" : "🌙";
    if (btn) btn.title = theme === "dark" ? "Switch to Light Mode" : "Switch to Dark Mode";
  },
};
