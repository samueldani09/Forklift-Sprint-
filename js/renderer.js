// js/renderer.js — HiDPI HTML5 Canvas renderer for track, cargo, and forklift.
window.FS = window.FS || {};

FS.Renderer = (() => {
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
    const { width, height, samples, halfWidth: hw, def } = track;
    const off = document.createElement("canvas");
    off.width = width;
    off.height = height;
    const g = off.getContext("2d");

    // Concrete / yard background
    g.fillStyle = def.theme === "yard" ? "#505E54" : "#3A4249";
    g.fillRect(0, 0, width, height);

    // Subtle floor grid
    g.strokeStyle = "rgba(0, 0, 0, 0.14)";
    g.lineWidth = 2;
    for (let x = 0; x < width; x += 110) {
      g.beginPath(); g.moveTo(x, 0); g.lineTo(x, height); g.stroke();
    }
    for (let y = 0; y < height; y += 110) {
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

    // Outer shadow + hazard bumper
    trace();
    g.strokeStyle = "rgba(0, 0, 0, 0.42)";
    g.lineWidth = hw * 2 + 44;
    g.stroke();

    trace();
    g.strokeStyle = "#20262C";
    g.lineWidth = hw * 2 + 28;
    g.stroke();

    trace();
    g.setLineDash([26, 26]);
    g.strokeStyle = "#F5B82E";
    g.lineWidth = hw * 2 + 22;
    g.stroke();
    g.setLineDash([]);

    // Driving surface
    trace();
    g.strokeStyle = def.theme === "yard" ? "#4B5056" : "#CBC6BC";
    g.lineWidth = hw * 2;
    g.stroke();

    // Inner painted safety line
    trace();
    g.strokeStyle = def.theme === "yard" ? "#EFEFEF" : "#E09F1F";
    g.lineWidth = hw * 2 - 14;
    g.stroke();

    trace();
    g.strokeStyle = def.theme === "yard" ? "#4B5056" : "#C9C4BA";
    g.lineWidth = hw * 2 - 24;
    g.stroke();

    // Center dashed guide
    trace();
    g.setLineDash([28, 30]);
    g.strokeStyle = "rgba(255, 255, 255, 0.52)";
    g.lineWidth = 4;
    g.stroke();
    g.setLineDash([]);

    // Start / Finish checkered strip
    const s0 = samples[0];
    g.save();
    g.translate(s0.x, s0.y);
    g.rotate(Math.atan2(s0.ty, s0.tx));
    const cols = 12;
    const cellW = 14;
    const cellH = (hw * 2 - 18) / cols;
    for (let r = 0; r < 2; r++) {
      for (let c = 0; c < cols; c++) {
        g.fillStyle = (r + c) % 2 === 0 ? "#FFFFFF" : "#181E24";
        g.fillRect(-cellW + r * cellW, -(hw - 9) + c * cellH, cellW, cellH);
      }
    }
    g.restore();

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

  function drawForklift(g, r, elapsedTime) {
    g.save();
    g.translate(r.x, r.y);
    g.rotate(r.angle);

    // Shadow
    g.fillStyle = "rgba(0,0,0,0.34)";
    g.fillRect(-17, -11, 44, 30);

    // Tires
    g.fillStyle = "#14171A";
    g.fillRect(-19, -18, 12, 6);
    g.fillRect(-19, 12, 12, 6);
    g.fillRect(3, -19, 13, 7);
    g.fillRect(3, 12, 13, 7);

    // Front forks
    g.fillStyle = "#B8C2CC";
    g.fillRect(16, -11, 20, 4.5);
    g.fillRect(16, 6.5, 20, 4.5);
    g.fillStyle = "#1E242B";
    g.fillRect(13, -14, 5, 28);

    // Body
    g.fillStyle = r.body;
    g.strokeStyle = "#171C21";
    g.lineWidth = 2;
    g.fillRect(-22, -14, 36, 28);
    g.strokeRect(-22, -14, 36, 28);

    // Cab roof
    g.fillStyle = r.cab;
    g.fillRect(-10, -11, 20, 22);

    // Amber safety beacon
    const pulse = 0.55 + 0.45 * Math.sin(elapsedTime * 11);
    g.fillStyle = "#FF9F1C";
    g.beginPath();
    g.arc(-2, 0, 3.8, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = `rgba(255, 175, 40, ${pulse * 0.35})`;
    g.beginPath();
    g.arc(-2, 0, 9 + pulse * 4, 0, Math.PI * 2);
    g.fill();

    // Brake/reverse lights
    if (r.braking) {
      g.fillStyle = "#FF3B47";
      g.fillRect(-23.5, -10, 3, 6);
      g.fillRect(-23.5, 4, 3, 6);
    } else if (r.reversing) {
      g.fillStyle = "#FFFCE0";
      g.fillRect(-23.5, -9, 3, 5);
      g.fillRect(-23.5, 4, 3, 5);
    }

    // Carried cargo pallet on forks
    if (r.carrying) {
      g.fillStyle = "#D99B4E";
      g.strokeStyle = "#2DF29B";
      g.lineWidth = 2;
      g.fillRect(18, -13, 22, 26);
      g.strokeRect(18, -13, 22, 26);
    }

    g.restore();
  }

  function render(state) {
    if (!ctx || !state.track) return;
    const { width, height, dpr } = state.view;
    const track = state.track;

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = track.def.theme === "yard" ? "#465249" : "#2E353B";
    ctx.fillRect(0, 0, width, height);

    ctx.save();
    ctx.translate(width / 2, height / 2);
    ctx.scale(state.camera.zoom, state.camera.zoom);
    ctx.translate(-state.camera.x, -state.camera.y);

    if (track.bgCanvas) ctx.drawImage(track.bgCanvas, 0, 0);

    // Delivery checkpoints (green drop bays)
    const carrying = Boolean(state.player && state.player.carrying);
    const pulse = 0.55 + 0.45 * Math.sin(state.elapsedTime * 5);
    for (const cp of state.cargo.checkpoints) {
      ctx.save();
      ctx.translate(cp.x, cp.y);
      ctx.rotate(cp.angle);
      ctx.fillStyle = carrying
        ? `rgba(31, 191, 117, ${0.28 + pulse * 0.18})`
        : "rgba(31, 191, 117, 0.15)";
      ctx.fillRect(-cp.len / 2, -cp.width / 2, cp.len, cp.width);
      ctx.strokeStyle = carrying ? "#3AFFA6" : "#1FBF75";
      ctx.lineWidth = carrying ? 4 : 2.5;
      ctx.setLineDash([12, 10]);
      ctx.strokeRect(-cp.len / 2, -cp.width / 2, cp.len, cp.width);
      ctx.setLineDash([]);
      ctx.fillStyle = carrying ? "#FFFFFF" : "rgba(255,255,255,0.72)";
      ctx.font = "900 18px system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("DROP BAY", 0, 0);
      ctx.restore();
    }

    // Cargo pickup pallets
    for (const p of state.cargo.pickups) {
      if (!p.active) continue;
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.angle);
      ctx.fillStyle = `rgba(245, 184, 46, ${0.2 + pulse * 0.12})`;
      ctx.beginPath();
      ctx.arc(0, 0, 26, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#DF9E4C";
      ctx.strokeStyle = "#5E3B15";
      ctx.lineWidth = 2;
      ctx.fillRect(-14, -14, 28, 28);
      ctx.strokeRect(-14, -14, 28, 28);
      ctx.fillStyle = "#2DF29B";
      ctx.fillRect(-4, -13, 8, 26);
      ctx.restore();
    }

    if (state.player) {
      drawForklift(ctx, state.player, state.elapsedTime);
    }

    ctx.restore();
  }

  return { init, resize, bakeTrack, updateCamera, render };
})();
