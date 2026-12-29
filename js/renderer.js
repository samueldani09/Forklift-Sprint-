// js/renderer.js — Flat 2D industrial warehouse Canvas renderer.
// Palette: industrial yellow, orange, navy, grey, and safety green.
window.FS = window.FS || {};

FS.Renderer = (() => {
  const PALETTE = {
    navy: "#1D2D44",
    navyDark: "#142030",
    slateBg: "#2E3A48",
    floorGrey: "#4C5866",
    floorLine: "#3F4B58",
    laneGrey: "#C9CFD6",
    laneEdge: "#CFD5DC",
    yellow: "#F5B82E",
    orange: "#F27D24",
    green: "#22B573",
    greenSoft: "rgba(34, 181, 115, 0.22)",
    greenActive: "rgba(34, 181, 115, 0.40)",
    crateWood: "#D98E38",
    crateAlt: "#C77B2E",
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

  // Deterministic pseudo-random generator for stable rack placement
  function mulberry32(seed) {
    let a = seed;
    return function () {
      a |= 0;
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function generateStorageRacks(track) {
    const { width, height, samples, halfWidth: hw, def } = track;
    const rng = mulberry32(def.name.length * 911 + 42);
    const racks = [];

    for (let tries = 0; tries < 240 && racks.length < 28; tries++) {
      const x = 130 + rng() * (width - 260);
      const y = 130 + rng() * (height - 260);
      const vertical = rng() > 0.58;
      const w = 132 + Math.floor(rng() * 3) * 28;
      const h = 48;
      const boxCount = Math.max(3, Math.floor(w / 42));

      // Keep well clear of driving lanes
      let clear = true;
      const pad = hw + Math.max(w, h) * 0.58 + 38;
      for (let i = 0; i < samples.length; i += 4) {
        if (Math.hypot(x - samples[i].x, y - samples[i].y) < pad) {
          clear = false;
          break;
        }
      }
      if (!clear) continue;

      // Avoid overlapping other racks
      for (const r of racks) {
        const minGap = (Math.max(w, h) + Math.max(r.w, r.h)) * 0.55 + 24;
        if (Math.hypot(x - r.x, y - r.y) < minGap) {
          clear = false;
          break;
        }
      }
      if (!clear) continue;

      racks.push({ x, y, w, h, vertical, boxCount });
    }
    return racks;
  }

  function drawStorageRack(g, r) {
    g.save();
    g.translate(r.x, r.y);
    if (r.vertical) g.rotate(Math.PI / 2);

    // Flat navy rack frame
    g.fillStyle = PALETTE.navy;
    g.strokeStyle = PALETTE.navyDark;
    g.lineWidth = 3;
    g.fillRect(-r.w / 2, -r.h / 2, r.w, r.h);
    g.strokeRect(-r.w / 2, -r.h / 2, r.w, r.h);

    // Top/bottom yellow beam rails
    g.fillStyle = PALETTE.yellow;
    g.fillRect(-r.w / 2 + 4, -r.h / 2 + 4, r.w - 8, 5);
    g.fillRect(-r.w / 2 + 4, r.h / 2 - 9, r.w - 8, 5);

    // Flat cargo boxes inside rack
    const innerW = r.w - 16;
    const slotW = innerW / r.boxCount;
    for (let i = 0; i < r.boxCount; i++) {
      const bx = -innerW / 2 + i * slotW + 3;
      const bw = slotW - 6;
      const bh = r.h - 22;
      g.fillStyle = i % 2 === 0 ? PALETTE.crateWood : PALETTE.orange;
      g.strokeStyle = PALETTE.navyDark;
      g.lineWidth = 2;
      g.fillRect(bx, -bh / 2, bw, bh);
      g.strokeRect(bx, -bh / 2, bw, bh);

      // Simple tape line
      g.fillStyle = PALETTE.navyDark;
      g.fillRect(bx + 2, -1.5, bw - 4, 3);
    }

    g.restore();
  }

  function drawPaintedLoadingZone(g, x, y, angle, len, width, label) {
    g.save();
    g.translate(x, y);
    g.rotate(angle);

    g.fillStyle = "rgba(245, 184, 46, 0.14)";
    g.fillRect(-len / 2, -width / 2, len, width);

    g.strokeStyle = PALETTE.yellow;
    g.lineWidth = 3;
    g.setLineDash([12, 8]);
    g.strokeRect(-len / 2, -width / 2, len, width);
    g.setLineDash([]);

    g.fillStyle = PALETTE.navy;
    g.font = "800 13px system-ui, sans-serif";
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.fillText(label, 0, 0);
    g.restore();
  }

  function bakeTrack(track) {
    const { width, height, samples, halfWidth: hw, def } = track;
    const off = document.createElement("canvas");
    off.width = width;
    off.height = height;
    const g = off.getContext("2d");

    // 1. Flat warehouse floor + concrete slab lines
    g.fillStyle = def.theme === "yard" ? "#45525C" : PALETTE.floorGrey;
    g.fillRect(0, 0, width, height);

    g.strokeStyle = PALETTE.floorLine;
    g.lineWidth = 2;
    for (let x = 0; x < width; x += 100) {
      g.beginPath(); g.moveTo(x, 0); g.lineTo(x, height); g.stroke();
    }
    for (let y = 0; y < height; y += 100) {
      g.beginPath(); g.moveTo(0, y); g.lineTo(width, y); g.stroke();
    }

    const trace = () => {
      g.beginPath();
      g.moveTo(samples[0].x, samples[0].y);
      for (let i = 1; i < samples.length; i++) g.lineTo(samples[i].x, samples[i].y);
      g.closePath();
    };

    g.lineJoin = "round";
    g.lineCap = "round";

    // 2. Clean outer navy border + alternating yellow/navy safety stripes
    trace();
    g.strokeStyle = PALETTE.navyDark;
    g.lineWidth = hw * 2 + 38;
    g.stroke();

    trace();
    g.strokeStyle = PALETTE.navy;
    g.lineWidth = hw * 2 + 28;
    g.stroke();

    trace();
    g.setLineDash([28, 28]);
    g.strokeStyle = PALETTE.yellow;
    g.lineWidth = hw * 2 + 22;
    g.stroke();
    g.setLineDash([]);

    // 3. Flat clear driving lane surface
    trace();
    g.strokeStyle = def.theme === "yard" ? "#B8C0C8" : PALETTE.laneGrey;
    g.lineWidth = hw * 2;
    g.stroke();

    // Inner painted lane edge lines (yellow)
    trace();
    g.strokeStyle = PALETTE.yellow;
    g.lineWidth = hw * 2 - 12;
    g.stroke();

    trace();
    g.strokeStyle = def.theme === "yard" ? "#B8C0C8" : PALETTE.laneGrey;
    g.lineWidth = hw * 2 - 22;
    g.stroke();

    // Crisp dashed center divider
    trace();
    g.setLineDash([26, 28]);
    g.strokeStyle = PALETTE.white;
    g.lineWidth = 4;
    g.stroke();
    g.setLineDash([]);

    // 4. Start / Finish checkered line + staging box
    const s0 = samples[0];
    const startAngle = Math.atan2(s0.ty, s0.tx);
    drawPaintedLoadingZone(
      g,
      s0.x - s0.tx * 74,
      s0.y - s0.ty * 74,
      startAngle,
      78,
      74,
      "BAY 01"
    );

    g.save();
    g.translate(s0.x, s0.y);
    g.rotate(startAngle);
    const cols = 12;
    const cellW = 14;
    const cellH = (hw * 2 - 18) / cols;
    for (let r = 0; r < 2; r++) {
      for (let c = 0; c < cols; c++) {
        g.fillStyle = (r + c) % 2 === 0 ? PALETTE.white : PALETTE.navy;
        g.fillRect(-cellW + r * cellW, -(hw - 9) + c * cellH, cellW, cellH);
      }
    }
    g.restore();

    // 5. Painted direction arrows along driving lane
    for (let i = 20; i < samples.length; i += 40) {
      const sp = samples[i];
      g.save();
      g.translate(sp.x, sp.y);
      g.rotate(Math.atan2(sp.ty, sp.tx));
      g.fillStyle = "rgba(29, 45, 68, 0.22)";
      g.beginPath();
      g.moveTo(16, 0);
      g.lineTo(-10, -14);
      g.lineTo(-4, 0);
      g.lineTo(-10, 14);
      g.closePath();
      g.fill();
      g.restore();
    }

    // 6. Flat storage racks with cargo boxes outside the track
    const racks = generateStorageRacks(track);
    for (const rack of racks) {
      drawStorageRack(g, rack);
    }

    track.bgCanvas = off;
  }

  function updateCamera(state, dt) {
    const p = state.player;
    if (!p) return;
    const leadX = p.x + p.vx * 0.22;
    const leadY = p.y + p.vy * 0.22;
    state.camera.x += (leadX - state.camera.x) * Math.min(1, dt * 6);
    state.camera.y += (leadY - state.camera.y) * Math.min(1, dt * 6);

    const baseZoom = Math.min(1.02, Math.max(0.68, Math.min(state.view.width, state.view.height) / 760));
    const targetZoom = state.mode === "title" ? baseZoom * 0.78 : baseZoom;
    state.camera.zoom += (targetZoom - state.camera.zoom) * Math.min(1, dt * 3.5);
  }

  function drawCargoBox(g, x, y, angle, size, highlightStroke) {
    g.save();
    g.translate(x, y);
    g.rotate(angle);
    g.fillStyle = PALETTE.crateWood;
    g.strokeStyle = highlightStroke || PALETTE.navyDark;
    g.lineWidth = 2.5;
    g.fillRect(-size / 2, -size / 2, size, size);
    g.strokeRect(-size / 2, -size / 2, size, size);

    // Flat safety-green strap across crate
    g.fillStyle = PALETTE.green;
    g.fillRect(-3.5, -size / 2 + 2, 7, size - 4);
    g.restore();
  }

  function drawCheckpointBay(g, cp, carrying) {
    g.save();
    g.translate(cp.x, cp.y);
    g.rotate(cp.angle);

    g.fillStyle = carrying ? PALETTE.greenActive : PALETTE.greenSoft;
    g.fillRect(-cp.len / 2, -cp.width / 2, cp.len, cp.width);

    // Clean corner brackets & dashed border
    g.strokeStyle = PALETTE.green;
    g.lineWidth = carrying ? 5 : 3;
    g.setLineDash([14, 10]);
    g.strokeRect(-cp.len / 2, -cp.width / 2, cp.len, cp.width);
    g.setLineDash([]);

    // Simple flat chevron
    g.strokeStyle = carrying ? PALETTE.white : PALETTE.navy;
    g.lineWidth = 4;
    g.beginPath();
    g.moveTo(-24, -18);
    g.lineTo(-10, 0);
    g.lineTo(-24, 18);
    g.moveTo(10, -18);
    g.lineTo(24, 0);
    g.lineTo(10, 18);
    g.stroke();

    // Label
    g.fillStyle = carrying ? PALETTE.navyDark : PALETTE.navy;
    g.fillRect(-44, -cp.width / 2 + 8, 88, 22);
    g.fillStyle = carrying ? PALETTE.yellow : PALETTE.white;
    g.font = "800 12px system-ui, sans-serif";
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.fillText("DROP BAY", 0, -cp.width / 2 + 19);

    g.restore();
  }

  function drawForklift(g, r, elapsedTime) {
    g.save();
    g.translate(r.x, r.y);
    g.rotate(r.angle);

    // Wheels (flat navy blocks)
    g.fillStyle = PALETTE.navyDark;
    g.fillRect(-19, -18, 12, 6);
    g.fillRect(-19, 12, 12, 6);
    g.fillRect(3, -19, 13, 7);
    g.fillRect(3, 12, 13, 7);

    // Front steel forks
    g.fillStyle = PALETTE.steel;
    g.strokeStyle = PALETTE.navyDark;
    g.lineWidth = 1.5;
    g.fillRect(16, -11, 20, 4.5);
    g.strokeRect(16, -11, 20, 4.5);
    g.fillRect(16, 6.5, 20, 4.5);
    g.strokeRect(16, 6.5, 20, 4.5);

    // Mast bar
    g.fillStyle = PALETTE.navy;
    g.fillRect(13, -14, 5, 28);

    // Industrial yellow chassis with clean navy outline
    g.fillStyle = PALETTE.yellow;
    g.strokeStyle = PALETTE.navyDark;
    g.lineWidth = 2.5;
    g.fillRect(-22, -14, 36, 28);
    g.strokeRect(-22, -14, 36, 28);

    // Flat orange rear safety bumper stripe
    g.fillStyle = PALETTE.orange;
    g.fillRect(-21, -12, 6, 24);

    // Cab roll cage
    g.fillStyle = PALETTE.navy;
    g.fillRect(-10, -11, 20, 22);
    g.strokeStyle = PALETTE.steel;
    g.lineWidth = 1.5;
    g.strokeRect(-8, -9, 16, 18);

    // Simple blinking flat beacon (no heavy glow)
    const blink = Math.floor(elapsedTime * 4) % 2 === 0;
    g.fillStyle = blink ? PALETTE.orange : PALETTE.yellow;
    g.strokeStyle = PALETTE.navyDark;
    g.lineWidth = 1.5;
    g.beginPath();
    g.arc(-2, 0, 4, 0, Math.PI * 2);
    g.fill();
    g.stroke();

    // Brake / reverse light indicators
    if (r.braking) {
      g.fillStyle = PALETTE.red;
      g.fillRect(-24, -10, 3, 6);
      g.fillRect(-24, 4, 3, 6);
    } else if (r.reversing) {
      g.fillStyle = PALETTE.white;
      g.fillRect(-24, -9, 3, 5);
      g.fillRect(-24, 4, 3, 5);
    }

    // Carried cargo box sitting cleanly on forks
    if (r.carrying) {
      drawCargoBox(g, 29, 0, 0, 24, PALETTE.green);
    }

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

    const carrying = Boolean(state.player && state.player.carrying);
    for (const cp of state.cargo.checkpoints) {
      drawCheckpointBay(ctx, cp, carrying);
    }

    for (const p of state.cargo.pickups) {
      if (!p.active) continue;
      // Flat painted pickup pad under each box
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.angle);
      ctx.fillStyle = "rgba(245, 184, 46, 0.28)";
      ctx.strokeStyle = PALETTE.yellow;
      ctx.lineWidth = 2.5;
      ctx.fillRect(-20, -20, 40, 40);
      ctx.strokeRect(-20, -20, 40, 40);
      ctx.restore();

      drawCargoBox(ctx, p.x, p.y, p.angle, 26, PALETTE.navyDark);
    }

    if (state.player) {
      drawForklift(ctx, state.player, state.elapsedTime);
    }

    ctx.restore();
  }

  return { init, resize, bakeTrack, updateCamera, render };
})();
