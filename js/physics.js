// js/physics.js — Player forklift physics, rear-wheel steering, and boundary clamping.
window.FS = window.FS || {};

FS.Physics = (() => {
  function createPlayerRacer(track) {
    const def = FS.RACER_DEFS[0];
    const s0 = track.samples[0];
    const angle = Math.atan2(s0.ty, s0.tx);
    return {
      ...def,
      x: s0.x - s0.tx * 70,
      y: s0.y - s0.ty * 70,
      vx: 0,
      vy: 0,
      angle,
      angVel: 0,
      r: 18,
      speed: 0,
      carrying: false,
      boost: 0.35,
      boostTimer: 0,
      trackIdx: 0,
      s: 0.99,
      lap: 0,
      sectors: new Set(),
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
      player.boostTimer = 0.9 + player.boost * 0.5;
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

    // Speed envelope
    const carryMult = player.carrying ? 0.96 : 1.0;
    const boostMult = player.boostTimer > 0 ? 1.35 : 1.0;
    const maxSpeed = 460 * carryMult * boostMult;
    const accel = player.boostTimer > 0 ? 740 : 480;

    player.braking = controls.throttle < 0 && fwd > 20;
    player.reversing = controls.throttle < 0 && fwd <= 20;

    if (controls.throttle > 0) {
      fwd += controls.throttle * accel * dt;
    } else if (controls.throttle < 0) {
      fwd += fwd > 20 ? -640 * dt : controls.throttle * 260 * dt;
    } else {
      fwd *= Math.pow(0.28, dt);
    }

    if (player.boostTimer > 0) {
      fwd = Math.max(fwd, maxSpeed * 0.85);
    }
    fwd = Math.max(-180, Math.min(maxSpeed, fwd));

    // Rear-wheel pivot steering
    const speedNorm = Math.min(1, Math.abs(fwd) / 210);
    const reverseSign = fwd < -12 ? -1 : 1;
    const steerRate = (controls.drift ? 3.5 : 2.9) * (0.35 + speedNorm * 0.72);
    const targetAngVel = controls.steer * steerRate * reverseSign * (Math.abs(fwd) > 6 ? 1 : 0.2);
    player.angVel += (targetAngVel - player.angVel) * Math.min(1, dt * 11);
    player.angle += player.angVel * dt;

    // Lateral grip (looser while drifting)
    const grip = controls.drift ? 2.7 : 8.2;
    lat *= Math.exp(-grip * dt);

    // Charge boost gently while drifting
    if (controls.drift && Math.abs(lat) > 45 && Math.abs(fwd) > 160 && state.mode === "playing") {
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

    resolveTrackBounds(state, player);
    updateLapProgress(state, player);
  }

  function resolveTrackBounds(state, r) {
    const track = state.track;
    const proj = FS.Levels.projectOntoTrack(track, r.x, r.y, r.trackIdx);
    r.trackIdx = proj.idx;

    const maxLat = track.halfWidth - r.r - 4;
    if (Math.abs(proj.lat) > maxLat) {
      const sign = Math.sign(proj.lat) || 1;
      const push = Math.abs(proj.lat) - maxLat;
      r.x -= proj.p.nx * sign * push;
      r.y -= proj.p.ny * sign * push;

      const vNorm = r.vx * proj.p.nx + r.vy * proj.p.ny;
      if (vNorm * sign > 0) {
        r.vx -= proj.p.nx * vNorm * 1.25;
        r.vy -= proj.p.ny * vNorm * 1.25;
        r.vx *= 0.9;
        r.vy *= 0.9;
      }
    }
    r.s = proj.s;
  }

  function updateLapProgress(state, r) {
    if (state.mode !== "playing") return;
    const curS = r.s;
    if (curS >= 0.2 && curS < 0.45) r.sectors.add(1);
    else if (curS >= 0.45 && curS < 0.72) r.sectors.add(2);
    else if (curS >= 0.72 && curS < 0.96) r.sectors.add(3);

    if (r._prevS !== undefined && r._prevS > 0.8 && curS < 0.2 && r.sectors.size === 3) {
      r.lap += 1;
      r.sectors.clear();
      FS.Scoring.recordLap(state);
      if (r.lap >= FS.CONSTANTS.TOTAL_LAPS && state.trackIdx === 0 && state.unlockedLevels < 2) {
        state.unlockedLevels = 2;
        try { localStorage.setItem("forklift_sprint_unlocked", "2"); } catch {}
        FS.UI.syncLevelCards(state);
        FS.UI.showBanner(state, "LEVEL 2 UNLOCKED!", "#2DF29B", 2.0);
      } else {
        FS.UI.showBanner(state, `LAP ${Math.min(FS.CONSTANTS.TOTAL_LAPS, r.lap + 1)}`, "#F5B82E", 1.2);
      }
    }
    r._prevS = curS;
  }

  return { createPlayerRacer, step };
})();
