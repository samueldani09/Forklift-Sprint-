// js/cargo.js — Cargo pickup zones and delivery checkpoints on single-screen map.
window.FS = window.FS || {};

FS.Cargo = (() => {
  function initForTrack(state) {
    const def = state.track.def;

    const pickups = def.cargoZones.map((cz, i) => ({
      id: i,
      x: cz.x,
      y: cz.y,
      angle: cz.angle || 0,
      active: true,
      respawnTimer: 0
    }));

    const checkpoints = def.checkpoints.map((cp, i) => ({
      id: i,
      x: cp.x,
      y: cp.y,
      w: cp.w,
      h: cp.h,
      angle: cp.angle || 0,
      label: cp.label || `CP ${i + 1}`
    }));

    state.cargo = {
      pickups,
      checkpoints,
      activeCheckpointIdx: 0,
      deliveries: 0,
      streak: 0
    };
  }

  function update(state, dt) {
    const { player, cargo } = state;

    for (const p of cargo.pickups) {
      if (!p.active) {
        p.respawnTimer -= dt;
        if (p.respawnTimer <= 0) {
          p.active = true;
          p.respawnTimer = 0;
        }
      }
    }

    if (!player || state.mode !== "playing") return;

    const cos = Math.cos(player.angle);
    const sin = Math.sin(player.angle);
    const forkX = player.x + cos * 22;
    const forkY = player.y + sin * 22;

    if (!player.carrying) {
      for (const p of cargo.pickups) {
        if (!p.active) continue;
        if (Math.hypot(forkX - p.x, forkY - p.y) < 32 || Math.hypot(player.x - p.x, player.y - p.y) < 28) {
          p.active = false;
          p.respawnTimer = 7.5;
          player.carrying = true;
          FS.Scoring.addPickup(state);
          FS.UI.showBanner(state, "CARGO LOADED — HIT DROP BAY", "#F5B82E", 1.2);
          break;
        }
      }
      return;
    }

    for (const cp of cargo.checkpoints) {
      if (
        Math.abs(player.x - cp.x) < cp.w * 0.5 &&
        Math.abs(player.y - cp.y) < cp.h * 0.5
      ) {
        const speedKmh = Math.round(player.speed * 0.145);
        const fastDelivery = speedKmh >= FS.CONSTANTS.MIN_SPEED_BONUS_KMH;

        player.carrying = false;
        player.boost = 1.0;
        player.boostTimer = fastDelivery ? 1.7 : 1.05;
        cargo.deliveries += 1;
        cargo.streak = fastDelivery ? cargo.streak + 1 : 0;

        FS.Scoring.addDelivery(state, fastDelivery);
        FS.UI.showBanner(
          state,
          fastDelivery ? `${cp.label} SPEED DROP! (${speedKmh} KM/H)` : `${cp.label} DELIVERED!`,
          fastDelivery ? "#2DF29B" : "#F5B82E",
          1.3
        );
        break;
      }
    }
  }

  return { initForTrack, update };
})();
