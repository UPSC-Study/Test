/**
 * ============================================
 * RESULT ANALYTICS, LIVE RANK & REVIEW MODULE (v5)
 * Handles Exam Mode cleanly where answers are stripped
 * until Cloudflare Worker grades & returns answerKey
 * + bilingual explanations after submit!
 * ============================================
 */
window.AppResult = {
  currentFilter: "all",
  lastOnRetry: null,
  lastOnBackHome: null,

  hasAnswersLoaded() {
    const qs = window.AppState?.testData?.questions || [];
    return qs.length > 0 && qs.every((q) => typeof q.answer === "number" && q.answer >= 0);
  },

  render(onRetry, onBackHome, skipLeaderboardInit = false) {
    if (typeof onRetry === "function") this.lastOnRetry = onRetry;
    if (typeof onBackHome === "function") this.lastOnBackHome = onBackHome;

    const state = window.AppState;
    const utils = window.AppUtils;
    const cfg = window.APP_CONFIG;

    const answersReady = this.hasAnswersLoaded();
    const stats = answersReady
      ? utils.calculateResult(state.testData.questions, state.answers)
      : {
          correct: 0,
          wrong: 0,
          skipped: state.testData.questions.length,
          attempted: Object.keys(state.answers || {}).length,
          totalQuestions: state.testData.questions.length,
          totalScore: 0,
          positiveScore: 0,
          negativeDeducted: 0,
          maxMarks: state.testData.questions.length * cfg.scoring.correctMarks,
          accuracy: 0,
          percentage: 0,
        };

    const timeUsed = Math.max(0, state.totalSeconds - state.remainingSeconds);

    const container = document.getElementById("result-view");
    container.innerHTML = `
      <div class="result-wrapper">
        <div class="result-hero">
          <div>
            <span class="hero-badge">${state.mode === "instant" ? "⚡ Hathohath Practice Complete" : "📝 Exam Result Summary"}</span>
            <h2>${utils.escapeHtml(state.testData.title)}</h2>
            <p>${utils.escapeHtml(state.testData.source || "UPSC Prelims")} • ${utils.escapeHtml(state.testData.subject || "General Studies")} • Time Taken: ${utils.formatTime(timeUsed)}</p>
            <div class="result-hero-actions">
              <button class="btn btn-pdf-hero" id="result-pdf-btn" ${answersReady ? "" : "disabled"}>📥 Download PDF</button>
              <a class="btn btn-outline" href="leaderboard.html?test=${encodeURIComponent(window.AppLeaderboard?.getTestId?.() || "")}" style="background:rgba(253,224,71,0.18);border-color:rgba(253,224,71,0.55);color:#fef08a;">🏆 Leaderboard</a>
              <button class="btn btn-primary" id="result-retry-btn" style="background:#fff;color:#0f172a;">↺ Reattempt Test</button>
              <button class="btn btn-outline" id="result-home-btn" style="background:rgba(255,255,255,0.12);border-color:rgba(255,255,255,0.28);color:#fff;">⌂ All Tests</button>
            </div>
          </div>
          <div class="score-circle" style="--pct:${answersReady ? stats.percentage.toFixed(1) : "0"}%">
            <div class="score-circle-inner">
              <div class="score-value">${answersReady ? utils.formatScore(stats.totalScore) : "..."}</div>
              <div class="score-total">out of ${stats.maxMarks}</div>
            </div>
          </div>
        </div>

        <div class="stats-grid">
          <div class="stat-card">
            <div class="stat-label">Correct</div>
            <div class="stat-val pos">${answersReady ? stats.correct : "..."}</div>
            <div class="stat-sub">${answersReady ? `+${utils.formatScore(stats.positiveScore)} marks` : "Checking..."}</div>
          </div>
          <div class="stat-card">
            <div class="stat-label">Wrong</div>
            <div class="stat-val neg">${answersReady ? stats.wrong : "..."}</div>
            <div class="stat-sub">${answersReady ? `-${utils.formatScore(stats.negativeDeducted)} negative` : "Checking..."}</div>
          </div>
          <div class="stat-card">
            <div class="stat-label">Unattempted</div>
            <div class="stat-val neu">${answersReady ? stats.skipped : state.testData.questions.length - Object.keys(state.answers || {}).length}</div>
            <div class="stat-sub">0 marks</div>
          </div>
          <div class="stat-card">
            <div class="stat-label">Accuracy</div>
            <div class="stat-val pri">${answersReady ? `${stats.accuracy.toFixed(1)}%` : "..."}</div>
            <div class="stat-sub">${stats.attempted} / ${stats.totalQuestions} attempted</div>
          </div>
          <div class="stat-card">
            <div class="stat-label">Score %</div>
            <div class="stat-val pri">${answersReady ? `${stats.percentage.toFixed(1)}%` : "..."}</div>
            <div class="stat-sub">UPSC +${cfg.scoring.correctMarks} / -${cfg.scoring.negativeMarks.toFixed(2)}</div>
          </div>
        </div>

        <!-- Live Rank & Top 5 Leaderboard Mount -->
        ${window.AppLeaderboard ? window.AppLeaderboard.renderMountHtml() : ""}

        <!-- Colorful Quick PDF Download Panel -->
        <div class="pdf-quick-panel">
          <div class="pdf-qp-info">
            <div class="pdf-qp-ico">📄</div>
            <div>
              <strong>Download Colorful Revision PDF</strong>
              <span>All • Wrong • Skipped • Right — Only Qs / Answer Key / Full Explanation</span>
            </div>
          </div>
          <div class="pdf-qp-btns">
            <button type="button" class="qp-pill qp-all" data-pdf-filter="all" ${!answersReady ? "disabled" : ""}>📚 All (${stats.totalQuestions})</button>
            <button type="button" class="qp-pill qp-wrong" data-pdf-filter="wrong" ${!answersReady || stats.wrong === 0 ? "disabled" : ""}>❌ Wrong (${answersReady ? stats.wrong : "-"})</button>
            <button type="button" class="qp-pill qp-skip" data-pdf-filter="skipped" ${!answersReady || stats.skipped === 0 ? "disabled" : ""}>⏭️ Skipped (${answersReady ? stats.skipped : "-"})</button>
            <button type="button" class="qp-pill qp-right" data-pdf-filter="correct" ${!answersReady || stats.correct === 0 ? "disabled" : ""}>✅ Right (${answersReady ? stats.correct : "-"})</button>
          </div>
        </div>

        <div class="review-toolbar">
          <div class="filter-tabs" id="review-filter-tabs">
            <button class="filter-tab active" data-filter="all">All (${stats.totalQuestions})</button>
            <button class="filter-tab" data-filter="correct">Correct (${answersReady ? stats.correct : "..."})</button>
            <button class="filter-tab" data-filter="wrong">Wrong (${answersReady ? stats.wrong : "..."})</button>
            <button class="filter-tab" data-filter="skipped">Skipped (${answersReady ? stats.skipped : "..."})</button>
          </div>
          <button type="button" class="badge badge-primary review-pdf-chip" id="toolbar-pdf-btn" ${answersReady ? "" : "disabled"}>📥 PDF Export</button>
        </div>

        <div class="review-list" id="review-list"></div>
      </div>
    `;

    document.getElementById("result-retry-btn").addEventListener("click", () => {
      if (this.lastOnRetry) this.lastOnRetry();
    });
    document.getElementById("result-home-btn").addEventListener("click", () => {
      if (this.lastOnBackHome) this.lastOnBackHome();
    });

    const openPdf = (filter) => {
      if (!this.hasAnswersLoaded()) {
        window.AppUtils.showToast("Server se answer key aa rahi hai, 1 second rukien...");
        return;
      }
      if (window.AppPdfExport) {
        window.AppPdfExport.openModal(filter);
      } else {
        window.AppUtils.showToast("PDF module load nahi hua, page refresh karein.");
      }
    };

    document.getElementById("result-pdf-btn").addEventListener("click", () => openPdf(this.currentFilter || "all"));
    document.getElementById("toolbar-pdf-btn").addEventListener("click", () => openPdf(this.currentFilter || "all"));

    container.querySelectorAll("[data-pdf-filter]").forEach((btn) => {
      btn.addEventListener("click", () => {
        if (btn.disabled) return;
        openPdf(btn.getAttribute("data-pdf-filter"));
      });
    });

    document.querySelectorAll("#review-filter-tabs .filter-tab").forEach((tab) => {
      tab.addEventListener("click", () => {
        document.querySelectorAll("#review-filter-tabs .filter-tab").forEach((t) => t.classList.remove("active"));
        tab.classList.add("active");
        this.currentFilter = tab.getAttribute("data-filter");
        this.renderReviewList();
      });
    });

    this.currentFilter = "all";
    this.renderReviewList();

    if (!skipLeaderboardInit && window.AppLeaderboard) {
      window.AppLeaderboard.initOnResultPage(stats, timeUsed);
    }
  },

  refreshAfterServerGrading(rankHtml) {
    this.render(this.lastOnRetry, this.lastOnBackHome, true);
    const mount = document.getElementById("result-leaderboard-mount");
    if (mount && rankHtml) {
      mount.innerHTML = rankHtml;
    }
  },

  renderReviewList() {
    const state = window.AppState;
    const cfg = window.APP_CONFIG;
    const esc = window.AppUtils.escapeHtml;
    const listEl = document.getElementById("review-list");
    if (!listEl) return;

    if (!this.hasAnswersLoaded()) {
      listEl.innerHTML = `<div class="card card-pad" style="text-align:center;color:var(--text-subtle);">🔐 Server aapke answers check kar raha hai... Official Result, Answers &amp; Explanations abhi load ho rahe hain.</div>`;
      return;
    }

    const lang = state.language;
    const letters = cfg.optionLetters;
    const items = [];

    state.testData.questions.forEach((q, idx) => {
      const chosen = state.answers[idx];
      const hasAns = chosen !== null && chosen !== undefined;
      const status = !hasAns ? "skipped" : chosen === q.answer ? "correct" : "wrong";

      if (this.currentFilter !== "all" && this.currentFilter !== status) return;

      const statusBadge =
        status === "correct"
          ? `<span class="badge badge-success">✔ Correct (+${cfg.scoring.correctMarks})</span>`
          : status === "wrong"
          ? `<span class="badge" style="background:var(--danger-bg);color:var(--danger)">✘ Wrong (-${cfg.scoring.negativeMarks.toFixed(2)})</span>`
          : `<span class="badge" style="background:var(--surface-alt);color:var(--text-subtle);border:1px solid var(--border)">— Skipped (0)</span>`;

      const yourText = hasAns
        ? `Your Answer: <strong>(${letters[chosen]})</strong> ${esc(lang === "hi" ? (q.optionsHindi?.[chosen] || q.options[chosen]) : q.options[chosen])}`
        : `Your Answer: <strong>Not Attempted</strong>`;

      const correctText = `Correct Answer: <strong style="color:var(--success)">(${letters[q.answer]})</strong> ${esc(lang === "hi" ? (q.optionsHindi?.[q.answer] || q.options[q.answer]) : q.options[q.answer])}`;

      items.push(`
        <article class="card review-card status-${status}">
          <div class="q-header" style="margin-bottom:10px;padding-bottom:10px;">
            <span class="q-number">Question ${idx + 1}</span>
            ${statusBadge}
          </div>
          ${window.AppRenderer.renderQuestionText(q, lang)}
          <div class="review-answer-row">
            <span>${yourText}</span>
            <span>•</span>
            <span>${correctText}</span>
          </div>
          ${window.AppRenderer.renderExplanation(q, lang, status === "correct" ? "is-correct" : status === "wrong" ? "is-wrong" : "", "Detailed Explanation / व्याख्या")}
        </article>
      `);
    });

    listEl.innerHTML =
      items.length > 0
        ? items.join("")
        : `<div class="card card-pad" style="text-align:center;color:var(--text-subtle);">No questions match this filter.</div>`;
  },
};
