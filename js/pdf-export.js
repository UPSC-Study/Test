/**
 * ============================================
 * COLORFUL WEBSITE-STYLE PDF EXPORT MODULE
 * Generates a print-ready vector PDF preview
 * with perfect Hindi (Devanagari) shaping,
 * colorful website styling, clickable Telegram
 * link, and multiple filter/content modes.
 * ============================================
 */
window.AppPdfExport = {
  TELEGRAM_URL: "https://t.me/+65gnlpAsWaYxNTM1",
  TELEGRAM_TEXT: "Click here to join Telegram Channel",

  selectedFilter: "all",   // "all" | "wrong" | "skipped" | "correct"
  selectedMode: "full",    // "questions" | "answerkey" | "full"
  selectedLang: "both",    // "both" | "en" | "hi"

  getCounts() {
    const state = window.AppState;
    const stats = window.AppUtils.calculateResult(
      state.testData.questions,
      state.answers
    );
    return stats;
  },

  getFilteredQuestions(filterKey) {
    const state = window.AppState;
    const list = [];
    state.testData.questions.forEach((q, idx) => {
      const chosen = state.answers[idx];
      const hasAns = chosen !== null && chosen !== undefined;
      const status = !hasAns ? "skipped" : chosen === q.answer ? "correct" : "wrong";
      if (filterKey === "all" || filterKey === status) {
        list.push({ q, idx, chosen, hasAns, status });
      }
    });
    return list;
  },

  openModal(defaultFilter = "all") {
    const state = window.AppState;
    if (!state.testData || !state.testData.questions) return;

    const stats = this.getCounts();
    this.selectedFilter = defaultFilter || "all";
    this.selectedLang = state.language || "both";
    if (!this.selectedMode) this.selectedMode = "full";

    let modal = document.getElementById("pdf-export-modal");
    if (!modal) {
      modal = document.createElement("div");
      modal.id = "pdf-export-modal";
      modal.className = "modal-overlay pdf-modal-overlay";
      document.body.appendChild(modal);
    }

    const filterOptions = [
      { key: "all", label: "All Questions", hi: "सभी प्रश्न", count: stats.totalQuestions, cls: "pf-blue", icon: "📚" },
      { key: "wrong", label: "Wrong Only", hi: "गलत प्रश्न", count: stats.wrong, cls: "pf-red", icon: "❌" },
      { key: "skipped", label: "Skipped Only", hi: "छोड़े गए", count: stats.skipped, cls: "pf-amber", icon: "⏭️" },
      { key: "correct", label: "Right Only", hi: "सही प्रश्न", count: stats.correct, cls: "pf-green", icon: "✅" },
    ];

    const modeOptions = [
      {
        key: "questions",
        icon: "📝",
        title: "Only Questions",
        desc: "Practice sheet without answers or explanations (re-attempt ready).",
      },
      {
        key: "answerkey",
        icon: "🔑",
        title: "Questions + Answer Key",
        desc: "All selected questions with a compact Answer Key grid at the end.",
      },
      {
        key: "full",
        icon: "📖",
        title: "Q + Answer & Explanation",
        desc: "Complete colorful revision notes with right/wrong tags & explanations.",
      },
    ];

    modal.innerHTML = `
      <div class="modal-box pdf-modal-box" role="dialog" aria-modal="true" aria-labelledby="pdf-modal-title">
        <div class="pdf-modal-head">
          <div>
            <span class="pdf-head-badge">📥 Website-Style Colorful PDF</span>
            <h3 id="pdf-modal-title">Download Result PDF</h3>
          </div>
          <button type="button" class="icon-btn pdf-close-x" id="pdf-close-btn" aria-label="Close">✕</button>
        </div>

        <div class="pdf-modal-body">
          <div class="pdf-section-label">1. Kaunse Questions chahiye? (Filter)</div>
          <div class="pdf-filter-grid" id="pdf-filter-grid">
            ${filterOptions
              .map(
                (f) => `
              <button type="button" class="pdf-filter-pill ${f.cls} ${this.selectedFilter === f.key ? "active" : ""}" data-filter="${f.key}" ${f.count === 0 ? "disabled" : ""}>
                <span class="pf-top">${f.icon} <strong>${f.label}</strong></span>
                <span class="pf-sub">${f.hi} • <b>${f.count}</b></span>
              </button>
            `
              )
              .join("")}
          </div>

          <div class="pdf-section-label">2. PDF Mode chunein (Format)</div>
          <div class="pdf-mode-list" id="pdf-mode-list">
            ${modeOptions
              .map(
                (m) => `
              <button type="button" class="pdf-mode-card ${this.selectedMode === m.key ? "active" : ""}" data-mode="${m.key}">
                <span class="pm-ico">${m.icon}</span>
                <span class="pm-text">
                  <strong>${m.title}</strong>
                  <small>${m.desc}</small>
                </span>
                <span class="pm-check">✓</span>
              </button>
            `
              )
              .join("")}
          </div>

          <div class="pdf-section-label">3. Language / भाषा</div>
          <div class="pdf-lang-row" id="pdf-lang-row">
            <button type="button" class="pdf-lang-btn ${this.selectedLang === "both" ? "active" : ""}" data-lang="both">Both (EN + हिंदी)</button>
            <button type="button" class="pdf-lang-btn ${this.selectedLang === "en" ? "active" : ""}" data-lang="en">English Only</button>
            <button type="button" class="pdf-lang-btn ${this.selectedLang === "hi" ? "active" : ""}" data-lang="hi">हिंदी Only</button>
          </div>

          <div class="pdf-summary-bar" id="pdf-summary-bar"></div>

          <div class="pdf-tip-box">
            💡 <strong>Tip:</strong> Print window me <b>“Save as PDF”</b> select karein aur colors ke liye <b>Background graphics ON</b> rakhein. Hindi text aur Telegram link 100% sharp aur clickable milenge!
          </div>
        </div>

        <div class="pdf-modal-foot">
          <button type="button" class="btn btn-outline" id="pdf-cancel-btn">Cancel</button>
          <button type="button" class="btn-pdf-generate" id="pdf-generate-btn">📥 Download Colorful PDF</button>
        </div>
      </div>
    `;

    modal.classList.remove("hidden");

    const closeModal = () => modal.classList.add("hidden");
    modal.querySelector("#pdf-close-btn").addEventListener("click", closeModal);
    modal.querySelector("#pdf-cancel-btn").addEventListener("click", closeModal);
    modal.addEventListener("click", (e) => {
      if (e.target === modal) closeModal();
    });

    modal.querySelectorAll("#pdf-filter-grid .pdf-filter-pill").forEach((btn) => {
      btn.addEventListener("click", () => {
        if (btn.disabled) return;
        this.selectedFilter = btn.getAttribute("data-filter");
        modal.querySelectorAll("#pdf-filter-grid .pdf-filter-pill").forEach((b) => b.classList.remove("active"));
        btn.classList.add("active");
        this.updateSummary();
      });
    });

    modal.querySelectorAll("#pdf-mode-list .pdf-mode-card").forEach((btn) => {
      btn.addEventListener("click", () => {
        this.selectedMode = btn.getAttribute("data-mode");
        modal.querySelectorAll("#pdf-mode-list .pdf-mode-card").forEach((b) => b.classList.remove("active"));
        btn.classList.add("active");
        this.updateSummary();
      });
    });

    modal.querySelectorAll("#pdf-lang-row .pdf-lang-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        this.selectedLang = btn.getAttribute("data-lang");
        modal.querySelectorAll("#pdf-lang-row .pdf-lang-btn").forEach((b) => b.classList.remove("active"));
        btn.classList.add("active");
        this.updateSummary();
      });
    });

    modal.querySelector("#pdf-generate-btn").addEventListener("click", () => {
      const items = this.getFilteredQuestions(this.selectedFilter);
      if (items.length === 0) {
        window.AppUtils.showToast("Is filter me koi question nahi hai!");
        return;
      }
      this.generatePdf(this.selectedFilter, this.selectedMode, this.selectedLang);
      closeModal();
    });

    this.updateSummary();
  },

  updateSummary() {
    const bar = document.getElementById("pdf-summary-bar");
    const genBtn = document.getElementById("pdf-generate-btn");
    if (!bar) return;

    const count = this.getFilteredQuestions(this.selectedFilter).length;
    const filterNames = {
      all: "All Questions",
      wrong: "Wrong Questions",
      skipped: "Skipped Questions",
      correct: "Right Questions",
    };
    const modeNames = {
      questions: "Only Questions",
      answerkey: "Q + Answer Key",
      full: "Q + Answer & Explanation",
    };
    const langNames = {
      both: "EN + हिंदी",
      en: "English",
      hi: "हिंदी",
    };

    bar.innerHTML = `
      <span>✅ Ready: <strong>${count} ${filterNames[this.selectedFilter]}</strong></span>
      <span>•</span>
      <span>${modeNames[this.selectedMode]}</span>
      <span>•</span>
      <span>${langNames[this.selectedLang]}</span>
    `;

    if (genBtn) genBtn.disabled = count === 0;
  },

  formatStatementsHtml(text, isHindi) {
    const esc = window.AppUtils.escapeHtml;
    const lines = String(text || "")
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);

    if (lines.length === 0) return "";

    const bodyParts = [];
    const promptLines = [];

    lines.forEach((line, idx) => {
      const isLast = idx === lines.length - 1;
      const isQuestionPrompt =
        isLast &&
        lines.length > 1 &&
        (line.endsWith("?") ||
          /^how many/i.test(line) ||
          /^which of the/i.test(line) ||
          /^select the/i.test(line) ||
          /^उपर्युक्त/i.test(line) ||
          /^निम्नलिखित में से कौन/i.test(line));

      if (isQuestionPrompt) {
        promptLines.push(line);
        return;
      }

      const m = line.match(/^(\d+)\.\s+(.*)$/);
      if (m) {
        bodyParts.push(
          `<div class="p-stmt"><span class="p-stmt-num">${esc(m[1])}</span><span class="p-stmt-txt">${esc(m[2])}</span></div>`
        );
      } else {
        bodyParts.push(`<div class="p-lead ${isHindi ? "hi-txt" : ""}">${esc(line)}</div>`);
      }
    });

    const promptHtml = promptLines.length
      ? `<div class="p-ask"><span class="p-ask-ico">?</span><span>${promptLines.map((l) => esc(l)).join("<br>")}</span></div>`
      : "";

    return `<div class="p-qblock ${isHindi ? "hi-txt" : ""}">${bodyParts.join("")}${promptHtml}</div>`;
  },

  formatTableHtml(q, lang) {
    if (q.type !== "table" || !Array.isArray(q.tableRows) || q.tableRows.length === 0) {
      return "";
    }
    const esc = window.AppUtils.escapeHtml;
    const showEn = lang === "both" || lang === "en";
    const showHi = lang === "both" || lang === "hi";
    const headersEn = q.tableHeaders || [];
    const headersHi = q.tableHeadersHindi || headersEn;

    const headCells = headersEn
      .map((h, i) => {
        const parts = [];
        if (showEn) parts.push(`<div>${esc(h)}</div>`);
        if (showHi && headersHi[i] && (lang === "hi" || headersHi[i] !== h)) {
          parts.push(`<div class="hi-sub">${esc(headersHi[i])}</div>`);
        }
        return `<th>${parts.join("")}</th>`;
      })
      .join("");

    const rowsHtml = q.tableRows
      .map((row) => {
        const enCells = Array.isArray(row) ? row : row.en || [];
        const hiCells = Array.isArray(row) ? [] : row.hi || [];
        const colCount = Math.max(enCells.length, hiCells.length);
        const tds = [];
        for (let c = 0; c < colCount; c++) {
          const parts = [];
          if (showEn && enCells[c] !== undefined) parts.push(`<div>${esc(enCells[c])}</div>`);
          if (showHi && hiCells[c] !== undefined) {
            parts.push(`<div class="${lang === "both" ? "hi-sub" : "hi-txt"}">${esc(hiCells[c])}</div>`);
          }
          tds.push(`<td>${parts.join("")}</td>`);
        }
        return `<tr>${tds.join("")}</tr>`;
      })
      .join("");

    return `<div class="p-table-wrap"><table class="p-table"><thead><tr>${headCells}</tr></thead><tbody>${rowsHtml}</tbody></table></div>`;
  },

  formatExplanationLines(text) {
    const esc = window.AppUtils.escapeHtml;
    const lines = String(text || "").split(/\r?\n/);
    return lines
      .map((raw) => {
        const line = raw.trim();
        if (!line) return "";
        if (line.startsWith("✔") || line.startsWith("✅")) {
          const cls = /hence,|अतः|निष्कर्ष/i.test(line) ? "exp-conclude" : "exp-line exp-ok";
          return `<div class="${cls}">${esc(line)}</div>`;
        }
        if (line.startsWith("❌") || line.startsWith("✘")) {
          return `<div class="exp-line exp-bad">${esc(line)}</div>`;
        }
        if (/^(hence,|therefore,|अतः)/i.test(line)) {
          return `<div class="exp-conclude">${esc(line)}</div>`;
        }
        return `<div class="exp-line">${esc(line)}</div>`;
      })
      .join("");
  },

  buildDocumentHtml(filterKey, mode, lang) {
    const state = window.AppState;
    const cfg = window.APP_CONFIG;
    const esc = window.AppUtils.escapeHtml;
    const utils = window.AppUtils;

    const stats = this.getCounts();
    const items = this.getFilteredQuestions(filterKey);
    const timeUsed = Math.max(0, state.totalSeconds - state.remainingSeconds);
    const letters = cfg.optionLetters;
    const testTitle = state.testData.title || "UPSC Prelims Mock Test";
    const subject = state.testData.subject || "General Studies";
    const source = state.testData.source || "Operation Prelims 2027";
    const todayStr = new Date().toLocaleDateString("en-IN", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    });

    const filterLabels = {
      all: "All Questions / सभी प्रश्न",
      wrong: "Wrong Questions / गलत प्रश्न",
      skipped: "Skipped Questions / छोड़े गए प्रश्न",
      correct: "Right Questions / सही प्रश्न",
    };

    const modeLabels = {
      questions: "Only Questions (Practice Sheet)",
      answerkey: "Questions + Answer Key",
      full: "Full Solution (Q + Ans + Explanation)",
    };

    const showAnswersInCard = mode === "full";
    const showExplanation = mode === "full";
    const showAnswerKeyGrid = mode === "answerkey" || mode === "full";
    const showStatusBadges = mode !== "questions";
    const showScoreStats = mode !== "questions";

    const questionsHtml = items
      .map(({ q, idx, chosen, hasAns, status }) => {
        const cardAccent =
          mode === "questions" ? "accent-neutral" : `accent-${status}`;

        let statusBadge = "";
        if (showStatusBadges) {
          if (status === "correct") {
            statusBadge = `<span class="p-status st-ok">✔ Correct (+${cfg.scoring.correctMarks})</span>`;
          } else if (status === "wrong") {
            statusBadge = `<span class="p-status st-bad">✘ Wrong (−${cfg.scoring.negativeMarks.toFixed(2)})</span>`;
          } else {
            statusBadge = `<span class="p-status st-skip">— Skipped (0)</span>`;
          }
        }

        const qEn =
          (lang === "both" || lang === "en") && q.question
            ? this.formatStatementsHtml(q.question, false)
            : "";
        const qHi =
          (lang === "both" || lang === "hi") && q.questionHindi
            ? this.formatStatementsHtml(q.questionHindi, true)
            : "";

        const tableHtml = this.formatTableHtml(q, lang);

        const optionsHtml = q.options
          .map((optEn, oi) => {
            const optHi = q.optionsHindi?.[oi] || "";
            const isCorrectOpt = oi === q.answer;
            const isChosenOpt = hasAns && oi === chosen;

            let optCls = "p-opt";
            let tag = "";
            if (showAnswersInCard) {
              if (isCorrectOpt) {
                optCls += " opt-correct";
                tag = `<span class="opt-mark ok">✔</span>`;
              } else if (isChosenOpt && !isCorrectOpt) {
                optCls += " opt-wrong";
                tag = `<span class="opt-mark bad">✘</span>`;
              }
            }

            const enLine =
              lang === "both" || lang === "en"
                ? `<div class="opt-en">${esc(optEn)}</div>`
                : "";
            const hiLine =
              (lang === "both" || lang === "hi") && optHi
                ? `<div class="opt-hi">${esc(optHi)}</div>`
                : "";

            return `
              <div class="${optCls}">
                <span class="opt-letter">${letters[oi]}</span>
                <div class="opt-body">${enLine}${hiLine}</div>
                ${tag}
              </div>
            `;
          })
          .join("");

        let answerStripHtml = "";
        if (showAnswersInCard) {
          const yourLabel = hasAns ? `(${letters[chosen]})` : "Not Attempted";
          const corrLabel = `(${letters[q.answer]})`;
          const stripCls = status === "correct" ? "strip-ok" : status === "wrong" ? "strip-bad" : "strip-skip";
          answerStripHtml = `
            <div class="p-ans-strip ${stripCls}">
              <span>Your Answer: <strong>${yourLabel}</strong></span>
              <span>•</span>
              <span>Correct Answer: <strong>${corrLabel}</strong></span>
            </div>
          `;
        }

        let expHtml = "";
        if (showExplanation) {
          const enExp =
            (lang === "both" || lang === "en") && q.explanation
              ? `<div class="exp-block">${this.formatExplanationLines(q.explanation)}</div>`
              : "";
          const hiExp =
            (lang === "both" || lang === "hi") && q.explanationHindi
              ? `<div class="exp-block hi-txt ${enExp ? "exp-sep" : ""}">${this.formatExplanationLines(q.explanationHindi)}</div>`
              : "";
          if (enExp || hiExp) {
            expHtml = `
              <div class="p-exp-box ${status === "correct" ? "exp-box-ok" : status === "wrong" ? "exp-box-bad" : "exp-box-neu"}">
                <div class="p-exp-title">💡 Detailed Explanation / विस्तृत व्याख्या</div>
                ${enExp}
                ${hiExp}
              </div>
            `;
          }
        }

        return `
          <article class="p-card ${cardAccent}">
            <div class="p-card-head">
              <div class="p-qpill">Question ${idx + 1}</div>
              <div class="p-head-right">
                ${statusBadge}
                <span class="p-marks-tag"><b class="m-pos">+${cfg.scoring.correctMarks}</b> <b class="m-neg">−${cfg.scoring.negativeMarks.toFixed(2)}</b></span>
              </div>
            </div>
            ${qEn}
            ${tableHtml}
            ${qHi}
            <div class="p-opts-grid">${optionsHtml}</div>
            ${answerStripHtml}
            ${expHtml}
          </article>
        `;
      })
      .join("");

    const answerKeyHtml = showAnswerKeyGrid
      ? `
        <section class="p-key-section">
          <div class="p-key-head">
            <span>🔑 Answer Key / उत्तर कुंजी</span>
            <small>${items.length} Questions • ${esc(filterLabels[filterKey])}</small>
          </div>
          <div class="p-key-grid">
            ${items
              .map(({ q, idx, status }) => {
                const cls = showStatusBadges ? `k-${status}` : "k-neu";
                return `<div class="p-key-cell ${cls}"><span class="k-no">Q${idx + 1}</span><strong>${letters[q.answer]}</strong></div>`;
              })
              .join("")}
          </div>
        </section>
      `
      : "";

    const scoreCardsHtml = showScoreStats
      ? `
        <section class="p-stats-grid">
          <div class="ps-card ps-blue">
            <span>Total Score</span>
            <strong>${utils.formatScore(stats.totalScore)} / ${stats.maxMarks}</strong>
            <small>${stats.percentage.toFixed(1)}% Score</small>
          </div>
          <div class="ps-card ps-green">
            <span>Right / सही</span>
            <strong>${stats.correct}</strong>
            <small>+${utils.formatScore(stats.positiveScore)} marks</small>
          </div>
          <div class="ps-card ps-red">
            <span>Wrong / गलत</span>
            <strong>${stats.wrong}</strong>
            <small>−${utils.formatScore(stats.negativeDeducted)} negative</small>
          </div>
          <div class="ps-card ps-amber">
            <span>Skipped / छोड़े</span>
            <strong>${stats.skipped}</strong>
            <small>Accuracy: ${stats.accuracy.toFixed(1)}%</small>
          </div>
        </section>
      `
      : `
        <section class="p-practice-strip">
          <span>📋 Total: <strong>${items.length} Questions</strong></span>
          <span>•</span>
          <span>⏱ Time Limit: <strong>${Math.round(items.length * cfg.timer.minutesPerQuestion)} Min</strong></span>
          <span>•</span>
          <span>🎯 Marking: <strong>+${cfg.scoring.correctMarks} / −${cfg.scoring.negativeMarks.toFixed(2)}</strong></span>
        </section>
      `;

    const safeFileTitle = `${testTitle}_${filterKey}_${mode}`
      .replace(/[^\w\u0900-\u097F-]+/g, "_")
      .slice(0, 80);

    return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${esc(safeFileTitle)}</title>
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link href="https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@600;700&family=Noto+Sans+Devanagari:wght@400;500;600;700;800&family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap" rel="stylesheet" />
  <style>
    @page {
      size: A4 portrait;
      margin: 10mm 9mm 12mm 9mm;
    }

    *, *::before, *::after {
      box-sizing: border-box;
      -webkit-print-color-adjust: exact !important;
      print-color-adjust: exact !important;
      color-adjust: exact !important;
    }

    body {
      margin: 0;
      padding: 0;
      font-family: "Plus Jakarta Sans", "Noto Sans Devanagari", system-ui, sans-serif;
      color: #0f172a;
      background: linear-gradient(180deg, #eef2ff 0%, #f8fafc 40%, #f1f5f9 100%);
      line-height: 1.5;
      font-size: 12.5px;
    }

    .hi-txt {
      font-family: "Noto Sans Devanagari", "Plus Jakarta Sans", sans-serif;
    }

    /* Sticky Action Bar (hidden in PDF) */
    .no-print-bar {
      position: sticky;
      top: 0;
      z-index: 50;
      display: flex;
      align-items: center;
      justify-content: space-between;
      flex-wrap: wrap;
      gap: 10px;
      padding: 10px 18px;
      background: #0f172a;
      color: #fff;
      box-shadow: 0 4px 16px rgba(15, 23, 42, 0.25);
    }
    .np-left { display: flex; align-items: center; gap: 10px; font-weight: 700; font-size: 13px; }
    .np-actions { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
    .np-btn {
      border: none;
      border-radius: 999px;
      padding: 8px 16px;
      font-weight: 800;
      font-size: 12.5px;
      cursor: pointer;
      text-decoration: none;
      display: inline-flex;
      align-items: center;
      gap: 6px;
    }
    .np-print {
      background: linear-gradient(135deg, #2563eb, #7c3aed);
      color: #fff;
    }
    .np-tg {
      background: #0088cc;
      color: #fff;
    }
    .np-close {
      background: rgba(255,255,255,0.14);
      color: #fff;
    }

    .pdf-sheet {
      max-width: 820px;
      margin: 14px auto 28px;
      padding: 0 12px;
    }

    /* Hero Banner */
    .p-hero {
      background: linear-gradient(135deg, #0f172a 0%, #1d4ed8 58%, #6d28d9 100%);
      color: #ffffff;
      border-radius: 18px;
      padding: 18px 22px;
      margin-bottom: 12px;
      box-shadow: 0 10px 26px rgba(30, 58, 138, 0.22);
      position: relative;
      overflow: hidden;
    }
    .p-hero-top {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      flex-wrap: wrap;
      margin-bottom: 10px;
    }
    .p-brand {
      display: inline-flex;
      align-items: center;
      gap: 9px;
    }
    .p-brand-ico {
      width: 34px;
      height: 34px;
      border-radius: 10px;
      background: linear-gradient(135deg, #3b82f6, #8b5cf6);
      display: grid;
      place-items: center;
      font-weight: 800;
      font-size: 13px;
      color: #fff;
      box-shadow: 0 3px 10px rgba(0,0,0,0.22);
    }
    .p-brand-txt strong { display: block; font-size: 13.5px; line-height: 1.1; }
    .p-brand-txt span { font-size: 10.5px; opacity: 0.85; }

    .p-tg-top {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      background: #229ed9;
      color: #ffffff;
      text-decoration: none;
      font-weight: 800;
      font-size: 11px;
      padding: 6px 13px;
      border-radius: 999px;
      border: 1.5px solid rgba(255,255,255,0.45);
    }

    .p-pills {
      display: flex;
      flex-wrap: wrap;
      gap: 6px;
      margin-bottom: 8px;
    }
    .p-pill {
      display: inline-flex;
      align-items: center;
      padding: 3px 10px;
      border-radius: 999px;
      font-size: 10px;
      font-weight: 700;
    }
    .pill-light { background: rgba(255,255,255,0.18); color: #fff; border: 1px solid rgba(255,255,255,0.25); }
    .pill-gold { background: #fde047; color: #0f172a; }
    .pill-cyan { background: #cffafe; color: #0e7490; }

    .p-hero h1 {
      margin: 0 0 6px;
      font-size: 17px;
      font-weight: 800;
      line-height: 1.32;
      font-family: "Noto Sans Devanagari", "Plus Jakarta Sans", sans-serif;
    }
    .p-hero-meta {
      font-size: 10.5px;
      opacity: 0.9;
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
    }

    /* Pastel Score Cards */
    .p-stats-grid {
      display: grid;
      grid-template-columns: repeat(4, 1fr);
      gap: 9px;
      margin-bottom: 14px;
    }
    .ps-card {
      border-radius: 13px;
      padding: 10px 12px;
      border: 1.5px solid transparent;
    }
    .ps-card span { display: block; font-size: 9.5px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.04em; opacity: 0.8; }
    .ps-card strong { display: block; font-size: 16px; font-weight: 800; margin: 2px 0; }
    .ps-card small { font-size: 9.5px; font-weight: 600; opacity: 0.8; }
    .ps-blue { background: #dbeafe; border-color: #93c5fd; color: #1e3a8a; }
    .ps-green { background: #dcfce7; border-color: #86efac; color: #14532d; }
    .ps-red { background: #fee2e2; border-color: #fca5a5; color: #7f1d1d; }
    .ps-amber { background: #fef3c7; border-color: #fcd34d; color: #78350f; }

    .p-practice-strip {
      display: flex;
      justify-content: center;
      align-items: center;
      flex-wrap: wrap;
      gap: 10px;
      background: #e0e7ff;
      border: 1.5px solid #a5b4fc;
      color: #1e1b4b;
      border-radius: 12px;
      padding: 8px 14px;
      margin-bottom: 14px;
      font-size: 11px;
      font-weight: 700;
    }

    /* Question Cards */
    .p-card {
      background: #ffffff;
      border: 1px solid #cbd5e1;
      border-radius: 14px;
      padding: 13px 15px;
      margin-bottom: 12px;
      box-shadow: 0 2px 8px rgba(15, 23, 42, 0.05);
      break-inside: avoid;
      page-break-inside: avoid;
    }
    .p-card.accent-correct { border-left: 5px solid #16a34a; }
    .p-card.accent-wrong { border-left: 5px solid #dc2626; }
    .p-card.accent-skipped { border-left: 5px solid #d97706; }
    .p-card.accent-neutral { border-left: 5px solid #4f46e5; }

    .p-card-head {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      padding-bottom: 8px;
      margin-bottom: 9px;
      border-bottom: 1px dashed #cbd5e1;
    }
    .p-qpill {
      background: linear-gradient(135deg, #4f46e5, #7c3aed);
      color: #fff;
      font-size: 10.5px;
      font-weight: 800;
      padding: 3px 11px;
      border-radius: 999px;
    }
    .p-head-right { display: flex; align-items: center; gap: 6px; flex-wrap: wrap; }
    .p-status {
      font-size: 10px;
      font-weight: 800;
      padding: 2.5px 9px;
      border-radius: 999px;
    }
    .st-ok { background: #dcfce7; color: #15803d; border: 1px solid #86efac; }
    .st-bad { background: #fee2e2; color: #b91c1c; border: 1px solid #fca5a5; }
    .st-skip { background: #fef3c7; color: #b45309; border: 1px solid #fcd34d; }

    .p-marks-tag {
      font-family: "JetBrains Mono", monospace;
      font-size: 9.5px;
      font-weight: 700;
      display: inline-flex;
      gap: 4px;
    }
    .m-pos { background: #ecfdf5; color: #047857; padding: 2px 6px; border-radius: 999px; }
    .m-neg { background: #fef2f2; color: #b91c1c; padding: 2px 6px; border-radius: 999px; }

    /* Statements & Lead */
    .p-qblock { margin-bottom: 8px; font-size: 11.4px; }
    .p-lead { font-weight: 700; color: #0f172a; margin-bottom: 5px; }
    .p-stmt {
      display: flex;
      align-items: flex-start;
      gap: 7px;
      margin: 4px 0;
      line-height: 1.44;
    }
    .p-stmt-num {
      flex-shrink: 0;
      width: 18px;
      height: 18px;
      border-radius: 50%;
      background: #e0e7ff;
      color: #3730a3;
      border: 1px solid #a5b4fc;
      font-size: 9.5px;
      font-weight: 800;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      margin-top: 1px;
    }
    .p-ask {
      display: flex;
      align-items: center;
      gap: 7px;
      background: #ede9fe;
      border: 1px solid #c4b5fd;
      color: #2e1065;
      font-weight: 700;
      border-radius: 9px;
      padding: 5px 10px;
      margin-top: 6px;
      font-size: 11px;
    }
    .p-ask-ico {
      flex-shrink: 0;
      width: 17px;
      height: 17px;
      border-radius: 50%;
      background: #6d28d9;
      color: #fff;
      font-size: 10px;
      font-weight: 800;
      display: inline-flex;
      align-items: center;
      justify-content: center;
    }

    /* Tables */
    .p-table-wrap { margin: 7px 0 9px; overflow: hidden; border-radius: 10px; border: 1px solid #a5b4fc; }
    .p-table { width: 100%; border-collapse: collapse; font-size: 10.6px; }
    .p-table th {
      background: linear-gradient(135deg, #1e40af, #4f46e5);
      color: #fff;
      padding: 6px 9px;
      text-align: left;
      font-weight: 700;
    }
    .p-table td { padding: 6px 9px; border-top: 1px solid #e2e8f0; vertical-align: top; }
    .p-table tr:nth-child(even) td { background: #f8fafc; }
    .hi-sub { font-family: "Noto Sans Devanagari", sans-serif; color: #475569; font-size: 10px; margin-top: 2px; }

    /* Options Grid */
    .p-opts-grid {
      display: grid;
      grid-template-columns: repeat(2, 1fr);
      gap: 7px;
      margin-top: 8px;
    }
    .p-opt {
      display: flex;
      align-items: flex-start;
      gap: 8px;
      border: 1.3px solid #cbd5e1;
      border-radius: 10px;
      padding: 6.5px 9px;
      background: #f8fafc;
      font-size: 10.6px;
    }
    .p-opt.opt-correct { background: #dcfce7; border-color: #16a34a; }
    .p-opt.opt-wrong { background: #fee2e2; border-color: #dc2626; }
    .opt-letter {
      flex-shrink: 0;
      width: 20px;
      height: 20px;
      border-radius: 50%;
      background: #e2e8f0;
      color: #0f172a;
      font-size: 10px;
      font-weight: 800;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      margin-top: 1px;
    }
    .opt-correct .opt-letter { background: #16a34a; color: #fff; }
    .opt-wrong .opt-letter { background: #dc2626; color: #fff; }
    .opt-body { flex: 1; min-width: 0; line-height: 1.35; }
    .opt-en { font-weight: 700; color: #0f172a; }
    .opt-hi { font-family: "Noto Sans Devanagari", sans-serif; font-size: 10px; color: #334155; margin-top: 1px; }
    .opt-mark { font-weight: 800; font-size: 12px; }
    .opt-mark.ok { color: #15803d; }
    .opt-mark.bad { color: #b91c1c; }

    /* Answer Strip */
    .p-ans-strip {
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
      margin-top: 8px;
      padding: 5px 10px;
      border-radius: 8px;
      font-size: 10.5px;
      font-weight: 700;
    }
    .strip-ok { background: #ecfdf5; color: #166534; }
    .strip-bad { background: #fef2f2; color: #991b1b; }
    .strip-skip { background: #fffbeb; color: #92400e; }

    /* Explanation Box */
    .p-exp-box {
      margin-top: 8px;
      border-radius: 10px;
      padding: 9px 11px;
      font-size: 10.4px;
      line-height: 1.46;
      border: 1.2px solid #cbd5e1;
      background: #f8fafc;
    }
    .exp-box-ok { background: #f0fdf4; border-color: #86efac; }
    .exp-box-bad { background: #fff1f2; border-color: #fda4af; }
    .exp-box-neu { background: #eef2ff; border-color: #a5b4fc; }
    .p-exp-title { font-weight: 800; font-size: 10.6px; color: #1e3a8a; margin-bottom: 5px; }
    .exp-sep { margin-top: 7px; padding-top: 7px; border-top: 1px dashed #94a3b8; }
    .exp-line { margin: 2px 0; }
    .exp-ok { color: #14532d; }
    .exp-bad { color: #7f1d1d; }
    .exp-conclude {
      margin-top: 5px;
      padding: 4px 8px;
      border-radius: 6px;
      background: #dcfce7;
      color: #14532d;
      font-weight: 700;
    }

    /* Answer Key Grid */
    .p-key-section {
      background: #ffffff;
      border: 1.5px solid #a5b4fc;
      border-radius: 14px;
      padding: 13px 15px;
      margin: 14px 0;
      break-inside: avoid;
      page-break-inside: avoid;
    }
    .p-key-head {
      display: flex;
      justify-content: space-between;
      align-items: center;
      flex-wrap: wrap;
      gap: 6px;
      margin-bottom: 10px;
      font-weight: 800;
      color: #1e3a8a;
      font-size: 13px;
    }
    .p-key-head small { font-size: 10.5px; color: #475569; font-weight: 600; }
    .p-key-grid {
      display: grid;
      grid-template-columns: repeat(8, 1fr);
      gap: 6px;
    }
    .p-key-cell {
      border-radius: 8px;
      padding: 5px 4px;
      text-align: center;
      border: 1px solid #cbd5e1;
      font-size: 10.5px;
      background: #f8fafc;
    }
    .p-key-cell .k-no { display: block; font-size: 8.5px; color: #475569; font-weight: 700; }
    .p-key-cell strong { font-size: 12px; font-weight: 800; }
    .k-correct { background: #dcfce7; border-color: #86efac; color: #166534; }
    .k-wrong { background: #fee2e2; border-color: #fca5a5; color: #991b1b; }
    .k-skipped { background: #fef3c7; border-color: #fcd34d; color: #92400e; }
    .k-neu { background: #eef2ff; border-color: #a5b4fc; color: #312e81; }

    /* Footer with Telegram CTA */
    .p-footer {
      background: linear-gradient(135deg, #0f172a 0%, #1e3a8a 100%);
      color: #ffffff;
      border-radius: 16px;
      padding: 15px 20px;
      margin-top: 16px;
      text-align: center;
      break-inside: avoid;
      page-break-inside: avoid;
    }
    .p-footer-quote {
      font-family: "Noto Sans Devanagari", sans-serif;
      font-size: 11.5px;
      font-weight: 700;
      color: #fde047;
      margin-bottom: 10px;
    }
    .p-tg-footer {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 8px;
      background: linear-gradient(135deg, #0088cc, #229ed9);
      color: #ffffff;
      text-decoration: none;
      font-weight: 800;
      font-size: 12.5px;
      padding: 9px 22px;
      border-radius: 999px;
      box-shadow: 0 4px 14px rgba(0, 136, 204, 0.35);
      border: 1.5px solid rgba(255,255,255,0.45);
    }
    .p-tg-url {
      display: block;
      margin-top: 6px;
      font-size: 9.5px;
      color: #bae6fd;
      text-decoration: none;
    }

    @media print {
      .no-print-bar { display: none !important; }
      body { background: #ffffff !important; }
      .pdf-sheet { max-width: 100%; margin: 0; padding: 0; }
      .p-card { box-shadow: none !important; }
    }

    @media (max-width: 600px) {
      .p-stats-grid { grid-template-columns: repeat(2, 1fr); }
      .p-opts-grid { grid-template-columns: 1fr; }
      .p-key-grid { grid-template-columns: repeat(5, 1fr); }
    }
  </style>
</head>
<body>
  <div class="no-print-bar">
    <div class="np-left">
      <span>📄 PDF Preview Ready (${items.length} Qs)</span>
    </div>
    <div class="np-actions">
      <a class="np-btn np-tg" href="${this.TELEGRAM_URL}" target="_blank" rel="noopener">✈️ ${this.TELEGRAM_TEXT}</a>
      <button type="button" class="np-btn np-print" onclick="window.print()">🖨️ Save as PDF / Print</button>
      <button type="button" class="np-btn np-close" onclick="window.close()">✕ Close</button>
    </div>
  </div>

  <div class="pdf-sheet">
    <header class="p-hero">
      <div class="p-hero-top">
        <div class="p-brand">
          <div class="p-brand-ico">UP</div>
          <div class="p-brand-txt">
            <strong>UPSC Prelims Test Series</strong>
            <span>${esc(source)} • Bilingual Practice</span>
          </div>
        </div>
        <a class="p-tg-top" href="${this.TELEGRAM_URL}" target="_blank" rel="noopener">✈️ ${this.TELEGRAM_TEXT}</a>
      </div>
      <div class="p-pills">
        <span class="p-pill pill-light">🌐 ${esc(subject)}</span>
        <span class="p-pill pill-gold">📂 ${esc(filterLabels[filterKey])}</span>
        <span class="p-pill pill-cyan">📄 ${esc(modeLabels[mode])}</span>
      </div>
      <h1>${esc(testTitle)}</h1>
      <div class="p-hero-meta">
        <span>📅 ${todayStr}</span>
        <span>•</span>
        <span>📊 Included: ${items.length} Questions</span>
        ${showScoreStats ? `<span>•</span><span>⏱ Time Taken: ${utils.formatTime(timeUsed)}</span>` : ""}
      </div>
    </header>

    ${scoreCardsHtml}
    ${questionsHtml}
    ${answerKeyHtml}

    <footer class="p-footer">
      <div class="p-footer-quote">“नियमित अभ्यास, सटीक विश्लेषण और सही रणनीति ही सफलता की कुंजी है।”</div>
      <a class="p-tg-footer" href="${this.TELEGRAM_URL}" target="_blank" rel="noopener">✈️ ${this.TELEGRAM_TEXT}</a>
      <a class="p-tg-url" href="${this.TELEGRAM_URL}" target="_blank" rel="noopener">${this.TELEGRAM_URL}</a>
    </footer>
  </div>

  <script>
    window.addEventListener("load", function() {
      var trigger = function() {
        setTimeout(function() {
          try { window.print(); } catch (e) {}
        }, 350);
      };
      if (document.fonts && document.fonts.ready) {
        document.fonts.ready.then(trigger);
      } else {
        trigger();
      }
    });
  </script>
</body>
</html>`;
  },

  generatePdf(filterKey, mode, lang) {
    const html = this.buildDocumentHtml(filterKey, mode, lang);
    const win = window.open("", "_blank");
    if (win && win.document) {
      win.document.open();
      win.document.write(html);
      win.document.close();
      window.AppUtils.showToast("PDF preview khul gaya! 'Save as PDF' chunein.");
      return;
    }

    // Fallback if popup blocker prevents window.open
    const blob = new Blob([html], { type: "text/html;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `UPSC_${filterKey}_${mode}.html`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
    window.AppUtils.showToast("Popup blocked tha — file download ho gayi, open karke Print → Save as PDF karein.");
  },
};
