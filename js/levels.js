// js/levels.js — Track definitions, spline sampling, and track projection helpers.
window.FS = window.FS || {};

FS.Levels = (() => {
  const TRACK_DEFS = [
    {
      name: "Logistics Loop",
      theme: "warehouse",
      halfWidth: 118,
      points: [
        [620, 1280], [1160, 1280], [1740, 1280], [2160, 1180],
        [2260, 820], [1980, 520], [1560, 620], [1260, 420],
        [820, 400], [420, 560], [340, 940]
      ],
      palletFracs: [0.16, 0.37, 0.56, 0.78],
      palletOffsets: [-0.45, 0.45, -0.45, 0.45],
      checkpointFracs: [0.27, 0.69]
    },
    {
      name: "Rack Alley",
      theme: "aisles",
      halfWidth: 102,
      points: [
        [520, 1460], [1100, 1460], [1760, 1460], [2180, 1340],
        [2180, 1020], [1720, 980], [1240, 980], [1240, 680],
        [1820, 680], [2200, 560], [2060, 290], [1480, 290],
        [880, 340], [420, 560], [360, 1060]
      ],
      palletFracs: [0.12, 0.28, 0.46, 0.64, 0.83],
      palletOffsets: [0.42, -0.42, 0.42, -0.42, 0.42],
      checkpointFracs: [0.21, 0.55, 0.90]
    },
    {
      name: "Yard Dash",
      theme: "yard",
      halfWidth: 128,
      points: [
        [680, 1380], [1340, 1380], [2020, 1360], [2440, 1100],
        [2380, 640], [1980, 360], [1500, 500], [1080, 320],
        [560, 380], [280, 740], [360, 1160]
      ],
      palletFracs: [0.15, 0.35, 0.53, 0.73],
      palletOffsets: [-0.48, 0.48, -0.48, 0.48],
      checkpointFracs: [0.25, 0.63]
    }
  ];

  function catmullRom(p0, p1, p2, p3, t) {
    const t2 = t * t;
    const t3 = t2 * t;
    return [
      0.5 * (2 * p1[0] + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
      0.5 * (2 * p1[1] + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3)
    ];
  }

  function buildTrack(trackIdx) {
    const def = TRACK_DEFS[trackIdx] || TRACK_DEFS[0];
    const pts = def.points;
    const m = pts.length;
    const dense = [];
    const subSteps = 30;

    for (let i = 0; i < m; i++) {
      const p0 = pts[(i - 1 + m) % m];
      const p1 = pts[i];
      const p2 = pts[(i + 1) % m];
      const p3 = pts[(i + 2) % m];
      for (let j = 0; j < subSteps; j++) {
        dense.push(catmullRom(p0, p1, p2, p3, j / subSteps));
      }
    }

    const cumLen = [0];
    let totalLen = 0;
    for (let i = 1; i <= dense.length; i++) {
      const a = dense[i - 1];
      const b = dense[i % dense.length];
      totalLen += Math.hypot(b[0] - a[0], b[1] - a[1]);
      cumLen.push(totalLen);
    }

    const N = 240;
    const samples = [];
    let di = 0;
    for (let i = 0; i < N; i++) {
      const target = (i / N) * totalLen;
      while (di < dense.length - 1 && cumLen[di + 1] < target) di++;
      const l0 = cumLen[di];
      const l1 = cumLen[di + 1];
      const frac = l1 > l0 ? (target - l0) / (l1 - l0) : 0;
      const a = dense[di];
      const b = dense[(di + 1) % dense.length];
      samples.push({ x: a[0] + (b[0] - a[0]) * frac, y: a[1] + (b[1] - a[1]) * frac });
    }

    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    for (let i = 0; i < N; i++) {
      const prev = samples[(i - 1 + N) % N];
      const next = samples[(i + 1) % N];
      const dx = next.x - prev.x;
      const dy = next.y - prev.y;
      const len = Math.hypot(dx, dy) || 1;
      samples[i].tx = dx / len;
      samples[i].ty = dy / len;
      samples[i].nx = -samples[i].ty;
      samples[i].ny = samples[i].tx;
      samples[i].s = i / N;

      minX = Math.min(minX, samples[i].x);
      maxX = Math.max(maxX, samples[i].x);
      minY = Math.min(minY, samples[i].y);
      maxY = Math.max(maxY, samples[i].y);
    }

    const pad = FS.CONSTANTS.WORLD_PAD;
    const ox = -minX + pad;
    const oy = -minY + pad;
    for (const p of samples) {
      p.x += ox;
      p.y += oy;
    }

    return {
      def,
      N,
      samples,
      totalLen,
      halfWidth: def.halfWidth,
      width: Math.ceil(maxX - minX + pad * 2),
      height: Math.ceil(maxY - minY + pad * 2),
      bgCanvas: null
    };
  }

  function sampleAtFrac(track, frac) {
    const idx = ((Math.round(frac * track.N) % track.N) + track.N) % track.N;
    return track.samples[idx];
  }

  function projectOntoTrack(track, x, y, hintIdx = -1) {
    const { samples, N } = track;
    let bestIdx = 0;
    let bestDistSq = Infinity;

    const search = (center, span) => {
      for (let k = -span; k <= span; k++) {
        const i = ((center + k) % N + N) % N;
        const p = samples[i];
        const dx = x - p.x;
        const dy = y - p.y;
        const d2 = dx * dx + dy * dy;
        if (d2 < bestDistSq) {
          bestDistSq = d2;
          bestIdx = i;
        }
      }
    };

    if (hintIdx >= 0) {
      search(hintIdx, 18);
      if (bestDistSq > 320 * 320) search(0, N >> 1);
    } else {
      for (let i = 0; i < N; i++) {
        const p = samples[i];
        const d2 = (x - p.x) ** 2 + (y - p.y) ** 2;
        if (d2 < bestDistSq) {
          bestDistSq = d2;
          bestIdx = i;
        }
      }
    }

    const p = samples[bestIdx];
    const lat = (x - p.x) * p.nx + (y - p.y) * p.ny;
    return { idx: bestIdx, s: p.s, lat, dist: Math.sqrt(bestDistSq), p };
  }

  return { TRACK_DEFS, buildTrack, sampleAtFrac, projectOntoTrack };
})();
