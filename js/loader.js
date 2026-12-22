/**
 * ============================================
 * DATA LOADER (AUTO-DISCOVERS GITHUB data/ JSONs)
 * Upload any .json inside data/ on GitHub and it
 * appears automatically on index.html!
 * ============================================
 */
window.AppLoader = {
  // Your GitHub repository details (change only if repo moves)
  githubRepo: "UPSC-Study/Test",
  githubBranch: "main",
  dataFolder: "data",

  getParams() {
    const params = new URLSearchParams(window.location.search);
    return {
      testId: params.get("test"),
      file: params.get("file"),
      mode: params.get("mode"),
    };
  },

  /**
   * Lists all .json test files in GitHub's `data/` folder
   * (ignores `tests.json` registry file if present).
   */
  async fetchGitHubTestFiles() {
    const apiUrl = `https://api.github.com/repos/${this.githubRepo}/contents/${this.dataFolder}?ref=${this.githubBranch}`;
    const res = await fetch(apiUrl, { cache: "no-store" });
    if (!res.ok) throw new Error("GitHub API error: " + res.status);
    const items = await res.json();
    if (!Array.isArray(items)) return [];

    return items
      .filter(
        (item) =>
          item.type === "file" &&
          item.name.toLowerCase().endsWith(".json") &&
          item.name.toLowerCase() !== "tests.json"
      )
      .map((item) => ({
        name: item.name,
        path: `${this.dataFolder}/${item.name}`,
      }))
      .sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }));
  },

  /**
   * Discovers all tests automatically from GitHub `data/` folder,
   * falling back to `data/tests.json` only if GitHub API fails.
   */
  async discoverTests() {
    try {
      const files = await this.fetchGitHubTestFiles();
      if (files.length > 0) {
        const tests = await Promise.all(
          files.map(async (f) => {
            try {
              const data = await this.loadTest(f.path);
              const qCount = data.questions.length;
              const dayLabel = f.name
                .replace(/\.json$/i, "")
                .replace(/[_-]+/g, " ")
                .replace(/\b\w/g, (c) => c.toUpperCase());

              return {
                id: data.id || f.name.replace(/\.json$/i, ""),
                file: f.path,
                day: dayLabel,
                title: data.title || dayLabel,
                subject: data.subject || "General Studies",
                source: data.source || "UPSC Prelims",
                questionsCount: qCount,
                durationMinutes: Math.ceil(qCount * window.APP_CONFIG.timer.minutesPerQuestion),
                plan: data.plan || "free",
                schedule: data.schedule || "",
              };
            } catch (e) {
              return null;
            }
          })
        );
        const validTests = tests.filter(Boolean);
        if (validTests.length > 0) return validTests;
      }
    } catch (err) {
      // Fall back to data/tests.json below if GitHub API is unreachable/rate-limited
    }

    const res = await fetch("data/tests.json", { cache: "no-store" });
    if (!res.ok) throw new Error("No tests found in GitHub data/ folder.");
    const registry = await res.json();
    return registry.tests || [];
  },

  async resolveTestFile() {
    const { testId, file } = this.getParams();
    if (file) {
      return { file, meta: null };
    }

    const tests = await this.discoverTests();
    if (testId) {
      const match = tests.find((t) => t.id === testId);
      if (match) return { file: match.file, meta: match };
    }
    if (tests.length > 0) {
      return { file: tests[0].file, meta: tests[0] };
    }
    throw new Error("No test JSON files found inside the data/ folder.");
  },

  async loadTest(filePath) {
    const res = await fetch(filePath, { cache: "no-store" });
    if (!res.ok) throw new Error(`Failed to load test file: ${filePath}`);
    const data = await res.json();
    if (!data || !Array.isArray(data.questions)) {
      throw new Error("Invalid test JSON format (missing questions array).");
    }
    return data;
  },
};
