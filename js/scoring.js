// js/scoring.js — Score calculation, lap timing, and localStorage best times.
window.FS = window.FS || {};

FS.Scoring = (() => {
  function reset(state) {
    state.scoring = {
      score: 0,
      lastLapTime: null,
      bestLapTime: null,
      lapStartTime: 0
    };
  }

  function addPickup(state) {
    state.scoring.score += 50;
  }

  function addDelivery(state, fastBonus) {
    const streakMult = 1 + Math.min(3, state.cargo.streak) * 0.25;
    const base = fastBonus ? 200 : 120;
    state.scoring.score += Math.round(base * streakMult);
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
      // Ignore storage errors in restricted contexts
    }
  }

  function formatTime(sec) {
    if (sec === null || !Number.isFinite(sec)) return "--:--.-";
    const m = Math.floor(sec / 60);
    const s = Math.floor(sec % 60);
    const d = Math.floor((sec % 1) * 10);
    return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}.${d}`;
  }

  return { reset, addPickup, addDelivery, recordLap, getBestLap, saveBestLap, formatTime };
})();
