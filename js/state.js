// js/state.js — Central game constants and initial state schema.
window.FS = window.FS || {};

FS.CONSTANTS = {
  TOTAL_LAPS: 3,
  FIXED_DT: 1 / 60,
  MAX_FRAME_DT: 0.05,
  WORLD_PAD: 360,
  MIN_SPEED_BONUS_KMH: 42,
  LEVEL_TIME_LIMIT: 120
};

FS.DIFFICULTIES = {
  easy:   { label: "Easy",   aiSpeed: 0.85, aiCorner: 0.86, rubber: 0.04 },
  medium: { label: "Medium", aiSpeed: 0.96, aiCorner: 0.95, rubber: 0.06 },
  hard:   { label: "Hard",   aiSpeed: 1.05, aiCorner: 1.02, rubber: 0.05 }
};

FS.RACER_DEFS = [
  { id: 0, name: "YOU", body: "#F5B82E", dark: "#B9820B", cab: "#222A32", isPlayer: true }
];

/**
 * Create a fresh game state object.
 */
FS.createInitialState = function createInitialState() {
  return {
    mode: "title", // "title" | "playing" | "paused"
    trackIdx: 0,
    diffKey: "medium",
    unlockedLevels: 1,

    // Timing & loop bookkeeping
    elapsedTime: 0,
    raceTime: 0,
    countdownTimer: 120,
    timeUpShown: false,
    accumulator: 0,
    lastTimestamp: 0,
    fps: 0,
    _fpsFrames: 0,
    _fpsTimer: 0,

    // Active world objects
    track: null,
    player: null,
    cargo: {
      pickups: [],
      checkpoints: [],
      activeCheckpointIdx: 0,
      deliveries: 0,
      streak: 0
    },
    scoring: {
      score: 0,
      lastLapTime: null,
      bestLapTime: null,
      lapStartTime: 0
    },

    // Camera state
    camera: {
      x: 0,
      y: 0,
      zoom: 0.9
    },

    // Transient UI banner
    banner: {
      text: "",
      color: "#F5B82E",
      timer: 0
    },

    // Viewport dimensions (updated on resize)
    view: {
      width: window.innerWidth,
      height: window.innerHeight,
      dpr: Math.min(2, window.devicePixelRatio || 1)
    }
  };
};
