/**
 * ============================================
 * RESULT ANALYTICS & SOLUTION REVIEW MODULE
 * ============================================
 */
window.AppResult = {
  currentFilter: "all",

  render(onRetry, onBackHome) {
    const state = window.AppState;
    const utils = window.AppUtils;
    const cfg = window.APP_CONFIG;

    const stats = utils.calculateResult(state.testData.questions, state.answers);
    const timeUsed = Math.max(0, state.totalSeconds - state.remainingSeconds);

    const container = document.getElementById("result-view");
    container.innerHTML = `
      <div class="result-wrapper">
        <div class="result-hero">
          <div>
            <span class="hero-badge">${state.mode === "instant" ? "⚡ Hathohath Practice Complete" : "📝 Exam Result Summary"}</span>
            <h2>${utils.escapeHtml(state.testData.title)}</h2>
            <p>${utils.escapeHtml(state.testData.source || "UPSC Prelims")} • ${utils.escapeHtml(state.testData.subject || "General Studies")} • Time Taken: ${utils.formatTime(timeUsed)}</p>
            <div style="display:flex;flex-wrap:wrap;gap:10px;margin-top:18px;">
              <button class="btn btn-primary" id="result-retry-btn" style="background:#fff;color:#0f172a;">↺ Reattempt Test</button>
              <button class="btn btn-outline" id="result-home-btn" style="background:rgba(255,255,255,0.12);border-color:rgba(255,255,255,0.28);color:#fff;">⌂ All Tests</button>
            </div>
          </div>
          <div class="score-circle" style="--pct:${stats.percentage.toFixed(1)}%">
            <div class="score-circle-inner">
              <div class="score-value">${utils.formatScore(stats.totalScore)}</div>
              <div class="score-total">out of ${stats.maxMarks}</div>
            </div>
          </div>
        </div>

        <div class="stats-grid">
          <div class="stat-card">
            <div class="stat-label">Correct</div>
            <div class="stat-val pos">${stats.correct}</div>
            <div class="stat-sub">+${utils.formatScore(stats.positiveScore)} marks</div>
          </div>
          <div class="stat-card">
            <div class="stat-label">Wrong</div>
            <div class="stat-val neg">${stats.wrong}</div>
            <div class="stat-sub">-${utils.formatScore(stats.negativeDeducted)} negative</div>
          </div>
          <div class="stat-card">
            <div class="stat-label">Unattempted</div>
            <div class="stat-val neu">${stats.skipped}</div>
            <div class="stat-sub">0 marks</div>
          </div>
          <div class="stat-card">
            <div class="stat-label">Accuracy</div>
            <div class="stat-val pri">${stats.accuracy.toFixed(1)}%</div>
            <div class="stat-sub">${stats.attempted} / ${stats.totalQuestions} attempted</div>
          </div>
          <div class="stat-card">
            <div class="stat-label">Score %</div>
            <div class="stat-val pri">${stats.percentage.toFixed(1)}%</div>
            <div class="stat-sub">UPSC +${cfg.scoring.correctMarks} / -${cfg.scoring.negativeMarks.toFixed(2)}</div>
          </div>
        </div>

        <div class="review-toolbar">
          <div class="filter-tabs" id="review-filter-tabs">
            <button class="filter-tab active" data-filter="all">All (${stats.totalQuestions})</button>
            <button class="filter-tab" data-filter="correct">Correct (${stats.correct})</button>
            <button class="filter-tab" data-filter="wrong">Wrong (${stats.wrong})</button>
            <button class="filter-tab" data-filter="skipped">Skipped (${stats.skipped})</button>
          </div>
          <span class="badge badge-primary">Full Bilingual Explanations</span>
        </div>

        <div class="review-list" id="review-list"></div>
      </div>
    `;

    document.getElementById("result-retry-btn").addEventListener("click", onRetry);
    document.getElementById("result-home-btn").addEventListener("click", onBackHome);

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
  },

  renderReviewList() {
    const state = window.AppState;
    const cfg = window.APP_CONFIG;
    const esc = window.AppUtils.escapeHtml;
    const listEl = document.getElementById("review-list");
    if (!listEl) return;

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
