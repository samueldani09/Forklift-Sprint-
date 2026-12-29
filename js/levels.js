// js/levels.js — Single-screen top-down 2D warehouse maps with solid boundaries.
window.FS = window.FS || {};

FS.Levels = (() => {
  const MAP_W = 1280;
  const MAP_H = 720;
  const WALL = 28;

  const TRACK_DEFS = [
    {
      name: "Logistics Loop",
      theme: "warehouse",
      timeLimit: 180,
      startPos: { x: 160, y: 580, angle: 0 },
      finishArea: { x: 110, y: 520, w: 84, h: 120 },
      // Limited, wide-spaced racks so beginners have generous turning room
      racks: [
        { x: 350, y: 270, w: 220, h: 80, label: "RACK A" },
        { x: 710, y: 270, w: 220, h: 80, label: "RACK B" }
      ],
      barriers: [],
      loadingBays: [
        { x: 85, y: 95, w: 120, h: 74, label: "BAY 01" },
        { x: 1075, y: 555, w: 120, h: 74, label: "BAY 02" }
      ],
      // 3 simple cargo boxes placed on a clean, easy-to-follow clockwise route
      cargoZones: [
        { x: 360, y: 120, angle: 0 },
        { x: 1110, y: 240, angle: Math.PI / 2 },
        { x: 640, y: 585, angle: Math.PI }
      ],
      checkpoints: [
        { x: 640, y: 120, w: 106, h: 106, angle: 0, label: "CP 1" },
        { x: 1110, y: 420, w: 112, h: 96, angle: Math.PI / 2, label: "CP 2" },
        { x: 400, y: 585, w: 106, h: 106, angle: Math.PI, label: "CP 3" }
      ]
    },
    {
      name: "Rack Alley",
      theme: "aisles",
      startPos: { x: 150, y: 585, angle: 0 },
      finishArea: { x: 110, y: 525, w: 84, h: 120 },
      racks: [
        { x: 250, y: 165, w: 190, h: 85, label: "RACK 1" },
        { x: 580, y: 165, w: 190, h: 85, label: "RACK 2" },
        { x: 910, y: 165, w: 180, h: 85, label: "RACK 3" },
        { x: 320, y: 395, w: 220, h: 90, label: "RACK 4" },
        { x: 740, y: 395, w: 220, h: 90, label: "RACK 5" }
      ],
      barriers: [
        { x: 565, y: 560, w: 110, h: 24 },
        { x: 1060, y: 360, w: 24, h: 120 }
      ],
      loadingBays: [
        { x: 70, y: 90, w: 120, h: 70, label: "BAY 01" },
        { x: 1090, y: 565, w: 120, h: 70, label: "BAY 02" }
      ],
      cargoZones: [
        { x: 480, y: 100, angle: 0 },
        { x: 830, y: 100, angle: 0 },
        { x: 1150, y: 320, angle: Math.PI / 2 },
        { x: 640, y: 315, angle: 0 },
        { x: 420, y: 605, angle: Math.PI }
      ],
      checkpoints: [
        { x: 640, y: 95, w: 94, h: 95, angle: 0, label: "CP 1" },
        { x: 640, y: 320, w: 94, h: 90, angle: 0, label: "CP 2" },
        { x: 860, y: 605, w: 94, h: 105, angle: Math.PI, label: "CP 3" }
      ]
    }
  ];

  function buildTrack(trackIdx) {
    const def = TRACK_DEFS[trackIdx] || TRACK_DEFS[0];

    // Outer perimeter walls + interior racks + safety barriers = solid obstacles
    const obstacles = [
      { x: 0, y: 0, w: MAP_W, h: WALL, kind: "wall" },
      { x: 0, y: MAP_H - WALL, w: MAP_W, h: WALL, kind: "wall" },
      { x: 0, y: 0, w: WALL, h: MAP_H, kind: "wall" },
      { x: MAP_W - WALL, y: 0, w: WALL, h: MAP_H, kind: "wall" },
      ...def.racks.map((r) => ({ ...r, kind: "rack" })),
      ...def.barriers.map((b) => ({ ...b, kind: "barrier" }))
    ];

    return {
      def,
      width: MAP_W,
      height: MAP_H,
      wallThickness: WALL,
      obstacles,
      loadingBays: def.loadingBays,
      finishArea: def.finishArea,
      startPos: def.startPos,
      bgCanvas: null
    };
  }

  return { TRACK_DEFS, buildTrack };
})();
