// js/input.js — Keyboard input handling with edge-triggered action flags.
window.FS = window.FS || {};

FS.Input = (() => {
  const keys = {
    up: false,
    down: false,
    left: false,
    right: false,
    drift: false,
    action: false
  };

  let actionPressed = false;
  let hornPressed = false;

  const KEY_MAP = {
    KeyW: "up",
    ArrowUp: "up",
    KeyS: "down",
    ArrowDown: "down",
    KeyA: "left",
    ArrowLeft: "left",
    KeyD: "right",
    ArrowRight: "right",
    ShiftLeft: "drift",
    ShiftRight: "drift",
    Space: "action"
  };

  function init(callbacks = {}) {
    window.addEventListener("keydown", (e) => {
      const mapped = KEY_MAP[e.code];
      if (mapped) {
        e.preventDefault();
        if (mapped === "action" && !keys.action) actionPressed = true;
        keys[mapped] = true;
        return;
      }

      if (e.code === "KeyH") {
        hornPressed = true;
      } else if (e.code === "KeyP" || e.code === "Escape") {
        if (callbacks.onTogglePause) callbacks.onTogglePause();
      } else if (e.code === "KeyR") {
        if (callbacks.onRestart) callbacks.onRestart();
      }
    });

    window.addEventListener("keyup", (e) => {
      const mapped = KEY_MAP[e.code];
      if (mapped) keys[mapped] = false;
    });

    window.addEventListener("blur", clearAll);
  }

  function clearAll() {
    keys.up = false;
    keys.down = false;
    keys.left = false;
    keys.right = false;
    keys.drift = false;
    keys.action = false;
    actionPressed = false;
    hornPressed = false;
  }

  function getControls() {
    return {
      throttle: (keys.up ? 1 : 0) - (keys.down ? 1 : 0),
      steer: (keys.right ? 1 : 0) - (keys.left ? 1 : 0),
      drift: keys.drift
    };
  }

  function consumeAction() {
    const fired = actionPressed;
    actionPressed = false;
    return fired;
  }

  function consumeHorn() {
    const fired = hornPressed;
    hornPressed = false;
    return fired;
  }

  return { init, clearAll, getControls, consumeAction, consumeHorn };
})();
