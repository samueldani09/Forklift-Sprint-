// js/tutorial.js — Step-by-step interactive Level 1 tutorial with replay support.
window.FS = window.FS || {};

FS.Tutorial = (() => {
  const STEPS = [
    {
      title: "1/6 • Drive Forward",
      text: "Hold W or ↑ to accelerate."
    },
    {
      title: "2/6 • Steer Forklift",
      text: "Press A / D or ← / → to turn."
    },
    {
      title: "3/6 • Brake & Reverse",
      text: "Press S or ↓ to brake or reverse."
    },
    {
      title: "4/6 • Align & Lift Cargo",
      text: "Face a cargo box with your forks to pick it up."
    },
    {
      title: "5/6 • Transport Cargo",
      text: "Carry the box toward its matching green Drop Bay."
    },
    {
      title: "6/6 • Checkpoint Delivery",
      text: "Drive through the matching CP zone to deliver!"
    }
  ];

  function reset(state) {
    const active = state.trackIdx === 0;
    state.tutorial = {
      active,
      step: 0,
      completed: false,
      driveTime: 0,
      steerTime: 0,
      brakeTime: 0,
      transportTime: 0
    };
    FS.UI.updateTutorial(state);
  }

  function replay(state) {
    state.tutorial = {
      active: true,
      step: 0,
      completed: false,
      driveTime: 0,
      steerTime: 0,
      brakeTime: 0,
      transportTime: 0
    };
    FS.UI.updateTutorial(state);
    FS.UI.showBanner(state, "TUTORIAL RESTARTED", "#F5B82E", 1.0);
  }

  function update(state, dt) {
    const tut = state.tutorial;
    if (!tut || !tut.active || tut.completed || state.mode !== "playing") return;

    const p = state.player;
    const ctrl = FS.Input.getControls();

    switch (tut.step) {
      case 0: // Drive forward
        if (ctrl.throttle > 0 && p.speed > 40) {
          tut.driveTime += dt;
          if (tut.driveTime >= 0.45) tut.step = 1;
        }
        break;
      case 1: // Steer
        if (Math.abs(ctrl.steer) > 0 && p.speed > 25) {
          tut.steerTime += dt;
          if (tut.steerTime >= 0.35) tut.step = 2;
        }
        break;
      case 2: // Brake / Reverse
        if (ctrl.throttle < 0) {
          tut.brakeTime += dt;
          if (tut.brakeTime >= 0.25) tut.step = 3;
        }
        break;
      case 3: // Align & lift cargo
        if (p.carrying) tut.step = 4;
        break;
      case 4: // Transport cargo
        if (p.carrying && p.speed > 35) {
          tut.transportTime += dt;
          if (tut.transportTime >= 0.5) tut.step = 5;
        }
        break;
      case 5: // Checkpoint delivery
        if (state.cargo.deliveries >= 1) {
          tut.completed = true;
          tut.active = false;
          FS.UI.showBanner(state, "TUTORIAL COMPLETE!", "#2DF29B", 1.6);
        }
        break;
    }

    FS.UI.updateTutorial(state);
  }

  return { STEPS, reset, replay, update };
})();
