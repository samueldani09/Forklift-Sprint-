// js/renderer.js — Single-screen top-down 2D warehouse map renderer.
window.FS = window.FS || {};

FS.Renderer = (() => {
  const PALETTE = {
    navy: "#1D2D44",
    navyDark: "#142030",
    slateBg: "#263240",
    floorGrey: "#C5CBD2",
    floorTile: "#B4BCC4",
    yellow: "#F5B82E",
    orange: "#F27D24",
    green: "#22B573",
    greenSoft: "rgba(34, 181, 115, 0.20)",
    greenActive: "rgba(34, 181, 115, 0.40)",
    crateWood: "#D98E38",
    steel: "#AEB8C2",
    white: "#F4F6F8",
    red: "#E04848"
  };

  let canvas = null;
  let ctx = null;

  function init(canvasEl) {
    canvas = canvasEl;
    ctx = canvas.getContext("2d");
  }

  function resize(state) {
    if (!canvas) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    state.view.width = window.innerWidth;
    state.view.height = window.innerHeight;
    state.view.dpr = dpr;
    canvas.width = Math.floor(state.view.width * dpr);
    canvas.height = Math.floor(state.view.height * dpr);
  }

  function bakeTrack(track) {
    const { width, height, wallThickness: wt, obstacles, loadingBays, finishArea, startPos } = track;
    const off = document.createElement("canvas");
    off.width = width;
    off.height = height;
    const g = off.getContext("2d");

    // 1. Warehouse floor tiles
    g.fillStyle = PALETTE.floorGrey;
    g.fillRect(0, 0, width, height);

    g.strokeStyle = PALETTE.floorTile;
    g.lineWidth = 2;
    const tile = 64;
    for (let x = wt; x < width - wt; x += tile) {
      g.beginPath(); g.moveTo(x, wt); g.lineTo(x, height - wt); g.stroke();
    }
    for (let y = wt; y < height - wt; y += tile) {
      g.beginPath(); g.moveTo(wt, y); g.lineTo(width - wt, y); g.stroke();
    }

    // Clear driving lane perimeter guide
    g.strokeStyle = PALETTE.yellow;
    g.lineWidth = 4;
    g.setLineDash([22, 18]);
    g.strokeRect(wt + 48, wt + 48, width - (wt + 48) * 2, height - (wt + 48) * 2);
    g.setLineDash([]);

    // 2. Loading bays
    for (const bay of loadingBays) {
      g.fillStyle = "rgba(245, 184, 46, 0.18)";
      g.fillRect(bay.x, bay.y, bay.w, bay.h);
      g.strokeStyle = PALETTE.yellow;
      g.lineWidth = 3;
      g.setLineDash([10, 8]);
      g.strokeRect(bay.x, bay.y, bay.w, bay.h);
      g.setLineDash([]);
      g.fillStyle = PALETTE.navy;
      g.font = "800 13px system-ui, sans-serif";
      g.textAlign = "center";
      g.textBaseline = "middle";
      g.fillText(bay.label, bay.x + bay.w / 2, bay.y + bay.h / 2);
    }

    // 3. Starting position pad
    g.save();
    g.translate(startPos.x, startPos.y);
    g.rotate(startPos.angle);
    g.fillStyle = "rgba(29, 45, 68, 0.14)";
    g.fillRect(-32, -26, 64, 52);
    g.strokeStyle = PALETTE.navy;
    g.lineWidth = 3;
    g.strokeRect(-32, -26, 64, 52);
    g.fillStyle = PALETTE.navy;
    g.font = "900 11px system-ui, sans-serif";
    g.textAlign = "center";
    g.fillText("START", 0, -32);
    g.restore();

    // 4. Finish area (checkered strip)
    const cols = 4;
    const rows = 6;
    const cw = finishArea.w / cols;
    const ch = finishArea.h / rows;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        g.fillStyle = (r + c) % 2 === 0 ? PALETTE.white : PALETTE.navy;
        g.fillRect(finishArea.x + c * cw, finishArea.y + r * ch, cw, ch);
      }
    }
    g.strokeStyle = PALETTE.yellow;
    g.lineWidth = 3;
    g.strokeRect(finishArea.x, finishArea.y, finishArea.w, finishArea.h);
    g.fillStyle = PALETTE.navyDark;
    g.fillRect(finishArea.x + 8, finishArea.y + finishArea.h / 2 - 11, finishArea.w - 16, 22);
    g.fillStyle = PALETTE.yellow;
    g.font = "900 11px system-ui, sans-serif";
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.fillText("FINISH", finishArea.x + finishArea.w / 2, finishArea.y + finishArea.h / 2);

    // 5. Solid walls, racks, and safety barriers
    for (const ob of obstacles) {
      if (ob.kind === "wall") {
        g.fillStyle = PALETTE.navyDark;
        g.fillRect(ob.x, ob.y, ob.w, ob.h);
        g.strokeStyle = PALETTE.yellow;
        g.lineWidth = 2;
        g.strokeRect(ob.x + 1, ob.y + 1, ob.w - 2, ob.h - 2);
      } else if (ob.kind === "rack") {
        g.fillStyle = PALETTE.navy;
        g.strokeStyle = PALETTE.navyDark;
        g.lineWidth = 3;
        g.fillRect(ob.x, ob.y, ob.w, ob.h);
        g.strokeRect(ob.x, ob.y, ob.w, ob.h);

        // Top/bottom yellow safety rails
        g.fillStyle = PALETTE.yellow;
        g.fillRect(ob.x + 4, ob.y + 4, ob.w - 8, 5);
        g.fillRect(ob.x + 4, ob.y + ob.h - 9, ob.w - 8, 5);

        // Stored cargo boxes
        const count = Math.max(2, Math.floor((ob.w - 20) / 56));
        const bw = (ob.w - 20) / count;
        for (let i = 0; i < count; i++) {
          g.fillStyle = i % 2 === 0 ? PALETTE.crateWood : PALETTE.orange;
          g.strokeStyle = PALETTE.navyDark;
          g.lineWidth = 2;
          g.fillRect(ob.x + 10 + i * bw + 4, ob.y + 14, bw - 8, ob.h - 28);
          g.strokeRect(ob.x + 10 + i * bw + 4, ob.y + 14, bw - 8, ob.h - 28);
        }
      } else if (ob.kind === "barrier") {
        g.fillStyle = PALETTE.yellow;
        g.strokeStyle = PALETTE.navyDark;
        g.lineWidth = 2.5;
        g.fillRect(ob.x, ob.y, ob.w, ob.h);
        g.strokeRect(ob.x, ob.y, ob.w, ob.h);

        // Simple alternating navy hazard blocks
        g.fillStyle = PALETTE.navy;
        if (ob.w >= ob.h) {
          for (let x = ob.x + 6; x < ob.x + ob.w - 10; x += 22) {
            g.fillRect(x, ob.y + 3, 10, ob.h - 6);
          }
        } else {
          for (let y = ob.y + 6; y < ob.y + ob.h - 10; y += 22) {
            g.fillRect(ob.x + 3, y, ob.w - 6, 10);
          }
        }
      }
    }

    track.bgCanvas = off;
  }

  // Fit entire playable map cleanly inside viewport
  function updateCamera(state) {
    if (!state.track) return;
    const { width, height } = state.view;
    const scaleX = width / state.track.width;
    const scaleY = height / state.track.height;
    state.camera.zoom = Math.min(scaleX, scaleY) * 0.96;
    state.camera.x = state.track.width / 2;
    state.camera.y = state.track.height / 2;
  }

  function drawCargoBox(g, x, y, angle, size, strokeColor, fillColor, strapColor) {
    g.save();
    g.translate(x, y);
    g.rotate(angle);
    g.fillStyle = fillColor || PALETTE.crateWood;
    g.strokeStyle = strokeColor || PALETTE.navyDark;
    g.lineWidth = 2.5;
    g.fillRect(-size / 2, -size / 2, size, size);
    g.strokeRect(-size / 2, -size / 2, size, size);
    g.fillStyle = strapColor || PALETTE.green;
    g.fillRect(-3, -size / 2 + 2, 6, size - 4);
    g.restore();
  }

  function drawCheckpoint(g, cp, carriedCargo) {
    g.save();
    g.translate(cp.x, cp.y);

    if (cp.completed) {
      // Completed checkpoint: muted solid fill + check badge
      g.fillStyle = "rgba(29, 45, 68, 0.36)";
      g.fillRect(-cp.w / 2, -cp.h / 2, cp.w, cp.h);
      g.strokeStyle = PALETTE.green;
      g.lineWidth = 3;
      g.strokeRect(-cp.w / 2, -cp.h / 2, cp.w, cp.h);

      g.fillStyle = PALETTE.green;
      g.fillRect(-34, -12, 68, 24);
      g.fillStyle = PALETTE.navyDark;
      g.font = "900 11px system-ui, sans-serif";
      g.textAlign = "center";
      g.textBaseline = "middle";
      g.fillText("✓ DONE", 0, 0);
      g.restore();
      return;
    }

    const matches = carriedCargo && carriedCargo.label === cp.requiredLabel;
    g.fillStyle = matches ? PALETTE.greenActive : PALETTE.greenSoft;
    g.fillRect(-cp.w / 2, -cp.h / 2, cp.w, cp.h);
    g.strokeStyle = matches ? "#3AFFA6" : PALETTE.green;
    g.lineWidth = matches ? 4.5 : 2.5;
    g.setLineDash([10, 8]);
    g.strokeRect(-cp.w / 2, -cp.h / 2, cp.w, cp.h);
    g.setLineDash([]);

    g.fillStyle = PALETTE.navyDark;
    g.fillRect(-34, -12, 68, 24);
    g.fillStyle = matches ? PALETTE.yellow : PALETTE.white;
    g.font = "800 11px system-ui, sans-serif";
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.fillText(`${cp.label} [${cp.requiredLabel}]`, 0, 0);

    g.restore();
  }

  function drawForklift(g, r, elapsedTime) {
    const isDriving = r.speed >= 12 && !r.braking;
    const isTurning = Math.abs(r.steerInput || 0) > 0.15;
    const rearSteerAngle = (r.steerInput || 0) * 0.42;

    g.save();
    g.translate(r.x, r.y);
    g.rotate(r.angle);

    // High-contrast floor halo so forklift stays clearly visible on concrete
    g.fillStyle = "rgba(20, 32, 48, 0.22)";
    g.beginPath();
    g.ellipse(0, 0, 26, 20, 0, 0, Math.PI * 2);
    g.fill();

    // Driving state: 2D motion lines behind counterweight
    if (isDriving) {
      const len = Math.min(18, 6 + r.speed * 0.03);
      g.strokeStyle = r.boostTimer > 0 ? PALETTE.green : PALETTE.white;
      g.lineWidth = 2.5;
      g.lineCap = "round";
      g.beginPath();
      g.moveTo(-25, -8); g.lineTo(-25 - len, -8);
      g.moveTo(-27, 0);  g.lineTo(-27 - len * 1.2, 0);
      g.moveTo(-25, 8);  g.lineTo(-25 - len, 8);
      g.stroke();
    }

    // Rear steering wheels (pivot visually when turning)
    for (const wy of [-14.5, 14.5]) {
      g.save();
      g.translate(-12, wy);
      g.rotate(rearSteerAngle);
      g.fillStyle = PALETTE.navyDark;
      g.fillRect(-5.5, -2.5, 11, 5);
      g.restore();
    }

    // Front drive wheels
    g.fillStyle = PALETTE.navyDark;
    g.fillRect(3, -17.5, 12, 6);
    g.fillRect(3, 11.5, 12, 6);

    // Steel forks (extend slightly when carrying cargo or raised)
    const forkReach = r.carrying || r.forksRaised ? 21 : 17;
    const forkOffset = r.forksRaised ? 2 : 0;
    g.fillStyle = PALETTE.steel;
    g.strokeStyle = PALETTE.navyDark;
    g.lineWidth = 1.5;
    g.fillRect(14 + forkOffset, -10, forkReach, 4);
    g.strokeRect(14 + forkOffset, -10, forkReach, 4);
    g.fillRect(14 + forkOffset, 6, forkReach, 4);
    g.strokeRect(14 + forkOffset, 6, forkReach, 4);

    // Mast crossbar
    g.fillStyle = PALETTE.navy;
    g.fillRect(11, -13, 4.5, 26);

    // Main counterweight body (flashes red briefly on hard wall/rack impact)
    g.fillStyle = r.hitFlashTimer > 0 ? PALETTE.red : PALETTE.yellow;
    g.strokeStyle = PALETTE.navyDark;
    g.lineWidth = 2.5;
    g.fillRect(-20, -13, 32, 26);
    g.strokeRect(-20, -13, 32, 26);

    // Rear orange bumper
    g.fillStyle = PALETTE.orange;
    g.fillRect(-19, -11, 5, 22);

    // Cabin roll cage + roof frame
    g.fillStyle = PALETTE.navy;
    g.fillRect(-9, -10, 18, 20);
    g.strokeStyle = PALETTE.steel;
    g.lineWidth = 1.4;
    g.strokeRect(-7, -8, 14, 16);

    // Beacon (slow in idle, fast when driving)
    const blinkRate = isDriving ? 8 : 2;
    const blinkOn = Math.floor(elapsedTime * blinkRate) % 2 === 0;
    g.fillStyle = blinkOn ? PALETTE.orange : PALETTE.yellow;
    g.beginPath();
    g.arc(-1, 0, 3.6, 0, Math.PI * 2);
    g.fill();

    // Turning state: amber corner indicator
    if (isTurning) {
      g.fillStyle = PALETTE.orange;
      const sideY = r.steerInput < 0 ? -12 : 12;
      g.beginPath();
      g.arc(9, sideY, 3, 0, Math.PI * 2);
      g.fill();
    }

    // Braking / Reversing state: rear tail lights
    if (r.braking) {
      g.fillStyle = PALETTE.red;
      g.fillRect(-22.5, -10, 3.5, 6);
      g.fillRect(-22.5, 4, 3.5, 6);
    } else if (r.reversing) {
      g.fillStyle = PALETTE.white;
      g.fillRect(-22.5, -9, 3.5, 5);
      g.fillRect(-22.5, 4, 3.5, 5);
    }

    // Carrying state: cargo crate mounted on front forks, rotating with forklift
    if (r.carriedCargo) {
      drawCargoBox(
        g,
        27,
        0,
        0,
        r.carriedCargo.size,
        PALETTE.green,
        r.carriedCargo.color,
        r.carriedCargo.strap
      );
    }

    // Front direction chevron
    g.fillStyle = r.carrying ? PALETTE.green : PALETTE.navyDark;
    g.beginPath();
    g.moveTo(40, 0);
    g.lineTo(34, -4);
    g.lineTo(34, 4);
    g.closePath();
    g.fill();

    g.restore();
  }

  function render(state) {
    if (!ctx || !state.track) return;
    const { width, height, dpr } = state.view;
    const track = state.track;

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = PALETTE.slateBg;
    ctx.fillRect(0, 0, width, height);

    ctx.save();
    ctx.translate(width / 2, height / 2);
    ctx.scale(state.camera.zoom, state.camera.zoom);
    ctx.translate(-state.camera.x, -state.camera.y);

    if (track.bgCanvas) ctx.drawImage(track.bgCanvas, 0, 0);

    // Environmental switches & open-gate overlays
    if (track.switches) {
      for (const sw of track.switches) {
        ctx.save();
        ctx.translate(sw.x, sw.y);
        ctx.fillStyle = sw.active ? PALETTE.greenActive : "rgba(242, 125, 36, 0.28)";
        ctx.strokeStyle = sw.active ? PALETTE.green : PALETTE.orange;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(0, 0, sw.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = PALETTE.navyDark;
        ctx.fillRect(-22, -9, 44, 18);
        ctx.fillStyle = sw.active ? PALETTE.green : PALETTE.yellow;
        ctx.font = "900 10px system-ui, sans-serif";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(sw.active ? `${sw.label} ON` : sw.label, 0, 0);
        ctx.restore();
      }
    }
    for (const ob of track.obstacles) {
      if (!ob.open) continue;
      ctx.fillStyle = "rgba(34, 181, 115, 0.24)";
      ctx.fillRect(ob.x, ob.y, ob.w, ob.h);
      ctx.strokeStyle = PALETTE.green;
      ctx.lineWidth = 2;
      ctx.setLineDash([6, 6]);
      ctx.strokeRect(ob.x, ob.y, ob.w, ob.h);
      ctx.setLineDash([]);
    }

    const carriedCargo = state.player ? state.player.carriedCargo : null;
    for (const cp of state.cargo.checkpoints) {
      drawCheckpoint(ctx, cp, carriedCargo);
    }

    for (const p of state.cargo.pickups) {
      if (!p.active) continue;
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.angle);
      ctx.fillStyle = "rgba(245, 184, 46, 0.25)";
      ctx.strokeStyle = PALETTE.yellow;
      ctx.lineWidth = 2;
      const pad = p.size + 10;
      ctx.fillRect(-pad / 2, -pad / 2, pad, pad);
      ctx.strokeRect(-pad / 2, -pad / 2, pad, pad);
      ctx.restore();
      drawCargoBox(ctx, p.x, p.y, p.angle, p.size, PALETTE.navyDark, p.color, p.strap);
    }

    if (state.player) {
      drawForklift(ctx, state.player, state.elapsedTime);
    }

    ctx.restore();
  }

  return { init, resize, bakeTrack, updateCamera, render };
})();
