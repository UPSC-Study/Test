/**
 * ============================================
 * DATA LOADER (tests.json & test JSON files)
 * Supports GitHub Pages fetch + local URL params
 * ============================================
 */
window.AppLoader = {
  async loadRegistry() {
    const res = await fetch("data/tests.json", { cache: "no-store" });
    if (!res.ok) throw new Error("Could not load data/tests.json");
    return await res.json();
  },

  getParams() {
    const params = new URLSearchParams(window.location.search);
    return {
      testId: params.get("test"),
      file: params.get("file"),
      mode: params.get("mode"),
    };
  },

  async resolveTestFile() {
    const { testId, file } = this.getParams();
    if (file) {
      return { file, meta: null };
    }
    try {
      const registry = await this.loadRegistry();
      if (testId && Array.isArray(registry.tests)) {
        const match = registry.tests.find((t) => t.id === testId);
        if (match) return { file: match.file, meta: match };
      }
      if (registry.tests && registry.tests.length > 0) {
        return { file: registry.tests[0].file, meta: registry.tests[0] };
      }
    } catch (err) {
      // Fallback to default test file if registry fails
    }
    return { file: window.APP_CONFIG.defaults.defaultTestFile, meta: null };
  },

  async loadTest(filePath) {
    const res = await fetch(filePath, { cache: "no-store" });
    if (!res.ok) throw new Error(`Failed to fetch test file: ${filePath}`);
    const data = await res.json();
    if (!data || !Array.isArray(data.questions)) {
      throw new Error("Invalid test JSON format (missing questions array).");
    }
    return data;
  },

  parseUploadedFile(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => {
        try {
          const parsed = JSON.parse(reader.result);
          if (!parsed || !Array.isArray(parsed.questions)) {
            reject(new Error("Invalid JSON: 'questions' array not found."));
            return;
          }
          resolve(parsed);
        } catch (err) {
          reject(new Error("Could not parse JSON file."));
        }
      };
      reader.onerror = () => reject(new Error("File reading failed."));
      reader.readAsText(file, "UTF-8");
    });
  },
};
