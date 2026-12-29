// js/ui.js — DOM HUD updates, overlays, and selector controls.
window.FS = window.FS || {};

FS.UI = (() => {
  const els = {};

  function init(callbacks = {}) {
    els.hud = document.getElementById("hud");
    els.titleOverlay = document.getElementById("titleOverlay");
    els.pauseOverlay = document.getElementById("pauseOverlay");
    els.hudLap = document.getElementById("hudLap");
    els.hudTime = document.getElementById("hudTime");
    els.hudScore = document.getElementById("hudScore");
    els.hudDrops = document.getElementById("hudDrops");
    els.hudSpeed = document.getElementById("hudSpeed");
    els.hudBoostPct = document.getElementById("hudBoostPct");
    els.hudBoostBar = document.getElementById("hudBoostBar");
    els.cargoBadge = document.getElementById("cargoBadge");
    els.bannerText = document.getElementById("bannerText");
    els.bestTimeLabel = document.getElementById("bestTimeLabel");

    document.getElementById("btnStart").addEventListener("click", callbacks.onStart);
    document.getElementById("btnPause").addEventListener("click", callbacks.onTogglePause);
    document.getElementById("btnRestart").addEventListener("click", callbacks.onRestart);
    document.getElementById("btnResume").addEventListener("click", callbacks.onTogglePause);
    document.getElementById("btnPauseRestart").addEventListener("click", callbacks.onRestart);
    document.getElementById("btnPauseMenu").addEventListener("click", callbacks.onMenu);

    document.querySelectorAll("#trackPills .pill").forEach((btn) => {
      btn.addEventListener("click", () => {
        document.querySelectorAll("#trackPills .pill").forEach((b) => b.classList.remove("selected"));
        btn.classList.add("selected");
        if (callbacks.onSelectTrack) callbacks.onSelectTrack(parseInt(btn.dataset.track, 10));
      });
    });

    document.querySelectorAll("#diffPills .pill").forEach((btn) => {
      btn.addEventListener("click", () => {
        document.querySelectorAll("#diffPills .pill").forEach((b) => b.classList.remove("selected"));
        btn.classList.add("selected");
        if (callbacks.onSelectDiff) callbacks.onSelectDiff(btn.dataset.diff);
      });
    });
  }

  function showOverlay(name) {
    const map = {
      title: els.titleOverlay,
      pause: els.pauseOverlay
    };
    Object.entries(map).forEach(([key, el]) => {
      if (!el) return;
      if (key === name) {
        el.classList.remove("hidden");
        el.classList.add("active");
      } else {
        el.classList.add("hidden");
        el.classList.remove("active");
      }
    });
    if (els.hud) {
      els.hud.classList.toggle("hidden", name === "title");
    }
  }

  function updateBestLabel(state) {
    if (!els.bestTimeLabel) return;
    const best = FS.Scoring.getBestLap(state.trackIdx, state.diffKey);
    els.bestTimeLabel.textContent = `BEST LAP: ${FS.Scoring.formatTime(best)}`;
  }

  function showBanner(state, text, color = "#F5B82E", duration = 1.2) {
    state.banner.text = text;
    state.banner.color = color;
    state.banner.timer = duration;
    if (els.bannerText) {
      els.bannerText.textContent = text;
      els.bannerText.style.color = color;
      els.bannerText.style.borderColor = color;
      els.bannerText.style.opacity = "1";
    }
  }

  function updateBanner(state, dt) {
    if (state.banner.timer > 0) {
      state.banner.timer -= dt;
      if (state.banner.timer <= 0 && els.bannerText) {
        els.bannerText.style.opacity = "0";
      }
    }
  }

  function updateHUD(state) {
    const p = state.player;
    if (!p) return;

    els.hudLap.textContent = `${Math.min(FS.CONSTANTS.TOTAL_LAPS, p.lap + 1)} / ${FS.CONSTANTS.TOTAL_LAPS}`;
    els.hudTime.textContent = FS.Scoring.formatTime(state.raceTime);
    els.hudScore.textContent = String(state.scoring.score);
    els.hudDrops.textContent = String(state.cargo.deliveries);
    els.hudSpeed.textContent = String(Math.round(p.speed * 0.145));

    const pct = Math.round(p.boost * 100);
    els.hudBoostPct.textContent = p.boostTimer > 0 ? "BOOST!" : `${pct}%`;
    els.hudBoostBar.style.width = `${p.boostTimer > 0 ? 100 : pct}%`;
    els.cargoBadge.classList.toggle("hidden", !p.carrying);
  }

  return { init, showOverlay, updateBestLabel, showBanner, updateBanner, updateHUD };
})();
