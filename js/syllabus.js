/* =====================================================================
   UPSC CSE Syllabus Explorer — v18 Common Engine (js/syllabus.js)
   • Loads modular JSON files from data/syllabus/
   • Syncs theme with existing site ([data-theme="dark" | "light"])
   • Per-student localStorage persistence (upsc_syllabus_done_v1:<id>)
   • Bilingual switching: Both (default), EN, हिंदी
   • Multi-level checkboxes (Paper -> Subject -> Topic) + indeterminate
   • Instant live search, Expand/Collapse All, Mark All Completed, Reset
   ===================================================================== */

(function () {
  "use strict";

  const DATA_BASE = "data/syllabus/";
  const RING_CIRC = 2 * Math.PI * 23; // r = 23

  const state = {
    lang: localStorage.getItem("upsc_syllabus_lang_v1") || "both",
    activeStage: "prelims", // 'prelims' | 'mains' | 'interview'
    search: "",
    openSubjects: new Set(["pre-gs-his", "pre-csat-comp"]),
    done: new Set(),
    stages: {
      prelims: null,
      mains: null,
      interview: null,
    },
    optionalsList: null,
    loadedOptional: null,
    optionalCache: {},
  };

  /* ---------- UI Copy ---------- */
  const I18N = {
    heroBadge: { en: "🎯 Operation Prelims 2027", hi: "🎯 ऑपरेशन प्रीलिम्स 2027" },
    heroDesc: {
      en: "Track Prelims, Mains, Optional and Interview syllabus subject-wise, unit-wise and topic-wise with bilingual English / हिंदी support.",
      hi: "UPSC के आधिकारिक पाठ्यक्रम को Prelims, Mains, Optional और Interview के अनुसार विषयवार, उप-विषयवार और टॉपिकवार पढ़ें और ट्रैक करें।",
    },
    overallTitle: { en: "Syllabus Completion", hi: "कुल पाठ्यक्रम प्रगति" },
    searchPh: { en: "Search topic (e.g. Polity, CSAT)...", hi: "टॉपिक खोजें (जैसे Polity, CSAT)..." },
    expandAll: { en: "Expand All", hi: "सभी खोलें" },
    collapseAll: { en: "Collapse All", hi: "सभी बंद करें" },
    resetBtn: { en: "Reset", hi: "रीसेट" },
    overviewHeading: { en: "UPSC CSE Syllabus – Overview", hi: "UPSC CSE पाठ्यक्रम – संक्षिप्त परिचय" },
    markAllBtn: { en: "Mark All as Completed", hi: "सभी को पूर्ण चिह्नित करें" },
    unmarkAllBtn: { en: "Unmark Stage", hi: "सभी हटाएँ" },
    topicsWord: { en: "Topics", hi: "टॉपिक" },
    completedOf: (d, t, lang) =>
      lang === "hi"
        ? `${t} में से ${d} टॉपिक पूर्ण`
        : `${d} of ${t} topics completed`,
    stageProgressLabel: (stage, lang) => {
      const names = {
        prelims: { en: "Prelims Syllabus Progress", hi: "प्रारंभिक परीक्षा (Prelims) प्रगति" },
        mains: { en: "Mains Syllabus Progress", hi: "मुख्य परीक्षा (Mains) प्रगति" },
        interview: { en: "Interview Prep Progress", hi: "साक्षात्कार तैयारी प्रगति" },
      };
      return names[stage][lang === "hi" ? "hi" : "en"];
    },
  };

  /* ---------- Theme Sync (Matches Existing Site) ---------- */
  function getStoredTheme() {
    const t = localStorage.getItem("upsc_theme") || localStorage.getItem("theme");
    return t === "dark" ? "dark" : "light";
  }

  function applyTheme(theme) {
    document.documentElement.setAttribute("data-theme", theme);
    const btn = document.getElementById("theme-toggle-btn");
    if (btn) btn.textContent = theme === "dark" ? "☀️" : "🌙";
  }

  function initTheme() {
    if (window.AppUtils && typeof window.AppUtils.initTheme === "function") {
      window.AppUtils.initTheme();
      const btn = document.getElementById("theme-toggle-btn");
      if (btn) {
        const cur = document.documentElement.getAttribute("data-theme") || "light";
        btn.textContent = cur === "dark" ? "☀️" : "🌙";
      }
    } else {
      applyTheme(getStoredTheme());
    }

    const btn = document.getElementById("theme-toggle-btn");
    if (btn) {
      btn.addEventListener("click", () => {
        if (window.AppUtils && typeof window.AppUtils.toggleTheme === "function") {
          window.AppUtils.toggleTheme();
          const cur = document.documentElement.getAttribute("data-theme") || "light";
          btn.textContent = cur === "dark" ? "☀️" : "🌙";
        } else {
          const next = document.documentElement.getAttribute("data-theme") === "dark" ? "light" : "dark";
          localStorage.setItem("upsc_theme", next);
          applyTheme(next);
        }
      });
    }
  }

  /* ---------- Student Progress Storage ---------- */
  function getStudentKey() {
    try {
      const raw = localStorage.getItem("upsc_auth_student_v7");
      if (raw) {
        const obj = JSON.parse(raw);
        const sid = obj && (obj.id || obj.student_id || obj.email || obj.username);
        if (sid) return `upsc_syllabus_done_v1:${String(sid).toLowerCase()}`;
      }
    } catch (_) {}
    return "upsc_syllabus_done_v1:guest";
  }

  function loadProgress() {
    try {
      const raw = localStorage.getItem(getStudentKey());
      if (raw) {
        const arr = JSON.parse(raw);
        if (Array.isArray(arr)) state.done = new Set(arr);
      }
    } catch (_) {
      state.done = new Set();
    }
  }

  function saveProgress() {
    try {
      localStorage.setItem(getStudentKey(), JSON.stringify(Array.from(state.done)));
    } catch (_) {}
  }

  /* ---------- Helpers ---------- */
  function esc(str) {
    return String(str || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function pickText(obj) {
    if (!obj) return "";
    if (typeof obj === "string") return obj;
    if (state.lang === "hi") return obj.hi || obj.en || "";
    if (state.lang === "en") return obj.en || obj.hi || "";
    return obj.hi || obj.en || "";
  }

  function getPaperTopicIds(paper) {
    const ids = [];
    (paper.subjects || []).forEach((s) => {
      (s.topics || []).forEach((t) => ids.push(t.id));
    });
    return ids;
  }

  function getStageTopicIds(stageData) {
    if (!stageData) return [];
    const ids = [];
    (stageData.papers || []).forEach((p) => {
      getPaperTopicIds(p).forEach((id) => ids.push(id));
    });
    return ids;
  }

  function getAllTopicIds() {
    const ids = [];
    ["prelims", "mains", "interview"].forEach((k) => {
      getStageTopicIds(state.stages[k]).forEach((id) => ids.push(id));
    });
    if (state.loadedOptional) {
      getStageTopicIds(state.loadedOptional).forEach((id) => ids.push(id));
    }
    return ids;
  }

  function countDone(ids) {
    let d = 0;
    for (let i = 0; i < ids.length; i++) {
      if (state.done.has(ids[i])) d++;
    }
    return { done: d, total: ids.length, pct: ids.length ? Math.round((d / ids.length) * 100) : 0 };
  }

  function ringSvgHtml(pct, extraClass) {
    const offset = RING_CIRC - (pct / 100) * RING_CIRC;
    return `
      <div class="sy-ring ${extraClass || ""}">
        <svg viewBox="0 0 56 56" aria-hidden="true">
          <circle class="sy-ring-bg" cx="28" cy="28" r="23"></circle>
          <circle class="sy-ring-fg" cx="28" cy="28" r="23"
            stroke-dasharray="${RING_CIRC.toFixed(2)}"
            stroke-dashoffset="${offset.toFixed(2)}"></circle>
        </svg>
        <div class="sy-ring-label">${pct}%</div>
      </div>`;
  }

  function renderSubjectTitle(titleObj) {
    const en = esc(titleObj.en || "");
    const hi = esc(titleObj.hi || "");
    if (state.lang === "en") return `<span class="sy-sub-title">${en}</span>`;
    if (state.lang === "hi") return `<span class="sy-sub-title">${hi}</span>`;
    return `<span class="sy-sub-title">${hi} <span class="sy-en-muted">(${en})</span></span>`;
  }

  function renderTopicLabel(t) {
    const en = esc(t.en || "");
    const hi = esc(t.hi || "");
    if (state.lang === "en") return en;
    if (state.lang === "hi") return hi;
    return `${hi}<span class="sy-topic-en-sub">${en}</span>`;
  }

  function matchesSearch(t, subject) {
    const q = state.search.trim().toLowerCase();
    if (!q) return true;
    const hay = [
      t.en,
      t.hi,
      subject && subject.title && subject.title.en,
      subject && subject.title && subject.title.hi,
    ]
      .filter(Boolean)
      .join(" ")
      .toLowerCase();
    return hay.includes(q);
  }

  /* ---------- UI Static Labels Update ---------- */
  function updateStaticLabels() {
    const l = state.lang === "hi" ? "hi" : "en";
    const setTxt = (id, text) => {
      const el = document.getElementById(id);
      if (el) el.textContent = text;
    };
    setTxt("sy-hero-badge", I18N.heroBadge[l]);
    setTxt("sy-hero-desc", state.lang === "en" ? I18N.heroDesc.en : I18N.heroDesc.hi);
    setTxt("sy-overall-title", I18N.overallTitle[l]);
    setTxt("sy-expand-label", I18N.expandAll[l]);
    setTxt("sy-collapse-label", I18N.collapseAll[l]);
    setTxt("sy-reset-btn", I18N.resetBtn[l]);
    setTxt("sy-overview-heading", I18N.overviewHeading[l]);

    const searchInput = document.getElementById("sy-search-input");
    if (searchInput) searchInput.placeholder = I18N.searchPh[l];

    document.querySelectorAll(".sy-lang-btn").forEach((b) => {
      b.classList.toggle("active", b.dataset.lang === state.lang);
    });

    document.querySelectorAll(".sy-stage-tab").forEach((tab) => {
      tab.classList.toggle("active", tab.dataset.stage === state.activeStage);
    });
  }

  /* ---------- Render Progress Bars ---------- */
  function updateOverallProgressUI() {
    const allIds = getAllTopicIds();
    const { done, total, pct } = countDone(allIds);
    const wrap = document.getElementById("sy-overall-ring-slot");
    if (wrap) wrap.innerHTML = ringSvgHtml(pct, "");
    const bar = document.getElementById("sy-overall-bar-fill");
    if (bar) bar.style.width = pct + "%";
    const countEl = document.getElementById("sy-overall-count");
    if (countEl) countEl.textContent = I18N.completedOf(done, total, state.lang);
  }

  /* ---------- Render Active Stage Panel ---------- */
  function renderPaperCard(paper) {
    const q = state.search.trim().toLowerCase();
    const pIds = getPaperTopicIds(paper);
    const pStat = countDone(pIds);

    const visibleSubjects = (paper.subjects || [])
      .map((sub) => {
        const filteredTopics = (sub.topics || []).filter((t) => matchesSearch(t, sub));
        if (q && filteredTopics.length === 0) return null;
        return { sub, topics: filteredTopics };
      })
      .filter(Boolean);

    const subjectHtml = visibleSubjects
      .map(({ sub, topics }) => {
        const subTopicIds = (sub.topics || []).map((t) => t.id);
        const subStat = countDone(subTopicIds);
        const isOpen = q ? true : state.openSubjects.has(sub.id);
        const checkedAttr = subStat.total > 0 && subStat.done === subStat.total ? "checked" : "";
        const indetAttr = subStat.done > 0 && subStat.done < subStat.total ? "data-indeterminate='1'" : "";

        const topicsHtml = topics
          .map((t) => {
            const isDone = state.done.has(t.id);
            return `
              <li class="sy-topic-item ${isDone ? "done" : ""}">
                <input type="checkbox" class="sy-check sy-topic-check" id="chk-${esc(t.id)}"
                  data-topic-id="${esc(t.id)}" ${isDone ? "checked" : ""} />
                <label for="chk-${esc(t.id)}">${renderTopicLabel(t)}</label>
              </li>`;
          })
          .join("");

        return `
          <div class="sy-subject ${isOpen ? "open" : ""}" data-subject-id="${esc(sub.id)}">
            <div class="sy-subject-row">
              <input type="checkbox" class="sy-check sy-sub-check"
                data-subject-id="${esc(sub.id)}"
                data-paper-id="${esc(paper.id)}"
                aria-label="Toggle subject"
                ${checkedAttr} ${indetAttr} />
              <div class="sy-sub-ico" style="background:${esc(sub.tint || "#eff6ff")}">${sub.icon || "📘"}</div>
              <button type="button" class="sy-sub-toggle" data-toggle-subject="${esc(sub.id)}">
                ${renderSubjectTitle(sub.title)}
                <span class="sy-sub-right">
                  <span class="sy-count-pill">${subStat.done}/${subStat.total}</span>
                  <span class="sy-chev">▾</span>
                </span>
              </button>
            </div>
            <div class="sy-topics-wrap">
              <ul class="sy-topic-tree">${topicsHtml}</ul>
            </div>
          </div>`;
      })
      .join("");

    const pChecked = pStat.total > 0 && pStat.done === pStat.total ? "checked" : "";
    const pIndet = pStat.done > 0 && pStat.done < pStat.total ? "data-indeterminate='1'" : "";
    const colorCls = paper.color ? `color-${paper.color}` : "";

    return `
      <article class="sy-paper-card" data-paper-id="${esc(paper.id)}">
        <div class="sy-paper-head ${colorCls}">
          <div class="sy-paper-head-left">
            <input type="checkbox" class="sy-check sy-paper-check"
              data-paper-id="${esc(paper.id)}"
              aria-label="Toggle entire paper"
              ${pChecked} ${pIndet} />
            <span style="font-size:18px;flex-shrink:0;">${paper.icon || "📘"}</span>
            <span class="sy-paper-head-title">${esc(pickText(paper.title))}</span>
          </div>
          <span class="sy-paper-pill">${esc(paper.marks)} | ${esc(paper.duration)}</span>
        </div>
        <div class="sy-paper-note">
          <span>${esc(pickText(paper.note))}</span>
          <span class="sy-paper-progress-chip">${pStat.done}/${pStat.total} (${pStat.pct}%)</span>
        </div>
        <div class="sy-subject-list">
          ${subjectHtml || `<div class="sy-state-box">No matching topics found.</div>`}
        </div>
      </article>`;
  }

  function renderOptionalsSection() {
    if (!state.optionalsList || !Array.isArray(state.optionalsList.subjects)) return "";
    const l = state.lang === "hi" ? "hi" : "en";
    const noteText = pickText(state.optionalsList.note);

    const chips = state.optionalsList.subjects
      .map((s) => {
        const isReady = s.status === "ready";
        const name = state.lang === "hi" ? s.hi : state.lang === "en" ? s.en : `${s.en} (${s.hi})`;
        const badge = isReady ? (l === "hi" ? "खोलें" : "Open") : (l === "hi" ? "जल्द" : "Soon");
        return `
          <button type="button" class="sy-opt-chip ${isReady ? "ready" : ""}"
            data-opt-id="${esc(s.id)}" data-opt-file="${esc(s.file || "")}" data-opt-ready="${isReady ? "1" : "0"}">
            <span class="sy-opt-name">${esc(name)}</span>
            <span class="sy-opt-status">${badge}</span>
          </button>`;
      })
      .join("");

    return `
      <div class="sy-opt-card" id="sy-optional-catalog">
        <div class="sy-opt-head">
          <h3>📚 ${l === "hi" ? "वैकल्पिक विषय (26 Optional Subjects)" : "Optional Subjects Catalog (26 Subjects)"}</h3>
          <span class="sy-meta-pill">${l === "hi" ? "पेपर VI & VII • 500 अंक" : "Papers VI & VII • 500 Marks"}</span>
        </div>
        <p class="sy-opt-note">${esc(noteText)}</p>
        <div class="sy-opt-grid">${chips}</div>
      </div>`;
  }

  function renderActiveStage() {
    const mount = document.getElementById("sy-stage-panel-mount");
    if (!mount) return;

    const stageData =
      state.activeStage === "mains" && state.loadedOptional
        ? state.loadedOptional
        : state.stages[state.activeStage];

    if (!stageData) {
      mount.innerHTML = `<div class="sy-stage-panel"><div class="sy-state-box">⏳ Loading syllabus...</div></div>`;
      return;
    }

    const stageIds = getStageTopicIds(stageData);
    const stat = countDone(stageIds);
    const l = state.lang === "hi" ? "hi" : "en";
    const meta = stageData.meta || {};
    const singleCol = (stageData.papers || []).length === 1 ? "single-col" : "";

    const metaPills = [];
    if (meta.papers) metaPills.push(`📄 ${meta.papers} ${meta.papers > 1 ? "Papers" : "Stage"}`);
    if (meta.totalMarks) metaPills.push(`🎯 Total Marks: ${meta.totalMarks}`);
    if (meta.meritMarks) metaPills.push(`🎯 Merit: ${meta.meritMarks} Marks`);
    if (meta.duration) metaPills.push(`⏳ ${pickText(meta.duration)}`);

    const backOptBtn =
      state.activeStage === "mains" && state.loadedOptional
        ? `<button type="button" class="sy-btn" id="sy-back-mains-btn">← ${l === "hi" ? "Mains GS पर वापस जाएँ" : "Back to Mains GS"}</button>`
        : "";

    const papersHtml = (stageData.papers || []).map(renderPaperCard).join("");
    const optHtml =
      state.activeStage === "mains" && !state.loadedOptional ? renderOptionalsSection() : "";

    const allStageDone = stat.total > 0 && stat.done === stat.total;
    const ringCls =
      state.activeStage === "mains"
        ? "sy-ring-purple"
        : state.activeStage === "interview"
        ? "sy-ring-amber"
        : "";
    const barCls = state.activeStage === "interview" ? "sy-bar-amber" : "";

    mount.innerHTML = `
      <section class="sy-stage-panel" aria-live="polite">
        <div class="sy-panel-head">
          <div class="sy-panel-head-left">
            ${backOptBtn}
            <h2>${esc(pickText(stageData.title))}</h2>
            <span class="sy-panel-badge">${esc(pickText(stageData.badge))}</span>
          </div>
          <div class="sy-panel-meta-pills">
            ${metaPills.map((p) => `<span class="sy-meta-pill">${esc(p)}</span>`).join("")}
          </div>
        </div>

        <div class="sy-panel-body">
          <div class="sy-papers-grid ${singleCol}">
            ${papersHtml}
          </div>
          ${optHtml}
        </div>

        <div class="sy-panel-footer">
          <div class="sy-overall-prog" style="max-width:600px;">
            ${ringSvgHtml(stat.pct, ringCls)}
            <div class="sy-prog-meta">
              <div class="sy-prog-meta-top">
                <span class="sy-prog-title">${esc(I18N.stageProgressLabel(state.activeStage, state.lang))}</span>
                <span class="sy-prog-count">${esc(I18N.completedOf(stat.done, stat.total, state.lang))}</span>
              </div>
              <div class="sy-bar-track">
                <div class="sy-bar-fill ${barCls}" style="width:${stat.pct}%"></div>
              </div>
            </div>
          </div>

          <button type="button" class="sy-btn sy-btn-outline-purple" id="sy-mark-stage-btn">
            ${allStageDone ? "↺ " + I18N.unmarkAllBtn[l] : "☑ " + I18N.markAllBtn[l]}
          </button>
        </div>
      </section>`;

    // Apply CSS indeterminate state on parent checkboxes
    mount.querySelectorAll('input[data-indeterminate="1"]').forEach((el) => {
      el.indeterminate = true;
    });
  }

  function renderAll() {
    updateStaticLabels();
    updateOverallProgressUI();
    renderActiveStage();
  }

  /* ---------- Event Delegation ---------- */
  function bindEvents() {
    // Stage Tabs
    document.querySelectorAll(".sy-stage-tab").forEach((tab) => {
      tab.addEventListener("click", () => {
        state.activeStage = tab.dataset.stage;
        state.loadedOptional = null;
        renderAll();
      });
    });

    // Overview cards jump directly to stage
    document.querySelectorAll(".sy-ov-card[data-jump-stage]").forEach((card) => {
      card.addEventListener("click", () => {
        state.activeStage = card.dataset.jumpStage;
        state.loadedOptional = null;
        renderAll();
        const mount = document.getElementById("sy-stage-panel-mount");
        if (mount) mount.scrollIntoView({ behavior: "smooth", block: "start" });
      });
    });

    // Language switch
    document.querySelectorAll(".sy-lang-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.lang = btn.dataset.lang;
        localStorage.setItem("upsc_syllabus_lang_v1", state.lang);
        renderAll();
      });
    });

    // Search
    const searchInput = document.getElementById("sy-search-input");
    if (searchInput) {
      searchInput.addEventListener("input", (e) => {
        state.search = e.target.value;
        renderActiveStage();
      });
    }

    // Expand All / Collapse All
    document.getElementById("sy-expand-all-btn")?.addEventListener("click", () => {
      const stageData =
        state.activeStage === "mains" && state.loadedOptional
          ? state.loadedOptional
          : state.stages[state.activeStage];
      if (!stageData) return;
      (stageData.papers || []).forEach((p) => {
        (p.subjects || []).forEach((s) => state.openSubjects.add(s.id));
      });
      renderActiveStage();
    });

    document.getElementById("sy-collapse-all-btn")?.addEventListener("click", () => {
      const stageData =
        state.activeStage === "mains" && state.loadedOptional
          ? state.loadedOptional
          : state.stages[state.activeStage];
      if (!stageData) return;
      (stageData.papers || []).forEach((p) => {
        (p.subjects || []).forEach((s) => state.openSubjects.delete(s.id));
      });
      renderActiveStage();
    });

    // Reset all progress
    document.getElementById("sy-reset-btn")?.addEventListener("click", () => {
      const msg =
        state.lang === "hi"
          ? "क्या आप वाकई सभी सिलेबस टिक रीसेट करना चाहते हैं?"
          : "Reset all checked syllabus topics for this device?";
      if (!window.confirm(msg)) return;
      state.done.clear();
      saveProgress();
      renderAll();
    });

    // Delegated clicks & checkbox changes inside stage panel
    const mount = document.getElementById("sy-stage-panel-mount");
    if (!mount) return;

    mount.addEventListener("click", async (e) => {
      const toggleBtn = e.target.closest("[data-toggle-subject]");
      if (toggleBtn) {
        const sid = toggleBtn.dataset.toggleSubject;
        if (state.openSubjects.has(sid)) state.openSubjects.delete(sid);
        else state.openSubjects.add(sid);
        renderActiveStage();
        return;
      }

      if (e.target.closest("#sy-mark-stage-btn")) {
        const stageData =
          state.activeStage === "mains" && state.loadedOptional
            ? state.loadedOptional
            : state.stages[state.activeStage];
        const ids = getStageTopicIds(stageData);
        const { done, total } = countDone(ids);
        const shouldMark = !(total > 0 && done === total);
        ids.forEach((id) => (shouldMark ? state.done.add(id) : state.done.delete(id)));
        saveProgress();
        renderAll();
        return;
      }

      if (e.target.closest("#sy-back-mains-btn")) {
        state.loadedOptional = null;
        renderAll();
        return;
      }

      const optChip = e.target.closest(".sy-opt-chip");
      if (optChip) {
        const ready = optChip.dataset.optReady === "1";
        const file = optChip.dataset.optFile;
        if (!ready || !file) {
          alert(
            state.lang === "hi"
              ? "यह वैकल्पिक विषय जल्द ही जोड़ा जाएगा। (आप data/syllabus/optionals/ में इसकी JSON फ़ाइल जोड़कर इसे तुरंत चालू कर सकते हैं।)"
              : "This optional subject will be added soon. (Drop its JSON file inside data/syllabus/optionals/ and set status to \"ready\".)"
          );
          return;
        }
        try {
          if (!state.optionalCache[file]) {
            const res = await fetch(DATA_BASE + file + "?v=18");
            if (!res.ok) throw new Error("Missing optional file");
            state.optionalCache[file] = await res.json();
          }
          state.loadedOptional = state.optionalCache[file];
          renderAll();
          mount.scrollIntoView({ behavior: "smooth", block: "start" });
        } catch (err) {
          alert("Could not load optional syllabus JSON: " + file);
        }
      }
    });

    mount.addEventListener("change", (e) => {
      const target = e.target;
      if (!(target instanceof HTMLInputElement)) return;

      const stageData =
        state.activeStage === "mains" && state.loadedOptional
          ? state.loadedOptional
          : state.stages[state.activeStage];
      if (!stageData) return;

      if (target.classList.contains("sy-topic-check")) {
        const tid = target.dataset.topicId;
        if (target.checked) state.done.add(tid);
        else state.done.delete(tid);
        saveProgress();
        renderAll();
        return;
      }

      if (target.classList.contains("sy-sub-check")) {
        const sid = target.dataset.subjectId;
        const pid = target.dataset.paperId;
        const paper = (stageData.papers || []).find((p) => p.id === pid);
        const sub = paper && (paper.subjects || []).find((s) => s.id === sid);
        if (sub) {
          (sub.topics || []).forEach((t) => (target.checked ? state.done.add(t.id) : state.done.delete(t.id)));
          saveProgress();
          renderAll();
        }
        return;
      }

      if (target.classList.contains("sy-paper-check")) {
        const pid = target.dataset.paperId;
        const paper = (stageData.papers || []).find((p) => p.id === pid);
        if (paper) {
          getPaperTopicIds(paper).forEach((id) =>
            target.checked ? state.done.add(id) : state.done.delete(id)
          );
          saveProgress();
          renderAll();
        }
      }
    });
  }

  /* ---------- Data Loader ---------- */
  async function fetchJson(file) {
    const res = await fetch(DATA_BASE + file + "?v=18");
    if (!res.ok) throw new Error(`HTTP ${res.status} for ${file}`);
    return res.json();
  }

  async function init() {
    initTheme();
    loadProgress();
    bindEvents();
    updateStaticLabels();

    try {
      // Load Prelims first so the page renders immediately
      state.stages.prelims = await fetchJson("prelims.json");
      renderAll();

      // Load Mains, Interview & Optionals list in parallel in background
      const [mains, interview, optList] = await Promise.all([
        fetchJson("mains-gs.json"),
        fetchJson("interview.json"),
        fetchJson("optionals-list.json"),
      ]);
      state.stages.mains = mains;
      state.stages.interview = interview;
      state.optionalsList = optList;
      updateOverallProgressUI();
    } catch (err) {
      const mount = document.getElementById("sy-stage-panel-mount");
      if (mount) {
        mount.innerHTML = `<div class="sy-stage-panel"><div class="sy-state-box">⚠️ Syllabus JSON files load nahi ho saki. Kripya GitHub par <code>data/syllabus/</code> folder upload verify karein.</div></div>`;
      }
      console.error("Syllabus load error:", err);
    }
  }

  document.addEventListener("DOMContentLoaded", init);
})();
