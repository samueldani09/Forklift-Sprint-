// js/input.js — Keyboard & mobile touch controls with browser-action prevention.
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
  let interactPressed = false;
  let forkTogglePressed = false;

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

  const PREVENT_CODES = new Set([
    ...Object.keys(KEY_MAP),
    "KeyE",
    "KeyF",
    "KeyQ",
    "KeyP",
    "KeyR",
    "Escape"
  ]);

  function init(callbacks = {}) {
    window.addEventListener("keydown", (e) => {
      if (PREVENT_CODES.has(e.code)) {
        e.preventDefault();
      }

      const mapped = KEY_MAP[e.code];
      if (mapped) {
        if (mapped === "action" && !keys.action) actionPressed = true;
        keys[mapped] = true;
        return;
      }

      if (e.code === "KeyE" && !e.repeat) {
        interactPressed = true;
      } else if ((e.code === "KeyF" || e.code === "KeyQ") && !e.repeat) {
        forkTogglePressed = true;
      } else if ((e.code === "KeyP" || e.code === "Escape") && !e.repeat) {
        if (callbacks.onTogglePause) callbacks.onTogglePause();
      } else if (e.code === "KeyR" && !e.repeat) {
        if (callbacks.onRestart) callbacks.onRestart();
      }
    });

    window.addEventListener("keyup", (e) => {
      const mapped = KEY_MAP[e.code];
      if (mapped) keys[mapped] = false;
    });

    window.addEventListener("blur", clearAll);

    // Bind on-screen touch buttons
    document.querySelectorAll(".t-btn").forEach((btn) => {
      const k = btn.dataset.key;
      const on = (ev) => {
        ev.preventDefault();
        btn.classList.add("pressed");
        if (k === "action") {
          actionPressed = true;
          keys.action = true;
        } else if (k === "interact") {
          interactPressed = true;
        } else if (k === "fork") {
          forkTogglePressed = true;
        } else if (k in keys) {
          keys[k] = true;
        }
      };
      const off = (ev) => {
        ev.preventDefault();
        btn.classList.remove("pressed");
        if (k in keys) keys[k] = false;
      };
      btn.addEventListener("touchstart", on, { passive: false });
      btn.addEventListener("touchend", off, { passive: false });
      btn.addEventListener("touchcancel", off, { passive: false });
      btn.addEventListener("mousedown", on);
      btn.addEventListener("mouseup", off);
      btn.addEventListener("mouseleave", off);
    });
  }

  function clearAll() {
    keys.up = false;
    keys.down = false;
    keys.left = false;
    keys.right = false;
    keys.drift = false;
    keys.action = false;
    actionPressed = false;
    interactPressed = false;
    forkTogglePressed = false;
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

  function consumeInteract() {
    const fired = interactPressed;
    interactPressed = false;
    return fired;
  }

  function consumeForkToggle() {
    const fired = forkTogglePressed;
    forkTogglePressed = false;
    return fired;
  }

  return {
    init,
    clearAll,
    getControls,
    consumeAction,
    consumeInteract,
    consumeForkToggle
  };
})();
