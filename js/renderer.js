/**
 * ============================================
 * QUESTION & EXPLANATION RENDERER
 * Supports normal + table ({en, hi}) questions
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
      if (lang === "en") {
        cell = esc(enHeaders[i] || hiHeaders[i] || "");
      } else if (lang === "hi") {
        cell = esc(hiHeaders[i] || enHeaders[i] || "");
      } else {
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
        if (lang === "en") {
          cell = esc(enCols[i] || hiCols[i] || "");
        } else if (lang === "hi") {
          cell = esc(hiCols[i] || enCols[i] || "");
        } else {
          cell = esc(enCols[i] || "");
          if (hiCols[i]) cell += `<span class="sub-hi">${esc(hiCols[i])}</span>`;
        }
        tbody += `<td>${cell}</td>`;
      }
      tbody += "</tr>";
    });

    return `<div class="q-table-wrap"><table class="q-table"><thead>${thead}</thead><tbody>${tbody}</tbody></table></div>`;
  },

  renderQuestionText(q, lang) {
    const esc = window.AppUtils.escapeHtml;
    const enText = q.question || "";
    const hiText = q.questionHindi || "";

    // If table question, split intro and closing prompt nicely if blank line exists
    if (q.type === "table" && Array.isArray(q.tableRows)) {
      const enParts = enText.split(/\n\s*\n/);
      const hiParts = hiText.split(/\n\s*\n/);

      const introHtml = this._renderTextBlock(
        enParts[0] || "",
        hiParts[0] || "",
        lang
      );
      const tableHtml = this.renderTable(q, lang);
      const outroEn = enParts.slice(1).join("\n\n");
      const outroHi = hiParts.slice(1).join("\n\n");
      const outroHtml =
        outroEn || outroHi ? this._renderTextBlock(outroEn, outroHi, lang) : "";

      return `${introHtml}${tableHtml}${outroHtml}`;
    }

    return this._renderTextBlock(enText, hiText, lang);
  },

  _renderTextBlock(en, hi, lang) {
    const esc = window.AppUtils.escapeHtml;
    if (lang === "en") {
      return en ? `<div class="q-text-block">${esc(en)}</div>` : "";
    }
    if (lang === "hi") {
      return hi ? `<div class="q-text-block">${esc(hi)}</div>` : `<div class="q-text-block">${esc(en)}</div>`;
    }
    // Both
    let html = "";
    if (en) html += `<div class="q-text-block">${esc(en)}</div>`;
    if (hi) html += `<div class="q-text-block hindi">${esc(hi)}</div>`;
    return html;
  },

  renderExplanation(q, lang, statusClass = "", titleText = "Explanation / व्याख्या") {
    const esc = window.AppUtils.escapeHtml;
    const enExp = q.explanation || "";
    const hiExp = q.explanationHindi || "";

    let body = "";
    if (lang === "en") {
      body = `<div class="explanation-body">${esc(enExp || hiExp)}</div>`;
    } else if (lang === "hi") {
      body = `<div class="explanation-body">${esc(hiExp || enExp)}</div>`;
    } else {
      if (enExp) body += `<div class="explanation-body">${esc(enExp)}</div>`;
      if (hiExp) body += `<div class="explanation-body hindi">${esc(hiExp)}</div>`;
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

    const q = state.testData.questions[state.currentIndex];
    const total = state.testData.questions.length;
    const lang = state.language;
    const chosen = state.answers[state.currentIndex];
    const isAnswered = chosen !== null && chosen !== undefined;
    const isInstantRevealed = state.mode === "instant" && isAnswered;
    const isReviewed = state.reviewSet.has(state.currentIndex);

    // Update header/progress
    document.getElementById("q-number-label").textContent = `Question ${state.currentIndex + 1} of ${total}`;
    const progressPct = ((state.currentIndex + 1) / total) * 100;
    document.getElementById("progress-fill").style.width = `${progressPct}%`;

    const negLabel = cfg.scoring.negativeMarks.toFixed(2);
    document.getElementById("q-marks-label").innerHTML = `
      <span class="mark-pos">+${cfg.scoring.correctMarks}</span>
      <span class="mark-neg">-${negLabel}</span>
    `;

    // Question Body
    const bodyEl = document.getElementById("q-body");
    bodyEl.innerHTML = this.renderQuestionText(q, lang);

    // Options
    const optList = document.getElementById("options-list");
    const enOpts = q.options || [];
    const hiOpts = q.optionsHindi || [];
    const count = Math.max(enOpts.length, hiOpts.length);
    const lockOptions = isInstantRevealed && !cfg.features.allowChangeAnswerInInstantMode;

    optList.innerHTML = "";
    for (let i = 0; i < count; i++) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "option-btn";

      if (isInstantRevealed) {
        if (i === q.answer) btn.classList.add("correct");
        else if (i === chosen && chosen !== q.answer) btn.classList.add("wrong");
      } else if (chosen === i) {
        btn.classList.add("selected");
      }

      if (lockOptions) btn.disabled = true;

      let contentHtml = "";
      if (lang === "en") {
        contentHtml = esc(enOpts[i] || hiOpts[i] || "");
      } else if (lang === "hi") {
        contentHtml = esc(hiOpts[i] || enOpts[i] || "");
      } else {
        contentHtml = esc(enOpts[i] || "");
        if (hiOpts[i]) contentHtml += `<span class="sub-hi">${esc(hiOpts[i])}</span>`;
      }

      const letter = cfg.optionLetters[i] || String.fromCharCode(65 + i);
      btn.innerHTML = `<span class="opt-key">${letter}</span><span class="opt-content">${contentHtml}</span>`;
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
        : `❌ Incorrect! Correct Answer: Option (${correctLetter}) • -${negLabel} marks`;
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
    const prevBtn = document.getElementById("prev-btn");
    const nextBtn = document.getElementById("next-btn");
    const clearBtn = document.getElementById("clear-btn");
    const reviewBtn = document.getElementById("review-btn");

    prevBtn.disabled = state.currentIndex === 0;
    nextBtn.textContent = state.currentIndex === total - 1 ? "Review & Finish" : "Next →";
    clearBtn.disabled = !isAnswered || (state.mode === "instant" && !cfg.features.allowChangeAnswerInInstantMode);
    reviewBtn.textContent = isReviewed ? "★ Marked" : "☆ Mark Review";
  },
};
