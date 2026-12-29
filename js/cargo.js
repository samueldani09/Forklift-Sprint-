// js/cargo.js — Cargo objects, checkpoint matching, valid delivery detection, and progress.
window.FS = window.FS || {};

FS.Cargo = (() => {
  const CARGO_VARIANTS = [
    { size: 22, color: "#D98E38", strap: "#22B573", label: "S" },
    { size: 26, color: "#F27D24", strap: "#F5B82E", label: "M" },
    { size: 30, color: "#3D82F6", strap: "#F4F6F8", label: "L" }
  ];

  function initForTrack(state) {
    const def = state.track.def;

    const pickups = def.cargoZones.map((cz, i) => {
      const variant = CARGO_VARIANTS[i % CARGO_VARIANTS.length];
      return {
        id: i,
        x: cz.x,
        y: cz.y,
        angle: cz.angle || 0,
        size: variant.size,
        color: variant.color,
        strap: variant.strap,
        label: variant.label,
        active: true,
        respawnTimer: 0
      };
    });

    const checkpoints = def.checkpoints.map((cp, i) => {
      const variant = CARGO_VARIANTS[i % CARGO_VARIANTS.length];
      return {
        id: i,
        x: cp.x,
        y: cp.y,
        w: cp.w,
        h: cp.h,
        angle: cp.angle || 0,
        label: cp.label || `CP ${i + 1}`,
        requiredLabel: variant.label,
        completed: false
      };
    });

    state.cargo = {
      pickups,
      checkpoints,
      pickupCount: 0,
      deliveries: 0,
      attempts: 0,
      streak: 0,
      resourcesLeft: def.resourceLimit || 20,
      wrongFeedbackCooldown: 0
    };
  }

  function isForkAligned(player, box) {
    const cos = Math.cos(player.angle);
    const sin = Math.sin(player.angle);
    const forkX = player.x + cos * 22;
    const forkY = player.y + sin * 22;

    const dist = Math.hypot(forkX - box.x, forkY - box.y);
    if (dist > 34) return false;

    const toBoxX = box.x - player.x;
    const toBoxY = box.y - player.y;
    const toBoxLen = Math.hypot(toBoxX, toBoxY) || 1;
    const dot = (cos * toBoxX + sin * toBoxY) / toBoxLen;
    return dot >= 0.45;
  }

  function lowerCargo(state, player) {
    if (!player.carriedCargo) return;
    const cos = Math.cos(player.angle);
    const sin = Math.sin(player.angle);
    const box = player.carriedCargo;

    const dropX = player.x + cos * 36;
    const dropY = player.y + sin * 36;
    const resolved = FS.Physics.resolveCircleObstacles(state.track, dropX, dropY, box.size * 0.52);

    box.x = resolved.x;
    box.y = resolved.y;
    box.angle = player.angle;
    box.active = true;
    box.respawnTimer = 0;

    player.carriedCargo = null;
    player.carrying = false;
    player.forksRaised = false;
    FS.Scoring.addDropPenalty(state);
    FS.UI.showBanner(state, "CARGO DROPPED (-30)", "#F27D24", 0.9);
  }

  function update(state, dt) {
    const { player, cargo } = state;

    if (cargo.wrongFeedbackCooldown > 0) {
      cargo.wrongFeedbackCooldown = Math.max(0, cargo.wrongFeedbackCooldown - dt);
    }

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

    // Environmental switches (Level 2 gates)
    if (state.track.switches) {
      for (const sw of state.track.switches) {
        if (sw.active) continue;
        if (Math.hypot(player.x - sw.x, player.y - sw.y) < sw.r + player.r * 0.5) {
          sw.active = true;
          for (const ob of state.track.obstacles) {
            if (ob.gateId === sw.gateId) ob.open = true;
          }
          FS.UI.showBanner(state, `${sw.label} ACTIVATED — ROUTE OPEN!`, "#2DF29B", 1.4);
        }
      }
    }

    const wantInteract = FS.Input.consumeInteract();

    if (player.carriedCargo && wantInteract) {
      if (state.cargo.resourcesLeft > 0) {
        state.cargo.resourcesLeft -= 1;
      }
      lowerCargo(state, player);
      return;
    }

    if (!player.carriedCargo) {
      if (state.cargo.resourcesLeft <= 0) return;
      for (const p of cargo.pickups) {
        if (!p.active) continue;
        if (isForkAligned(player, p)) {
          p.active = false;
          p.respawnTimer = 8.0;
          player.carriedCargo = p;
          player.carrying = true;
          player.forksRaised = true;
          cargo.pickupCount += 1;
          cargo.resourcesLeft = Math.max(0, cargo.resourcesLeft - 1);
          FS.Scoring.addPickup(state);
          if (cargo.resourcesLeft === 0 && cargo.deliveries < cargo.checkpoints.length - 1) {
            FS.UI.showBanner(state, "FINAL HANDLING UNIT!", "#E84855", 1.4);
          } else if (cargo.resourcesLeft <= 2) {
            FS.UI.showBanner(state, `LOW RESOURCES: ${cargo.resourcesLeft} LEFT`, "#F27D24", 1.2);
          } else {
            FS.UI.showBanner(state, `LOADED [${p.label}] — DELIVER TO [${p.label}] BAY`, "#F5B82E", 1.3);
          }
          break;
        }
      }
      return;
    }

    // Check marked destination zones for valid matching cargo delivery
    for (const cp of cargo.checkpoints) {
      if (cp.completed) continue;
      const inside =
        Math.abs(player.x - cp.x) < cp.w * 0.5 &&
        Math.abs(player.y - cp.y) < cp.h * 0.5;
      if (!inside) continue;

      if (player.carriedCargo.label !== cp.requiredLabel) {
        if (cargo.wrongFeedbackCooldown <= 0) {
          cargo.wrongFeedbackCooldown = 1.4;
          cargo.attempts += 1;
          FS.Scoring.addWrongDeliveryPenalty(state);
          FS.UI.showBanner(
            state,
            `WRONG CARGO (-40)! ${cp.label} NEEDS [${cp.requiredLabel}]`,
            "#E04848",
            1.2
          );
        }
        continue;
      }

      // Valid matching delivery
      const speedKmh = Math.round(player.speed * 0.145);
      const fastDelivery = speedKmh >= FS.CONSTANTS.MIN_SPEED_BONUS_KMH;
      const cleanRun = player.hitFlashTimer <= 0;

      cp.completed = true;
      player.carriedCargo = null;
      player.carrying = false;
      player.forksRaised = false;
      player.boost = 1.0;
      player.boostTimer = fastDelivery && cleanRun ? 1.7 : 1.05;
      cargo.deliveries += 1;
      cargo.attempts += 1;
      cargo.streak = fastDelivery && cleanRun ? cargo.streak + 1 : 0;

      FS.Scoring.addDelivery(state, fastDelivery, cleanRun);
      const allDone = cargo.deliveries >= cargo.checkpoints.length;
      if (allDone) {
        const timeBonus = FS.Scoring.addTimeBonus(state);
        if (state.trackIdx === 0 && state.unlockedLevels < 2) {
          state.unlockedLevels = 2;
          try { localStorage.setItem("forklift_sprint_unlocked", "2"); } catch {}
          FS.UI.syncLevelCards(state);
        }
        FS.UI.showSummary(state, timeBonus);
      } else {
        FS.UI.showBanner(
          state,
          fastDelivery && cleanRun
            ? `${cp.label} SPEED DROP! (${speedKmh} KM/H)`
            : `${cp.label} COMPLETE!`,
          "#2DF29B",
          1.5
        );
      }
      break;
    }
  }

  return { initForTrack, update };
})();
