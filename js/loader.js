/**
 * ============================================
 * DATA LOADER (v7 — PRIVATE GITHUB + GUEST MODE)
 * - Public catalog metadata from `/api/catalog`
 * - Logged-in test load from `/api/tests/:id?mode=...`
 * - Guest test load from `/api/guest/tests/:id?guest_uid=...&mode=...`
 * ============================================
 */
window.AppLoader = {
  getApiBase() {
    const raw = (window.LEADERBOARD_CONFIG && window.LEADERBOARD_CONFIG.apiBaseUrl) || "";
    return raw.replace(/\/+$/, "");
  },

  getParams() {
    const params = new URLSearchParams(window.location.search);
    return {
      testId: params.get("test"),
      file: params.get("file"),
      mode: params.get("mode"),
    };
  },

  async discoverTests() {
    const base = this.getApiBase();
    if (!base.startsWith("https://")) {
      throw new Error("Worker URL js/leaderboard-config.js mein set nahi hai.");
    }
    const res = await fetch(`${base}/api/catalog`, { cache: "no-store" });
    if (!res.ok) {
      throw new Error("Server se test list load nahi ho payi (HTTP " + res.status + ").");
    }
    const data = await res.json();
    if (!data.ok || !Array.isArray(data.tests)) {
      throw new Error("Test catalog format galat hai.");
    }
    return data.tests;
  },

  async resolveTestMeta() {
    const { testId, file } = this.getParams();
    const tests = await this.discoverTests();
    if (tests.length === 0) {
      throw new Error("Private GitHub Repo mein abhi koi test JSON upload nahi hai.");
    }

    if (testId) {
      const clean = String(testId).toLowerCase().replace(/[^a-z0-9_-]/g, "_");
      const match = tests.find(
        (t) =>
          t.id === clean ||
          t.r2_key.replace(/\.json$/i, "").toLowerCase() === clean
      );
      if (match) return match;
    }

    if (file) {
      const fname = String(file).split("/").pop().replace(/\.json$/i, "").toLowerCase();
      const match = tests.find(
        (t) =>
          t.r2_key.replace(/\.json$/i, "").toLowerCase() === fname ||
          t.id === fname
      );
      if (match) return match;
    }

    return tests[0];
  },

  async loadProtectedTest(testId, mode) {
    const base = this.getApiBase();
    const token = window.AppLeaderboard?.getToken?.() || "";
    if (!token) {
      const err = new Error("Login required");
      err.needLogin = true;
      throw err;
    }

    const res = await fetch(
      `${base}/api/tests/${encodeURIComponent(testId)}?mode=${encodeURIComponent(mode)}`,
      {
        cache: "no-store",
        headers: { Authorization: `Bearer ${token}` },
      }
    );

    if (res.status === 401) {
      window.AppLeaderboard?.clearSession?.();
      const err = new Error("Session expired. Please login again.");
      err.needLogin = true;
      throw err;
    }

    const data = await res.json();
    if (!res.ok || !data.ok || !data.test || !Array.isArray(data.test.questions)) {
      throw new Error(data.error || "Test load nahi ho paya.");
    }

    return { test: data.test, meta: data.meta, answersStripped: Boolean(data.answersStripped) };
  },

  async loadGuestTest(testId, guestUid, mode) {
    const base = this.getApiBase();
    const res = await fetch(
      `${base}/api/guest/tests/${encodeURIComponent(testId)}?guest_uid=${encodeURIComponent(guestUid)}&mode=${encodeURIComponent(mode)}`,
      { cache: "no-store" }
    );
    const data = await res.json();
    if (!res.ok || !data.ok || !data.test || !Array.isArray(data.test.questions)) {
      throw new Error(data.error || "Guest test load nahi ho paya.");
    }
    return { test: data.test, meta: data.meta, answersStripped: Boolean(data.answersStripped) };
  },
};
