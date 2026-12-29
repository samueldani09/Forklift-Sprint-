// js/scoring.js — Speed-balanced scoring, fair penalties, time bonus, and summary stats.
window.FS = window.FS || {};

FS.Scoring = (() => {
  function reset(state) {
    state.scoring = {
      score: 0,
      speedBonuses: 0,
      penalties: 0,
      collisionCount: 0,
      lastLapTime: null,
      bestLapTime: null,
      lapStartTime: 0,
      overtimeTick: 0
    };
  }

  function applyDelta(state, delta) {
    state.scoring.score = Math.max(0, state.scoring.score + delta);
  }

  function addPickup(state) {
    applyDelta(state, 50);
  }

  function addDelivery(state, fastBonus, cleanRun) {
    const streakMult = 1 + Math.min(3, state.cargo.streak) * 0.25;
    const base = 200;
    let pts = Math.round(base * streakMult);
    // Speed bonus only awarded for controlled driving (no recent collision)
    if (fastBonus && cleanRun) {
      pts += 80;
      state.scoring.speedBonuses += 1;
    }
    applyDelta(state, pts);
  }

  function addCollisionPenalty(state) {
    state.scoring.collisionCount += 1;
    state.scoring.penalties += 25;
    applyDelta(state, -25);
  }

  function addDropPenalty(state) {
    state.scoring.penalties += 30;
    applyDelta(state, -30);
  }

  function addWrongDeliveryPenalty(state) {
    state.scoring.penalties += 40;
    applyDelta(state, -40);
  }

  function addTimeBonus(state) {
    const bonus = Math.max(0, Math.round(state.countdownTimer * 5));
    applyDelta(state, bonus);
    return bonus;
  }

  function tickDelayPenalty(state, dt) {
    if (state.countdownTimer > 0) return;
    state.scoring.overtimeTick += dt;
    if (state.scoring.overtimeTick >= 2.0) {
      state.scoring.overtimeTick -= 2.0;
      state.scoring.penalties += 5;
      applyDelta(state, -5);
    }
  }

  function recordLap(state) {
    const lapTime = state.raceTime - state.scoring.lapStartTime;
    state.scoring.lastLapTime = lapTime;
    state.scoring.lapStartTime = state.raceTime;

    if (state.scoring.bestLapTime === null || lapTime < state.scoring.bestLapTime) {
      state.scoring.bestLapTime = lapTime;
      saveBestLap(state.trackIdx, state.diffKey, lapTime);
    }
  }

  function key(trackIdx, diffKey) {
    return `forklift_sprint_best_lap_${trackIdx}_${diffKey}`;
  }

  function getBestLap(trackIdx, diffKey) {
    try {
      const val = localStorage.getItem(key(trackIdx, diffKey));
      return val ? parseFloat(val) : null;
    } catch {
      return null;
    }
  }

  function saveBestLap(trackIdx, diffKey, sec) {
    try {
      const cur = getBestLap(trackIdx, diffKey);
      if (cur === null || sec < cur) {
        localStorage.setItem(key(trackIdx, diffKey), sec.toFixed(2));
      }
    } catch {
      // Ignore storage errors
    }
  }

  function formatTime(sec) {
    if (sec === null || !Number.isFinite(sec)) return "--:--.-";
    const m = Math.floor(sec / 60);
    const s = Math.floor(sec % 60);
    const d = Math.floor((sec % 1) * 10);
    return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}.${d}`;
  }

  return {
    reset,
    addPickup,
    addDelivery,
    addCollisionPenalty,
    addDropPenalty,
    addWrongDeliveryPenalty,
    addTimeBonus,
    tickDelayPenalty,
    recordLap,
    getBestLap,
    saveBestLap,
    formatTime
  };
})();
