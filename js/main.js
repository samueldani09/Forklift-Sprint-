// js/main.js — Application entry point and fixed-timestep animation loop.
window.FS = window.FS || {};

(() => {
  const state = FS.createInitialState();

  function loadTrack() {
    state.track = FS.Levels.buildTrack(state.trackIdx);
    FS.Renderer.bakeTrack(state.track);
    state.player = FS.Physics.createPlayerRacer(state.track);
    FS.Cargo.initForTrack(state);
    FS.Scoring.reset(state);
    FS.Tutorial.reset(state);

    state.raceTime = 0;
    state.countdownTimer = state.track.def.timeLimit || FS.CONSTANTS.LEVEL_TIME_LIMIT;
    state.timeUpShown = false;
    state.camera.x = state.player.x;
    state.camera.y = state.player.y;
    FS.UI.updateBestLabel(state);
    FS.UI.updateHUD(state);
  }

  function startGame() {
    loadTrack();
    state.mode = "playing";
    FS.Input.clearAll();
    FS.UI.showOverlay(null);
    const introMsg = state.trackIdx === 0
      ? "PICK UP CARGO → DELIVER TO MATCHING BAY"
      : "SPRINT STARTED!";
    FS.UI.showBanner(state, introMsg, "#F5B82E", 1.8);
  }

  function goToMenu() {
    state.mode = "title";
    FS.Input.clearAll();
    loadTrack();
    FS.UI.showOverlay("title");
  }

  function togglePause() {
    if (state.mode === "playing") {
      state.mode = "paused";
      FS.UI.showOverlay("pause");
    } else if (state.mode === "paused") {
      state.mode = "playing";
      FS.UI.showOverlay(null);
    }
  }

  function step(dt) {
    state.elapsedTime += dt;
    if (state.mode === "paused") return;

    if (state.mode === "playing") {
      state.raceTime += dt;
      if (state.countdownTimer > 0) {
        state.countdownTimer = Math.max(0, state.countdownTimer - dt);
        if (state.countdownTimer === 0 && !state.timeUpShown) {
          state.timeUpShown = true;
          FS.UI.showDefeat(state, "Time expired before all cargo was delivered.");
          return;
        }
      }

      // Check unrecoverable resource shortage
      if (
        state.cargo.resourcesLeft <= 0 &&
        !state.player.carrying &&
        state.cargo.deliveries < state.cargo.checkpoints.length
      ) {
        FS.UI.showDefeat(state, "Out of handling units with no cargo on forks.");
        return;
      }
    }

    FS.Physics.step(state, dt);
    FS.Cargo.update(state, dt);
    FS.Tutorial.update(state, dt);
    FS.Renderer.updateCamera(state, dt);
    FS.UI.updateBanner(state, dt);

    if (state.mode === "playing") {
      FS.UI.updateHUD(state);
    }
  }

  function loop(timestamp) {
    if (!state.lastTimestamp) state.lastTimestamp = timestamp;
    const rawDt = Math.min(FS.CONSTANTS.MAX_FRAME_DT, (timestamp - state.lastTimestamp) / 1000);
    state.lastTimestamp = timestamp;

    // FPS tracking
    state._fpsFrames += 1;
    state._fpsTimer += rawDt;
    if (state._fpsTimer >= 0.5) {
      state.fps = Math.round(state._fpsFrames / state._fpsTimer);
      state._fpsFrames = 0;
      state._fpsTimer = 0;
    }

    // Fixed-timestep update loop
    state.accumulator += rawDt;
    while (state.accumulator >= FS.CONSTANTS.FIXED_DT) {
      step(FS.CONSTANTS.FIXED_DT);
      state.accumulator -= FS.CONSTANTS.FIXED_DT;
    }

    FS.Renderer.render(state);
    requestAnimationFrame(loop);
  }

  function bootstrap() {
    const canvas = document.getElementById("gameCanvas");
    FS.Renderer.init(canvas);
    FS.Renderer.resize(state);
    window.addEventListener("resize", () => FS.Renderer.resize(state));

    FS.Input.init({
      onTogglePause: togglePause,
      onRestart: () => {
        if (state.mode === "playing" || state.mode === "paused" || state.mode === "victory" || state.mode === "defeat") {
          startGame();
        }
      }
    });

    FS.UI.init({
      onStart: startGame,
      onTogglePause: togglePause,
      onRestart: startGame,
      onReplayTutorial: () => FS.Tutorial.replay(state),
      onMenu: goToMenu,
      onSelectTrack: (idx) => {
        if (idx >= state.unlockedLevels) return;
        state.trackIdx = idx;
        loadTrack();
      },
      getUnlockedLevels: () => state.unlockedLevels
    });

    try {
      const saved = parseInt(localStorage.getItem("forklift_sprint_unlocked") || "1", 10);
      if (Number.isFinite(saved) && saved >= 1) state.unlockedLevels = saved;
    } catch {}

    loadTrack();
    FS.UI.syncLevelCards(state);
    FS.UI.showOverlay("title");
    requestAnimationFrame(loop);
  }

  // Expose state for debugging/inspection in DevTools
  FS.state = state;
  bootstrap();
})();
