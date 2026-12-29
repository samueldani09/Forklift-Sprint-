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
      resourceLimit: 25,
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
      timeLimit: 120,
      resourceLimit: 7,
      startPos: { x: 150, y: 585, angle: 0 },
      finishArea: { x: 110, y: 525, w: 84, h: 120 },
      // Narrower aisles and extra obstacles requiring route & cargo-order planning
      racks: [
        { x: 245, y: 170, w: 185, h: 85, label: "RACK 1" },
        { x: 560, y: 170, w: 185, h: 85, label: "RACK 2" },
        { x: 885, y: 170, w: 185, h: 85, label: "RACK 3" },
        { x: 310, y: 395, w: 220, h: 90, label: "RACK 4" },
        { x: 740, y: 395, w: 220, h: 90, label: "RACK 5" }
      ],
      barriers: [
        { x: 575, y: 545, w: 120, h: 24 },
        { x: 1055, y: 330, w: 24, h: 125, gateId: "gateB" },
        { x: 195, y: 330, w: 24, h: 115, gateId: "gateA" }
      ],
      switches: [
        { id: "sw1", x: 460, y: 295, r: 28, gateId: "gateA", label: "SW 1", active: false },
        { id: "sw2", x: 1010, y: 295, r: 28, gateId: "gateB", label: "SW 2", active: false }
      ],
      loadingBays: [
        { x: 70, y: 90, w: 120, h: 70, label: "BAY 01" },
        { x: 1090, y: 565, w: 120, h: 70, label: "BAY 02" }
      ],
      cargoZones: [
        { x: 485, y: 100, angle: 0 },
        { x: 815, y: 100, angle: 0 },
        { x: 1155, y: 300, angle: Math.PI / 2 },
        { x: 635, y: 320, angle: 0 },
        { x: 410, y: 605, angle: Math.PI }
      ],
      checkpoints: [
        { x: 640, y: 95, w: 94, h: 95, angle: 0, label: "CP 1" },
        { x: 635, y: 320, w: 94, h: 90, angle: 0, label: "CP 2" },
        { x: 890, y: 605, w: 94, h: 105, angle: Math.PI, label: "CP 3" },
        { x: 1155, y: 470, w: 104, h: 88, angle: Math.PI / 2, label: "CP 4" }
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
      switches: (def.switches || []).map((sw) => ({ ...sw, active: false })),
      loadingBays: def.loadingBays,
      finishArea: def.finishArea,
      startPos: def.startPos,
      bgCanvas: null
    };
  }

  return { TRACK_DEFS, buildTrack };
})();
