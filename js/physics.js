// js/physics.js — Arcade-friendly forklift physics, steering, braking, friction & solid collisions.
window.FS = window.FS || {};

FS.Physics = (() => {
  const TUNING = {
    maxForwardSpeed: 375,
    maxReverseSpeed: 155,
    acceleration: 440,
    reverseAccel: 240,
    brakingDecel: 660,
    rollingFriction: 3.1,
    carrySpeedMult: 0.94,
    boostSpeedMult: 1.32,
    baseSteerRate: 3.15,
    highSpeedSteerDamp: 0.22,
    steerResponse: 10.5,
    lateralGrip: 8.6,
    driftGrip: 3.0
  };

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
      carriedCargo: null,
      forksRaised: false,
      boost: 0.35,
      boostTimer: 0,
      lap: 0,
      inFinishZone: false,
      steerInput: 0,
      hitFlashTimer: 0,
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

    if (state.mode === "playing" && FS.Input.consumeForkToggle()) {
      player.forksRaised = !player.forksRaised;
      FS.UI.showBanner(
        state,
        player.forksRaised ? "FORKS RAISED" : "FORKS LOWERED",
        "#F5B82E",
        0.75
      );
    }

    if (player.boostTimer > 0) {
      player.boostTimer = Math.max(0, player.boostTimer - dt);
    }
    if (player.hitFlashTimer > 0) {
      player.hitFlashTimer = Math.max(0, player.hitFlashTimer - dt);
    }

    const cos = Math.cos(player.angle);
    const sin = Math.sin(player.angle);
    let fwd = player.vx * cos + player.vy * sin;
    let lat = -player.vx * sin + player.vy * cos;

    // Speed limits (cargo adds slight weight; boost raises cap)
    const carryMult = player.carrying ? TUNING.carrySpeedMult : 1.0;
    const boostMult = player.boostTimer > 0 ? TUNING.boostSpeedMult : 1.0;
    const maxSpeed = TUNING.maxForwardSpeed * carryMult * boostMult;
    const accel = player.boostTimer > 0 ? TUNING.acceleration * 1.55 : TUNING.acceleration;

    player.steerInput = controls.steer;
    player.braking = controls.throttle < 0 && fwd > 18;
    player.reversing = controls.throttle < 0 && fwd <= 18;

    // Acceleration, braking, reverse, and natural rolling friction
    if (controls.throttle > 0) {
      if (fwd < -15) {
        fwd += TUNING.brakingDecel * dt;
      } else {
        fwd += controls.throttle * accel * dt;
      }
    } else if (controls.throttle < 0) {
      if (fwd > 18) {
        fwd = Math.max(0, fwd - TUNING.brakingDecel * dt);
      } else {
        fwd += controls.throttle * TUNING.reverseAccel * dt;
      }
    } else {
      // Smooth deceleration when coasting
      fwd *= Math.exp(-TUNING.rollingFriction * dt);
      if (Math.abs(fwd) < 2) fwd = 0;
    }

    if (player.boostTimer > 0) {
      fwd = Math.max(fwd, maxSpeed * 0.84);
    }
    fwd = Math.max(-TUNING.maxReverseSpeed, Math.min(maxSpeed, fwd));

    // Speed-sensitive steering with smooth angular ramp (no instant direction snaps)
    const speedRatio = Math.min(1, Math.abs(fwd) / TUNING.maxForwardSpeed);
    const minPivotFactor = Math.abs(fwd) > 8 ? 0.48 : 0.12;
    const speedSteerCurve = (minPivotFactor + speedRatio * 0.65) * (1 - speedRatio * TUNING.highSpeedSteerDamp);
    const reverseSign = fwd < -12 ? -1 : 1;
    const steerScale = controls.drift ? 1.15 : 1.0;
    const targetAngVel = controls.steer * TUNING.baseSteerRate * speedSteerCurve * steerScale * reverseSign;

    player.angVel += (targetAngVel - player.angVel) * Math.min(1, dt * TUNING.steerResponse);
    player.angle += player.angVel * dt;

    // Lateral tire grip (tight in normal driving, looser in drift)
    const grip = controls.drift ? TUNING.driftGrip : TUNING.lateralGrip;
    lat *= Math.exp(-grip * dt);

    if (controls.drift && Math.abs(lat) > 38 && Math.abs(fwd) > 130 && state.mode === "playing") {
      player.boost = Math.min(1, player.boost + dt * 0.22);
    }

    // Reconstruct world velocity
    const nCos = Math.cos(player.angle);
    const nSin = Math.sin(player.angle);
    player.vx = nCos * fwd - nSin * lat;
    player.vy = nSin * fwd + nCos * lat;
    player.speed = Math.hypot(player.vx, player.vy);

    player.x += player.vx * dt;
    player.y += player.vy * dt;

    // Two-pass collision resolution for rock-solid corner stability
    const hitStrength = resolveEntityObstacles(track, player);
    resolveEntityObstacles(track, player);
    if (hitStrength > 75 && state.mode === "playing") {
      if (player.hitFlashTimer <= 0) {
        FS.Scoring.addCollisionPenalty(state);
      }
      player.hitFlashTimer = 0.25;
    }

    updateFinishZone(state, player);
  }

  // Reusable circle-vs-AABB resolver for forklift and cargo boxes
  function resolveCircleObstacles(track, x, y, radius) {
    let nxOut = 0;
    let nyOut = 0;
    let hit = false;

    for (const box of track.obstacles) {
      if (box.open) continue;
      const closestX = Math.max(box.x, Math.min(x, box.x + box.w));
      const closestY = Math.max(box.y, Math.min(y, box.y + box.h));
      const dx = x - closestX;
      const dy = y - closestY;
      const distSq = dx * dx + dy * dy;

      if (distSq < radius * radius) {
        const dist = Math.sqrt(distSq);
        let nx = 0;
        let ny = 0;
        let overlap = 0;

        if (dist > 0.0001) {
          nx = dx / dist;
          ny = dy / dist;
          overlap = radius - dist;
        } else {
          const left = x - box.x;
          const right = box.x + box.w - x;
          const top = y - box.y;
          const bottom = box.y + box.h - y;
          const minEdge = Math.min(left, right, top, bottom);
          if (minEdge === left) { nx = -1; overlap = left + radius; }
          else if (minEdge === right) { nx = 1; overlap = right + radius; }
          else if (minEdge === top) { ny = -1; overlap = top + radius; }
          else { ny = 1; overlap = bottom + radius; }
        }

        x += nx * overlap;
        y += ny * overlap;
        nxOut = nx;
        nyOut = ny;
        hit = true;
      }
    }

    // Hard clamp inside perimeter walls
    const minX = track.wallThickness + radius;
    const maxX = track.width - track.wallThickness - radius;
    const minY = track.wallThickness + radius;
    const maxY = track.height - track.wallThickness - radius;
    x = Math.max(minX, Math.min(maxX, x));
    y = Math.max(minY, Math.min(maxY, y));

    return { x, y, nx: nxOut, ny: nyOut, hit };
  }

  function resolveEntityObstacles(track, r) {
    const res = resolveCircleObstacles(track, r.x, r.y, r.r);
    r.x = res.x;
    r.y = res.y;
    if (!res.hit) return 0;

    const vn = r.vx * res.nx + r.vy * res.ny;
    if (vn < 0) {
      r.vx -= res.nx * vn * 1.2;
      r.vy -= res.ny * vn * 1.2;
      r.vx *= 0.88;
      r.vy *= 0.88;
      return Math.abs(vn);
    }
    return 0;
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

  return { createPlayerRacer, step, resolveCircleObstacles };
})();
