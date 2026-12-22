/**
 * ============================================
 * ATTRACTIVE QUESTION & EXPLANATION RENDERER
 * Supports Q. badges, circled statements, lavender
 * prompt strip, smart 4-col/2-col options & table
 * ============================================
 */
window.AppRenderer = {
  renderTable(q, lang) {
    if (q.type !== "table" || !Array.isArray(q.tableRows)) return "";
    const esc = window.AppUtils.escapeHtml;

    const enHeaders = q.tableHeaders || [];
    const hiHeaders = q.tableHeadersHindi || [];
    const colCount = Math.max(enHeaders.length, hiHeaders.length);

    let thead = "<tr>";
    for (let i = 0; i < colCount; i++) {
      let cell = "";
      if (lang === "en") cell = esc(enHeaders[i] || hiHeaders[i] || "");
      else if (lang === "hi") cell = esc(hiHeaders[i] || enHeaders[i] || "");
      else {
        cell = `${esc(enHeaders[i] || "")}`;
        if (hiHeaders[i]) cell += `<span class="sub-hi">${esc(hiHeaders[i])}</span>`;
      }
      thead += `<th>${cell}</th>`;
    }
    thead += "</tr>";

    let tbody = "";
    q.tableRows.forEach((row) => {
      const enCols = row.en || [];
      const hiCols = row.hi || [];
      const len = Math.max(enCols.length, hiCols.length);
      tbody += "<tr>";
      for (let i = 0; i < len; i++) {
        let cell = "";
        if (lang === "en") cell = esc(enCols[i] || hiCols[i] || "");
        else if (lang === "hi") cell = esc(hiCols[i] || enCols[i] || "");
        else {
          cell = esc(enCols[i] || "");
          if (hiCols[i]) cell += `<span class="sub-hi">${esc(hiCols[i])}</span>`;
        }
        tbody += `<td>${cell}</td>`;
      }
      tbody += "</tr>";
    });

    return `<div class="q-table-wrap"><table class="q-table"><thead>${thead}</thead><tbody>${tbody}</tbody></table></div>`;
  },

  /**
   * Formats a raw question text into intro, numbered statements / Statement-I rows,
   * and a highlighted lavender prompt pill at the bottom.
   */
  _formatStructuredText(rawText) {
    const esc = window.AppUtils.escapeHtml;
    const lines = String(rawText || "")
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);

    if (lines.length === 0) return "";

    let intro = [];
    let stmts = [];
    let promptLine = "";

    lines.forEach((line, idx) => {
      const isLast = idx === lines.length - 1;
      const isPrompt =
        isLast &&
        lines.length > 1 &&
        (line.endsWith("?") ||
          /^(how many|which one|which of the)/i.test(line) ||
          /उपर्युक्त|निम्नलिखित में से/.test(line));

      if (isPrompt) {
        promptLine = line;
        return;
      }

      const numMatch = line.match(/^(\d+)\.\s*(.+)$/);
      const stmtMatch = line.match(/^((?:Statement|कथन)-[IVX]+:)\s*(.+)$/i);

      if (numMatch) {
        stmts.push({ type: "num", label: numMatch[1], text: numMatch[2] });
      } else if (stmtMatch) {
        stmts.push({ type: "label", label: stmtMatch[1], text: stmtMatch[2] });
      } else if (stmts.length === 0) {
        intro.push(line);
      } else {
        // Continuation line
        stmts.push({ type: "plain", text: line });
      }
    });

    let html = "";
    if (intro.length > 0) {
      html += `<div class="q-intro-line">${intro.map(esc).join("<br>")}</div>`;
    }
    if (stmts.length > 0) {
      html += `<div class="q-stmt-list">`;
      stmts.forEach((s) => {
        if (s.type === "num") {
          html += `<div class="q-stmt-row"><span class="q-stmt-num">${esc(s.label)}</span><span>${esc(s.text)}</span></div>`;
        } else if (s.type === "label") {
          html += `<div class="q-stmt-row"><span><strong class="q-stmt-label">${esc(s.label)}</strong> ${esc(s.text)}</span></div>`;
        } else {
          html += `<div class="q-stmt-row"><span>${esc(s.text)}</span></div>`;
        }
      });
      html += `</div>`;
    }
    if (promptLine) {
      html += `<div class="q-prompt-pill"><span class="q-prompt-ico">?</span><span>${esc(promptLine)}</span></div>`;
    }
    return html;
  },

  renderQuestionText(q, lang) {
    // Table questions: intro + table + closing prompt pill
    if (q.type === "table" && Array.isArray(q.tableRows)) {
      const enParts = (q.question || "").split(/\n\s*\n/);
      const hiParts = (q.questionHindi || "").split(/\n\s*\n/);

      let html = "";
      if (lang === "en" || lang === "both") {
        html += `<div class="q-lang-section"><span class="q-badge-dot">Q.</span><div>${this._formatStructuredText(enParts[0] || "")}</div></div>`;
      }
      if (lang === "hi") {
        html += `<div class="q-lang-section"><span class="q-badge-dot hi">Q.</span><div>${this._formatStructuredText(hiParts[0] || enParts[0] || "")}</div></div>`;
      } else if (lang === "both" && hiParts[0]) {
        html += `<div class="q-lang-section hindi-sec"><span class="q-badge-dot hi">Q.</span><div>${this._formatStructuredText(hiParts[0])}</div></div>`;
      }

      html += this.renderTable(q, lang);

      const outroEn = enParts.slice(1).join("\n\n").trim();
      const outroHi = hiParts.slice(1).join("\n\n").trim();
      if (lang === "en" && outroEn) {
        html += `<div class="q-prompt-pill"><span class="q-prompt-ico">?</span><span>${window.AppUtils.escapeHtml(outroEn)}</span></div>`;
      } else if (lang === "hi" && (outroHi || outroEn)) {
        html += `<div class="q-prompt-pill"><span class="q-prompt-ico">?</span><span>${window.AppUtils.escapeHtml(outroHi || outroEn)}</span></div>`;
      } else if (lang === "both" && (outroEn || outroHi)) {
        const combined = outroEn && outroHi ? `${outroEn} / ${outroHi}` : outroEn || outroHi;
        html += `<div class="q-prompt-pill"><span class="q-prompt-ico">?</span><span>${window.AppUtils.escapeHtml(combined)}</span></div>`;
      }
      return html;
    }

    // Normal & Statement-I/II questions
    let html = "";
    if (lang === "en") {
      html += `<div class="q-lang-section"><span class="q-badge-dot">Q.</span><div>${this._formatStructuredText(q.question || q.questionHindi)}</div></div>`;
    } else if (lang === "hi") {
      html += `<div class="q-lang-section"><span class="q-badge-dot hi">Q.</span><div>${this._formatStructuredText(q.questionHindi || q.question)}</div></div>`;
    } else {
      if (q.question) {
        html += `<div class="q-lang-section"><span class="q-badge-dot">Q.</span><div>${this._formatStructuredText(q.question)}</div></div>`;
      }
      if (q.questionHindi) {
        html += `<div class="q-lang-section hindi-sec"><span class="q-badge-dot hi">Q.</span><div>${this._formatStructuredText(q.questionHindi)}</div></div>`;
      }
    }
    return html;
  },

  _formatExplanationBlock(text) {
    const esc = window.AppUtils.escapeHtml;
    const lines = String(text || "").split(/\r?\n/);
    let mainLines = [];
    let conclusion = "";

    lines.forEach((line) => {
      const t = line.trim();
      if (/^(hence,|अतः\s)/i.test(t)) {
        conclusion = t;
      } else {
        mainLines.push(line);
      }
    });

    let html = `<div class="explanation-body">${esc(mainLines.join("\n").trim())}</div>`;
    if (conclusion) {
      html += `<div class="exp-conclusion"><span>✔</span><span>${esc(conclusion)}</span></div>`;
    }
    return html;
  },

  renderExplanation(q, lang, statusClass = "", titleText = "Explanation / व्याख्या") {
    const enExp = q.explanation || "";
    const hiExp = q.explanationHindi || "";

    let body = "";
    if (lang === "en") {
      body = this._formatExplanationBlock(enExp || hiExp);
    } else if (lang === "hi") {
      body = this._formatExplanationBlock(hiExp || enExp);
    } else {
      if (enExp) body += this._formatExplanationBlock(enExp);
      if (hiExp) body += `<div class="explanation-body hindi">${window.AppUtils.escapeHtml(hiExp)}</div>`;
    }

    return `
      <div class="explanation-box ${statusClass}">
        <div class="explanation-title">${titleText}</div>
        ${body}
      </div>
    `;
  },

  renderActiveQuestion(onSelectOption) {
    const state = window.AppState;
    const cfg = window.APP_CONFIG;
    const esc = window.AppUtils.escapeHtml;

    // Apply soft lavender gradient canvas while in active quiz
    document.body.classList.add("runner-active");

    const q = state.testData.questions[state.currentIndex];
    const total = state.testData.questions.length;
    const lang = state.language;
    const chosen = state.answers[state.currentIndex];
    const isAnswered = chosen !== null && chosen !== undefined;
    const isInstantRevealed = state.mode === "instant" && isAnswered;
    const isReviewed = state.reviewSet.has(state.currentIndex);

    // Header pills
    const numEl = document.getElementById("q-number-label");
    numEl.textContent = `Question ${state.currentIndex + 1} of ${total}`;
    numEl.className = "q-number-pill";

    const modeBadge = document.getElementById("runner-mode-badge");
    if (modeBadge) {
      modeBadge.className = state.mode === "instant" ? "mode-pill-runner" : "mode-pill-runner exam";
      modeBadge.textContent = state.mode === "instant" ? "⚡ हाथोहाथ Mode" : "📝 Exam Mode";
    }

    const progressPct = ((state.currentIndex + 1) / total) * 100;
    document.getElementById("progress-fill").style.width = `${progressPct}%`;

    const negLabel = cfg.scoring.negativeMarks.toFixed(2);
    document.getElementById("q-marks-label").innerHTML = `
      <span class="mark-pos">+${cfg.scoring.correctMarks}</span>
      <span class="mark-neg">−${negLabel}</span>
    `;

    // Question Body
    document.getElementById("q-body").innerHTML = this.renderQuestionText(q, lang);

    // Smart Option Grid: 4 columns if all options are short (e.g. "Only one"), else 2 columns
    const optList = document.getElementById("options-list");
    const enOpts = q.options || [];
    const hiOpts = q.optionsHindi || [];
    const count = Math.max(enOpts.length, hiOpts.length);
    const maxLen = Math.max(...enOpts.map((o) => String(o).length), 0);
    optList.className = maxLen <= 22 && count === 4 ? "options-list grid-4" : "options-list grid-2";

    const lockOptions = isInstantRevealed && !cfg.features.allowChangeAnswerInInstantMode;
    optList.innerHTML = "";

    for (let i = 0; i < count; i++) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "option-btn";

      let statusIcon = "";
      if (isInstantRevealed) {
        if (i === q.answer) {
          btn.classList.add("correct");
          statusIcon = `<span class="opt-status-icon ok">✓</span>`;
        } else if (i === chosen && chosen !== q.answer) {
          btn.classList.add("wrong");
          statusIcon = `<span class="opt-status-icon err">✕</span>`;
        }
      } else if (chosen === i) {
        btn.classList.add("selected");
      }

      if (lockOptions) btn.disabled = true;

      let contentHtml = "";
      if (lang === "en") contentHtml = esc(enOpts[i] || hiOpts[i] || "");
      else if (lang === "hi") contentHtml = esc(hiOpts[i] || enOpts[i] || "");
      else {
        contentHtml = esc(enOpts[i] || "");
        if (hiOpts[i]) contentHtml += `<span class="sub-hi">${esc(hiOpts[i])}</span>`;
      }

      const letter = cfg.optionLetters[i] || String.fromCharCode(65 + i);
      btn.innerHTML = `<span class="opt-key">${letter}</span><span class="opt-content">${contentHtml}</span>${statusIcon}`;
      btn.addEventListener("click", () => onSelectOption(i));
      optList.appendChild(btn);
    }

    // Instant Mode Explanation
    const expContainer = document.getElementById("instant-explanation");
    if (isInstantRevealed) {
      const isRight = chosen === q.answer;
      const correctLetter = cfg.optionLetters[q.answer] || "";
      const title = isRight
        ? `✅ Correct! Option (${correctLetter}) • +${cfg.scoring.correctMarks} marks`
        : `❌ Incorrect! Correct Answer: Option (${correctLetter}) • −${negLabel} marks`;
      expContainer.innerHTML = this.renderExplanation(
        q,
        lang,
        isRight ? "is-correct" : "is-wrong",
        title
      );
      expContainer.classList.remove("hidden");
    } else {
      expContainer.innerHTML = "";
      expContainer.classList.add("hidden");
    }

    // Footer buttons state
    document.getElementById("prev-btn").disabled = state.currentIndex === 0;
    document.getElementById("next-btn").textContent = state.currentIndex === total - 1 ? "Review & Finish" : "Next →";
    document.getElementById("clear-btn").disabled = !isAnswered || (state.mode === "instant" && !cfg.features.allowChangeAnswerInInstantMode);
    document.getElementById("review-btn").textContent = isReviewed ? "★ Marked" : "☆ Mark Review";
  },
};
