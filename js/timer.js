/**
 * ============================================
 * COUNTDOWN TIMER (ULTA GINTI)
 * Auto-submits when time reaches 00:00
 * ============================================
 */
window.AppTimer = {
  intervalId: null,
  paused: false,
  onExpireCallback: null,

  start(onExpire) {
    this.stop();
    this.paused = false;
    this.onExpireCallback = onExpire;
    this.render();

    this.intervalId = setInterval(() => {
      if (this.paused || !window.AppState.started || window.AppState.finished) return;

      window.AppState.remainingSeconds -= 1;
      if (window.AppState.remainingSeconds <= 0) {
        window.AppState.remainingSeconds = 0;
        this.render();
        this.stop();
        if (typeof this.onExpireCallback === "function") {
          this.onExpireCallback();
        }
        return;
      }

      this.render();
      if (window.AppState.remainingSeconds % 5 === 0) {
        window.AppState.save();
      }
    }, 1000);
  },

  togglePause() {
    this.paused = !this.paused;
    const pauseBtn = document.getElementById("timer-pause-btn");
    if (pauseBtn) {
      pauseBtn.textContent = this.paused ? "▶" : "⏸";
      pauseBtn.title = this.paused ? "Resume Timer" : "Pause Timer";
    }
    window.AppUtils.showToast(this.paused ? "Timer paused" : "Timer resumed");
  },

  stop() {
    if (this.intervalId) {
      clearInterval(this.intervalId);
      this.intervalId = null;
    }
  },

  render() {
    const pill = document.getElementById("timer-pill");
    const display = document.getElementById("timer-display");
    if (!display || !pill) return;

    const secs = window.AppState.remainingSeconds;
    display.textContent = window.AppUtils.formatTime(secs);

    pill.classList.remove("warning", "danger");
    if (secs <= window.APP_CONFIG.timer.dangerThresholdSeconds) {
      pill.classList.add("danger");
    } else if (secs <= window.APP_CONFIG.timer.warningThresholdSeconds) {
      pill.classList.add("warning");
    }
  },
};
