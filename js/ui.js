// js/ui.js — DOM HUD updates, title screen views, and level selection.
window.FS = window.FS || {};

FS.UI = (() => {
  const els = {};

  function init(callbacks = {}) {
    els.hud = document.getElementById("hud");
    els.titleOverlay = document.getElementById("titleOverlay");
    els.pauseOverlay = document.getElementById("pauseOverlay");
    els.finishOverlay = document.getElementById("finishOverlay");
    els.finishBadge = document.getElementById("finishBadge");
    els.finishTitle = document.getElementById("finishTitle");
    els.finishSub = document.getElementById("finishSub");
    els.sumScore = document.getElementById("sumScore");
    els.sumAccuracy = document.getElementById("sumAccuracy");
    els.sumRunTime = document.getElementById("sumRunTime");
    els.sumTimeBonus = document.getElementById("sumTimeBonus");
    els.hudPickups = document.getElementById("hudPickups");
    els.hudObjectives = document.getElementById("hudObjectives");
    els.menuMainView = document.getElementById("menuMainView");
    els.menuLevelsView = document.getElementById("menuLevelsView");
    els.menuControlsView = document.getElementById("menuControlsView");
    els.levelList = document.getElementById("levelList");

    els.hudLevel = document.getElementById("hudLevel");
    els.hudTime = document.getElementById("hudTime");
    els.hudScore = document.getElementById("hudScore");
    els.hudCheckpoints = document.getElementById("hudCheckpoints");
    els.hudResources = document.getElementById("hudResources");
    els.hudCargoStatus = document.getElementById("hudCargoStatus");
    els.hudSpeed = document.getElementById("hudSpeed");
    els.hudBoostPct = document.getElementById("hudBoostPct");
    els.hudBoostBar = document.getElementById("hudBoostBar");
    els.cargoBadge = document.getElementById("cargoBadge");
    els.bannerText = document.getElementById("bannerText");
    els.bestTimeLabel = document.getElementById("bestTimeLabel");
    els.tutorialBox = document.getElementById("tutorialBox");
    els.tutTitle = document.getElementById("tutTitle");
    els.tutText = document.getElementById("tutText");

    document.getElementById("btnStart").addEventListener("click", callbacks.onStart);
    document.getElementById("btnLevelsPlay").addEventListener("click", callbacks.onStart);
    document.getElementById("btnPause").addEventListener("click", callbacks.onTogglePause);
    document.getElementById("btnRestart").addEventListener("click", callbacks.onRestart);
    document.getElementById("btnReplayTut").addEventListener("click", callbacks.onReplayTutorial);
    document.getElementById("btnResume").addEventListener("click", callbacks.onTogglePause);
    document.getElementById("btnPauseRestart").addEventListener("click", callbacks.onRestart);
    document.getElementById("btnPauseMenu").addEventListener("click", callbacks.onMenu);
    document.getElementById("btnFinishReplay").addEventListener("click", callbacks.onRestart);
    document.getElementById("btnFinishMenu").addEventListener("click", callbacks.onMenu);

    document.getElementById("btnOpenLevels").addEventListener("click", () => showMenuView("levels"));
    document.getElementById("btnOpenControls").addEventListener("click", () => showMenuView("controls"));
    document.getElementById("btnLevelsBack").addEventListener("click", () => showMenuView("main"));
    document.getElementById("btnControlsBack").addEventListener("click", () => showMenuView("main"));

    if (els.levelList) {
      els.levelList.querySelectorAll(".level-card").forEach((card) => {
        card.addEventListener("click", () => {
          const idx = parseInt(card.dataset.track, 10);
          if (card.classList.contains("locked")) return;
          if (callbacks.onSelectTrack) callbacks.onSelectTrack(idx);
          syncLevelCards({ trackIdx: idx, unlockedLevels: callbacks.getUnlockedLevels ? callbacks.getUnlockedLevels() : 1 });
        });
      });
    }
  }

  function showMenuView(view) {
    const views = {
      main: els.menuMainView,
      levels: els.menuLevelsView,
      controls: els.menuControlsView
    };
    Object.entries(views).forEach(([key, el]) => {
      if (!el) return;
      if (key === view) {
        el.classList.remove("hidden-view");
        el.classList.add("active-view");
      } else {
        el.classList.remove("active-view");
        el.classList.add("hidden-view");
      }
    });
  }

  function syncLevelCards(state) {
    if (!els.levelList) return;
    els.levelList.querySelectorAll(".level-card").forEach((card) => {
      const idx = parseInt(card.dataset.track, 10);
      const unlocked = idx < state.unlockedLevels;
      card.disabled = !unlocked;
      card.classList.toggle("locked", !unlocked);
      card.classList.toggle("selected", unlocked && idx === state.trackIdx);

      const status = card.querySelector(".level-status");
      if (status) {
        status.textContent = unlocked ? "PLAY" : "LOCKED";
        status.classList.toggle("status-open", unlocked);
        status.classList.toggle("status-locked", !unlocked);
      }
      const desc = card.querySelector("small");
      if (desc && idx === 1) {
        desc.textContent = unlocked ? "Technical aisle slalom" : "Complete Level 1 to unlock";
      }
    });
  }

  function showOverlay(name) {
    const map = {
      title: els.titleOverlay,
      pause: els.pauseOverlay,
      finish: els.finishOverlay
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
    if (name === "title") showMenuView("main");
    if (els.hud) {
      els.hud.classList.toggle("hidden", name === "title");
    }
    const tc = document.getElementById("touchControls");
    if (tc) {
      tc.classList.toggle("visible", !name);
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

    if (els.hudLevel) els.hudLevel.textContent = String(state.trackIdx + 1);
    if (els.hudLap) els.hudLap.textContent = `${Math.min(FS.CONSTANTS.TOTAL_LAPS, p.lap + 1)} / ${FS.CONSTANTS.TOTAL_LAPS}`;

    // Countdown timer formatted MM:SS
    const rem = Math.max(0, Math.ceil(state.countdownTimer));
    const mm = String(Math.floor(rem / 60)).padStart(2, "0");
    const ss = String(rem % 60).padStart(2, "0");
    els.hudTime.textContent = `${mm}:${ss}`;
    if (els.hudTime.parentElement) {
      els.hudTime.parentElement.classList.toggle("chip-low", rem <= 15);
    }

    els.hudScore.textContent = String(state.scoring.score);
    const totalCp = state.cargo.checkpoints.length || 1;
    if (els.hudCheckpoints) els.hudCheckpoints.textContent = `${state.cargo.deliveries} / ${totalCp}`;
    if (els.hudPickups) els.hudPickups.textContent = String(state.cargo.pickupCount || 0);

    if (els.hudObjectives) {
      els.hudObjectives.innerHTML = state.cargo.checkpoints
        .map((cp) => `<span class="obj-tag ${cp.completed ? "done" : ""}">${cp.completed ? "✓ " : ""}${cp.label} [${cp.requiredLabel}]</span>`)
        .join("");
    }

    const resLeft = state.cargo.resourcesLeft;
    if (els.hudResources) {
      els.hudResources.textContent = String(resLeft);
      if (els.hudResources.parentElement) {
        els.hudResources.parentElement.classList.toggle("chip-low", resLeft <= 2);
      }
    }

    els.hudSpeed.textContent = String(Math.round(p.speed * 0.145));

    const pct = Math.round(p.boost * 100);
    els.hudBoostPct.textContent = p.boostTimer > 0 ? "MAX" : `${pct}%`;
    els.hudBoostBar.style.width = `${p.boostTimer > 0 ? 100 : pct}%`;

    if (els.cargoBadge) {
      els.cargoBadge.classList.toggle("loaded", p.carrying);
      els.cargoBadge.classList.toggle("empty", !p.carrying);
    }
    if (els.hudCargoStatus) {
      els.hudCargoStatus.textContent = p.carrying ? "LOADED" : "EMPTY";
    }
  }

  function showSummary(state, timeBonus) {
    state.mode = "victory";
    const accuracy = Math.round((state.cargo.deliveries / Math.max(1, state.cargo.attempts)) * 100);
    if (els.finishBadge) els.finishBadge.textContent = "Shift Complete";
    if (els.finishTitle) els.finishTitle.innerHTML = 'LEVEL <span>COMPLETE!</span>';
    if (els.finishSub) els.finishSub.textContent = "All warehouse checkpoints delivered.";
    if (els.sumScore) els.sumScore.textContent = String(state.scoring.score);
    if (els.sumAccuracy) els.sumAccuracy.textContent = `${accuracy}%`;
    if (els.sumRunTime) els.sumRunTime.textContent = FS.Scoring.formatTime(state.raceTime);
    if (els.sumTimeBonus) els.sumTimeBonus.textContent = `+${timeBonus}`;
    showOverlay("finish");
  }

  function showDefeat(state, reason) {
    state.mode = "defeat";
    const accuracy = Math.round((state.cargo.deliveries / Math.max(1, state.cargo.attempts)) * 100);
    if (els.finishBadge) els.finishBadge.textContent = "Shift Failed";
    if (els.finishTitle) els.finishTitle.innerHTML = 'RUN <span>FAILED</span>';
    if (els.finishSub) els.finishSub.textContent = reason;
    if (els.sumScore) els.sumScore.textContent = String(state.scoring.score);
    if (els.sumAccuracy) els.sumAccuracy.textContent = `${accuracy}%`;
    if (els.sumRunTime) els.sumRunTime.textContent = FS.Scoring.formatTime(state.raceTime);
    if (els.sumTimeBonus) els.sumTimeBonus.textContent = "+0";
    showOverlay("finish");
  }

  function updateTutorial(state) {
    if (!els.tutorialBox) return;
    const tut = state.tutorial;
    const show = Boolean(tut && tut.active && !tut.completed);
    els.tutorialBox.classList.toggle("hidden", !show);
    if (!show) return;
    const stepData = FS.Tutorial.STEPS[tut.step];
    if (stepData) {
      els.tutTitle.textContent = stepData.title;
      els.tutText.textContent = stepData.text;
    }
  }

  return { init, showMenuView, syncLevelCards, showOverlay, showSummary, showDefeat, updateBestLabel, showBanner, updateBanner, updateHUD, updateTutorial };
})();
