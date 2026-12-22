/**
 * ============================================
 * QUESTION PALETTE & MOBILE DRAWER
 * ============================================
 */
window.AppPalette = {
  render(onJump) {
    const state = window.AppState;
    const grid = document.getElementById("palette-grid");
    const summaryEl = document.getElementById("palette-summary");
    const legendEl = document.getElementById("palette-legend");
    if (!grid || !state.testData) return;

    const total = state.testData.questions.length;
    let answeredCount = 0;
    let reviewCount = 0;
    let rightCount = 0;
    let wrongCount = 0;

    grid.innerHTML = "";
    state.testData.questions.forEach((q, idx) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "pal-btn";
      btn.textContent = idx + 1;

      const chosen = state.answers[idx];
      const hasAns = chosen !== null && chosen !== undefined;
      const isRev = state.reviewSet.has(idx);
      const isVis = state.visitedSet.has(idx);

      if (idx === state.currentIndex) btn.classList.add("current");

      if (state.mode === "instant" && hasAns) {
        if (chosen === q.answer) {
          btn.classList.add("instant-correct");
          rightCount++;
        } else {
          btn.classList.add("instant-wrong");
          wrongCount++;
        }
        answeredCount++;
      } else if (isRev) {
        btn.classList.add("review");
        reviewCount++;
        if (hasAns) answeredCount++;
      } else if (hasAns) {
        btn.classList.add("answered");
        answeredCount++;
      } else if (isVis) {
        btn.classList.add("visited");
      }

      btn.addEventListener("click", () => {
        onJump(idx);
        this.closeDrawer();
      });
      grid.appendChild(btn);
    });

    const unattempted = total - answeredCount;
    if (summaryEl) {
      summaryEl.textContent =
        state.mode === "instant"
          ? `✅ ${rightCount}  •  ❌ ${wrongCount}  •  ⏳ ${unattempted}`
          : `Answered: ${answeredCount}/${total}`;
    }

    if (legendEl) {
      if (state.mode === "instant") {
        legendEl.innerHTML = `
          <div class="legend-item"><span class="legend-dot" style="background:var(--success)"></span>Correct (${rightCount})</div>
          <div class="legend-item"><span class="legend-dot" style="background:var(--danger)"></span>Wrong (${wrongCount})</div>
          <div class="legend-item"><span class="legend-dot" style="background:var(--review)"></span>Review (${reviewCount})</div>
          <div class="legend-item"><span class="legend-dot" style="background:var(--surface-alt);border:1px solid var(--border-strong)"></span>Left (${unattempted})</div>
        `;
      } else {
        legendEl.innerHTML = `
          <div class="legend-item"><span class="legend-dot" style="background:var(--success)"></span>Answered (${answeredCount})</div>
          <div class="legend-item"><span class="legend-dot" style="background:var(--review)"></span>Review (${reviewCount})</div>
          <div class="legend-item"><span class="legend-dot" style="background:var(--danger-bg);border:1px solid var(--danger-border)"></span>Skipped</div>
          <div class="legend-item"><span class="legend-dot" style="background:var(--surface-alt);border:1px solid var(--border-strong)"></span>Not Visited</div>
        `;
      }
    }
  },

  openDrawer() {
    document.getElementById("sidebar-column")?.classList.add("open");
    document.getElementById("palette-backdrop")?.classList.add("open");
  },

  closeDrawer() {
    document.getElementById("sidebar-column")?.classList.remove("open");
    document.getElementById("palette-backdrop")?.classList.remove("open");
  },
};
