// js/physics.js — Forklift physics, rear-wheel steering, and solid AABB obstacle collisions.
window.FS = window.FS || {};

FS.Physics = (() => {
  function createPlayerRacer(track) {
    const def = FS.RACER_DEFS[0];
    const sp = track.startPos;
    return {
      ...def,
      x: sp.x,
      y: sp.y,
      vx: 0,
      vy: 0,
      angle: sp.angle,
      angVel: 0,
      r: 16,
      speed: 0,
      carrying: false,
      boost: 0.35,
      boostTimer: 0,
      lap: 0,
      inFinishZone: false,
      steerInput: 0,
      braking: false,
      reversing: false
    };
  }

  function step(state, dt) {
    const player = state.player;
    const track = state.track;
    if (!player || !track) return;

    const controls = state.mode === "playing"
      ? FS.Input.getControls()
      : { throttle: 0, steer: 0, drift: false };

    const wantAction = state.mode === "playing" && FS.Input.consumeAction();
    if (wantAction && player.boost >= 0.35 && player.boostTimer <= 0.1) {
      player.boostTimer = 0.85 + player.boost * 0.45;
      player.boost = 0;
      FS.UI.showBanner(state, "HYDRO-BOOST!", "#2DF29B", 0.9);
    }

    if (player.boostTimer > 0) {
      player.boostTimer = Math.max(0, player.boostTimer - dt);
    }

    const cos = Math.cos(player.angle);
    const sin = Math.sin(player.angle);
    let fwd = player.vx * cos + player.vy * sin;
    let lat = -player.vx * sin + player.vy * cos;

    const carryMult = player.carrying ? 0.96 : 1.0;
    const boostMult = player.boostTimer > 0 ? 1.32 : 1.0;
    const maxSpeed = 390 * carryMult * boostMult;
    const accel = player.boostTimer > 0 ? 680 : 440;

    player.steerInput = controls.steer;
    player.braking = controls.throttle < 0 && fwd > 20;
    player.reversing = controls.throttle < 0 && fwd <= 20;

    if (controls.throttle > 0) {
      fwd += controls.throttle * accel * dt;
    } else if (controls.throttle < 0) {
      fwd += fwd > 20 ? -580 * dt : controls.throttle * 230 * dt;
    } else {
      fwd *= Math.pow(0.25, dt);
    }

    if (player.boostTimer > 0) {
      fwd = Math.max(fwd, maxSpeed * 0.84);
    }
    fwd = Math.max(-160, Math.min(maxSpeed, fwd));

    // Rear-wheel steering
    const speedNorm = Math.min(1, Math.abs(fwd) / 180);
    const reverseSign = fwd < -12 ? -1 : 1;
    const steerRate = (controls.drift ? 3.6 : 3.0) * (0.38 + speedNorm * 0.7);
    const targetAngVel = controls.steer * steerRate * reverseSign * (Math.abs(fwd) > 6 ? 1 : 0.2);
    player.angVel += (targetAngVel - player.angVel) * Math.min(1, dt * 11);
    player.angle += player.angVel * dt;

    const grip = controls.drift ? 2.8 : 8.4;
    lat *= Math.exp(-grip * dt);

    if (controls.drift && Math.abs(lat) > 40 && Math.abs(fwd) > 140 && state.mode === "playing") {
      player.boost = Math.min(1, player.boost + dt * 0.22);
    }

    const nCos = Math.cos(player.angle);
    const nSin = Math.sin(player.angle);
    player.vx = nCos * fwd - nSin * lat;
    player.vy = nSin * fwd + nCos * lat;
    player.speed = Math.hypot(player.vx, player.vy);

    player.x += player.vx * dt;
    player.y += player.vy * dt;

    resolveSolidObstacles(track, player);
    updateFinishZone(state, player);
  }

  // Solid circle vs AABB resolution for walls, racks, and safety barriers
  function resolveSolidObstacles(track, r) {
    for (const box of track.obstacles) {
      const closestX = Math.max(box.x, Math.min(r.x, box.x + box.w));
      const closestY = Math.max(box.y, Math.min(r.y, box.y + box.h));
      const dx = r.x - closestX;
      const dy = r.y - closestY;
      const distSq = dx * dx + dy * dy;

      if (distSq < r.r * r.r) {
        const dist = Math.sqrt(distSq);
        let nx = 0;
        let ny = 0;
        let overlap = 0;

        if (dist > 0.0001) {
          nx = dx / dist;
          ny = dy / dist;
          overlap = r.r - dist;
        } else {
          // Center inside AABB fallback: push out nearest edge
          const left = r.x - box.x;
          const right = box.x + box.w - r.x;
          const top = r.y - box.y;
          const bottom = box.y + box.h - r.y;
          const minEdge = Math.min(left, right, top, bottom);
          if (minEdge === left) { nx = -1; overlap = left + r.r; }
          else if (minEdge === right) { nx = 1; overlap = right + r.r; }
          else if (minEdge === top) { ny = -1; overlap = top + r.r; }
          else { ny = 1; overlap = bottom + r.r; }
        }

        r.x += nx * overlap;
        r.y += ny * overlap;

        const vn = r.vx * nx + r.vy * ny;
        if (vn < 0) {
          r.vx -= nx * vn * 1.25;
          r.vy -= ny * vn * 1.25;
          r.vx *= 0.88;
          r.vy *= 0.88;
        }
      }
    }
  }

  function updateFinishZone(state, r) {
    if (state.mode !== "playing") return;
    const fa = state.track.finishArea;
    const inside =
      r.x >= fa.x && r.x <= fa.x + fa.w &&
      r.y >= fa.y && r.y <= fa.y + fa.h;

    if (inside && !r.inFinishZone && state.raceTime > 3.0) {
      r.lap += 1;
      FS.Scoring.recordLap(state);
      if (r.lap >= FS.CONSTANTS.TOTAL_LAPS && state.trackIdx === 0 && state.unlockedLevels < 2) {
        state.unlockedLevels = 2;
        try { localStorage.setItem("forklift_sprint_unlocked", "2"); } catch {}
        FS.UI.syncLevelCards(state);
        FS.UI.showBanner(state, "LEVEL 2 UNLOCKED!", "#2DF29B", 2.0);
      } else {
        FS.UI.showBanner(state, `LAP ${Math.min(FS.CONSTANTS.TOTAL_LAPS, r.lap + 1)}`, "#F5B82E", 1.1);
      }
    }
    r.inFinishZone = inside;
  }

  return { createPlayerRacer, step };
})();
