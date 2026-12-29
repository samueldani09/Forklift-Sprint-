// js/cargo.js — Cargo pickup pallets and delivery checkpoint zones.
window.FS = window.FS || {};

FS.Cargo = (() => {
  function initForTrack(state) {
    const track = state.track;
    const def = track.def;
    const hw = track.halfWidth;

    const pickups = def.palletFracs.map((f, i) => {
      const sp = FS.Levels.sampleAtFrac(track, f);
      const offset = (def.palletOffsets[i] || 0) * hw;
      return {
        id: i,
        x: sp.x + sp.nx * offset,
        y: sp.y + sp.ny * offset,
        angle: Math.atan2(sp.ty, sp.tx),
        active: true,
        respawnTimer: 0
      };
    });

    const checkpoints = def.checkpointFracs.map((f, i) => {
      const sp = FS.Levels.sampleAtFrac(track, f);
      return {
        id: i,
        x: sp.x,
        y: sp.y,
        tx: sp.tx,
        ty: sp.ty,
        nx: sp.nx,
        ny: sp.ny,
        angle: Math.atan2(sp.ty, sp.tx),
        len: 108,
        width: hw * 1.65
      };
    });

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

    // Respawn collected pallets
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
    const forkX = player.x + cos * 24;
    const forkY = player.y + sin * 24;

    // Pickup check when forks are empty
    if (!player.carrying) {
      for (const p of cargo.pickups) {
        if (!p.active) continue;
        if (Math.hypot(forkX - p.x, forkY - p.y) < 34 || Math.hypot(player.x - p.x, player.y - p.y) < 30) {
          p.active = false;
          p.respawnTimer = 8.0;
          player.carrying = true;
          FS.Scoring.addPickup(state);
          FS.UI.showBanner(state, "CARGO LOADED — HIT DROP BAY", "#F5B82E", 1.3);
          break;
        }
      }
      return;
    }

    // Delivery checkpoint check while carrying cargo
    for (const cp of cargo.checkpoints) {
      const dx = player.x - cp.x;
      const dy = player.y - cp.y;
      const localT = dx * cp.tx + dy * cp.ty;
      const localN = dx * cp.nx + dy * cp.ny;
      if (Math.abs(localT) < cp.len * 0.58 && Math.abs(localN) < cp.width * 0.52) {
        const speedKmh = Math.round(player.speed * 0.145);
        const fastDelivery = speedKmh >= FS.CONSTANTS.MIN_SPEED_BONUS_KMH;

        player.carrying = false;
        player.boost = 1.0;
        player.boostTimer = fastDelivery ? 1.85 : 1.1;
        cargo.deliveries += 1;
        cargo.streak = fastDelivery ? cargo.streak + 1 : 0;

        FS.Scoring.addDelivery(state, fastDelivery);
        FS.UI.showBanner(
          state,
          fastDelivery ? `SPEED DROP! (${speedKmh} KM/H)` : "CARGO DELIVERED!",
          fastDelivery ? "#2DF29B" : "#F5B82E",
          1.4
        );
        break;
      }
    }
  }

  return { initForTrack, update };
})();
