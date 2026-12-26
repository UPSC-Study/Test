/* =====================================================================
 * DYNAMIC FOLDER & SUBFOLDER TESTS BROWSER (v17)
 * Reads REAL GitHub tree from backend `GET /api/catalog/tree`
 * ZERO hardcoded folder names • Unlimited nesting • Zero secrets exposed
 * ===================================================================== */
(function () {
  const esc = (s) => window.AppUtils.escapeHtml(String(s ?? ""));
  const apiBase = () => (window.LEADERBOARD_CONFIG?.apiBaseUrl || "").replace(/\/+$/, "");

  const state = {
    folders: [],
    tests: [],
    viewMode: "folders", // "folders" | "all"
    selectedFolderPath: "",
    expanded: new Set(),
    search: "",
    subjectFilter: "",
    sort: "newest",
  };

  function folderIcon(name) {
    const n = String(name || "").toLowerCase();
    if (n.includes("geo")) return "🌐";
    if (n.includes("polity") || n.includes("constit")) return "🏛️";
    if (n.includes("hist")) return "📖";
    if (n.includes("econ")) return "📈";
    if (n.includes("env") || n.includes("ecol")) return "🍃";
    if (n.includes("sci") || n.includes("tech")) return "🧪";
    if (n.includes("csat") || n.includes("math")) return "🧮";
    if (n.includes("current")) return "📰";
    if (n.includes("ethic")) return "⚖️";
    return "📁";
  }

  function findNode(nodes, targetPath) {
    for (const n of nodes || []) {
      if (n.path === targetPath) return n;
      const found = findNode(n.children || [], targetPath);
      if (found) return found;
    }
    return null;
  }

  function testsInsidePath(folderPath, directOnly = false) {
    if (!folderPath) return state.tests.slice();
    if (directOnly) return state.tests.filter((t) => (t.folderPath || "") === folderPath);
    return state.tests.filter((t) => {
      const fp = t.folderPath || "";
      return fp === folderPath || fp.startsWith(folderPath + "/");
    });
  }

  function applySearchAndSort(list) {
    const q = state.search.trim().toLowerCase();
    let out = list.filter((t) => {
      if (state.viewMode === "all" && state.subjectFilter && t.subject !== state.subjectFilter) {
        return false;
      }
      if (!q) return true;
      return (
        String(t.title || "").toLowerCase().includes(q) ||
        String(t.day || "").toLowerCase().includes(q) ||
        String(t.subject || "").toLowerCase().includes(q) ||
        String(t.folderPath || "").toLowerCase().includes(q)
      );
    });
    if (state.sort === "oldest") {
      out.sort((a, b) => String(a.day || a.id).localeCompare(String(b.day || b.id), undefined, { numeric: true }));
    } else if (state.sort === "title") {
      out.sort((a, b) => String(a.title || "").localeCompare(String(b.title || ""), "hi"));
    } else if (state.sort === "questions") {
      out.sort((a, b) => (b.questionsCount || 0) - (a.questionsCount || 0));
    } else {
      out.sort((a, b) => String(b.day || b.id).localeCompare(String(a.day || a.id), undefined, { numeric: true }));
    }
    return out;
  }

  function buildTestRow(t) {
    const marksPos = Number(t.marksPerCorrect ?? 2);
    const marksNeg = Number(t.negativePerWrong ?? marksPos / 3).toFixed(2).replace(/\.00$/, "");
    const leafFolder = t.folderParts && t.folderParts.length ? t.folderParts[t.folderParts.length - 1] : "";
    return `
      <article class="tf-test-row">
        <div class="tf-day-badge">
          <span>📅</span>
          ${esc(t.day || "Test")}
        </div>
        <div>
          <h3 class="tf-test-title">${esc(t.title || t.id)}</h3>
          <div class="tf-pills-row">
            ${leafFolder ? `<span class="tf-pill tf-pill-folder">📁 ${esc(leafFolder)}</span>` : ""}
            <span class="tf-pill tf-pill-subj">📚 ${esc(t.subject || "General Studies")}</span>
            <span class="tf-pill tf-pill-bi">🌐 Bilingual (EN + हिंदी)</span>
          </div>
        </div>
        <div class="tf-meta-col">
          <span>📋 ${esc(t.questionsCount || 0)} Questions</span>
          <span>⏱️ ${esc(t.durationMinutes || 0)} Minutes</span>
          <span>🎯 +${marksPos} / −${marksNeg}</span>
        </div>
        <a class="tf-start-btn" href="test.html?test=${encodeURIComponent(t.id)}&mode=exam">▶ Start Test</a>
      </article>
    `;
  }

  function renderTreeChildren(nodes) {
    if (!nodes || !nodes.length) return "";
    return nodes
      .map((n) => {
        const hasKids = n.children && n.children.length > 0;
        const isOpen = state.expanded.has(n.path);
        const isActive = state.selectedFolderPath === n.path;
        return `
          <div>
            <button type="button" class="tf-tree-row ${isActive ? "active" : ""}" data-select-path="${esc(n.path)}">
              <span class="tf-tree-chev" data-toggle-path="${esc(n.path)}">${hasKids ? (isOpen ? "▾" : "▸") : ""}</span>
              <span>${hasKids ? "📂" : "📁"}</span>
              <span class="tf-tree-label">${esc(n.name)}</span>
              <span class="tf-tree-cnt">${n.testCount}</span>
            </button>
            ${hasKids && isOpen ? `<div class="tf-tree-children">${renderTreeChildren(n.children)}</div>` : ""}
          </div>
        `;
      })
      .join("");
  }

  function renderFolderCards() {
    const grid = document.getElementById("tf-folders-grid");
    const q = state.search.trim().toLowerCase();
    const rootSelected = state.selectedFolderPath ? state.selectedFolderPath.split("/")[0] : "";
    const filteredFolders = state.folders.filter((f) => {
      if (!q) return true;
      if (f.name.toLowerCase().includes(q)) return true;
      return testsInsidePath(f.path).some(
        (t) =>
          String(t.title || "").toLowerCase().includes(q) ||
          String(t.folderPath || "").toLowerCase().includes(q)
      );
    });

    if (!filteredFolders.length) {
      grid.innerHTML = `<div class="tf-empty-box" style="grid-column:1/-1;"><div style="font-size:34px;">📭</div><h3>Koi folder nahi mila</h3><p>GitHub repo me folder upload karte hi yahan apne-aap dikh jayega.</p></div>`;
      return;
    }

    grid.innerHTML = filteredFolders
      .map((f, idx) => {
        const isActive = rootSelected === f.path;
        return `
          <button type="button" class="tf-folder-card tf-pal-${idx % 6} ${isActive ? "active" : ""}" data-root-folder="${esc(f.path)}">
            <span class="tf-fc-check" aria-hidden="true">✓</span>
            <div class="tf-fc-icon">${folderIcon(f.name)}</div>
            <div class="tf-fc-name">${esc(f.name)}</div>
            <div class="tf-fc-foot">
              <span class="tf-fc-count">${f.testCount} Test${f.testCount === 1 ? "" : "s"}</span>
              <span class="tf-fc-arrow" aria-hidden="true">→</span>
            </div>
          </button>
        `;
      })
      .join("");

    grid.querySelectorAll("[data-root-folder]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const p = btn.getAttribute("data-root-folder");
        state.selectedFolderPath = p;
        state.expanded.add(p);
        render();
      });
    });
  }

  function renderBreadcrumbs() {
    const crumbs = [`<button type="button" class="tf-crumb-btn" data-crumb="">🏠 Tests</button>`];
    if (state.selectedFolderPath) {
      const parts = state.selectedFolderPath.split("/");
      let acc = "";
      parts.forEach((part, idx) => {
        acc = acc ? `${acc}/${part}` : part;
        const isLast = idx === parts.length - 1;
        crumbs.push(`<span class="tf-crumb-sep">›</span>`);
        crumbs.push(
          `<button type="button" class="tf-crumb-btn ${isLast ? "current" : ""}" data-crumb="${esc(acc)}">${isLast ? "📁 " : ""}${esc(part)}</button>`
        );
      });
    }
    return crumbs.join("");
  }

  function render() {
    const foldersWrap = document.getElementById("tf-folders-wrap");
    const subjSelect = document.getElementById("tf-subject-filter");
    const splitEl = document.getElementById("tf-split");
    const treeCard = document.getElementById("tf-tree-card");
    const rightEl = document.getElementById("tf-right-panel");

    document.getElementById("tf-btn-folders").classList.toggle("active", state.viewMode === "folders");
    document.getElementById("tf-btn-all").classList.toggle("active", state.viewMode === "all");

    if (state.viewMode === "all") {
      foldersWrap.classList.add("hidden");
      subjSelect.classList.remove("hidden");
      splitEl.classList.add("no-tree");
      treeCard.classList.add("hidden");

      const list = applySearchAndSort(state.tests);
      rightEl.innerHTML = `
        <div class="tf-banner">
          <div class="tf-banner-left">
            <div class="tf-banner-ico">📚</div>
            <div>
              <h2>All Tests (${list.length})</h2>
              <p>GitHub Repository ke sabhi folders aur subfolders ke unique mock tests</p>
            </div>
          </div>
          <div class="tf-banner-deco" aria-hidden="true">🎯</div>
        </div>
        <div class="tf-crumb-bar">
          <div class="tf-crumbs">
            <span class="tf-crumb-btn current">📚 All Tests (${list.length})</span>
          </div>
          <select id="tf-sort-select" class="tf-sort-select" aria-label="Sort tests">
            <option value="newest" ${state.sort === "newest" ? "selected" : ""}>Sort: Newest</option>
            <option value="oldest" ${state.sort === "oldest" ? "selected" : ""}>Sort: Oldest</option>
            <option value="title" ${state.sort === "title" ? "selected" : ""}>Sort: Title (A-Z)</option>
            <option value="questions" ${state.sort === "questions" ? "selected" : ""}>Sort: Most Questions</option>
          </select>
        </div>
        <div class="tf-tests-list">
          ${
            list.length
              ? list.map(buildTestRow).join("")
              : `<div class="tf-empty-box"><div style="font-size:36px;">📭</div><h3>Koi test nahi mila</h3><p>Search ya subject filter badalkar dekhein.</p></div>`
          }
        </div>
      `;
    } else {
      foldersWrap.classList.remove("hidden");
      subjSelect.classList.add("hidden");
      renderFolderCards();

      const rootName = state.selectedFolderPath ? state.selectedFolderPath.split("/")[0] : "";
      const rootNode = rootName ? state.folders.find((f) => f.path === rootName) : null;
      const selectedNode = state.selectedFolderPath ? findNode(state.folders, state.selectedFolderPath) : null;

      if (rootNode && rootNode.children && rootNode.children.length > 0) {
        splitEl.classList.remove("no-tree");
        treeCard.classList.remove("hidden");
        treeCard.innerHTML = `
          <div class="tf-tree-head">${folderIcon(rootNode.name)} ${esc(rootNode.name)} — Folders</div>
          <div class="tf-tree-body">
            <button type="button" class="tf-tree-row ${state.selectedFolderPath === rootNode.path ? "active" : ""}" data-select-path="${esc(rootNode.path)}">
              <span>📂</span>
              <span class="tf-tree-label">All in ${esc(rootNode.name)}</span>
              <span class="tf-tree-cnt">${rootNode.testCount}</span>
            </button>
            ${renderTreeChildren(rootNode.children)}
          </div>
        `;
        treeCard.querySelectorAll("[data-select-path]").forEach((btn) => {
          btn.addEventListener("click", (ev) => {
            const p = btn.getAttribute("data-select-path");
            if (ev.target && ev.target.hasAttribute("data-toggle-path")) {
              if (state.expanded.has(p)) state.expanded.delete(p);
              else state.expanded.add(p);
              render();
              return;
            }
            state.selectedFolderPath = p;
            state.expanded.add(p);
            render();
          });
        });
      } else {
        splitEl.classList.add("no-tree");
        treeCard.classList.add("hidden");
      }

      const activeTests = applySearchAndSort(testsInsidePath(state.selectedFolderPath));
      const directSubfolders = selectedNode ? selectedNode.children || [] : state.folders;
      const bannerTitle = selectedNode ? selectedNode.name : "All Test Folders";
      const subNames = directSubfolders.map((c) => c.name).slice(0, 5).join(", ");

      rightEl.innerHTML = `
        <div class="tf-banner">
          <div class="tf-banner-left">
            <div class="tf-banner-ico">${selectedNode ? folderIcon(selectedNode.name) : "📁"}</div>
            <div>
              <h2>${esc(bannerTitle)} — Tests</h2>
              <p>कुल ${activeTests.length} Test${activeTests.length === 1 ? "" : "s"}${subNames ? ` &nbsp;|&nbsp; Subfolders: ${esc(subNames)}` : ""}</p>
            </div>
          </div>
          <div class="tf-banner-deco" aria-hidden="true">${selectedNode ? folderIcon(selectedNode.name) : "📚"}</div>
        </div>
        <div class="tf-crumb-bar">
          <div class="tf-crumbs">${renderBreadcrumbs()}</div>
          <select id="tf-sort-select" class="tf-sort-select" aria-label="Sort tests">
            <option value="newest" ${state.sort === "newest" ? "selected" : ""}>Sort: Newest</option>
            <option value="oldest" ${state.sort === "oldest" ? "selected" : ""}>Sort: Oldest</option>
            <option value="title" ${state.sort === "title" ? "selected" : ""}>Sort: Title (A-Z)</option>
            <option value="questions" ${state.sort === "questions" ? "selected" : ""}>Sort: Most Questions</option>
          </select>
        </div>
        ${
          directSubfolders.length
            ? `<div class="tf-sub-chips">${directSubfolders
                .map(
                  (c) => `<button type="button" class="tf-sub-chip" data-chip-path="${esc(c.path)}">📁 ${esc(c.name)} <span style="opacity:.75;">(${c.testCount})</span></button>`
                )
                .join("")}</div>`
            : ""
        }
        <div class="tf-tests-list">
          ${
            activeTests.length
              ? activeTests.map(buildTestRow).join("")
              : `<div class="tf-empty-box"><div style="font-size:36px;">📭</div><h3>इस Folder में अभी कोई Test नहीं है</h3><p>GitHub repo me is folder ke andar JSON test upload karte hi yahan dikh jayega.</p></div>`
          }
        </div>
      `;

      rightEl.querySelectorAll("[data-crumb]").forEach((btn) => {
        btn.addEventListener("click", () => {
          state.selectedFolderPath = btn.getAttribute("data-crumb") || "";
          render();
        });
      });
      rightEl.querySelectorAll("[data-chip-path]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const p = btn.getAttribute("data-chip-path");
          state.selectedFolderPath = p;
          state.expanded.add(p);
          render();
        });
      });
    }

    const sortEl = document.getElementById("tf-sort-select");
    if (sortEl) {
      sortEl.addEventListener("change", () => {
        state.sort = sortEl.value;
        render();
      });
    }
  }

  function populateSubjects() {
    const sel = document.getElementById("tf-subject-filter");
    const subjects = Array.from(new Set(state.tests.map((t) => t.subject).filter(Boolean))).sort();
    sel.innerHTML =
      `<option value="">All Subjects</option>` +
      subjects.map((s) => `<option value="${esc(s)}">${esc(s)}</option>`).join("");
  }

  function buildFallbackTree(tests) {
    const rootMap = new Map();
    for (const t of tests) {
      const key = String(t.r2_key || "");
      const parts = key.split("/").filter(Boolean);
      const folderParts = parts.length > 1 ? parts.slice(0, -1) : [];
      t.folderParts = folderParts;
      t.folderPath = folderParts.join("/");
      if (folderParts.length) {
        const root = folderParts[0];
        if (!rootMap.has(root)) {
          rootMap.set(root, { name: root, path: root, directTestCount: 0, testCount: 0, children: [] });
        }
        rootMap.get(root).testCount += 1;
      }
    }
    return Array.from(rootMap.values()).sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }));
  }

  const CACHE_KEY = "op_catalog_tree_cache_v17";
  const CACHE_TTL_MS = 5 * 60 * 1000; // 5 minutes shared with index.html

  function applyTreeData(data) {
    state.tests = Array.isArray(data.tests) ? data.tests : [];
    state.folders = Array.isArray(data.folders) && data.folders.length
      ? data.folders
      : buildFallbackTree(state.tests);
    if (state.folders.length && !state.selectedFolderPath) {
      state.selectedFolderPath = state.folders[0].path;
      state.expanded.add(state.folders[0].path);
    }
    populateSubjects();
    document.getElementById("tf-loading-state").classList.add("hidden");
    document.getElementById("tf-content").classList.remove("hidden");
    render();
  }

  function readCache() {
    try {
      const raw = sessionStorage.getItem(CACHE_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      if (!parsed || !parsed.data || !Array.isArray(parsed.data.tests)) return null;
      return parsed;
    } catch { return null; }
  }

  function writeCache(data) {
    try {
      sessionStorage.setItem(CACHE_KEY, JSON.stringify({ ts: Date.now(), data }));
    } catch {}
  }

  async function loadTree(force = false) {
    const loadingEl = document.getElementById("tf-loading-state");
    const contentEl = document.getElementById("tf-content");

    const cached = !force ? readCache() : null;
    if (cached) {
      applyTreeData(cached.data);
      if (Date.now() - cached.ts <= CACHE_TTL_MS) {
        return; // ZERO extra API call inside 5 mins!
      }
    } else {
      loadingEl.classList.remove("hidden");
      contentEl.classList.add("hidden");
    }

    const base = apiBase();
    try {
      let res = await fetch(`${base}/api/catalog/tree${force ? "?refresh=1" : ""}`);
      let data = null;
      if (res.ok) {
        data = await res.json();
      } else {
        res = await fetch(`${base}/api/catalog`);
        if (!res.ok) throw new Error(`Server error (HTTP ${res.status})`);
        const flat = await res.json();
        const tests = Array.isArray(flat.tests) ? flat.tests : [];
        data = { ok: true, tests, folders: buildFallbackTree(tests) };
      }

      writeCache(data);
      applyTreeData(data);
    } catch (err) {
      if (cached) return; // keep showing cached data silently
      loadingEl.innerHTML = `
        <div class="op-loading-card is-error">
          <div style="font-size:38px;margin-bottom:8px;">⚠️</div>
          <h3 class="op-loading-title">Folders &amp; Tests load nahi ho paye</h3>
          <p class="op-loading-sub">${esc(err.message || "Internet ya server connection check karke dobara koshish karein.")}</p>
          <button type="button" class="op-retry-btn" id="tf-retry-btn">↻ Retry</button>
        </div>
      `;
      const rb = document.getElementById("tf-retry-btn");
      if (rb) rb.onclick = () => location.reload();
    }
  }

  document.addEventListener("DOMContentLoaded", () => {
    window.AppUtils.initTheme();
    const themeBtn = document.getElementById("theme-toggle-btn");
    if (themeBtn) themeBtn.addEventListener("click", () => window.AppUtils.toggleTheme());

    document.getElementById("tf-btn-folders").addEventListener("click", () => {
      state.viewMode = "folders";
      render();
    });
    document.getElementById("tf-btn-all").addEventListener("click", () => {
      state.viewMode = "all";
      render();
    });
    document.getElementById("tf-search-input").addEventListener("input", (e) => {
      state.search = e.target.value || "";
      render();
    });
    document.getElementById("tf-subject-filter").addEventListener("change", (e) => {
      state.subjectFilter = e.target.value || "";
      render();
    });

    loadTree(false);
  });
})();
