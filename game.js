/**
 * G0979: Earthquake Response
 * Single-screen 2D damaged building interior simulation, procedural audio, and UI bindings.
 */

const STORAGE_BEST_KEY = "g0979_earthquake_best_score";
const STORAGE_MUTE_KEY = "g0979_earthquake_muted";

// Logical single-screen canvas dimensions (entire building interior fits on one screen)
const WORLD_WIDTH = 1280;
const WORLD_HEIGHT = 720;

const MAX_LOSSES = 3;
const MAX_CARRY = 2;
const TOTAL_SECTORS = 3;

const GameState = {
  TITLE: "TITLE",
  PLAYING: "PLAYING",
  PAUSED: "PAUSED",
  SECTOR_CLEAR: "SECTOR_CLEAR",
  VICTORY: "VICTORY",
  GAME_OVER: "GAME_OVER",
};

const SECTOR_CONFIGS = [
  {
    name: "Level 1 · Training",
    layoutKey: "training",
    survivorsTotal: 3,
    trappedCount: 0,
    extraRubble: 0,
    quakesEnabled: true,
    quakeFirstDelay: 9.0,
    quakeInterval: 22.0,
    quakeWarningDuration: 2.8,
    quakeDuration: 2.5,
    quakeSpawnInterval: 1.15,
    quakeShakeStrength: 2.3,
    debrisRadius: 34,
    debrisWindup: 2.2,
    debrisDamage: 10,
    debrisDropsRubble: true,
    maxQuakeRubble: 4,
    ventCount: 0,
    drainRate: 0.25, // Low-hazard calm training pace
  },
  {
    name: "Level 2 · Collapsed Wing",
    layoutKey: "level2",
    survivorsTotal: 4,
    trappedCount: 3,
    extraRubble: 0, // Level 2 places crafted largeRubble choke-point obstacles directly
    timeLimit: 180, // 03:00 countdown on Standard
    timeLimitIntense: 150, // 02:30 countdown on High Intensity
    quakesEnabled: true,
    quakeFirstDelay: 8.5,
    quakeInterval: 13.0,
    quakeWarningDuration: 2.8,
    quakeDuration: 3.6,
    quakeSpawnInterval: 0.78,
    quakeShakeStrength: 6.2,
    debrisImpactShake: 10.0,
    debrisRadius: 48,
    debrisWindup: 1.65,
    debrisDamage: 18,
    debrisDropsRubble: true,
    maxQuakeRubble: 5,
    tempBarricadesPerQuake: 2,
    ventCount: 3,
    drainRate: 1.55,
  },
  {
    name: "Floor 3",
    layoutKey: "main",
    survivorsTotal: 9,
    trappedCount: 5,
    extraRubble: 2,
    quakesEnabled: true,
    quakeInterval: 12.5,
    quakeWarningDuration: 2.0,
    quakeDuration: 3.2,
    quakeSpawnInterval: 0.85,
    quakeShakeStrength: 4.1,
    debrisRadius: 48,
    debrisWindup: 1.6,
    debrisDamage: 20,
    debrisDropsRubble: false,
    ventCount: 4,
    drainRate: 2.15,
  },
];

// LEVEL 1: Simple low-hazard earthquake training room layout
const TRAINING_LAYOUT = {
  isTraining: true,
  rescueZones: [
    {
      id: "exit",
      label: "SAFE EXIT ZONE",
      sublabel: "DELIVER SURVIVORS HERE",
      x: 540,
      y: 554,
      w: 200,
      h: 98,
      cx: 640,
      cy: 603,
    },
  ],
  rooms: [
    { name: "WEST OFFICE", x: 70, y: 92, w: 330, h: 356, style: "wood", labelX: 86, labelY: 106 },
    { name: "NORTH HALL", x: 412, y: 92, w: 456, h: 204, style: "carpet", labelX: 428, labelY: 106 },
    { name: "EAST BREAK ROOM", x: 880, y: 92, w: 330, h: 356, style: "ceramic", labelX: 896, labelY: 106 },
    { name: "TRAINING LOBBY", x: 70, y: 448, w: 1140, h: 218, style: "terrazzo", labelX: 86, labelY: 462 },
    { name: "SAFE CORRIDOR", x: 412, y: 296, w: 456, h: 152, style: "marble", labelX: 428, labelY: 310 },
  ],
  walls: [
    // Exterior perimeter walls
    { x: 56, y: 78, w: 1168, h: 14 },
    { x: 56, y: 666, w: 530, h: 14 },
    { x: 694, y: 666, w: 530, h: 14 },
    { x: 56, y: 78, w: 14, h: 602 },
    { x: 1210, y: 78, w: 14, h: 602 },

    // West Office right partition (wide doorway y: 240..366)
    { x: 400, y: 92, w: 12, h: 148 },
    { x: 400, y: 366, w: 12, h: 82 },

    // East Break Room left partition (wide doorway y: 240..366)
    { x: 868, y: 92, w: 12, h: 148 },
    { x: 868, y: 366, w: 12, h: 82 },

    // West Office bottom wall (wide south doorway x: 190..310)
    { x: 70, y: 440, w: 120, h: 12 },
    { x: 310, y: 440, w: 90, h: 12 },

    // East Break Room bottom wall (wide south doorway x: 970..1090)
    { x: 880, y: 440, w: 90, h: 12 },
    { x: 1090, y: 440, w: 120, h: 12 },

    // North Hall gentle divider (wide open central entry x: 538..742)
    { x: 412, y: 288, w: 126, h: 12 },
    { x: 742, y: 288, w: 126, h: 12 },
  ],
  furniture: [
    // West Office
    { x: 100, y: 140, w: 112, h: 46, type: "desk" },
    { x: 268, y: 104, w: 96, h: 28, type: "bookshelf" },

    // North Hall
    { x: 552, y: 118, w: 176, h: 48, type: "conference_table" },

    // East Break Room
    { x: 940, y: 104, w: 116, h: 30, type: "filing_cabinets" },
    { x: 1092, y: 138, w: 96, h: 42, type: "counter" },

    // Training Lobby side accents (keeps center completely open)
    { x: 106, y: 586, w: 92, h: 36, type: "reception" },
    { x: 1084, y: 586, w: 86, h: 34, type: "stretcher" },
  ],
  signs: [
    { x: 640, y: 664, text: "EXIT", color: "#10b981", dir: "down" },
    { x: 640, y: 294, text: "NORTH HALL", color: "#10b981", dir: "none" },
    { x: 406, y: 230, text: "OFFICE", color: "#f59e0b", dir: "left" },
    { x: 874, y: 230, text: "BREAK", color: "#f59e0b", dir: "right" },
    { x: 250, y: 446, text: "SAFE PATH", color: "#10b981", dir: "down" },
    { x: 1030, y: 446, text: "SAFE PATH", color: "#10b981", dir: "down" },
  ],
  lights: [
    { x: 235, y: 270, r: 185, color: "226,232,240", phase: 0.4, flicker: false },
    { x: 640, y: 190, r: 205, color: "226,232,240", phase: 1.4, flicker: false },
    { x: 1045, y: 270, r: 185, color: "226,232,240", phase: 2.2, flicker: false },
    { x: 640, y: 380, r: 220, color: "16,185,129", phase: 0.6, flicker: false },
    { x: 640, y: 590, r: 200, color: "16,185,129", phase: 0.2, flicker: false },
    { x: 235, y: 550, r: 175, color: "245,158,11", phase: 3.1, flicker: false },
    { x: 1045, y: 550, r: 175, color: "245,158,11", phase: 1.9, flicker: false },
  ],
  // 3 distinct, easily accessible survivor spots matching the 3 rooms
  spawnPoints: [
    { x: 248, y: 292 }, // West Office
    { x: 640, y: 218 }, // North Hall
    { x: 1032, y: 292 }, // East Break Room
  ],
  // Beginner-friendly active floor cracks (open side-lanes, never blocking safe paths or doors)
  floorCracks: [
    { id: "fc1", x: 422, y: 566, w: 96, h: 18, cycle: 14, warnDur: 2.6, openDur: 5.2, offset: 4.5 },
    { id: "fc2", x: 764, y: 566, w: 96, h: 18, cycle: 15, warnDur: 2.6, openDur: 5.2, offset: 9.0 },
    { id: "fc3", x: 432, y: 204, w: 72, h: 16, cycle: 16, warnDur: 2.6, openDur: 4.8, offset: 6.5 },
  ],
  // Beginner-friendly unstable tall furniture (wobbles & warns before tipping into clear side footprint)
  unstableProps: [
    {
      id: "up1",
      type: "filing_cabinets",
      baseX: 84,
      baseY: 312,
      baseW: 36,
      baseH: 66,
      tipX: 122,
      tipY: 312,
      tipW: 50,
      tipH: 66,
      dir: "right",
      warnDur: 2.6,
      triggerTimer: 10.5,
    },
    {
      id: "up2",
      type: "metal_shelf",
      baseX: 1160,
      baseY: 312,
      baseW: 36,
      baseH: 66,
      tipX: 1108,
      tipY: 312,
      tipW: 50,
      tipH: 66,
      dir: "left",
      warnDur: 2.6,
      triggerTimer: 15.0,
    },
  ],
  fixedSpawns: true,
};

// LEVEL 2: Challenging heavily earthquake-damaged wing with broken floors, damaged walls,
// large clearable debris, narrow pathways, and 3 tactical rescue locations.
const LEVEL2_LAYOUT = {
  isTraining: false,
  isLevel2: true,
  rescueZones: [
    {
      id: "west_evac",
      label: "WEST EVAC",
      sublabel: "SIDE STAGING",
      x: 90,
      y: 558,
      w: 150,
      h: 90,
      cx: 165,
      cy: 603,
    },
    {
      id: "exit",
      label: "EXIT ZONE",
      sublabel: "PRIMARY EVAC",
      x: 556,
      y: 554,
      w: 168,
      h: 98,
      cx: 640,
      cy: 603,
    },
    {
      id: "triage",
      label: "TRIAGE BAY",
      sublabel: "MEDICAL STAGING",
      x: 1038,
      y: 558,
      w: 150,
      h: 90,
      cx: 1113,
      cy: 603,
    },
  ],
  rooms: [
    { name: "SERVER VAULT", x: 70, y: 92, w: 312, h: 196, style: "hazard_deck", labelX: 84, labelY: 104 },
    { name: "COLLAPSED ATRIUM", x: 394, y: 92, w: 492, h: 208, style: "concrete_damaged", labelX: 410, labelY: 104 },
    { name: "ARCHIVE ANNEX", x: 898, y: 92, w: 312, h: 196, style: "ceramic", labelX: 914, labelY: 104 },
    { name: "WEST STAIRWELL", x: 70, y: 300, w: 246, h: 148, style: "industrial", labelX: 84, labelY: 312 },
    { name: "CENTRAL CONCOURSE", x: 328, y: 300, w: 624, h: 148, style: "terrazzo", labelX: 344, labelY: 312 },
    { name: "GENERATOR BAY", x: 964, y: 300, w: 246, h: 148, style: "hazard_deck", labelX: 980, labelY: 312 },
    { name: "WEST EVAC BAY", x: 70, y: 460, w: 320, h: 206, style: "industrial", labelX: 84, labelY: 472 },
    { name: "EXIT LOBBY", x: 402, y: 460, w: 476, h: 206, style: "concrete_damaged", labelX: 418, labelY: 472 },
    { name: "TRIAGE BAY", x: 890, y: 460, w: 320, h: 206, style: "clinical", labelX: 906, labelY: 472 },
  ],
  walls: [
    // Exterior perimeter shell
    { x: 56, y: 78, w: 1168, h: 14, damaged: true },
    { x: 56, y: 666, w: 530, h: 14 },
    { x: 694, y: 666, w: 530, h: 14 },
    { x: 56, y: 78, w: 14, h: 602, damaged: true },
    { x: 1210, y: 78, w: 14, h: 602, damaged: true },

    // North divider wall (y: 288..300) with narrow damaged breach doorways
    { x: 70, y: 288, w: 134, h: 12, damaged: true },
    { x: 268, y: 288, w: 154, h: 12, damaged: true },
    { x: 486, y: 288, w: 122, h: 12, damaged: true },
    { x: 672, y: 288, w: 134, h: 12, damaged: true },
    { x: 870, y: 288, w: 128, h: 12, damaged: true },
    { x: 1062, y: 288, w: 148, h: 12, damaged: true },

    // North vertical dividers (breach doors y: 172..234)
    { x: 382, y: 92, w: 12, h: 80, damaged: true },
    { x: 382, y: 234, w: 12, h: 54, damaged: true },
    { x: 886, y: 92, w: 12, h: 80, damaged: true },
    { x: 886, y: 234, w: 12, h: 54, damaged: true },

    // Mid-wing vertical choke walls (narrow doors y: 348..410)
    { x: 316, y: 300, w: 12, h: 48, damaged: true },
    { x: 316, y: 410, w: 12, h: 38, damaged: true },
    { x: 952, y: 300, w: 12, h: 48, damaged: true },
    { x: 952, y: 410, w: 12, h: 38, damaged: true },

    // Interior damaged shear pillars creating zig-zag narrow pathways in Central Concourse
    { x: 468, y: 300, w: 16, h: 74, damaged: true },
    { x: 796, y: 374, w: 16, h: 74, damaged: true },

    // South corridor wall (y: 448..460) — narrow wing doors + main lobby entry
    { x: 70, y: 448, w: 134, h: 12, damaged: true },
    { x: 272, y: 448, w: 310, h: 12, damaged: true },
    { x: 698, y: 448, w: 320, h: 12, damaged: true },
    { x: 1086, y: 448, w: 124, h: 12, damaged: true },

    // South vertical dividers (side breach doors y: 534..600)
    { x: 390, y: 460, w: 12, h: 74, damaged: true },
    { x: 390, y: 600, w: 12, h: 66 },
    { x: 878, y: 460, w: 12, h: 74 },
    { x: 878, y: 600, w: 12, h: 66, damaged: true },
  ],
  furniture: [
    // Server Vault
    { x: 204, y: 112, w: 118, h: 32, type: "breaker" },
    { x: 256, y: 214, w: 88, h: 30, type: "metal_shelf" },

    // Collapsed Atrium north wall accents
    { x: 586, y: 104, w: 108, h: 30, type: "reception" },

    // Archive Annex
    { x: 924, y: 106, w: 132, h: 30, type: "filing_cabinets" },
    { x: 942, y: 214, w: 88, h: 30, type: "bookshelf" },

    // Generator Bay
    { x: 1106, y: 312, w: 92, h: 42, type: "boiler" },

    // West Evac Bay
    { x: 82, y: 472, w: 72, h: 28, type: "metal_shelf" },

    // Exit Lobby
    { x: 430, y: 482, w: 96, h: 30, type: "reception" },
    { x: 756, y: 482, w: 92, h: 30, type: "desk" },

    // Triage Bay
    { x: 916, y: 476, w: 82, h: 32, type: "stretcher" },
    { x: 1164, y: 476, w: 34, h: 72, type: "med_cabinet" },
  ],
  // Permanent collapsed floor pits (solid impassable hazards with exposed rebar)
  brokenFloors: [
    { id: "bf1", x: 446, y: 158, w: 124, h: 64, label: "BROKEN FLOOR", seed: 101 },
    { id: "bf2", x: 694, y: 154, w: 124, h: 68, label: "COLLAPSED PIT", seed: 202 },
    { id: "bf3", x: 568, y: 360, w: 144, h: 30, label: "FLOOR BREACH", seed: 303 },
  ],
  // Shifting steel bridge platforms gliding across collapsed atrium pits
  shiftingPlatforms: [
    {
      id: "sp1",
      pitId: "bf1",
      x: 446,
      y: 158,
      w: 44,
      h: 64,
      minX: 446,
      maxX: 526,
      speed: 38,
      dir: 1,
      pauseDur: 1.6,
      warnDur: 0.7,
    },
    {
      id: "sp2",
      pitId: "bf2",
      x: 774,
      y: 154,
      w: 44,
      h: 68,
      minX: 694,
      maxX: 774,
      speed: 34,
      dir: -1,
      pauseDur: 1.8,
      warnDur: 0.7,
    },
  ],
  // Heavy concrete debris slabs sliding along worn tracks in Central Concourse
  movingDebris: [
    {
      id: "md1",
      x: 508,
      y: 310,
      w: 36,
      h: 32,
      axis: "y",
      minPos: 308,
      maxPos: 408,
      speed: 48,
      dir: 1,
      pauseDur: 1.25,
      warnDur: 0.75,
    },
    {
      id: "md2",
      x: 734,
      y: 408,
      w: 36,
      h: 32,
      axis: "y",
      minPos: 308,
      maxPos: 408,
      speed: 48,
      dir: -1,
      pauseDur: 1.25,
      warnDur: 0.75,
    },
  ],
  // Timed alternating unstable structural bulkheads creating changing pathways
  stageShiftPeriod: 13.5,
  stageShiftWarn: 2.4,
  dynamicGates: [
    {
      id: "gate_atrium_mid",
      x: 608,
      y: 286,
      w: 64,
      h: 16,
      horiz: true,
      closedInPhase: 1,
      label: "BREACH GATE",
    },
    {
      id: "gate_atrium_west",
      x: 422,
      y: 286,
      w: 64,
      h: 16,
      horiz: true,
      closedInPhase: 0,
      label: "WEST GATE",
    },
    {
      id: "gate_east_link",
      x: 950,
      y: 348,
      w: 16,
      h: 62,
      horiz: false,
      closedInPhase: 1,
      label: "GEN GATE",
    },
  ],
  // Temporary rubble blockades triggered by aftershocks with advance warning
  tempBarricadePoints: [
    {
      id: "tb1",
      x: 466,
      y: 374,
      w: 20,
      h: 74,
      horiz: false,
      label: "TEMP BLOCK",
    },
    {
      id: "tb2",
      x: 794,
      y: 300,
      w: 20,
      h: 74,
      horiz: false,
      label: "TEMP BLOCK",
    },
    {
      id: "tb3",
      x: 806,
      y: 286,
      w: 64,
      h: 16,
      horiz: true,
      label: "DEBRIS FALL",
      requireOpenGateId: "gate_atrium_mid",
    },
  ],
  // Crafted large solid clearable debris chunks creating tactical tension
  largeRubble: [
    { id: 810, x: 428, y: 410, radius: 22, hp: 105, seed: 411, isLarge: true },
    { id: 811, x: 852, y: 342, radius: 22, hp: 105, seed: 522, isLarge: true },
    { id: 812, x: 322, y: 506, radius: 21, hp: 95, seed: 633, isLarge: true },
    { id: 813, x: 318, y: 179, radius: 20, hp: 95, seed: 744, isLarge: true },
    { id: 814, x: 966, y: 166, radius: 20, hp: 95, seed: 855, isLarge: true },
  ],
  // Dynamic warning cracks in side corridors
  floorCracks: [
    { id: "l2_fc1", x: 112, y: 368, w: 88, h: 16, cycle: 13.5, warnDur: 2.4, openDur: 4.5, offset: 3.5 },
    { id: "l2_fc2", x: 1080, y: 392, w: 88, h: 16, cycle: 13.5, warnDur: 2.4, openDur: 4.5, offset: 8.5 },
  ],
  // Dynamic unstable tall racks in upper rooms
  unstableProps: [
    {
      id: "l2_up1",
      type: "filing_cabinets",
      baseX: 84,
      baseY: 164,
      baseW: 34,
      baseH: 66,
      tipX: 120,
      tipY: 164,
      tipW: 48,
      tipH: 66,
      dir: "right",
      warnDur: 2.3,
      triggerTimer: 11.5,
    },
    {
      id: "l2_up2",
      type: "metal_shelf",
      baseX: 1162,
      baseY: 164,
      baseW: 34,
      baseH: 66,
      tipX: 1112,
      tipY: 164,
      tipW: 48,
      tipH: 66,
      dir: "left",
      warnDur: 2.3,
      triggerTimer: 16.5,
    },
  ],
  signs: [
    { x: 640, y: 664, text: "EXIT", color: "#10b981", dir: "down" },
    { x: 238, y: 454, text: "EVAC", color: "#10b981", dir: "down" },
    { x: 1052, y: 454, text: "TRIAGE", color: "#10b981", dir: "down" },
    { x: 640, y: 454, text: "EXIT", color: "#10b981", dir: "down" },
    { x: 396, y: 516, text: "WEST", color: "#10b981", dir: "left" },
    { x: 884, y: 516, text: "MED", color: "#10b981", dir: "right" },
    { x: 640, y: 294, text: "BREACH", color: "#f59e0b", dir: "down" },
    { x: 236, y: 294, text: "VAULT", color: "#f59e0b", dir: "none" },
    { x: 1030, y: 294, text: "ANNEX", color: "#f59e0b", dir: "none" },
  ],
  lights: [
    { x: 226, y: 190, r: 155, color: "245,158,11", phase: 0.7, flicker: true },
    { x: 640, y: 196, r: 190, color: "239,68,68", phase: 1.3, flicker: true },
    { x: 1050, y: 190, r: 155, color: "245,158,11", phase: 2.9, flicker: true },
    { x: 192, y: 374, r: 145, color: "239,68,68", phase: 2.1, flicker: true },
    { x: 640, y: 374, r: 195, color: "245,158,11", phase: 0.5, flicker: true },
    { x: 1084, y: 374, r: 145, color: "245,158,11", phase: 3.7, flicker: true },
    { x: 165, y: 600, r: 150, color: "16,185,129", phase: 0.9, flicker: false },
    { x: 640, y: 600, r: 175, color: "16,185,129", phase: 0.2, flicker: false },
    { x: 1113, y: 600, r: 150, color: "16,185,129", phase: 2.4, flicker: false },
  ],
  spawnPoints: [
    {
      x: 196,
      y: 180,
      callsign: "S1",
      shortRoom: "Vault",
      trapped: true,
      rubbleHp: 120,
      isLarge: true,
      hiddenSignal: true,
    }, // Server Vault behind unstable cabinet & floor crack
    {
      x: 632,
      y: 204,
      callsign: "S2",
      shortRoom: "Atrium",
      trapped: false,
      hiddenSignal: true,
    }, // Collapsed Atrium island between broken floor pits & shifting bridges
    {
      x: 1064,
      y: 186,
      callsign: "S3",
      shortRoom: "Annex",
      trapped: true,
      rubbleHp: 135,
      isLarge: true,
      hiddenSignal: true,
    }, // Archive Annex behind moving slab, gate, rack & rubble choke
    {
      x: 1034,
      y: 344,
      callsign: "S4",
      shortRoom: "Gen Bay",
      trapped: true,
      rubbleHp: 115,
      isLarge: true,
      hiddenSignal: true,
    }, // Generator Bay near boiler, steam vent & east gate
  ],
  ventPoints: [
    { x: 224, y: 416, cycle: 7.4, offset: 1.4 },
    { x: 1022, y: 392, cycle: 7.8, offset: 3.6 },
    { x: 382, y: 344, cycle: 7.0, offset: 5.0 },
  ],
  medkitPoints: [
    { x: 966, y: 616 },
    { x: 478, y: 610 },
    { x: 632, y: 248 },
  ],
  fixedSpawns: true,
};

// Two clearly marked rescue zones inside the building interior
const RESCUE_ZONES = [
  {
    id: "exit",
    label: "EXIT ZONE",
    sublabel: "PRIMARY EVAC",
    x: 552,
    y: 554,
    w: 176,
    h: 98,
    cx: 640,
    cy: 603,
  },
  {
    id: "triage",
    label: "TRIAGE BAY",
    sublabel: "MEDICAL STAGING",
    x: 1030,
    y: 556,
    w: 154,
    h: 96,
    cx: 1107,
    cy: 604,
  },
];

// Room floor definitions (rendered into offscreen architectural canvas)
const ROOMS = [
  {
    name: "EXECUTIVE OFFICE",
    x: 70,
    y: 92,
    w: 348,
    h: 208,
    style: "wood",
    labelX: 84,
    labelY: 104,
  },
  {
    name: "CONFERENCE ROOM",
    x: 430,
    y: 92,
    w: 420,
    h: 208,
    style: "carpet",
    labelX: 444,
    labelY: 104,
  },
  {
    name: "RECORDS & BREAK",
    x: 862,
    y: 92,
    w: 348,
    h: 208,
    style: "ceramic",
    labelX: 876,
    labelY: 104,
  },
  {
    name: "CENTRAL CORRIDOR",
    x: 70,
    y: 312,
    w: 1140,
    h: 132,
    style: "terrazzo",
    labelX: 84,
    labelY: 322,
  },
  {
    name: "UTILITY ROOM",
    x: 70,
    y: 456,
    w: 316,
    h: 210,
    style: "industrial",
    labelX: 84,
    labelY: 468,
  },
  {
    name: "MAIN LOBBY",
    x: 398,
    y: 456,
    w: 484,
    h: 210,
    style: "marble",
    labelX: 414,
    labelY: 468,
  },
  {
    name: "TRIAGE BAY",
    x: 894,
    y: 456,
    w: 316,
    h: 210,
    style: "clinical",
    labelX: 910,
    labelY: 468,
  },
];

// Single source of truth for exterior & interior structural walls (visuals + physics)
const WALL_RECTS = [
  // Exterior North Wall (with cracked window segments drawn visually on top)
  { x: 56, y: 78, w: 1168, h: 14 },
  // Exterior South Wall (split for main lobby EXIT double doors 586..694)
  { x: 56, y: 666, w: 530, h: 14 },
  { x: 694, y: 666, w: 530, h: 14 },
  // Exterior West & East Walls
  { x: 56, y: 78, w: 14, h: 602 },
  { x: 1210, y: 78, w: 14, h: 602 },

  // North Corridor Wall (doorways: 205..295, 590..690, 990..1080)
  { x: 70, y: 300, w: 135, h: 12 },
  { x: 295, y: 300, w: 295, h: 12 },
  { x: 690, y: 300, w: 300, h: 12 },
  { x: 1080, y: 300, w: 130, h: 12 },

  // South Corridor Wall (doorways: 185..275, 575..705, 990..1080)
  { x: 70, y: 444, w: 115, h: 12 },
  { x: 275, y: 444, w: 300, h: 12 },
  { x: 705, y: 444, w: 285, h: 12 },
  { x: 1080, y: 444, w: 130, h: 12 },

  // North Vertical Divider 1 (Office | Conference, door 165..245)
  { x: 418, y: 92, w: 12, h: 73 },
  { x: 418, y: 245, w: 12, h: 55 },

  // North Vertical Divider 2 (Conference | Records, door 165..245)
  { x: 850, y: 92, w: 12, h: 73 },
  { x: 850, y: 245, w: 12, h: 55 },

  // South Vertical Divider 1 (Utility | Lobby, solid load-bearing wall)
  { x: 386, y: 456, w: 12, h: 210 },

  // South Vertical Divider 2 (Lobby | Triage, door 525..612)
  { x: 882, y: 456, w: 12, h: 69 },
  { x: 882, y: 612, w: 12, h: 54 },
];

// Large solid interior furniture (visuals + collision synced pixel-for-pixel)
const FURNITURE = [
  // Executive Office
  { x: 104, y: 134, w: 118, h: 48, type: "desk", angle: -0.05 },
  { x: 292, y: 100, w: 96, h: 30, type: "bookshelf" },

  // Conference Room
  { x: 530, y: 158, w: 220, h: 64, type: "conference_table" },

  // Records & Break Room
  { x: 912, y: 100, w: 132, h: 32, type: "filing_cabinets" },
  { x: 1152, y: 108, w: 46, h: 78, type: "vending" },
  { x: 1094, y: 246, w: 102, h: 42, type: "counter" },

  // Utility & Mechanical Room
  { x: 82, y: 492, w: 30, h: 114, type: "breaker" },
  { x: 146, y: 590, w: 92, h: 60, type: "boiler" },
  { x: 296, y: 582, w: 72, h: 30, type: "metal_shelf" },

  // Main Lobby
  { x: 432, y: 484, w: 112, h: 34, type: "reception" },

  // Medical / Triage Bay
  { x: 926, y: 478, w: 84, h: 34, type: "stretcher" },
  { x: 1164, y: 474, w: 34, h: 80, type: "med_cabinet" },
];

// Emergency signs mounted along interior walls
const EMERGENCY_SIGNS = [
  { x: 640, y: 664, text: "EXIT", color: "#10b981", dir: "down" },
  { x: 640, y: 454, text: "EXIT", color: "#10b981", dir: "down" },
  { x: 1035, y: 454, text: "TRIAGE", color: "#10b981", dir: "down" },
  { x: 230, y: 454, text: "CAUTION", color: "#f59e0b", dir: "none" },
  { x: 396, y: 545, text: "GAS", color: "#ef4444", dir: "left" },
  { x: 882, y: 500, text: "MED", color: "#10b981", dir: "right" },
  { x: 640, y: 310, text: "EXIT", color: "#10b981", dir: "down" },
  { x: 1035, y: 310, text: "EVAC", color: "#f59e0b", dir: "down" },
];

// Overhead emergency fixture positions for subtle live flickering glow pools
const LIGHT_FIXTURES = [
  { x: 250, y: 196, r: 155, color: "245,158,11", phase: 0.4, flicker: true },
  { x: 640, y: 192, r: 180, color: "226,232,240", phase: 1.9, flicker: false },
  { x: 1035, y: 196, r: 155, color: "245,158,11", phase: 3.1, flicker: true },
  { x: 310, y: 378, r: 165, color: "245,158,11", phase: 2.3, flicker: true },
  { x: 640, y: 378, r: 185, color: "226,232,240", phase: 0.9, flicker: false },
  { x: 980, y: 378, r: 165, color: "245,158,11", phase: 4.5, flicker: true },
  { x: 228, y: 552, r: 140, color: "239,68,68", phase: 1.1, flicker: true },
  { x: 640, y: 590, r: 175, color: "16,185,129", phase: 0.2, flicker: false },
  { x: 1090, y: 592, r: 150, color: "16,185,129", phase: 2.8, flicker: false },
];

// Guaranteed navigable survivor spawn points inside every room
const SURVIVOR_SPAWN_POINTS = [
  { x: 205, y: 236 },
  { x: 132, y: 244 },
  { x: 356, y: 214 },
  { x: 640, y: 126 },
  { x: 478, y: 198 },
  { x: 798, y: 198 },
  { x: 996, y: 198 },
  { x: 154, y: 378 },
  { x: 422, y: 378 },
  { x: 842, y: 378 },
  { x: 1122, y: 378 },
  { x: 266, y: 518 },
  { x: 804, y: 518 },
  { x: 1096, y: 500 },
];

const VENT_POINTS = [
  { x: 186, y: 520, cycle: 7.4, offset: 1.2 },
  { x: 332, y: 378, cycle: 8.1, offset: 3.4 },
  { x: 1086, y: 182, cycle: 7.2, offset: 2.6 },
  { x: 944, y: 378, cycle: 6.9, offset: 4.8 },
];

const MEDKIT_POINTS = [
  { x: 964, y: 604 },
  { x: 640, y: 378 },
  { x: 476, y: 594 },
];

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

function dist(ax, ay, bx, by) {
  return Math.hypot(bx - ax, by - ay);
}

function formatTime(seconds) {
  const s = Math.max(0, Math.floor(seconds));
  const mm = String(Math.floor(s / 60)).padStart(2, "0");
  const ss = String(s % 60).padStart(2, "0");
  return `${mm}:${ss}`;
}

function seededRandom(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/**
 * Procedural Web Audio FX synthesizer.
 */
class SoundEngine {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.noiseBuffer = null;
    this.ambienceNodes = null;
    this.ambienceActive = false;
    this.ambienceIntensity = 0;
    try {
      this.muted = localStorage.getItem(STORAGE_MUTE_KEY) === "1";
    } catch {
      this.muted = false;
    }
  }

  unlock() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
      this.noiseBuffer = this._createNoiseBuffer();
    }
    if (this.ctx && this.ctx.state === "suspended") {
      this.ctx.resume().catch(() => {});
    }
    if (this.ambienceActive && !this.muted) {
      this.startAmbience();
    }
  }

  _createNoiseBuffer() {
    const length = this.ctx.sampleRate * 1.6;
    const buffer = this.ctx.createBuffer(1, length, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let last = 0;
    for (let i = 0; i < length; i++) {
      const white = Math.random() * 2 - 1;
      last = (last + 0.04 * white) / 1.04;
      data[i] = last * 2.8;
    }
    return buffer;
  }

  startAmbience() {
    this.ambienceActive = true;
    if (!this._ready() || !this.noiseBuffer) return;
    if (this.ambienceNodes) {
      this.setAmbienceIntensity(this.ambienceIntensity);
      return;
    }
    const now = this.ctx.currentTime;
    const noise = this.ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;
    noise.loop = true;

    const filter = this.ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.setValueAtTime(105, now);

    const rumbleGain = this.ctx.createGain();
    rumbleGain.gain.setValueAtTime(0.0001, now);

    const drone = this.ctx.createOscillator();
    drone.type = "sine";
    drone.frequency.setValueAtTime(52, now);

    const droneGain = this.ctx.createGain();
    droneGain.gain.setValueAtTime(0.0001, now);

    noise.connect(filter);
    filter.connect(rumbleGain);
    rumbleGain.connect(this.ctx.destination);

    drone.connect(droneGain);
    droneGain.connect(this.ctx.destination);

    noise.start(now);
    drone.start(now);
    this.ambienceNodes = { noise, filter, rumbleGain, drone, droneGain };
    this.setAmbienceIntensity(this.ambienceIntensity);
  }

  setAmbienceIntensity(level = 0) {
    this.ambienceIntensity = clamp(level, 0, 1);
    if (!this.ambienceNodes || !this.ctx) return;
    const now = this.ctx.currentTime;
    if (this.muted || !this.ambienceActive || this.ctx.state !== "running") {
      this.ambienceNodes.rumbleGain.gain.setTargetAtTime(0.0001, now, 0.12);
      this.ambienceNodes.droneGain.gain.setTargetAtTime(0.0001, now, 0.12);
      return;
    }
    const targetRumble = 0.028 + this.ambienceIntensity * 0.055;
    const targetFreq = 105 + this.ambienceIntensity * 95;
    const targetDrone = 0.01 + this.ambienceIntensity * 0.02;
    this.ambienceNodes.rumbleGain.gain.setTargetAtTime(targetRumble, now, 0.18);
    this.ambienceNodes.filter.frequency.setTargetAtTime(targetFreq, now, 0.2);
    this.ambienceNodes.droneGain.gain.setTargetAtTime(targetDrone, now, 0.2);
  }

  stopAmbience() {
    this.ambienceActive = false;
    if (!this.ambienceNodes || !this.ctx) return;
    const now = this.ctx.currentTime;
    this.ambienceNodes.rumbleGain.gain.setTargetAtTime(0.0001, now, 0.14);
    this.ambienceNodes.droneGain.gain.setTargetAtTime(0.0001, now, 0.14);
  }

  toggleMute() {
    this.muted = !this.muted;
    try {
      localStorage.setItem(STORAGE_MUTE_KEY, this.muted ? "1" : "0");
    } catch {
      // ignore storage errors
    }
    if (this.muted) {
      if (this.ambienceNodes && this.ctx) {
        const now = this.ctx.currentTime;
        this.ambienceNodes.rumbleGain.gain.setTargetAtTime(0.0001, now, 0.06);
        this.ambienceNodes.droneGain.gain.setTargetAtTime(0.0001, now, 0.06);
      }
    } else if (this.ambienceActive) {
      this.startAmbience();
    }
    return this.muted;
  }

  _ready() {
    return !this.muted && this.ctx && this.ctx.state === "running";
  }

  playTone(freq, duration, type = "sine", volume = 0.08, endFreq = null) {
    if (!this._ready()) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq !== null) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + duration);
    }
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(volume, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  playNoiseBurst(duration, filterFreq, volume = 0.14) {
    if (!this._ready() || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.setValueAtTime(filterFreq, now);
    filter.frequency.exponentialRampToValueAtTime(Math.max(60, filterFreq * 0.35), now + duration);
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(volume, now + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.ctx.destination);
    src.start(now);
    src.stop(now + duration + 0.03);
  }

  playStart() {
    this.playTone(220, 0.12, "triangle", 0.08, 330);
    setTimeout(() => this.playTone(330, 0.18, "triangle", 0.09, 440), 90);
  }

  playChip() {
    this.playNoiseBurst(0.08, 920, 0.09);
    this.playTone(135 + Math.random() * 45, 0.07, "square", 0.03, 75);
  }

  playRubbleBreak() {
    this.playNoiseBurst(0.32, 720, 0.2);
    this.playTone(110, 0.24, "sawtooth", 0.08, 42);
  }

  playPickup() {
    this.playTone(523.25, 0.1, "triangle", 0.09);
    setTimeout(() => this.playTone(659.25, 0.16, "triangle", 0.09), 75);
  }

  playLocate() {
    this.playTone(622.25, 0.09, "triangle", 0.09);
    setTimeout(() => this.playTone(880, 0.18, "triangle", 0.1), 70);
  }

  playPing(strength) {
    // 1 = weak, 2 = medium, 3 = strong
    const freq = strength === 3 ? 980 : strength === 2 ? 760 : 560;
    const vol = strength === 3 ? 0.05 : strength === 2 ? 0.036 : 0.022;
    this.playTone(freq, 0.075, "sine", vol, freq * 0.96);
  }

  playExtract() {
    this.playTone(523.25, 0.14, "triangle", 0.1);
    setTimeout(() => this.playTone(659.25, 0.14, "triangle", 0.1), 80);
    setTimeout(() => this.playTone(783.99, 0.28, "triangle", 0.11), 160);
  }

  playMedkit() {
    this.playTone(440, 0.1, "sine", 0.08);
    setTimeout(() => this.playTone(587.33, 0.18, "sine", 0.09), 70);
  }

  playImpact() {
    this.playNoiseBurst(0.45, 340, 0.28);
    this.playTone(84, 0.32, "sine", 0.16, 28);
  }

  playQuakeWarning() {
    this.playNoiseBurst(0.95, 190, 0.15);
    this.playTone(72, 0.45, "triangle", 0.08, 56);
  }

  playCrackWarning() {
    this.playNoiseBurst(0.18, 620, 0.09);
    this.playTone(190, 0.16, "sawtooth", 0.04, 120);
  }

  playCreakWarning() {
    this.playTone(165, 0.24, "triangle", 0.055, 118);
    setTimeout(() => this.playTone(130, 0.2, "sawtooth", 0.035, 96), 110);
  }

  playAlertBeep(critical = false) {
    if (critical) {
      this.playTone(880, 0.09, "square", 0.06, 660);
      setTimeout(() => this.playTone(880, 0.07, "sine", 0.04), 95);
    } else {
      this.playTone(587.33, 0.11, "triangle", 0.055, 493.88);
    }
  }

  playQuakeRumble(duration = 2.6) {
    if (!this._ready() || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    src.loop = true;
    const filter = this.ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.setValueAtTime(160, now);
    filter.frequency.linearRampToValueAtTime(220, now + duration * 0.35);
    filter.frequency.exponentialRampToValueAtTime(80, now + duration);
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.18, now + 0.25);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.ctx.destination);
    src.start(now);
    src.stop(now + duration + 0.05);

    this.playTone(56, duration * 0.85, "sine", 0.09, 34);
  }

  playWarningAlarm(urgent = false) {
    if (!this._ready()) return;
    const hi = urgent ? 920 : 740;
    const lo = urgent ? 620 : 520;
    this.playTone(hi, 0.13, "sawtooth", 0.05, lo);
    setTimeout(() => this.playTone(lo, 0.12, "triangle", 0.048, hi), 130);
    if (urgent) {
      setTimeout(() => this.playTone(hi, 0.13, "sawtooth", 0.05, lo), 260);
    }
  }

  playThud() {
    this.playNoiseBurst(0.28, 280, 0.2);
    this.playTone(76, 0.22, "sine", 0.13, 34);
  }

  playDamage() {
    this.playTone(150, 0.18, "sawtooth", 0.12, 65);
    this.playNoiseBurst(0.16, 550, 0.14);
  }

  playSectorClear() {
    [440, 554.37, 659.25, 880].forEach((f, idx) => {
      setTimeout(() => this.playTone(f, 0.24, "triangle", 0.09), idx * 95);
    });
  }

  playGameOver() {
    [293.66, 246.94, 196.0].forEach((f, idx) => {
      setTimeout(() => this.playTone(f, 0.32, "sawtooth", 0.08, f * 0.9), idx * 170);
    });
  }
}

class EarthquakeGame {
  constructor() {
    this.canvas = document.getElementById("game-canvas");
    this.ctx = this.canvas.getContext("2d");
    this.sound = new SoundEngine();

    // Offscreen pre-rendered building floor plan layer for high visual fidelity at 60fps
    this.staticCanvas = document.createElement("canvas");
    this.staticCanvas.width = WORLD_WIDTH;
    this.staticCanvas.height = WORLD_HEIGHT;
    this.staticCtx = this.staticCanvas.getContext("2d");

    this.state = GameState.TITLE;
    this.difficulty = "standard";
    this.sectorIndex = 0;
    this.score = 0;
    this.bestScore = this._loadBestScore();
    this.totalSaved = 0;
    this.totalLocated = 0;
    this.totalLosses = 0;
    this.sectorSaved = 0;
    this.sectorLocated = 0;
    this.sectorRubbleCleared = 0;
    this.sectorElapsedTime = 0;
    this.sectorTimeLimit = 0;
    this.sectorTimeRemaining = 0;
    this.lowTimeWarned = false;
    this.lastCountdownSec = -1;
    this.quakeWarnBeepTimer = 0;
    this.sectorLocatePts = 0;
    this.sectorRescuePts = 0;
    this.sectorRubblePts = 0;
    this.scoreBeforeSector = 0;
    this.savedBeforeSector = 0;
    this.locatedBeforeSector = 0;
    this.lossesBeforeSector = 0;
    this.elapsedBeforeSector = 0;
    this.sectorClearPending = false;
    this.sectorClearDelay = 0;
    this.elapsedTime = 0;

    this.lastFrameTime = 0;
    this.rafId = null;
    this.dpr = 1;
    this.viewW = window.innerWidth;
    this.viewH = window.innerHeight;

    // Feedback & timing
    this.shakeTime = 0;
    this.shakeMagnitude = 0;
    this._shakeX = 0;
    this._shakeY = 0;
    this.hitstopTimer = 0;
    this.flashAlpha = 0;
    this.damageVignette = 0;
    this.hpHitTimer = 0;
    this.lowHpWarned = false;
    this.critHpWarned = false;
    this.lastDamageCause = "";
    this.globalTime = 0;

    // World entities
    this.activeLayout = TRAINING_LAYOUT;
    this.player = this._createPlayer();
    this.survivors = [];
    this.rubble = [];
    this.debrisStrikes = [];
    this.brokenFloors = [];
    this.shiftingPlatforms = [];
    this.movingDebris = [];
    this.dynamicGates = [];
    this.tempBarricades = [];
    this.stagePhase = 0;
    this.stageShiftTimer = 0;
    this.stageShiftWarning = false;
    this.floorCracks = [];
    this.unstableProps = [];
    this.vents = [];
    this.medkits = [];
    this.craters = [];
    this.particles = [];
    this.dustClouds = [];
    this.rescueEffects = [];
    this.floatTexts = [];
    this.prefersReducedMotion =
      typeof window !== "undefined" &&
      window.matchMedia &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    // Hazard cycle
    this.quakeCooldown = 14;
    this.quakeWarningTimer = 0;
    this.quakeActiveTimer = 0;
    this.quakeSpawnTimer = 0;
    this.medkitSpawnTimer = 18;
    this.chipSoundTimer = 0;

    // Survivor acoustic detection & rescue message feedback
    this.detectPingTimer = 0;
    this.detectStrength = 0; // 0 none | 1 weak | 2 medium | 3 strong
    this.detectTarget = null;
    this.detectDist = Infinity;
    this.messageText = "";
    this.messageKind = ""; // "" | "signal" | "success"
    this.messageTimer = 0;

    // Interactive Level 1 tutorial state
    this.tutorialActive = false;
    this.tutorialStep = 0; // 0 move | 1 signal | 2 approach | 3 locate | 4 complete
    this.tutorialFlashTimer = 0;
    this.tutorialDoneTimer = 0;
    this.tutorialSpawnX = 640;
    this.tutorialSpawnY = 602;
    this.tutorialDistanceMoved = 0;

    // Input state
    this.heldKeys = new Set();
    this.justPressed = new Set();
    this.actionBufferTimer = 0;

    // Atmospheric drifting dust motes inside the building
    this.ambientDust = Array.from({ length: 34 }, (_, i) => ({
      x: 78 + ((i * 173) % 1120),
      y: 98 + ((i * 119) % 560),
      r: 0.9 + (i % 3) * 0.7,
      vx: 4 + (i % 5) * 2.2,
      vy: 1.5 + (i % 4) * 1.4,
      a: 0.08 + (i % 4) * 0.04,
    }));

    this._bindDOM();
    this._bindEvents();
    this._bakeStaticBuilding(101);
    this._updateMuteIcons();
    this._updateTitleBest();
    this._handleResize();

    this.lastFrameTime = performance.now();
    this.rafId = requestAnimationFrame((t) => this._loop(t));
  }

  _createPlayer() {
    return {
      x: 640,
      y: 602,
      vx: 0,
      vy: 0,
      radius: 15,
      angle: -Math.PI / 2,
      hp: 100,
      maxHp: 100,
      stamina: 100,
      maxStamina: 100,
      carrying: [],
      hitFlash: 0,
      squash: 1,
      invulnTimer: 0,
      stride: 0,
      prevStrideSin: 0,
      breathPhase: 0,
      toolSwing: 0,
      animState: "idle", // idle | walk | sprint | carry | clear | hurt
      clearingTargetId: null,
    };
  }

  _loadBestScore() {
    try {
      const val = parseInt(localStorage.getItem(STORAGE_BEST_KEY) || "0", 10);
      return Number.isFinite(val) && val > 0 ? val : 0;
    } catch {
      return 0;
    }
  }

  _saveBestScore() {
    if (this.score > this.bestScore) {
      this.bestScore = this.score;
      try {
        localStorage.setItem(STORAGE_BEST_KEY, String(this.bestScore));
      } catch {
        // ignore storage errors
      }
      this._updateTitleBest();
    }
  }

  _bindDOM() {
    this.elTitleScreen = document.getElementById("title-screen");
    this.elHud = document.getElementById("hud");
    this.elPauseModal = document.getElementById("pause-modal");
    this.elSectorModal = document.getElementById("sector-modal");
    this.elEndModal = document.getElementById("end-modal");
    this.elBtnPause = document.getElementById("btn-pause");
    this.elIconPause = document.getElementById("icon-pause");
    this.elIconResume = document.getElementById("icon-resume");
    this.elPauseLevel = document.getElementById("pause-level");
    this.elPauseScore = document.getElementById("pause-score");
    this.elPauseHp = document.getElementById("pause-hp");
    this.elPauseTimer = document.getElementById("pause-timer");

    this.elHudSector = document.getElementById("hud-sector");
    this.elHudLevelName = document.getElementById("hud-level-name");
    this.elHudLocated = document.getElementById("hud-located");
    this.elHudSaved = document.getElementById("hud-saved");
    this.elHudRescueTrack = document.getElementById("hud-rescue-track");
    this.elHudRescuePct = document.getElementById("hud-rescue-pct");
    this.elHudSignalBars = document.getElementById("hud-signal-bars");
    this.elHudSignalText = document.getElementById("hud-signal-text");
    this.elHudCarrying = document.getElementById("hud-carrying");
    this.elHudLosses = document.getElementById("hud-losses");
    this.elHudHpBox = document.getElementById("hud-hp-box");
    this.elHudHpTrack = document.getElementById("hud-hp-track");
    this.elHudHpState = document.getElementById("hud-hp-state");
    this.elHudHpFill = document.getElementById("hud-hp-fill");
    this.elHudHpText = document.getElementById("hud-hp-text");
    this.elHudScore = document.getElementById("hud-score");
    this.elHudTimerBox = document.getElementById("hud-timer-box");
    this.elHudTimerLabel = document.getElementById("hud-timer-label");
    this.elHudTimer = document.getElementById("hud-timer");
    this.lastHudScore = 0;
    this.scoreBumpTimer = 0;
    this.elQuakeBanner = document.getElementById("quake-banner");
    this.elQuakeBannerText = document.getElementById("quake-banner-text");
    this.elActionHint = document.getElementById("action-hint");
    this.elActionHintText = document.getElementById("action-hint-text");
    this.elTitleBest = document.getElementById("title-best-score");
    this.elTutorialCard = document.getElementById("tutorial-card");
    this.elSurvivorTracker = document.getElementById("survivor-tracker");
    this.survivorChipEls = [];
    this.elTutorialStepLabel = document.getElementById("tutorial-step-label");
    this.elTutorialTitle = document.getElementById("tutorial-title");
    this.elTutorialDesc = document.getElementById("tutorial-desc");
    this.elTutorialKey = document.getElementById("tutorial-key");
    this.elTutorialProgress = document.getElementById("tutorial-progress");

    this.elSectorKicker = document.getElementById("sector-kicker");
    this.elSectorTitle = document.getElementById("sector-title");
    this.elSectorDesc = document.getElementById("sector-desc");
    this.elSectorLocated = document.getElementById("sector-located");
    this.elSectorSaved = document.getElementById("sector-saved");
    this.elSectorTime = document.getElementById("sector-time");
    this.elSectorScore = document.getElementById("sector-score");
    this.elBdLocate = document.getElementById("bd-locate");
    this.elBdRescue = document.getElementById("bd-rescue");
    this.elBdRubble = document.getElementById("bd-rubble");
    this.elBdTime = document.getElementById("bd-time");
    this.elBdHealth = document.getElementById("bd-health");
    this.elBdTotal = document.getElementById("bd-total");
    this.elBtnNextSector = document.getElementById("btn-next-sector");
    this.elBtnReplaySector = document.getElementById("btn-replay-sector");

    this.elEndKicker = document.getElementById("end-kicker");
    this.elEndTitle = document.getElementById("end-title");
    this.elEndDesc = document.getElementById("end-desc");
    this.elEndLocated = document.getElementById("end-located");
    this.elEndSaved = document.getElementById("end-saved");
    this.elEndLosses = document.getElementById("end-losses");
    this.elEndScore = document.getElementById("end-score");
    this.elBtnRestartEnd = document.getElementById("btn-restart-end");
    this.elBtnSectorTitle = document.getElementById("btn-sector-title");

    document.getElementById("btn-start").addEventListener("click", () => {
      this.sound.unlock();
      this.startNewGame();
    });

    document.querySelectorAll(".seg-btn[data-difficulty]").forEach((btn) => {
      btn.addEventListener("click", () => {
        this.difficulty = btn.getAttribute("data-difficulty") || "standard";
        document.querySelectorAll(".seg-btn[data-difficulty]").forEach((b) => {
          b.classList.toggle("is-active", b === btn);
        });
      });
    });

    document.getElementById("btn-mute").addEventListener("click", () => this._toggleMute());
    document.getElementById("btn-title-mute").addEventListener("click", () => this._toggleMute());
    const btnRestart = document.getElementById("btn-restart");
    if (btnRestart) {
      btnRestart.addEventListener("click", () => {
        this.sound.unlock();
        this.restartCurrentLevel();
      });
    }
    document.getElementById("btn-pause").addEventListener("click", () => this.togglePause());
    document.getElementById("btn-resume").addEventListener("click", () => this.togglePause());
    document.getElementById("btn-restart-pause").addEventListener("click", () => {
      this.sound.unlock();
      this.restartCurrentLevel();
    });
    document.getElementById("btn-exit-title").addEventListener("click", () => this.returnToTitle());
    document.getElementById("btn-next-sector").addEventListener("click", () => {
      this.sound.unlock();
      this.startSector(this.sectorIndex + 1);
    });
    if (this.elBtnReplaySector) {
      this.elBtnReplaySector.addEventListener("click", () => {
        this.sound.unlock();
        this.restartCurrentLevel();
      });
    }
    if (this.elBtnSectorTitle) {
      this.elBtnSectorTitle.addEventListener("click", () => this.returnToTitle());
    }
    if (this.elBtnRestartEnd) {
      this.elBtnRestartEnd.addEventListener("click", () => {
        this.sound.unlock();
        this.restartCurrentLevel();
      });
    }
    document.getElementById("btn-play-again").addEventListener("click", () => {
      this.sound.unlock();
      this.startNewGame();
    });
    document.getElementById("btn-end-title").addEventListener("click", () => this.returnToTitle());
  }

  _bindEvents() {
    window.addEventListener("resize", () => this._handleResize());
    window.addEventListener("blur", () => this.heldKeys.clear());
    document.addEventListener("visibilitychange", () => {
      if (document.hidden && this.state === GameState.PLAYING) {
        this.setState(GameState.PAUSED);
      }
    });

    window.addEventListener("keydown", (e) => {
      const code = e.code;
      if (
        code === "ArrowUp" ||
        code === "ArrowDown" ||
        code === "ArrowLeft" ||
        code === "ArrowRight" ||
        code === "Space"
      ) {
        e.preventDefault();
      }

      if (!this.heldKeys.has(code)) {
        this.justPressed.add(code);
        if (code === "Space" || code === "KeyE") {
          this.actionBufferTimer = 0.16;
        }
      }
      this.heldKeys.add(code);

      if (code === "KeyM") {
        this._toggleMute();
        return;
      }

      if (this.state === GameState.TITLE && (code === "Enter" || code === "Space")) {
        this.sound.unlock();
        this.startNewGame();
        return;
      }

      if (code === "Escape" || code === "KeyP") {
        if (this.state === GameState.PLAYING || this.state === GameState.PAUSED) {
          this.togglePause();
        }
        return;
      }

      if (code === "KeyR" && (this.state === GameState.PAUSED || this.state === GameState.GAME_OVER)) {
        this.sound.unlock();
        this.restartCurrentLevel();
        return;
      }

      if (this.state === GameState.SECTOR_CLEAR && (code === "Enter" || code === "Space")) {
        this.startSector(this.sectorIndex + 1);
        return;
      }

      if (
        (this.state === GameState.VICTORY || this.state === GameState.GAME_OVER) &&
        code === "Enter"
      ) {
        this.startNewGame();
      }
    });

    window.addEventListener("keyup", (e) => {
      this.heldKeys.delete(e.code);
    });
  }

  _toggleMute() {
    this.sound.unlock();
    this.sound.toggleMute();
    this._updateMuteIcons();
  }

  _updateMuteIcons() {
    const muted = this.sound.muted;
    const onIcon = document.getElementById("icon-sound-on");
    const offIcon = document.getElementById("icon-sound-off");
    const btnMute = document.getElementById("btn-mute");
    const btnTitleMute = document.getElementById("btn-title-mute");
    if (onIcon && offIcon) {
      onIcon.hidden = muted;
      offIcon.hidden = !muted;
    }
    if (btnMute) {
      btnMute.classList.toggle("is-muted", muted);
      btnMute.setAttribute("aria-pressed", String(muted));
      btnMute.setAttribute("title", muted ? "Sound Off — Unmute (M)" : "Sound On — Mute (M)");
    }
    if (btnTitleMute) {
      btnTitleMute.classList.toggle("is-muted", muted);
      btnTitleMute.setAttribute("aria-pressed", String(muted));
      btnTitleMute.setAttribute("title", muted ? "Sound Off — Unmute (M)" : "Sound On — Mute (M)");
    }
    document.querySelectorAll(".title-sound-on").forEach((el) => (el.hidden = muted));
    document.querySelectorAll(".title-sound-off").forEach((el) => (el.hidden = !muted));
  }

  _updateTitleBest() {
    if (this.elTitleBest) {
      this.elTitleBest.textContent = `Best ${this.bestScore.toLocaleString()}`;
    }
  }

  _handleResize() {
    const rect = this.canvas.parentElement.getBoundingClientRect();
    this.viewW = Math.max(320, rect.width);
    this.viewH = Math.max(240, rect.height);
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.canvas.width = Math.round(this.viewW * this.dpr);
    this.canvas.height = Math.round(this.viewH * this.dpr);
  }

  _syncPauseUI() {
    const paused = this.state === GameState.PAUSED;
    if (this.elHud) {
      this.elHud.classList.toggle("is-paused", paused);
    }
    if (this.elBtnPause) {
      this.elBtnPause.classList.toggle("is-active", paused);
      this.elBtnPause.setAttribute("aria-pressed", String(paused));
      this.elBtnPause.setAttribute("aria-label", paused ? "Resume game" : "Pause game");
      this.elBtnPause.setAttribute("title", paused ? "Resume (Esc / P)" : "Pause (Esc / P)");
    }
    if (this.elIconPause && this.elIconResume) {
      this.elIconPause.hidden = paused;
      this.elIconResume.hidden = !paused;
    }
    if (paused) {
      if (this.elPauseLevel) {
        this.elPauseLevel.textContent = `${this.sectorIndex + 1} / ${TOTAL_SECTORS}`;
      }
      if (this.elPauseScore) {
        this.elPauseScore.textContent = this.score.toLocaleString();
      }
      if (this.elPauseHp) {
        const hpVal = Math.max(0, Math.round(this.player.hp));
        this.elPauseHp.textContent = String(hpVal);
        this.elPauseHp.className = `stat-cell-value ${
          hpVal <= 25 ? "hud-crimson" : hpVal <= 55 ? "hud-amber" : "hud-emerald"
        }`;
      }
      if (this.elPauseTimer) {
        this.elPauseTimer.textContent =
          this.sectorTimeLimit > 0
            ? formatTime(this.sectorTimeRemaining)
            : formatTime(this.elapsedTime);
      }
    }
  }

  setState(next) {
    this.state = next;
    this.elTitleScreen.hidden = next !== GameState.TITLE;
    this.elHud.hidden = next === GameState.TITLE;
    this.elPauseModal.hidden = next !== GameState.PAUSED;
    this.elSectorModal.hidden = next !== GameState.SECTOR_CLEAR;
    this.elEndModal.hidden = next !== GameState.VICTORY && next !== GameState.GAME_OVER;
    this.heldKeys.clear();
    this.justPressed.clear();
    this.actionBufferTimer = 0;
    this._syncPauseUI();
    if (next === GameState.PLAYING) {
      this.lastFrameTime = performance.now();
      this.sound.startAmbience();
    } else {
      this.sound.stopAmbience();
    }
  }

  startNewGame() {
    this.score = 0;
    this.totalSaved = 0;
    this.totalLocated = 0;
    this.totalLosses = 0;
    this.elapsedTime = 0;
    this.sectorIndex = 0;
    this.sound.playStart();
    this.startSector(0);
  }

  returnToTitle() {
    this.sectorClearPending = false;
    this.sectorClearDelay = 0;
    this.setState(GameState.TITLE);
    this._updateTitleBest();
  }

  restartCurrentLevel() {
    this.score = this.scoreBeforeSector;
    this.totalSaved = this.savedBeforeSector;
    this.totalLocated = this.locatedBeforeSector;
    this.totalLosses = this.lossesBeforeSector;
    this.elapsedTime = this.elapsedBeforeSector;
    this.sectorClearPending = false;
    this.sectorClearDelay = 0;
    this.heldKeys.clear();
    this.justPressed.clear();
    this.actionBufferTimer = 0;
    this.chipSoundTimer = 0;
    this.sound.playStart();
    this.startSector(this.sectorIndex);
  }

  replayCurrentSector() {
    this.restartCurrentLevel();
  }

  togglePause() {
    if (this.state === GameState.PLAYING) {
      this.setState(GameState.PAUSED);
    } else if (this.state === GameState.PAUSED) {
      this.setState(GameState.PLAYING);
    }
  }

  startSector(index) {
    this.sectorIndex = clamp(index, 0, TOTAL_SECTORS - 1);
    const cfg = SECTOR_CONFIGS[this.sectorIndex];
    const intenseMul = this.difficulty === "intense" ? 0.78 : 1;

    // Snapshot cumulative counters so Restart Level / Replay never double-counts
    this.scoreBeforeSector = this.score;
    this.savedBeforeSector = this.totalSaved;
    this.locatedBeforeSector = this.totalLocated;
    this.lossesBeforeSector = this.totalLosses;
    this.elapsedBeforeSector = this.elapsedTime;
    this.lastHudScore = this.score;
    this.scoreBumpTimer = 0;

    this.sectorSaved = 0;
    this.sectorLocated = 0;
    this.sectorRubbleCleared = 0;
    this.sectorElapsedTime = 0;
    this.sectorTimeLimit =
      cfg.timeLimit > 0
        ? this.difficulty === "intense" && cfg.timeLimitIntense
          ? cfg.timeLimitIntense
          : cfg.timeLimit
        : 0;
    this.sectorTimeRemaining = this.sectorTimeLimit;
    this.lowTimeWarned = false;
    this.lastCountdownSec = -1;
    this.quakeWarnBeepTimer = 0;
    this.sectorLocatePts = 0;
    this.sectorRescuePts = 0;
    this.sectorRubblePts = 0;
    this.sectorClearPending = false;
    this.sectorClearDelay = 0;
    this.messageTimer = 0;
    this.messageText = "";
    this.messageKind = "";
    this.detectStrength = 0;
    this.detectTarget = null;
    this.detectDist = Infinity;
    this.detectPingTimer = 0;
    this.chipSoundTimer = 0;
    this.player = this._createPlayer();

    // Activate interactive step-by-step tutorial exclusively on Level 1 Training Room
    this.tutorialActive = index === 0;
    this.tutorialStep = 0;
    this.tutorialFlashTimer = 0;
    this.tutorialDoneTimer = 0;
    this.tutorialSpawnX = this.player.x;
    this.tutorialSpawnY = this.player.y;
    this.tutorialDistanceMoved = 0;
    this._syncTutorialUI();
    this.shakeTime = 0;
    this.shakeMagnitude = 0;
    this._shakeX = 0;
    this._shakeY = 0;
    this.hitstopTimer = 0;
    this.flashAlpha = 0;
    this.damageVignette = 0;
    this.hpHitTimer = 0;
    this.lowHpWarned = false;
    this.critHpWarned = false;
    this.lastDamageCause = "";
    if (this.elHudScore) this.elHudScore.classList.remove("is-bump");
    if (this.elHudHpBox) this.elHudHpBox.classList.remove("is-hit", "is-warn", "is-crit");
    if (this.elHudTimerBox) this.elHudTimerBox.classList.remove("is-warn", "is-crit");

    this.survivors = [];
    this.rubble = [];
    this.debrisStrikes = [];
    this.brokenFloors = [];
    this.shiftingPlatforms = [];
    this.movingDebris = [];
    this.dynamicGates = [];
    this.tempBarricades = [];
    this.stagePhase = 0;
    this.stageShiftTimer = 0;
    this.stageShiftWarning = false;
    this.floorCracks = [];
    this.unstableProps = [];
    this.craters = [];
    this.medkits = [];
    this.particles = [];
    this.dustClouds = [];
    this.rescueEffects = [];
    this.floatTexts = [];

    this.activeLayout =
      cfg.layoutKey === "training"
        ? TRAINING_LAYOUT
        : cfg.layoutKey === "level2"
        ? LEVEL2_LAYOUT
        : {
            isTraining: false,
            isLevel2: false,
            rescueZones: RESCUE_ZONES,
            rooms: ROOMS,
            walls: WALL_RECTS,
            furniture: FURNITURE,
            signs: EMERGENCY_SIGNS,
            lights: LIGHT_FIXTURES,
            spawnPoints: SURVIVOR_SPAWN_POINTS,
            brokenFloors: [],
            shiftingPlatforms: [],
            movingDebris: [],
            dynamicGates: [],
            largeRubble: [],
            floorCracks: [],
            unstableProps: [],
            ventPoints: VENT_POINTS,
            medkitPoints: MEDKIT_POINTS,
            fixedSpawns: false,
          };

    this._bakeStaticBuilding(210 + this.sectorIndex * 43);

    const rng = seededRandom(Math.floor(Math.random() * 999999) + this.sectorIndex * 19);
    const pool = [...this.activeLayout.spawnPoints];
    if (!this.activeLayout.fixedSpawns) {
      for (let i = pool.length - 1; i > 0; i--) {
        const j = Math.floor(rng() * (i + 1));
        [pool[i], pool[j]] = [pool[j], pool[i]];
      }
    }

    for (let i = 0; i < cfg.survivorsTotal; i++) {
      const pt = pool[i % pool.length];
      const trapped = pt.trapped !== undefined ? Boolean(pt.trapped) : i < cfg.trappedCount;
      const survivorId = i + 1;
      const callsign = pt.callsign || `S${survivorId}`;
      const shortRoom = pt.shortRoom || this._getRoomName(pt.x, pt.y).split(" ")[0];
      const roomName = this._getRoomName(pt.x, pt.y);
      let rubbleId = null;

      if (trapped) {
        rubbleId = survivorId * 10;
        const rHp = pt.rubbleHp || 100;
        this.rubble.push({
          id: rubbleId,
          x: pt.x,
          y: pt.y,
          radius: pt.isLarge ? 25 : 26,
          hp: rHp,
          maxHp: rHp,
          seed: Math.floor(rng() * 1000),
          hitFlash: 0,
          hasSurvivor: true,
          isLarge: Boolean(pt.isLarge),
        });
      }

      this.survivors.push({
        id: survivorId,
        callsign,
        shortRoom,
        x: pt.x,
        y: pt.y,
        radius: 12,
        roomName,
        trapped,
        hiddenSignal: Boolean(pt.hiddenSignal),
        located: false, // Hidden until responder detects and interacts with E
        rubbleId,
        state: "waiting",
        stability: 100,
        drainRate: cfg.drainRate * (this.difficulty === "intense" ? 1.25 : 1),
        pulsePhase: rng() * Math.PI * 2,
      });
    }
    this._buildSurvivorTracker();

    // Extra non-blocking rubble obstacles only on higher floors
    const extraCount = cfg.extraRubble || 0;
    for (let i = 0; i < extraCount; i++) {
      const pt = pool[cfg.survivorsTotal + i];
      if (!pt) continue;
      this.rubble.push({
        id: 900 + i,
        x: pt.x,
        y: pt.y,
        radius: 22,
        hp: 65,
        maxHp: 65,
        seed: Math.floor(rng() * 1000),
        hitFlash: 0,
        hasSurvivor: false,
      });
    }

    // Optional small training debris tucked away off the main walking paths
    if (this.activeLayout.isTraining) {
      this.rubble.push({
        id: 990,
        x: 342,
        y: 556,
        radius: 20,
        hp: 50,
        maxHp: 50,
        seed: 77,
        hitFlash: 0,
        hasSurvivor: false,
      });
      this._showMessage(
        "Training Room: Follow green safe paths, locate 3 survivors with E, escort to Exit",
        "signal",
        5.0
      );
    }

    // Crafted large solid debris piles on Level 2 (clearable for bonus points, partial choke points)
    for (const lr of this.activeLayout.largeRubble || []) {
      this.rubble.push({
        id: lr.id,
        x: lr.x,
        y: lr.y,
        radius: lr.radius,
        hp: lr.hp,
        maxHp: lr.hp,
        seed: lr.seed,
        hitFlash: 0,
        hasSurvivor: false,
        isLarge: true,
      });
    }

    if (this.activeLayout.isLevel2) {
      this._showMessage(
        "Collapsed Wing: Track 4 hidden signals (S1–S4) across unstable rooms before time runs out!",
        "signal",
        4.6
      );
    }

    const ventPts = this.activeLayout.ventPoints || VENT_POINTS;
    this.vents = ventPts.slice(0, cfg.ventCount).map((vp, idx) => ({
      x: vp.x,
      y: vp.y,
      radius: 40,
      cycle: vp.cycle * intenseMul,
      timer: vp.offset % (vp.cycle * intenseMul),
      state: "idle",
      id: idx,
    }));

    this.brokenFloors = (this.activeLayout.brokenFloors || []).map((bf) => ({ ...bf }));

    this.shiftingPlatforms = (this.activeLayout.shiftingPlatforms || []).map((sp) => ({
      ...sp,
      speed: sp.speed * (this.difficulty === "intense" ? 1.18 : 1),
      pauseTimer: sp.pauseDur * 0.5,
      moving: false,
      warning: false,
      dx: 0,
    }));

    this.movingDebris = (this.activeLayout.movingDebris || []).map((md) => ({
      ...md,
      speed: md.speed * (this.difficulty === "intense" ? 1.2 : 1),
      pauseTimer: md.pauseDur * 0.4,
      moving: false,
      warning: false,
      dx: 0,
      dy: 0,
    }));

    this.stagePhase = 0;
    this.stageShiftTimer = this.activeLayout.stageShiftPeriod || 0;
    this.stageShiftWarning = false;
    this.dynamicGates = (this.activeLayout.dynamicGates || []).map((g) => ({
      ...g,
      state: g.closedInPhase === 0 ? "sealed" : "open",
      warnProgress: 0,
    }));

    this.floorCracks = (this.activeLayout.floorCracks || []).map((fc) => ({
      ...fc,
      cycle: fc.cycle * (this.difficulty === "intense" ? 0.85 : 1),
      timer: fc.offset % (fc.cycle * (this.difficulty === "intense" ? 0.85 : 1)),
      state: "idle",
      warnProgress: 0,
      seed: Math.floor(rng() * 1000),
    }));

    this.unstableProps = (this.activeLayout.unstableProps || []).map((up) => ({
      ...up,
      timer: up.triggerTimer * (this.difficulty === "intense" ? 0.82 : 1),
      warnTimer: 0,
      tipAnim: 0,
      state: "idle", // idle | warning | tipped
      wobblePhase: Math.random() * Math.PI * 2,
    }));

    const medkitPts = this.activeLayout.medkitPoints || MEDKIT_POINTS;
    this.medkits.push({ x: medkitPts[0].x, y: medkitPts[0].y, radius: 13, pulse: 0 });
    this.medkitSpawnTimer = 18;

    this.quakeCooldown =
      cfg.quakeFirstDelay !== undefined
        ? cfg.quakeFirstDelay * intenseMul
        : cfg.quakeInterval * intenseMul * 0.72;
    this.quakeWarningTimer = 0;
    this.quakeActiveTimer = 0;
    this.quakeSpawnTimer = 0;

    this.elQuakeBanner.hidden = true;
    this.elQuakeBanner.className = "quake-banner";
    this.elActionHint.hidden = true;
    this.setState(GameState.PLAYING);
    this._syncHUD();
  }

  /* ==============================================================
     PRE-RENDERED ARCHITECTURAL DAMAGED BUILDING INTERIOR
     ============================================================== */
  _bakeStaticBuilding(seed) {
    const ctx = this.staticCtx;
    const rng = seededRandom(seed);

    // 1. Exterior surrounding dark concrete courtyard / ground slab
    ctx.fillStyle = "#0b0f14";
    ctx.fillRect(0, 0, WORLD_WIDTH, WORLD_HEIGHT);

    // Subtle exterior blueprint/pavement grid outside building footprint
    ctx.strokeStyle = "rgba(148, 163, 184, 0.04)";
    ctx.lineWidth = 1;
    for (let x = 0; x <= WORLD_WIDTH; x += 32) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, WORLD_HEIGHT);
      ctx.stroke();
    }
    for (let y = 0; y <= WORLD_HEIGHT; y += 32) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(WORLD_WIDTH, y);
      ctx.stroke();
    }

    // Soft ground drop shadow beneath entire building cutaway
    ctx.fillStyle = "rgba(0, 0, 0, 0.6)";
    ctx.fillRect(62, 86, 1172, 608);

    // 2. Exterior South Sidewalk Approach right outside Main EXIT Doors
    ctx.fillStyle = "#18202a";
    ctx.fillRect(540, 680, 200, 32);
    ctx.fillStyle = "rgba(16, 185, 129, 0.25)";
    ctx.fillRect(586, 680, 108, 6);
    ctx.fillStyle = "rgba(16, 185, 129, 0.72)";
    ctx.font = "700 10px 'IBM Plex Mono', monospace";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("OUTSIDE ASSEMBLY", 640, 698);

    // 3. Textured Floors per Room
    for (const room of this.activeLayout.rooms) {
      this._drawRoomFloor(ctx, room, rng);
    }

    // 4. Scattered interior earthquake damage tailored per floor
    if (this.activeLayout.isTraining) {
      this._drawTrainingDetails(ctx, rng);
    } else if (this.activeLayout.isLevel2) {
      this._drawLevel2Details(ctx, rng);
    } else {
      this._drawInteriorDamageDetails(ctx, rng);
      this._drawCorridorGuidanceStrips(ctx);
    }

    // 5. Subtle room zone captions (quiet, crisp architectural typography)
    for (const room of this.activeLayout.rooms) {
      ctx.fillStyle = "rgba(226, 232, 240, 0.36)";
      ctx.font = "600 10px 'IBM Plex Mono', monospace";
      ctx.textAlign = "left";
      ctx.textBaseline = "top";
      ctx.fillText(room.name, room.labelX, room.labelY);
    }

    // 6. Decorative non-blocking interior props
    if (!this.activeLayout.isTraining) {
      this._drawDecorativeProps(ctx, rng);
    }

    // 7. Large solid interior furniture (matches collision array)
    for (const f of this.activeLayout.furniture) {
      this._drawFurniturePiece(ctx, f);
    }

    // 8. Thick reinforced walls with dark architectural cutaway cross-sections
    this._drawWalls(ctx, rng);

    // 9. Cracked exterior glass window frames along North facade
    this._drawNorthWindows(ctx);

    // 10. Illuminated emergency signs along interior walls
    for (const sign of this.activeLayout.signs) {
      this._drawEmergencySign(ctx, sign);
    }
  }

  _drawTrainingDetails(ctx, rng) {
    // 1. Safe walking paths connecting Exit Zone to all 3 rooms
    ctx.save();
    const drawSafeLane = (points) => {
      // Wide subtle emerald walkway bed
      ctx.strokeStyle = "rgba(16, 185, 129, 0.08)";
      ctx.lineWidth = 42;
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      ctx.beginPath();
      points.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
      ctx.stroke();

      // Clean dashed centerline
      ctx.strokeStyle = "rgba(16, 185, 129, 0.38)";
      ctx.lineWidth = 2;
      ctx.setLineDash([10, 8]);
      ctx.beginPath();
      points.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
      ctx.stroke();
      ctx.setLineDash([]);
    };

    // Main trunk from Exit Zone north into Safe Corridor & North Hall
    drawSafeLane([{ x: 640, y: 550 }, { x: 640, y: 245 }]);
    // Left branch to West Office
    drawSafeLane([{ x: 640, y: 378 }, { x: 250, y: 378 }, { x: 250, y: 320 }]);
    // Right branch to East Break Room
    drawSafeLane([{ x: 640, y: 378 }, { x: 1030, y: 378 }, { x: 1030, y: 320 }]);
    ctx.restore();

    // 2. Small non-threatening floor cracks
    ctx.strokeStyle = "rgba(8, 12, 18, 0.55)";
    ctx.lineWidth = 1.6;
    [
      { x: 165, y: 220 },
      { x: 500, y: 185 },
      { x: 960, y: 215 },
      { x: 470, y: 520 },
      { x: 830, y: 515 },
    ].forEach((o) => {
      let cx = o.x;
      let cy = o.y;
      let ang = rng() * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      for (let i = 0; i < 3; i++) {
        ang += (rng() - 0.5) * 1.1;
        cx += Math.cos(ang) * (12 + rng() * 14);
        cy += Math.sin(ang) * (12 + rng() * 14);
        ctx.lineTo(cx, cy);
      }
      ctx.stroke();
    });

    // 3. Fallen training objects (papers, books, tipped office chairs, small fallen ceiling tile)
    [
      { x: 160, y: 210, n: 5 },
      { x: 1020, y: 205, n: 5 },
      { x: 580, y: 186, n: 3 },
    ].forEach((c) => {
      for (let i = 0; i < c.n; i++) {
        ctx.save();
        ctx.translate(c.x + (rng() - 0.5) * 56, c.y + (rng() - 0.5) * 40);
        ctx.rotate(rng() * Math.PI);
        ctx.fillStyle = "rgba(226, 232, 240, 0.48)";
        ctx.fillRect(-4, -5, 8, 10);
        ctx.restore();
      }
    });

    const drawChair = (x, y, rot) => {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(rot);
      ctx.fillStyle = "rgba(0,0,0,0.32)";
      ctx.fillRect(-7, -7, 15, 15);
      ctx.fillStyle = "#475569";
      ctx.fillRect(-8, -8, 16, 16);
      ctx.fillStyle = "#1e293b";
      ctx.fillRect(-8, -10, 16, 4);
      ctx.restore();
    };
    drawChair(156, 204, 0.55);
    drawChair(602, 180, -0.4);
    drawChair(682, 182, 0.65);
    drawChair(992, 186, 1.1);

    // 4. Small decorative fallen ceiling tile
    ctx.save();
    ctx.translate(778, 494);
    ctx.rotate(0.28);
    ctx.fillStyle = "rgba(100, 116, 139, 0.2)";
    ctx.beginPath();
    ctx.arc(0, 0, 16, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#64748b";
    ctx.fillRect(-9, -7, 18, 14);
    ctx.restore();

    // 5. Clear diegetic visual instructions painted cleanly on the Training Lobby floor
    const drawCallout = (x, y, step, text, color = "#e2e8f0") => {
      ctx.save();
      ctx.font = "700 10px 'IBM Plex Mono', monospace";
      const label = `${step}  ${text}`;
      const tw = ctx.measureText(label).width + 18;
      ctx.fillStyle = "rgba(11, 15, 20, 0.72)";
      ctx.fillRect(x - tw / 2, y - 11, tw, 22);
      ctx.strokeStyle = color;
      ctx.globalAlpha = 0.55;
      ctx.lineWidth = 1.2;
      ctx.strokeRect(x - tw / 2, y - 11, tw, 22);
      ctx.globalAlpha = 1;
      ctx.fillStyle = color;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(label, x, y + 0.5);
      ctx.restore();
    };

    drawCallout(640, 520, "1.", "MOVE: WASD / ARROWS", "#cbd5e1");
    drawCallout(250, 494, "2.", "DETECT & PRESS E TO LOCATE", "#fbbf24");
    drawCallout(1030, 494, "3.", "ESCORT TO SAFE EXIT ZONE", "#34d399");
    drawCallout(640, 412, "TRAINING", "LOW HAZARD · 3 SURVIVORS", "#34d399");
  }

  _drawRoomFloor(ctx, room, rng) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(room.x, room.y, room.w, room.h);
    ctx.clip();

    if (room.style === "wood") {
      // Muted dark walnut plank flooring (Executive Office)
      ctx.fillStyle = "#2b211a";
      ctx.fillRect(room.x, room.y, room.w, room.h);
      const plankH = 16;
      for (let y = room.y; y < room.y + room.h; y += plankH) {
        const shade = (Math.floor(y / plankH) % 3) * 4;
        ctx.fillStyle = `rgb(${44 + shade}, ${34 + shade}, ${26 + shade})`;
        ctx.fillRect(room.x, y, room.w, plankH - 1);
        ctx.strokeStyle = "rgba(18, 12, 8, 0.45)";
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(room.x, y);
        ctx.lineTo(room.x + room.w, y);
        ctx.stroke();
        // Staggered plank joints
        const offset = (Math.floor(y / plankH) % 2) * 34;
        for (let x = room.x + offset; x < room.x + room.w; x += 68) {
          ctx.beginPath();
          ctx.moveTo(x, y);
          ctx.lineTo(x, y + plankH);
          ctx.stroke();
        }
      }
      // Subtle woven office area rug under desk zone
      ctx.fillStyle = "rgba(51, 65, 85, 0.35)";
      ctx.fillRect(room.x + 28, room.y + 78, 176, 98);
      ctx.strokeStyle = "rgba(148, 163, 184, 0.14)";
      ctx.strokeRect(room.x + 32, room.y + 82, 168, 90);
    } else if (room.style === "carpet") {
      // Cool slate commercial carpet tiles (Conference Room)
      const tile = 28;
      for (let y = room.y; y < room.y + room.h; y += tile) {
        for (let x = room.x; x < room.x + room.w; x += tile) {
          const alt = ((x / tile + y / tile) & 1) === 0;
          ctx.fillStyle = alt ? "#1f2937" : "#243040";
          ctx.fillRect(x, y, tile, tile);
        }
      }
      ctx.strokeStyle = "rgba(15, 23, 42, 0.25)";
      ctx.lineWidth = 1;
      for (let x = room.x; x <= room.x + room.w; x += tile) {
        ctx.beginPath();
        ctx.moveTo(x, room.y);
        ctx.lineTo(x, room.y + room.h);
        ctx.stroke();
      }
      for (let y = room.y; y <= room.y + room.h; y += tile) {
        ctx.beginPath();
        ctx.moveTo(room.x, y);
        ctx.lineTo(room.x + room.w, y);
        ctx.stroke();
      }
    } else if (room.style === "ceramic") {
      // Muted sage-slate ceramic grid tiles (Records & Break Room)
      const tile = 26;
      for (let y = room.y; y < room.y + room.h; y += tile) {
        for (let x = room.x; x < room.x + room.w; x += tile) {
          const alt = ((Math.floor(x / tile) + Math.floor(y / tile)) & 1) === 0;
          ctx.fillStyle = alt ? "#222c2c" : "#273333";
          ctx.fillRect(x, y, tile - 1, tile - 1);
        }
      }
    } else if (room.style === "terrazzo") {
      // Speckled industrial corridor slab
      ctx.fillStyle = "#202730";
      ctx.fillRect(room.x, room.y, room.w, room.h);
      for (let x = room.x; x < room.x + room.w; x += 64) {
        ctx.strokeStyle = "rgba(148, 163, 184, 0.08)";
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(x, room.y);
        ctx.lineTo(x, room.y + room.h);
        ctx.stroke();
      }
      ctx.strokeStyle = "rgba(148, 163, 184, 0.07)";
      ctx.beginPath();
      ctx.moveTo(room.x, room.y + room.h / 2);
      ctx.lineTo(room.x + room.w, room.y + room.h / 2);
      ctx.stroke();
      // Subtle mineral flecks
      for (let i = 0; i < 160; i++) {
        ctx.fillStyle = i % 2 === 0 ? "rgba(226,232,240,0.06)" : "rgba(15,23,42,0.18)";
        ctx.fillRect(
          room.x + rng() * room.w,
          room.y + rng() * room.h,
          2,
          2
        );
      }
    } else if (room.style === "industrial") {
      // Dark poured concrete with subtle floor drain & hazard stripes (Utility Room)
      ctx.fillStyle = "#191e24";
      ctx.fillRect(room.x, room.y, room.w, room.h);
      // Hazard stripe apron around electrical panel edge
      ctx.save();
      ctx.strokeStyle = "rgba(245, 158, 11, 0.35)";
      ctx.lineWidth = 4;
      ctx.setLineDash([10, 8]);
      ctx.strokeRect(room.x + 12, room.y + 34, 46, 120);
      ctx.restore();
      // Metal floor drain grate
      ctx.fillStyle = "#0f1318";
      ctx.fillRect(room.x + 190, room.y + 100, 32, 32);
      ctx.strokeStyle = "#334155";
      ctx.lineWidth = 2;
      ctx.strokeRect(room.x + 190, room.y + 100, 32, 32);
      for (let gx = 196; gx < 220; gx += 6) {
        ctx.beginPath();
        ctx.moveTo(room.x + gx, room.y + 102);
        ctx.lineTo(room.x + gx, room.y + 130);
        ctx.stroke();
      }
    } else if (room.style === "marble") {
      // Refined dark charcoal lobby stone tiles (Main Lobby)
      const tile = 36;
      for (let y = room.y; y < room.y + room.h; y += tile) {
        for (let x = room.x; x < room.x + room.w; x += tile) {
          const alt = ((Math.floor(x / tile) + Math.floor(y / tile)) & 1) === 0;
          ctx.fillStyle = alt ? "#1d242e" : "#222b36";
          ctx.fillRect(x, y, tile - 1, tile - 1);
        }
      }
    } else if (room.style === "clinical") {
      // Clean muted slate-teal clinical vinyl flooring (Triage Bay)
      ctx.fillStyle = "#1d282c";
      ctx.fillRect(room.x, room.y, room.w, room.h);
      ctx.strokeStyle = "rgba(148, 163, 184, 0.08)";
      ctx.lineWidth = 1;
      for (let x = room.x; x < room.x + room.w; x += 32) {
        ctx.beginPath();
        ctx.moveTo(x, room.y);
        ctx.lineTo(x, room.y + room.h);
        ctx.stroke();
      }
      for (let y = room.y; y < room.y + room.h; y += 32) {
        ctx.beginPath();
        ctx.moveTo(room.x, y);
        ctx.lineTo(room.x + room.w, y);
        ctx.stroke();
      }
    } else if (room.style === "concrete_damaged") {
      // Raw bruised structural concrete slabs (Level 2 Collapsed Wing)
      ctx.fillStyle = "#1d2026";
      ctx.fillRect(room.x, room.y, room.w, room.h);
      const slab = 44;
      for (let y = room.y; y < room.y + room.h; y += slab) {
        for (let x = room.x; x < room.x + room.w; x += slab) {
          const alt = ((Math.floor(x / slab) + Math.floor(y / slab)) & 1) === 0;
          ctx.fillStyle = alt ? "#1f232b" : "#252932";
          ctx.fillRect(x, y, slab - 1, slab - 1);
        }
      }
      // Subtle mineral & mortar dust speckles
      for (let i = 0; i < 140; i++) {
        ctx.fillStyle = i % 3 === 0 ? "rgba(180, 140, 100, 0.08)" : "rgba(148, 163, 184, 0.07)";
        ctx.fillRect(room.x + rng() * room.w, room.y + rng() * room.h, 2 + (i % 2), 2);
      }
      // Faint warm rust water stain near corners
      ctx.fillStyle = "rgba(120, 53, 15, 0.12)";
      ctx.beginPath();
      ctx.ellipse(room.x + room.w * 0.25, room.y + room.h * 0.72, 54, 24, 0.25, 0, Math.PI * 2);
      ctx.fill();
    } else if (room.style === "hazard_deck") {
      // Dark industrial steel deck with worn amber safety edge trim
      ctx.fillStyle = "#181d22";
      ctx.fillRect(room.x, room.y, room.w, room.h);
      ctx.strokeStyle = "rgba(148, 163, 184, 0.07)";
      ctx.lineWidth = 1;
      for (let x = room.x; x <= room.x + room.w; x += 30) {
        ctx.beginPath();
        ctx.moveTo(x, room.y);
        ctx.lineTo(x, room.y + room.h);
        ctx.stroke();
      }
      for (let y = room.y; y <= room.y + room.h; y += 30) {
        ctx.beginPath();
        ctx.moveTo(room.x, y);
        ctx.lineTo(room.x + room.w, y);
        ctx.stroke();
      }
      // Worn amber safety border inside deck
      ctx.save();
      ctx.strokeStyle = "rgba(245, 158, 11, 0.22)";
      ctx.lineWidth = 3;
      ctx.setLineDash([12, 10]);
      ctx.strokeRect(room.x + 8, room.y + 8, room.w - 16, room.h - 16);
      ctx.restore();
    }

    // Inner ambient occlusion shadow right inside wall edges
    const edgeGrad = ctx.createLinearGradient(room.x, room.y, room.x, room.y + 16);
    edgeGrad.addColorStop(0, "rgba(0,0,0,0.34)");
    edgeGrad.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = edgeGrad;
    ctx.fillRect(room.x, room.y, room.w, 16);

    ctx.restore();
  }

  _drawLevel2Details(ctx, rng) {
    // 1. Heavy structural floor fractures radiating from collapsed wing
    ctx.strokeStyle = "rgba(5, 7, 10, 0.78)";
    ctx.lineWidth = 2.2;
    [
      { x: 185, y: 204 },
      { x: 430, y: 186 },
      { x: 640, y: 244 },
      { x: 840, y: 190 },
      { x: 1020, y: 196 },
      { x: 170, y: 344 },
      { x: 420, y: 356 },
      { x: 862, y: 404 },
      { x: 1110, y: 416 },
      { x: 266, y: 540 },
      { x: 520, y: 518 },
      { x: 760, y: 536 },
    ].forEach((o) => {
      let cx = o.x;
      let cy = o.y;
      let ang = rng() * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      for (let s = 0; s < 5; s++) {
        ang += (rng() - 0.5) * 1.15;
        cx += Math.cos(ang) * (14 + rng() * 22);
        cy += Math.sin(ang) * (14 + rng() * 22);
        ctx.lineTo(cx, cy);
      }
      ctx.stroke();
    });

    // 2. Fallen twisted ceiling beams (non-blocking flat floor visuals)
    const drawBeam = (x, y, len, angle) => {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(angle);
      ctx.fillStyle = "rgba(0,0,0,0.34)";
      ctx.fillRect(-len / 2 + 3, -3, len, 10);
      ctx.fillStyle = "#3f3834";
      ctx.fillRect(-len / 2, -5, len, 10);
      ctx.strokeStyle = "#78350f";
      ctx.lineWidth = 1.2;
      ctx.strokeRect(-len / 2, -5, len, 10);
      ctx.restore();
    };
    drawBeam(508, 252, 74, 0.24);
    drawBeam(782, 248, 66, -0.32);
    drawBeam(368, 412, 58, 0.44);
    drawBeam(1018, 260, 62, -0.18);

    // 3. Fallen mortar dust drifts & shattered glass near damaged exterior walls
    [
      { x: 468, y: 374, r: 34 },
      { x: 796, y: 374, r: 34 },
      { x: 640, y: 294, r: 38 },
      { x: 388, y: 204, r: 30 },
      { x: 892, y: 204, r: 30 },
      { x: 396, y: 566, r: 28 },
      { x: 884, y: 566, r: 28 },
    ].forEach((d) => {
      const grad = ctx.createRadialGradient(d.x, d.y, 4, d.x, d.y, d.r);
      grad.addColorStop(0, "rgba(148, 163, 184, 0.2)");
      grad.addColorStop(1, "rgba(148, 163, 184, 0)");
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2);
      ctx.fill();
    });

    // 4. Scattered architectural papers & broken tile shards
    [
      { x: 180, y: 238, n: 6 },
      { x: 626, y: 244, n: 6 },
      { x: 1020, y: 170, n: 7 },
      { x: 520, y: 530, n: 5 },
    ].forEach((c) => {
      for (let i = 0; i < c.n; i++) {
        ctx.save();
        ctx.translate(c.x + (rng() - 0.5) * 62, c.y + (rng() - 0.5) * 44);
        ctx.rotate(rng() * Math.PI);
        ctx.fillStyle = i % 2 === 0 ? "rgba(203, 213, 225, 0.42)" : "rgba(100, 116, 139, 0.45)";
        ctx.fillRect(-4, -5, 8, 10);
        ctx.restore();
      }
    });

    // 5. Caution tape framing narrow pathways & collapsed atrium zone
    ctx.save();
    ctx.strokeStyle = "rgba(245, 158, 11, 0.5)";
    ctx.lineWidth = 2.6;
    ctx.setLineDash([7, 5]);
    ctx.beginPath();
    ctx.moveTo(426, 286);
    ctx.lineTo(486, 286);
    ctx.moveTo(608, 286);
    ctx.lineTo(672, 286);
    ctx.moveTo(806, 286);
    ctx.lineTo(868, 286);
    ctx.stroke();
    ctx.restore();

    // 6. Quiet floor directional arrows toward all 3 rescue zones
    const drawEvacChevron = (x, y, dir) => {
      ctx.save();
      ctx.translate(x, y);
      if (dir === "left") ctx.rotate(Math.PI);
      else if (dir === "down") ctx.rotate(Math.PI / 2);
      ctx.strokeStyle = "rgba(16, 185, 129, 0.32)";
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(-6, -8);
      ctx.lineTo(4, 0);
      ctx.lineTo(-6, 8);
      ctx.stroke();
      ctx.restore();
    };
    drawEvacChevron(238, 496, "down");
    drawEvacChevron(640, 496, "down");
    drawEvacChevron(1052, 496, "down");
    drawEvacChevron(436, 566, "left");
    drawEvacChevron(844, 566, "right");

    // Subtle floor stencil label for narrow breach routing
    ctx.fillStyle = "rgba(245, 158, 11, 0.36)";
    ctx.font = "700 9px 'IBM Plex Mono', monospace";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("NARROW LANE", 640, 326);
    ctx.fillText("NARROW LANE", 640, 422);
  }

  _drawInteriorDamageDetails(ctx, rng) {
    // Structural floor fracture cracks across rooms
    ctx.strokeStyle = "rgba(7, 10, 14, 0.72)";
    ctx.lineWidth = 1.9;
    const crackOrigins = [
      { x: 180, y: 210 },
      { x: 350, y: 155 },
      { x: 510, y: 245 },
      { x: 760, y: 130 },
      { x: 960, y: 215 },
      { x: 240, y: 375 },
      { x: 540, y: 350 },
      { x: 920, y: 405 },
      { x: 210, y: 500 },
      { x: 750, y: 545 },
      { x: 1020, y: 525 },
    ];
    for (const o of crackOrigins) {
      let cx = o.x;
      let cy = o.y;
      let ang = rng() * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      for (let s = 0; s < 4; s++) {
        ang += (rng() - 0.5) * 1.15;
        const len = 14 + rng() * 24;
        cx += Math.cos(ang) * len;
        cy += Math.sin(ang) * len;
        ctx.lineTo(cx, cy);
      }
      ctx.stroke();
    }

    // Scattered white office papers (Executive Office, Conference, Records)
    const paperClusters = [
      { x: 170, y: 220, n: 6 },
      { x: 340, y: 162, n: 5 },
      { x: 960, y: 158, n: 8 },
      { x: 510, y: 530, n: 5 },
    ];
    for (const c of paperClusters) {
      for (let i = 0; i < c.n; i++) {
        ctx.save();
        ctx.translate(c.x + (rng() - 0.5) * 70, c.y + (rng() - 0.5) * 52);
        ctx.rotate(rng() * Math.PI);
        ctx.fillStyle = "rgba(226, 232, 240, 0.52)";
        ctx.fillRect(-4, -5.5, 8, 11);
        ctx.restore();
      }
    }

    // Fallen acoustic ceiling tiles & plaster dust patches
    const tileDrops = [
      { x: 120, y: 274 },
      { x: 760, y: 266 },
      { x: 1126, y: 344 },
      { x: 472, y: 416 },
      { x: 830, y: 518 },
      { x: 1094, y: 484 },
    ];
    for (const td of tileDrops) {
      ctx.save();
      ctx.translate(td.x, td.y);
      ctx.rotate((rng() - 0.5) * 0.6);
      ctx.fillStyle = "rgba(100, 116, 139, 0.2)";
      ctx.beginPath();
      ctx.arc(0, 0, 18, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#64748b";
      ctx.fillRect(-10, -8, 20, 16);
      ctx.strokeStyle = "#334155";
      ctx.lineWidth = 1;
      ctx.strokeRect(-10, -8, 20, 16);
      ctx.restore();
    }

    // Shattered window glass shards inside North Wing
    ctx.fillStyle = "rgba(186, 230, 253, 0.38)";
    for (const gx of [170, 560, 720, 1020]) {
      for (let i = 0; i < 9; i++) {
        ctx.save();
        ctx.translate(gx + (rng() - 0.5) * 60, 104 + rng() * 28);
        ctx.rotate(rng() * Math.PI);
        ctx.beginPath();
        ctx.moveTo(0, -3);
        ctx.lineTo(3, 2);
        ctx.lineTo(-2, 3);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
    }

    // Small diagonal caution tape strip near corridor-utility corner
    ctx.save();
    ctx.strokeStyle = "rgba(245, 158, 11, 0.55)";
    ctx.lineWidth = 3;
    ctx.setLineDash([7, 5]);
    ctx.beginPath();
    ctx.moveTo(74, 344);
    ctx.lineTo(132, 314);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(1148, 314);
    ctx.lineTo(1206, 344);
    ctx.stroke();
    ctx.restore();
  }

  _drawCorridorGuidanceStrips(ctx) {
    // Photoluminescent emerald egress chevron strips on the corridor floor leading to Main Lobby EXIT
    ctx.save();
    ctx.strokeStyle = "rgba(16, 185, 129, 0.28)";
    ctx.lineWidth = 2.5;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";

    const drawChevron = (x, y, dir) => {
      ctx.save();
      ctx.translate(x, y);
      if (dir === "left") ctx.rotate(Math.PI);
      if (dir === "down") ctx.rotate(Math.PI / 2);
      ctx.beginPath();
      ctx.moveTo(-6, -8);
      ctx.lineTo(4, 0);
      ctx.lineTo(-6, 8);
      ctx.stroke();
      ctx.restore();
    };

    for (let x = 230; x <= 530; x += 60) drawChevron(x, 424, "right");
    for (let x = 750; x <= 1020; x += 60) drawChevron(x, 424, "left");
    drawChevron(640, 426, "down");
    drawChevron(640, 474, "down");
    ctx.restore();
  }

  _drawDecorativeProps(ctx, rng) {
    const drawChair = (x, y, rot, tipped = false) => {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(rot);
      ctx.fillStyle = "rgba(0,0,0,0.35)";
      ctx.fillRect(-7, -7, 16, 16);
      ctx.fillStyle = tipped ? "#334155" : "#475569";
      ctx.fillRect(-8, -8, 16, 16);
      ctx.fillStyle = "#1e293b";
      ctx.fillRect(-8, -10, 16, 4);
      ctx.restore();
    };

    // Office & Conference chairs (some displaced by the quake!)
    drawChair(164, 198, 0.65, true);
    drawChair(560, 138, 0.2);
    drawChair(638, 134, -0.35);
    drawChair(718, 140, 0.8, true);
    drawChair(562, 244, 2.8);
    drawChair(642, 248, 3.4, true);
    drawChair(726, 240, 2.5);
    drawChair(948, 224, 1.2, true);
    drawChair(1002, 232, -0.7);

    // Overturned potted plant in Executive Office corner
    ctx.save();
    ctx.translate(96, 270);
    ctx.rotate(0.5);
    ctx.fillStyle = "#7c2d12";
    ctx.beginPath();
    ctx.arc(0, 0, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#166534";
    for (let i = 0; i < 6; i++) {
      ctx.beginPath();
      ctx.ellipse(12 + rng() * 6, (rng() - 0.5) * 14, 9, 4, rng() * Math.PI, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    // Lobby stanchions (one fallen)
    ctx.fillStyle = "#64748b";
    ctx.beginPath();
    ctx.arc(542, 540, 6, 0, Math.PI * 2);
    ctx.arc(738, 540, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "rgba(245, 158, 11, 0.5)";
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(494, 540);
    ctx.lineTo(542, 540);
    ctx.stroke();

    // Potted lobby planter
    ctx.fillStyle = "#334155";
    ctx.fillRect(838, 622, 28, 28);
    ctx.fillStyle = "#15803d";
    ctx.beginPath();
    ctx.arc(852, 636, 10, 0, Math.PI * 2);
    ctx.fill();

    // Wall-mounted red fire extinguisher icons
    [
      { x: 386, y: 472 },
      { x: 882, y: 636 },
      { x: 430, y: 312 },
    ].forEach((fe) => {
      ctx.fillStyle = "#ef4444";
      ctx.beginPath();
      ctx.arc(fe.x + 6, fe.y + 4, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "#fee2e2";
      ctx.lineWidth = 1;
      ctx.stroke();
    });
  }

  _drawFurniturePiece(ctx, f) {
    // Ground drop shadow
    ctx.fillStyle = "rgba(0, 0, 0, 0.42)";
    ctx.fillRect(f.x + 4, f.y + 5, f.w, f.h);

    if (f.type === "desk") {
      ctx.fillStyle = "#5c3d28";
      ctx.fillRect(f.x, f.y, f.w, f.h);
      ctx.strokeStyle = "#2d1d12";
      ctx.lineWidth = 2;
      ctx.strokeRect(f.x, f.y, f.w, f.h);
      // Monitor & blotter
      ctx.fillStyle = "#1e293b";
      ctx.fillRect(f.x + 34, f.y + 12, 46, 24);
      ctx.fillStyle = "#0f172a";
      ctx.fillRect(f.x + 46, f.y + 8, 24, 5);
    } else if (f.type === "bookshelf") {
      ctx.fillStyle = "#4b3525";
      ctx.fillRect(f.x, f.y, f.w, f.h);
      ctx.strokeStyle = "#24180f";
      ctx.lineWidth = 2;
      ctx.strokeRect(f.x, f.y, f.w, f.h);
      // Book spines
      const colors = ["#991b1b", "#1e3a8a", "#065f46", "#92400e", "#475569"];
      for (let bx = f.x + 6; bx < f.x + f.w - 10; bx += 9) {
        ctx.fillStyle = colors[bx % colors.length];
        ctx.fillRect(bx, f.y + 5, 7, f.h - 10);
      }
    } else if (f.type === "conference_table") {
      ctx.fillStyle = "#3f2e21";
      ctx.fillRect(f.x, f.y, f.w, f.h);
      ctx.strokeStyle = "#1e160f";
      ctx.lineWidth = 2.5;
      ctx.strokeRect(f.x, f.y, f.w, f.h);
      // Center power strip & fracture crack
      ctx.fillStyle = "#1e293b";
      ctx.fillRect(f.x + f.w / 2 - 30, f.y + f.h / 2 - 7, 60, 14);
      ctx.strokeStyle = "rgba(15, 23, 42, 0.7)";
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(f.x + 44, f.y + 4);
      ctx.lineTo(f.x + 68, f.y + f.h - 4);
      ctx.stroke();
    } else if (f.type === "filing_cabinets") {
      ctx.fillStyle = "#475569";
      ctx.fillRect(f.x, f.y, f.w, f.h);
      ctx.strokeStyle = "#1e293b";
      ctx.lineWidth = 2;
      if (f.h > f.w) {
        const step = 22;
        for (let cy = f.y; cy < f.y + f.h; cy += step) {
          const dh = Math.min(step, f.y + f.h - cy);
          ctx.strokeRect(f.x, cy, f.w, dh);
          ctx.fillStyle = "#cbd5e1";
          ctx.fillRect(f.x + f.w - 6, cy + dh / 2 - 4, 3, 8);
        }
      } else {
        for (let cx = f.x; cx < f.x + f.w; cx += 33) {
          const dw = Math.min(33, f.x + f.w - cx);
          ctx.strokeRect(cx, f.y, dw, f.h);
          if (dw >= 20) {
            ctx.fillStyle = "#cbd5e1";
            ctx.fillRect(cx + dw / 2 - 4, f.y + f.h - 6, 9, 3);
          }
        }
      }
    } else if (f.type === "vending") {
      ctx.fillStyle = "#334155";
      ctx.fillRect(f.x, f.y, f.w, f.h);
      ctx.strokeStyle = "#0f172a";
      ctx.lineWidth = 2;
      ctx.strokeRect(f.x, f.y, f.w, f.h);
      ctx.fillStyle = "rgba(245, 158, 11, 0.35)";
      ctx.fillRect(f.x + 6, f.y + 10, 10, f.h - 20);
    } else if (f.type === "counter") {
      ctx.fillStyle = "#4b5563";
      ctx.fillRect(f.x, f.y, f.w, f.h);
      ctx.strokeStyle = "#1f2937";
      ctx.lineWidth = 2;
      ctx.strokeRect(f.x, f.y, f.w, f.h);
      // Stainless sink basin
      ctx.fillStyle = "#334155";
      ctx.fillRect(f.x + 14, f.y + 8, 28, 22);
    } else if (f.type === "breaker") {
      ctx.fillStyle = "#334155";
      ctx.fillRect(f.x, f.y, f.w, f.h);
      ctx.strokeStyle = "#f59e0b";
      ctx.lineWidth = 1.5;
      ctx.strokeRect(f.x, f.y, f.w, f.h);
      for (let by = f.y + 12; by < f.y + f.h - 14; by += 22) {
        ctx.fillStyle = by % 44 === 0 ? "#ef4444" : "#10b981";
        ctx.fillRect(f.x + 20, by, 5, 5);
      }
    } else if (f.type === "boiler") {
      ctx.fillStyle = "#475569";
      ctx.fillRect(f.x, f.y, f.w, f.h);
      ctx.strokeStyle = "#1e293b";
      ctx.lineWidth = 2.5;
      ctx.strokeRect(f.x, f.y, f.w, f.h);
      ctx.fillStyle = "#334155";
      ctx.beginPath();
      ctx.arc(f.x + 26, f.y + f.h / 2, 16, 0, Math.PI * 2);
      ctx.arc(f.x + 66, f.y + f.h / 2, 16, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "#64748b";
      ctx.lineWidth = 2;
      ctx.stroke();
    } else if (f.type === "metal_shelf") {
      ctx.fillStyle = "#3f4a5a";
      ctx.fillRect(f.x, f.y, f.w, f.h);
      ctx.strokeStyle = "#1e293b";
      ctx.lineWidth = 2;
      ctx.strokeRect(f.x, f.y, f.w, f.h);
      if (f.h > f.w) {
        ctx.fillStyle = "#92400e";
        ctx.fillRect(f.x + 6, f.y + 8, f.w - 12, 18);
        ctx.fillStyle = "#475569";
        ctx.fillRect(f.x + 6, f.y + 34, f.w - 12, 22);
      } else {
        ctx.fillStyle = "#92400e";
        ctx.fillRect(f.x + 8, f.y + 6, 18, 18);
        ctx.fillStyle = "#475569";
        ctx.fillRect(f.x + 36, f.y + 5, 24, 20);
      }
    } else if (f.type === "reception") {
      ctx.fillStyle = "#334155";
      ctx.fillRect(f.x, f.y, f.w, f.h);
      ctx.strokeStyle = "#94a3b8";
      ctx.lineWidth = 1.5;
      ctx.strokeRect(f.x, f.y, f.w, f.h);
      ctx.fillStyle = "#0f172a";
      ctx.fillRect(f.x + 22, f.y + 8, 30, 14);
      ctx.fillStyle = "#f59e0b";
      ctx.fillRect(f.x + 76, f.y + 10, 12, 12);
    } else if (f.type === "stretcher") {
      ctx.fillStyle = "#e2e8f0";
      ctx.fillRect(f.x, f.y, f.w, f.h);
      ctx.strokeStyle = "#475569";
      ctx.lineWidth = 2;
      ctx.strokeRect(f.x, f.y, f.w, f.h);
      // Pillow & red cross blanket
      ctx.fillStyle = "#94a3b8";
      ctx.fillRect(f.x + 6, f.y + 5, 16, f.h - 10);
      ctx.fillStyle = "#10b981";
      ctx.fillRect(f.x + 38, f.y + 2, 40, f.h - 4);
    } else if (f.type === "med_cabinet") {
      ctx.fillStyle = "#cbd5e1";
      ctx.fillRect(f.x, f.y, f.w, f.h);
      ctx.strokeStyle = "#334155";
      ctx.lineWidth = 2;
      ctx.strokeRect(f.x, f.y, f.w, f.h);
      ctx.fillStyle = "#10b981";
      ctx.fillRect(f.x + 14, f.y + 28, 6, 22);
      ctx.fillRect(f.x + 6, f.y + 36, 22, 6);
    }
  }

  _drawWalls(ctx, rng) {
    for (const w of this.activeLayout.walls) {
      // Dark architectural structural cutaway core
      ctx.fillStyle = w.damaged ? "#121010" : "#0d1218";
      ctx.fillRect(w.x, w.y, w.w, w.h);

      // Subtle concrete top face highlight (warmer weathered concrete on damaged walls)
      ctx.fillStyle = w.damaged ? "#322e2d" : "#2b3544";
      ctx.fillRect(w.x + 1.5, w.y + 1.5, Math.max(0, w.w - 3), Math.max(0, w.h - 3));

      // Crisp structural wall outline
      ctx.strokeStyle = w.damaged ? "#645a56" : "#475569";
      ctx.lineWidth = 1;
      ctx.strokeRect(w.x + 0.5, w.y + 0.5, w.w - 1, w.h - 1);

      // Damaged wall details: spalled notches, diagonal stress fractures & exposed rusty rebar
      if (w.damaged) {
        const horiz = w.w >= w.h;
        const len = horiz ? w.w : w.h;
        const notches = Math.max(1, Math.floor(len / 72));
        for (let i = 0; i < notches; i++) {
          const t = (i + 0.3 + rng() * 0.4) / notches;
          if (horiz) {
            const nx = w.x + len * t;
            ctx.fillStyle = "#090b0f";
            ctx.fillRect(nx - 5, w.y + (i % 2 === 0 ? 0 : w.h - 4), 10, 4);
            // Diagonal crack across wall top
            ctx.strokeStyle = "#090b0f";
            ctx.lineWidth = 1.8;
            ctx.beginPath();
            ctx.moveTo(nx - 4, w.y + 1);
            ctx.lineTo(nx + 1, w.y + w.h / 2);
            ctx.lineTo(nx + 5, w.y + w.h - 1);
            ctx.stroke();
            // Exposed rusty rebar rod
            ctx.strokeStyle = "#9a3412";
            ctx.lineWidth = 1.2;
            ctx.beginPath();
            ctx.moveTo(nx - 6, w.y + w.h / 2);
            ctx.lineTo(nx + 6, w.y + w.h / 2 + (i % 2 === 0 ? 1 : -1));
            ctx.stroke();
          } else {
            const ny = w.y + len * t;
            ctx.fillStyle = "#090b0f";
            ctx.fillRect(w.x + (i % 2 === 0 ? 0 : w.w - 4), ny - 5, 4, 10);
            ctx.strokeStyle = "#090b0f";
            ctx.lineWidth = 1.8;
            ctx.beginPath();
            ctx.moveTo(w.x + 1, ny - 4);
            ctx.lineTo(w.x + w.w / 2, ny + 1);
            ctx.lineTo(w.x + w.w - 1, ny + 5);
            ctx.stroke();
            ctx.strokeStyle = "#9a3412";
            ctx.lineWidth = 1.2;
            ctx.beginPath();
            ctx.moveTo(w.x + w.w / 2, ny - 6);
            ctx.lineTo(w.x + w.w / 2 + (i % 2 === 0 ? 1 : -1), ny + 6);
            ctx.stroke();
          }
        }
      } else if (w.w > 90 || w.h > 90) {
        // Occasional light earthquake fissures across undamaged walls
        const cx = w.x + w.w * (0.3 + rng() * 0.4);
        const cy = w.y + w.h * (0.3 + rng() * 0.4);
        ctx.strokeStyle = "#0b0f14";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(cx - 5, cy - 5);
        ctx.lineTo(cx + 2, cy);
        ctx.lineTo(cx + 6, cy + 5);
        ctx.stroke();
      }
    }
  }

  _drawNorthWindows(ctx) {
    // Cracked exterior glass windows along top facade
    [140, 520, 690, 990].forEach((wx) => {
      ctx.fillStyle = "#38bdf8";
      ctx.globalAlpha = 0.28;
      ctx.fillRect(wx, 81, 78, 8);
      ctx.globalAlpha = 1;
      ctx.strokeStyle = "#94a3b8";
      ctx.lineWidth = 1;
      ctx.strokeRect(wx, 81, 78, 8);
    });
  }

  _drawEmergencySign(ctx, sign) {
    const label =
      sign.dir === "left"
        ? `← ${sign.text}`
        : sign.dir === "right"
        ? `${sign.text} →`
        : sign.dir === "down"
        ? `${sign.text} ↓`
        : sign.text;

    ctx.font = "700 9px 'IBM Plex Mono', monospace";
    const tw = ctx.measureText(label).width + 10;
    const th = 14;
    const sx = sign.x - tw / 2;
    const sy = sign.y - th / 2;

    ctx.fillStyle = "#0b0f14";
    ctx.fillRect(sx, sy, tw, th);
    ctx.strokeStyle = sign.color;
    ctx.lineWidth = 1.4;
    ctx.strokeRect(sx, sy, tw, th);

    ctx.fillStyle = sign.color;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(label, sign.x, sign.y + 0.5);
  }

  /* ==============================================================
     SIMULATION LOOP
     ============================================================== */
  _loop(now) {
    const rawDt = (now - this.lastFrameTime) / 1000;
    this.lastFrameTime = now;
    const dt = Math.min(Math.max(rawDt, 0), 0.05);

    if (this.state === GameState.PLAYING) {
      this.globalTime += dt;
      if (this.hitstopTimer > 0) {
        this.hitstopTimer -= dt;
      } else {
        this._update(dt);
      }
    } else if (this.state === GameState.TITLE) {
      this.globalTime += dt;
      this._updateAmbientDust(dt);
    }

    this._render();
    this.justPressed.clear();
    this.rafId = requestAnimationFrame((t) => this._loop(t));
  }

  _updateAmbientDust(dt) {
    for (const d of this.ambientDust) {
      d.x += d.vx * dt;
      d.y += d.vy * dt;
      if (d.x > 1200) d.x = 78;
      if (d.y > 658) d.y = 98;
    }
  }

  _update(dt) {
    this._updateAmbientDust(dt);

    if (this.shakeTime > 0) this.shakeTime = Math.max(0, this.shakeTime - dt);
    if (this.flashAlpha > 0) this.flashAlpha = Math.max(0, this.flashAlpha - dt * 2.8);
    if (this.damageVignette > 0) this.damageVignette = Math.max(0, this.damageVignette - dt * 1.9);
    if (this.hpHitTimer > 0) this.hpHitTimer = Math.max(0, this.hpHitTimer - dt);

    // Hold a short celebratory beat after the final survivor is evacuated so the player sees the completion toast
    if (this.sectorClearPending) {
      this._updateParticles(dt);
      this._updateFloatTexts(dt);
      this._updateTutorial(dt);
      this.sectorClearDelay -= dt;
      if (this.messageTimer > 0 && this.messageText) {
        this.elActionHint.hidden = false;
        this.elActionHintText.textContent = this.messageText;
        this.elActionHint.className = `action-hint ${this.messageKind ? `is-${this.messageKind}` : ""}`;
      }
      if (this.sectorClearDelay <= 0) {
        this._finalizeSectorClear();
      }
      this._syncHUD();
      return;
    }

    this.elapsedTime += dt;
    this.sectorElapsedTime += dt;

    if (this.sectorTimeLimit > 0) {
      this.sectorTimeRemaining = Math.max(0, this.sectorTimeRemaining - dt);
      if (!this.lowTimeWarned && this.sectorTimeRemaining <= 45 && this.sectorTimeRemaining > 0) {
        this.lowTimeWarned = true;
        const cfg = SECTOR_CONFIGS[this.sectorIndex];
        const unlocated = Math.max(0, cfg.survivorsTotal - this.sectorLocated);
        const reminder =
          unlocated > 0
            ? `45s left — ${unlocated} survivor${unlocated === 1 ? "" : "s"} still unlocated!`
            : "45s left — escort remaining survivors to exit!";
        this._showMessage(reminder, "danger", 3.2);
        this.sound.playAlertBeep(true);
      }
      const secLeft = Math.ceil(this.sectorTimeRemaining);
      if (secLeft <= 10 && secLeft > 0 && secLeft !== this.lastCountdownSec) {
        this.lastCountdownSec = secLeft;
        this.sound.playAlertBeep(true);
      }
    }

    if (this.actionBufferTimer > 0) this.actionBufferTimer -= dt;

    this._updateStageGeometry(dt);
    this._updateTempBarricades(dt);
    this._updatePlayer(dt);
    this._updateQuakeCycle(dt);
    this._updateDebrisStrikes(dt);
    this._updateFloorCracks(dt);
    this._updateUnstableProps(dt);
    this._updateVents(dt);
    this._updateSurvivors(dt);
    this._updateMedkits(dt);
    this._updateParticles(dt);
    this._updateDustClouds(dt);
    this._updateRescueEffects(dt);
    this._updateFloatTexts(dt);
    this._updateTutorial(dt);

    const ambLevel =
      this.quakeActiveTimer > 0
        ? 1.0
        : this.quakeWarningTimer > 0
        ? 0.55
        : this.sectorTimeLimit > 0 && this.sectorTimeRemaining <= 45
        ? 0.42
        : 0.1;
    this.sound.setAmbienceIntensity(ambLevel);

    this._checkOutcome();
    this._syncHUD();
  }

  _updateTutorial(dt) {
    if (!this.tutorialActive || !this.elTutorialCard) {
      if (this.elTutorialCard) this.elTutorialCard.hidden = true;
      return;
    }

    // Wait briefly during emerald checkmark flash before advancing or hiding
    if (this.tutorialFlashTimer > 0) {
      this.tutorialFlashTimer -= dt;
      if (this.tutorialFlashTimer <= 0) {
        if (this.tutorialStep < 4) {
          this.elTutorialCard.classList.remove("is-complete", "is-fading");
          this._syncTutorialUI();
        } else {
          this.tutorialDoneTimer = 1.9;
          this.elTutorialCard.classList.remove("is-fading");
          this._syncTutorialUI();
        }
      }
      return;
    }

    // After completing all 4 actions, fade out and disappear completely
    if (this.tutorialStep >= 4) {
      this.tutorialDoneTimer -= dt;
      if (this.tutorialDoneTimer < 0.35) {
        this.elTutorialCard.classList.add("is-fading");
      }
      if (this.tutorialDoneTimer <= 0) {
        this.tutorialActive = false;
        this.elTutorialCard.hidden = true;
      }
      return;
    }

    const p = this.player;
    this.tutorialDistanceMoved = Math.max(
      this.tutorialDistanceMoved,
      dist(p.x, p.y, this.tutorialSpawnX, this.tutorialSpawnY)
    );

    const hasNearbyHidden = this.survivors.some(
      (s) => s.state === "waiting" && !s.located && dist(p.x, p.y, s.x, s.y) < 82
    );

    let completed = false;
    if (this.tutorialStep === 0 && this.tutorialDistanceMoved >= 65) {
      completed = true;
    } else if (this.tutorialStep === 1 && this.detectStrength >= 1) {
      completed = true;
    } else if (this.tutorialStep === 2 && hasNearbyHidden) {
      completed = true;
    } else if (this.tutorialStep === 3 && this.sectorLocated >= 1) {
      completed = true;
    }

    if (completed) {
      this.tutorialStep += 1;
      this.tutorialFlashTimer = 0.5;
      this.elTutorialCard.classList.add("is-complete");
      this.elTutorialKey.textContent = "DONE";
      if (this.elTutorialProgress) {
        this.elTutorialProgress.querySelectorAll(".tut-seg").forEach((seg, idx) => {
          seg.className = "tut-seg";
          if (idx < this.tutorialStep) seg.classList.add("is-done");
          else if (idx === this.tutorialStep) seg.classList.add("is-active");
        });
      }
      if (this.tutorialStep <= 3) {
        this.sound.playTone(698.46, 0.08, "triangle", 0.06, 880);
      } else {
        this._syncTutorialUI();
      }
    }
  }

  _syncTutorialUI() {
    if (!this.elTutorialCard) return;
    if (!this.tutorialActive) {
      this.elTutorialCard.hidden = true;
      return;
    }

    this.elTutorialCard.hidden = false;
    const steps = [
      {
        label: "Training · Step 1 of 4",
        title: "Move your responder",
        desc: "Use WASD or Arrow keys to follow the green safe path.",
        key: "WASD",
      },
      {
        label: "Training · Step 2 of 4",
        title: "Identify survivor signals",
        desc: "Move north until the Signal meter and radar arc light up.",
        key: "RADAR",
      },
      {
        label: "Training · Step 3 of 4",
        title: "Approach the survivor",
        desc: "Follow the amber pulse until the E prompt appears.",
        key: "CLOSE",
      },
      {
        label: "Training · Step 4 of 4",
        title: "Locate the survivor",
        desc: "Press E next to the hidden survivor to confirm them.",
        key: "E",
      },
    ];

    const segs = this.elTutorialProgress ? this.elTutorialProgress.querySelectorAll(".tut-seg") : [];
    segs.forEach((seg, idx) => {
      seg.className = "tut-seg";
      if (idx < this.tutorialStep) seg.classList.add("is-done");
      else if (idx === this.tutorialStep) seg.classList.add("is-active");
    });

    if (this.tutorialStep >= 4) {
      this.elTutorialStepLabel.textContent = "Training Complete";
      this.elTutorialTitle.textContent = "Great work — first survivor located";
      this.elTutorialDesc.textContent = "Find the remaining 2 survivors and escort them to Safe Exit.";
      this.elTutorialKey.textContent = "OK";
      this.elTutorialCard.classList.add("is-complete");
      return;
    }

    const cur = steps[this.tutorialStep];
    this.elTutorialStepLabel.textContent = cur.label;
    this.elTutorialTitle.textContent = cur.title;
    this.elTutorialDesc.textContent = cur.desc;
    this.elTutorialKey.textContent = cur.key;
  }

  _updatePlayer(dt) {
    const p = this.player;
    if (p.hitFlash > 0) p.hitFlash = Math.max(0, p.hitFlash - dt * 4);
    if (p.invulnTimer > 0) p.invulnTimer = Math.max(0, p.invulnTimer - dt);
    p.squash += (1 - p.squash) * Math.min(1, dt * 12);
    p.breathPhase += dt * 2.6;

    // Input vector from both WASD and Arrow keys
    let ix = 0;
    let iy = 0;
    if (this.heldKeys.has("KeyW") || this.heldKeys.has("ArrowUp")) iy -= 1;
    if (this.heldKeys.has("KeyS") || this.heldKeys.has("ArrowDown")) iy += 1;
    if (this.heldKeys.has("KeyA") || this.heldKeys.has("ArrowLeft")) ix -= 1;
    if (this.heldKeys.has("KeyD") || this.heldKeys.has("ArrowRight")) ix += 1;

    const moving = ix !== 0 || iy !== 0;
    if (moving) {
      const len = Math.hypot(ix, iy);
      ix /= len;
      iy /= len;
    }

    const wantsSprint =
      (this.heldKeys.has("ShiftLeft") || this.heldKeys.has("ShiftRight")) && moving;
    const sprinting = wantsSprint && p.stamina > 8;
    if (sprinting) {
      p.stamina = Math.max(0, p.stamina - 34 * dt);
    } else {
      p.stamina = Math.min(p.maxStamina, p.stamina + 20 * dt);
    }

    const carryPenalty = p.carrying.length * 20;
    const baseSpeed = 224 - carryPenalty;
    const speed = sprinting ? baseSpeed * 1.42 : baseSpeed;

    // Smooth acceleration & crisp damping (zero slippery drift)
    const accel = moving ? 15 : 13.5;
    p.vx += (ix * speed - p.vx) * Math.min(1, accel * dt);
    p.vy += (iy * speed - p.vy) * Math.min(1, accel * dt);
    if (!moving && Math.hypot(p.vx, p.vy) < 4) {
      p.vx = 0;
      p.vy = 0;
    }

    // Track pre-resolution position to trim blocked velocity cleanly
    const prevX = p.x;
    const prevY = p.y;
    p.x += p.vx * dt;
    p.y += p.vy * dt;

    // Contextual rubble clearing check (checked before final facing lock)
    const holdingAction =
      this.heldKeys.has("Space") || this.heldKeys.has("KeyE") || this.actionBufferTimer > 0;
    let nearestRubble = null;
    let nearestDist = 66;
    for (const r of this.rubble) {
      const d = dist(p.x, p.y, r.x, r.y);
      if (d < nearestDist) {
        nearestDist = d;
        nearestRubble = r;
      }
    }

    // Multi-pass sliding collision resolution against walls, furniture, rubble, & playable area bounds
    const minX = 70 + p.radius;
    const maxX = 1210 - p.radius;
    const minY = 92 + p.radius;
    const maxY = 666 - p.radius;

    for (let pass = 0; pass < 2; pass++) {
      p.x = clamp(p.x, minX, maxX);
      p.y = clamp(p.y, minY, maxY);

      for (const w of this.activeLayout.walls) this._pushCircleFromRect(p, w);
      for (const f of this.activeLayout.furniture) this._pushCircleFromRect(p, f);

      // Broken floor pits split dynamically around shifting floor platform bridges
      for (const bf of this.brokenFloors) {
        const plat = this.shiftingPlatforms.find((sp) => sp.pitId === bf.id);
        if (!plat) {
          this._pushCircleFromRect(p, bf);
        } else {
          const leftW = plat.x - bf.x;
          if (leftW > 0.5) {
            this._pushCircleFromRect(p, { x: bf.x, y: bf.y, w: leftW, h: bf.h });
          }
          const rightX = plat.x + plat.w;
          const rightW = bf.x + bf.w - rightX;
          if (rightW > 0.5) {
            this._pushCircleFromRect(p, { x: rightX, y: bf.y, w: rightW, h: bf.h });
          }
        }
      }

      // Moving heavy concrete debris slabs collide using live positions
      for (const md of this.movingDebris) {
        this._pushCircleFromRect(p, md);
      }

      // Timed alternating structural bulkhead gates block sealed pathways
      for (const gate of this.dynamicGates) {
        if (gate.state === "sealed") {
          this._pushCircleFromRect(p, gate);
        }
      }

      // Temporary aftershock-triggered blocked pathways
      for (const tb of this.tempBarricades) {
        if (tb.state === "active") {
          this._pushCircleFromRect(p, tb);
        }
      }

      // Solid active floor cracks block player movement
      for (const fc of this.floorCracks) {
        if (fc.state === "open") {
          this._pushCircleFromRect(p, fc);
        }
      }

      // Solid unstable furniture (both upright & tipped footprints) block movement
      for (const up of this.unstableProps) {
        this._pushCircleFromRect(p, this._getUnstablePropRect(up));
      }

      for (const r of this.rubble) {
        const dx = p.x - r.x;
        const dy = p.y - r.y;
        const d = Math.hypot(dx, dy);
        const minD = p.radius + r.radius * 0.85;
        if (d < minD && d > 0.001) {
          const push = minD - d;
          p.x += (dx / d) * push;
          p.y += (dy / d) * push;
        }
      }
    }

    // Final hard clamp so player can never leave the building interior (even at Exit doorway)
    p.x = clamp(p.x, minX, maxX);
    p.y = clamp(p.y, minY, maxY);

    // Sync actual velocity after wall/obstacle sliding for realistic stride speed
    const actualSpeed = dt > 0.0001 ? Math.hypot(p.x - prevX, p.y - prevY) / dt : 0;

    // Handle rubble clearing action & tool swing animation
    let isClearing = false;
    if (nearestRubble && holdingAction) {
      isClearing = true;
      p.clearingTargetId = nearestRubble.id;
      p.toolSwing += dt * 15;
      nearestRubble.hp -= 96 * dt;
      nearestRubble.hitFlash = 0.45;
      this.chipSoundTimer -= dt;
      if (this.chipSoundTimer <= 0) {
        this.chipSoundTimer = 0.14;
        this.sound.playChip();
        this._spawnDust(nearestRubble.x, nearestRubble.y, 4, "#a8a29e", 72);
      }

      if (nearestRubble.hp <= 0) {
        this._breakRubble(nearestRubble);
        p.clearingTargetId = null;
        this.actionBufferTimer = 0;
        isClearing = false;
      }
    } else {
      p.clearingTargetId = null;
      p.toolSwing = 0;
    }

    // Smooth shortest-arc facing angle (faces rubble when clearing, else movement vector)
    if (isClearing && nearestRubble) {
      const targetAngle = Math.atan2(nearestRubble.y - p.y, nearestRubble.x - p.x);
      let diff = targetAngle - p.angle;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      p.angle += diff * Math.min(1, 16 * dt);
    } else if (moving) {
      const targetAngle = Math.atan2(iy, ix);
      let diff = targetAngle - p.angle;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      p.angle += diff * Math.min(1, 13 * dt);
    }

    // Update character animation / sprite state
    if (p.hitFlash > 0.25) {
      p.animState = "hurt";
    } else if (isClearing) {
      p.animState = "clear";
    } else if (actualSpeed > 26) {
      if (sprinting && p.carrying.length === 0) {
        p.animState = "sprint";
      } else if (p.carrying.length > 0) {
        p.animState = "carry";
      } else {
        p.animState = "walk";
      }
    } else {
      p.animState = p.carrying.length > 0 ? "carry" : "idle";
    }

    // Advance stride cycle & spawn subtle boot dust puffs on heel strikes
    if (actualSpeed > 26) {
      const strideRate = p.animState === "sprint" ? 15.5 : p.animState === "carry" ? 9.5 : 11;
      p.stride += dt * strideRate;
      const curSin = Math.sin(p.stride);
      if ((p.prevStrideSin <= 0 && curSin > 0) || (p.prevStrideSin >= 0 && curSin < 0)) {
        const backX = p.x - Math.cos(p.angle) * 7;
        const backY = p.y - Math.sin(p.angle) * 7;
        this._spawnDust(backX, backY, p.animState === "sprint" ? 2 : 1, "#94a3b8", 28);
        if (!this.sound.muted && p.animState === "sprint") {
          this.sound.playNoiseBurst(0.03, 280, 0.025);
        }
      }
      p.prevStrideSin = curSin;
    } else {
      p.prevStrideSin = 0;
    }

    if (this.messageTimer > 0) {
      this.messageTimer = Math.max(0, this.messageTimer - dt);
    }

    // Handle edge-triggered E interaction for locating hidden survivors & starting escort
    const pressedE = this.justPressed.has("KeyE");
    const interactRange = 80;
    let nearestHidden = null;
    let nearestHiddenDist = interactRange;
    let nearestLocatedWaiter = null;
    let nearestWaiterDist = interactRange;

    for (const s of this.survivors) {
      if (s.state !== "waiting") continue;
      const d = dist(p.x, p.y, s.x, s.y);
      if (!s.located && d < nearestHiddenDist) {
        nearestHiddenDist = d;
        nearestHidden = s;
      } else if (s.located && !s.trapped && d < nearestWaiterDist) {
        nearestWaiterDist = d;
        nearestLocatedWaiter = s;
      }
    }

    if (pressedE) {
      if (nearestHidden) {
        this._locateSurvivor(nearestHidden);
      } else if (nearestLocatedWaiter && p.carrying.length < MAX_CARRY) {
        nearestLocatedWaiter.state = "carried";
        p.carrying.push(nearestLocatedWaiter.id);
        p.squash = 1.12;
        this.sound.playPickup();
        this._spawnDust(nearestLocatedWaiter.x, nearestLocatedWaiter.y, 10, "#10b981", 72);
        this._addFloatText(nearestLocatedWaiter.x, nearestLocatedWaiter.y - 18, "ESCORTING", "#10b981");
        if (this.sectorLocated < SECTOR_CONFIGS[this.sectorIndex].survivorsTotal) {
          this._showMessage(
            this.activeLayout.isTraining
              ? "Escorting survivor — head to the Safe Exit Zone"
              : "Escorting survivor — head to Exit Zone or Triage Bay",
            "success",
            2.4
          );
        }
      }
    }

    // Rescue interaction & detection message banner priority
    if (this.messageTimer > 0 && this.messageText) {
      this.elActionHint.hidden = false;
      this.elActionHintText.textContent = this.messageText;
      this.elActionHint.className = `action-hint ${this.messageKind ? `is-${this.messageKind}` : ""}`;
    } else if (nearestHidden) {
      this.elActionHint.hidden = false;
      this.elActionHintText.textContent = nearestHidden.trapped
        ? "Strong signal inside rubble — Press E to inspect"
        : "Hidden survivor nearby — Press E to locate";
      this.elActionHint.className = "action-hint is-signal";
    } else if (nearestRubble) {
      const trappedSurv = nearestRubble.hasSurvivor
        ? this.survivors.find((s) => s.rubbleId === nearestRubble.id)
        : null;
      this.elActionHint.hidden = false;
      this.elActionHintText.textContent =
        trappedSurv && trappedSurv.located
          ? "Hold E or Space to clear rubble and free survivor"
          : "Hold Space or E to clear rubble";
      this.elActionHint.className = "action-hint";
    } else if (nearestLocatedWaiter && p.carrying.length < MAX_CARRY) {
      this.elActionHint.hidden = false;
      this.elActionHintText.textContent = "Press E to escort survivor to safety";
      this.elActionHint.className = "action-hint is-success";
    } else if (p.carrying.length > 0 && !this._inAnyRescueZone(p.x, p.y)) {
      this.elActionHint.hidden = false;
      this.elActionHintText.textContent = "Bring survivor to Exit Zone or Triage Bay";
      this.elActionHint.className = "action-hint is-success";
    } else if (this.detectStrength >= 2) {
      this.elActionHint.hidden = false;
      this.elActionHintText.textContent = "Acoustic signal detected — follow the radar arc";
      this.elActionHint.className = "action-hint is-signal";
    } else {
      this.elActionHint.hidden = true;
    }

    // Follow positions for carried survivors
    p.carrying.forEach((sid, idx) => {
      const s = this.survivors.find((item) => item.id === sid);
      if (!s) return;
      const sideAngle = p.angle + Math.PI + (idx === 0 ? -0.55 : 0.55);
      const tx = p.x + Math.cos(sideAngle) * 24;
      const ty = p.y + Math.sin(sideAngle) * 24;
      s.x += (tx - s.x) * Math.min(1, 14 * dt);
      s.y += (ty - s.y) * Math.min(1, 14 * dt);
    });
  }

  _inAnyRescueZone(x, y) {
    return this.activeLayout.rescueZones.some(
      (z) => x >= z.x && x <= z.x + z.w && y >= z.y && y <= z.y + z.h
    );
  }

  _getMatchingRescueZone(x, y) {
    return this.activeLayout.rescueZones.find(
      (z) => x >= z.x && x <= z.x + z.w && y >= z.y && y <= z.y + z.h
    );
  }

  _pushCircleFromRect(circle, rect) {
    const closestX = clamp(circle.x, rect.x, rect.x + rect.w);
    const closestY = clamp(circle.y, rect.y, rect.y + rect.h);
    const dx = circle.x - closestX;
    const dy = circle.y - closestY;
    const dSq = dx * dx + dy * dy;
    const r = circle.radius;

    if (dSq < r * r) {
      const d = Math.sqrt(dSq);
      if (d > 0.0001) {
        const push = r - d;
        circle.x += (dx / d) * push;
        circle.y += (dy / d) * push;
      } else {
        circle.y = rect.y - r;
      }
    }
  }

  _breakRubble(rubbleItem) {
    this.rubble = this.rubble.filter((r) => r.id !== rubbleItem.id);
    this.sectorRubbleCleared += 1;
    const rubblePts = rubbleItem.hasSurvivor ? 120 : 60;
    this.sectorRubblePts += rubblePts;
    this.score += rubblePts;
    this.sound.playRubbleBreak();
    this._triggerShake(0.22, 5.5);
    this.hitstopTimer = 0.04;
    this.player.squash = 1.16;
    this._spawnDust(rubbleItem.x, rubbleItem.y, 18, "#cbd5e1", 140);
    this._spawnDust(rubbleItem.x, rubbleItem.y, 8, "#f59e0b", 105);
    this._spawnDustCloud(rubbleItem.x, rubbleItem.y, rubbleItem.isLarge ? 56 : 42, "rgba(148, 163, 184, 0.38)");
    this._addFloatText(
      rubbleItem.x,
      rubbleItem.y - 16,
      rubbleItem.hasSurvivor ? "FREED +120" : "CLEARED +60",
      "#f59e0b"
    );

    if (rubbleItem.hasSurvivor) {
      const surv = this.survivors.find((s) => s.rubbleId === rubbleItem.id);
      if (surv) {
        if (!surv.located) {
          this._locateSurvivor(surv, true);
        }
        surv.trapped = false;
        surv.stability = Math.min(100, surv.stability + 18);
        this._spawnRescueEffect(surv.x, surv.y, "free");
        this._showMessage(
          `${surv.callsign} freed in ${surv.roomName} — escort to Exit or Triage!`,
          "success",
          2.6
        );
      }
    }
  }

  _getRoomName(x, y) {
    const r = this.activeLayout.rooms.find(
      (rm) => x >= rm.x && x <= rm.x + rm.w && y >= rm.y && y <= rm.y + rm.h
    );
    return r ? r.name.replace(/\b\w+/g, (w) => w[0] + w.slice(1).toLowerCase()) : "Hallway";
  }

  _showMessage(text, kind = "", duration = 2.4) {
    this.messageText = text;
    this.messageKind = kind;
    this.messageTimer = duration;
  }

  _locateSurvivor(surv, silent = false) {
    if (surv.located) return;
    const cfg = SECTOR_CONFIGS[this.sectorIndex];
    const total = cfg.survivorsTotal;
    surv.located = true;
    surv.pickupCooldown = 0.55;
    this.sectorLocated += 1;
    this.totalLocated += 1;
    this.sectorLocatePts += 100;
    this.score += 100;
    this.player.squash = 1.1;
    this._spawnDust(surv.x, surv.y, 12, "#f59e0b", 95);
    this._spawnDust(surv.x, surv.y, 6, "#10b981", 70);
    this._spawnRescueEffect(surv.x, surv.y, "locate");
    this._addFloatText(surv.x, surv.y - 20, "LOCATED +100", "#fde68a");
    if (!silent) {
      this.sound.playLocate();
      const leftToLocate = total - this.sectorLocated;
      const tag = surv.callsign || "Survivor";
      if (leftToLocate === 0) {
        this._showMessage(
          `All ${total} survivors located (${tag} confirmed)! Escort remaining survivors to the ${this.activeLayout.isTraining ? "Safe Exit Zone" : "Exit or Triage Bay"}.`,
          "success",
          3.8
        );
      } else if (surv.trapped) {
        this._showMessage(
          `${tag} (${this.sectorLocated}/${total}) located under rubble in ${surv.roomName} — hold E or Space to clear!`,
          "success",
          3.0
        );
      } else {
        this._showMessage(
          `${tag} (${this.sectorLocated}/${total}) located in ${surv.roomName} (${leftToLocate} left) — press E or step close to escort!`,
          "success",
          3.0
        );
      }
    }
  }

  _updateQuakeCycle(dt) {
    const cfg = SECTOR_CONFIGS[this.sectorIndex];
    if (!cfg.quakesEnabled) {
      this.elQuakeBanner.hidden = true;
      this.elQuakeBanner.className = "quake-banner";
      return;
    }
    const intenseMul = this.difficulty === "intense" ? 0.78 : 1;
    const isTraining = this.activeLayout.isTraining;
    const isLevel2 = this.activeLayout.isLevel2;
    const warnDur = cfg.quakeWarningDuration || 2.0;
    const activeDur = cfg.quakeDuration || 3.2;
    const spawnEvery = cfg.quakeSpawnInterval || 0.92;
    const shakeMag = cfg.quakeShakeStrength || 3.8;

    if (this.quakeActiveTimer > 0) {
      this.quakeActiveTimer -= dt;
      this.quakeSpawnTimer -= dt;
      this.shakeTime = Math.max(this.shakeTime, 0.18);
      this.shakeMagnitude = Math.max(this.shakeMagnitude, shakeMag);
      this.elQuakeBanner.hidden = false;
      this.elQuakeBanner.className = "quake-banner is-danger";
      this.elQuakeBannerText.textContent = isTraining
        ? "Tremor in progress — watch falling debris & marked hazards"
        : isLevel2
        ? "SEVERE AFTERSHOCK — dodge ceiling strikes & blocked paths"
        : "Aftershock in progress — watch falling ceiling zones";

      if (this.quakeSpawnTimer <= 0) {
        this._spawnDebrisStrike();
        this.quakeSpawnTimer = spawnEvery;
      }

      if (this.quakeActiveTimer <= 0) {
        this.quakeCooldown = cfg.quakeInterval * intenseMul;
        this.elQuakeBanner.hidden = true;
        this.elQuakeBanner.className = "quake-banner";
      }
      return;
    }

    if (this.quakeWarningTimer > 0) {
      this.quakeWarningTimer -= dt;
      this.quakeWarnBeepTimer -= dt;
      this.shakeTime = Math.max(this.shakeTime, 0.12);
      this.shakeMagnitude = Math.max(this.shakeMagnitude, isTraining ? 0.95 : isLevel2 ? 2.4 : 1.5);
      this.elQuakeBanner.hidden = false;
      this.elQuakeBanner.className = "quake-banner is-warn";
      this.elQuakeBannerText.textContent = isTraining
        ? `Tremor warning · ${this.quakeWarningTimer.toFixed(1)}s — step clear of warnings`
        : isLevel2
        ? `EARTHQUAKE WARNING · ${this.quakeWarningTimer.toFixed(1)}s — brace & clear narrow paths`
        : `Aftershock warning · ${this.quakeWarningTimer.toFixed(1)}s`;
      if (isLevel2 && this.quakeWarnBeepTimer <= 0) {
        this.sound.playAlertBeep(false);
        this.quakeWarnBeepTimer = 0.72;
      }
      if (this.quakeWarningTimer <= 0) {
        this.quakeActiveTimer = activeDur;
        this.quakeSpawnTimer = 0.15;
        this.sound.playQuakeRumble(Math.min(3.5, activeDur));
        // Gently jostle one idle unstable furniture piece during a tremor
        const nextUnstable = this.unstableProps.find((up) => up.state === "idle");
        if (nextUnstable) {
          this._startUnstableWarning(nextUnstable);
        }
        // Trigger temporary blocked pathways during Level 2 aftershocks
        if (this.activeLayout.tempBarricadePoints && this.activeLayout.tempBarricadePoints.length > 0) {
          this._triggerTempBarricades(cfg.tempBarricadesPerQuake || 1);
        }
      }
      return;
    }

    // Show structural shift warning inside shared bottom banner when no tremor is overriding it
    if (this.stageShiftWarning && this.dynamicGates.length > 0) {
      this.elQuakeBanner.hidden = false;
      this.elQuakeBanner.className = "quake-banner is-shift";
      this.elQuakeBannerText.textContent = `Pathways shifting · ${this.stageShiftTimer.toFixed(1)}s — clear amber gates`;
    } else if (this.tempBarricades.some((tb) => tb.state === "warning")) {
      const soonest = this.tempBarricades
        .filter((tb) => tb.state === "warning")
        .reduce((a, b) => (a.warnTimer < b.warnTimer ? a : b));
      this.elQuakeBanner.hidden = false;
      this.elQuakeBanner.className = "quake-banner is-warn";
      this.elQuakeBannerText.textContent = `Pathway blocking · ${Math.max(0, soonest.warnTimer).toFixed(1)}s — reroute clear`;
    } else {
      this.elQuakeBanner.hidden = true;
      this.elQuakeBanner.className = "quake-banner";
    }

    this.quakeCooldown -= dt;
    if (this.quakeCooldown <= 0) {
      this.quakeWarningTimer = warnDur;
      this.quakeWarnBeepTimer = 0.15;
      this.shakeTime = Math.max(this.shakeTime, 0.12);
      this.shakeMagnitude = Math.max(this.shakeMagnitude, isTraining ? 0.95 : isLevel2 ? 2.4 : 1.5);
      this.elQuakeBanner.hidden = false;
      this.elQuakeBanner.className = "quake-banner is-warn";
      this.elQuakeBannerText.textContent = isTraining
        ? `Tremor warning · ${this.quakeWarningTimer.toFixed(1)}s — step clear of warnings`
        : isLevel2
        ? `EARTHQUAKE WARNING · ${this.quakeWarningTimer.toFixed(1)}s — brace & clear narrow paths`
        : `Aftershock warning · ${this.quakeWarningTimer.toFixed(1)}s`;
      this.sound.playQuakeWarning();
      if (!isTraining) {
        this.sound.playWarningAlarm(isLevel2);
      }
    }
  }

  _triggerTempBarricades(count = 1) {
    const pts = this.activeLayout.tempBarricadePoints || [];
    if (!pts.length) return;
    const candidates = pts.filter((pt) => {
      if (this.tempBarricades.some((tb) => tb.id === pt.id)) return false;
      if (pt.requireOpenGateId) {
        const g = this.dynamicGates.find((gate) => gate.id === pt.requireOpenGateId);
        if (g && g.state === "sealed") return false;
      }
      return true;
    });
    if (!candidates.length) return;
    // Shuffle candidates for varied route pressure across aftershocks
    for (let i = candidates.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [candidates[i], candidates[j]] = [candidates[j], candidates[i]];
    }
    const chosen = candidates.slice(0, count);
    for (const pt of chosen) {
      this.tempBarricades.push({
        ...pt,
        state: "warning",
        warnDur: 2.2,
        warnTimer: 2.2,
        activeDur: 8.5,
        activeTimer: 8.5,
      });
    }
    this.sound.playCreakWarning();
  }

  _updateTempBarricades(dt) {
    const p = this.player;
    for (let i = this.tempBarricades.length - 1; i >= 0; i--) {
      const tb = this.tempBarricades[i];
      if (tb.state === "warning") {
        tb.warnTimer -= dt;
        if (Math.random() < 0.08) {
          this._spawnDust(tb.x + tb.w / 2, tb.y + tb.h / 2, 1, "#f59e0b", 26);
        }
        if (tb.warnTimer <= 0) {
          tb.state = "active";
          this.sound.playThud();
          this._triggerShake(0.24, 4.4);
          this._spawnDust(tb.x + tb.w / 2, tb.y + tb.h / 2, 14, "#94a3b8", 96);
          if (this._circleHitsRect(p.x, p.y, p.radius, tb)) {
            if (tb.horiz) {
              const midY = tb.y + tb.h / 2;
              p.y = p.y <= midY ? tb.y - p.radius - 2 : tb.y + tb.h + p.radius + 2;
            } else {
              const midX = tb.x + tb.w / 2;
              p.x = p.x <= midX ? tb.x - p.radius - 2 : tb.x + tb.w + p.radius + 2;
            }
            this._damagePlayer(10, tb.x + tb.w / 2, tb.y + tb.h / 2, "Blocked pathway");
          }
          this._showMessage(
            "Pathway temporarily blocked — take an alternate route!",
            "danger",
            2.6
          );
        }
      } else if (tb.state === "active") {
        tb.activeTimer -= dt;
        if (tb.activeTimer <= 0) {
          this._spawnDust(tb.x + tb.w / 2, tb.y + tb.h / 2, 10, "#cbd5e1", 62);
          this.tempBarricades.splice(i, 1);
        }
      }
    }
  }

  _updateStageGeometry(dt) {
    const p = this.player;

    // 1. Shifting floor platforms gliding across broken floor pits
    for (const sp of this.shiftingPlatforms) {
      sp.dx = 0;
      if (sp.pauseTimer > 0) {
        sp.pauseTimer -= dt;
        sp.moving = false;
        sp.warning = sp.pauseTimer <= sp.warnDur;
        continue;
      }
      sp.moving = true;
      sp.warning = false;
      const prevX = sp.x;
      sp.x += sp.dir * sp.speed * dt;
      if (sp.x >= sp.maxX) {
        sp.x = sp.maxX;
        sp.dir = -1;
        sp.pauseTimer = sp.pauseDur;
        sp.moving = false;
      } else if (sp.x <= sp.minX) {
        sp.x = sp.minX;
        sp.dir = 1;
        sp.pauseTimer = sp.pauseDur;
        sp.moving = false;
      }
      sp.dx = sp.x - prevX;

      // Carry the player smoothly across the pit when standing on the platform
      if (
        sp.dx !== 0 &&
        p.x >= prevX &&
        p.x <= prevX + sp.w &&
        p.y >= sp.y &&
        p.y <= sp.y + sp.h
      ) {
        p.x += sp.dx;
      }
    }

    // 2. Moving heavy debris slabs sliding along worn floor tracks
    for (const md of this.movingDebris) {
      md.dx = 0;
      md.dy = 0;
      if (md.pauseTimer > 0) {
        md.pauseTimer -= dt;
        md.moving = false;
        md.warning = md.pauseTimer <= md.warnDur;
        continue;
      }
      md.moving = true;
      md.warning = false;
      if (md.axis === "y") {
        const prevY = md.y;
        md.y += md.dir * md.speed * dt;
        if (md.y >= md.maxPos) {
          md.y = md.maxPos;
          md.dir = -1;
          md.pauseTimer = md.pauseDur;
        } else if (md.y <= md.minPos) {
          md.y = md.minPos;
          md.dir = 1;
          md.pauseTimer = md.pauseDur;
        }
        md.dy = md.y - prevY;
      } else {
        const prevX = md.x;
        md.x += md.dir * md.speed * dt;
        if (md.x >= md.maxPos) {
          md.x = md.maxPos;
          md.dir = -1;
          md.pauseTimer = md.pauseDur;
        } else if (md.x <= md.minPos) {
          md.x = md.minPos;
          md.dir = 1;
          md.pauseTimer = md.pauseDur;
        }
        md.dx = md.x - prevX;
      }

      if (Math.random() < 0.08) {
        this._spawnDust(md.x + md.w / 2, md.y + md.h / 2, 1, "#94a3b8", 24);
      }

      // Firmly bump player aside if moving slab sweeps into them
      if (this._circleHitsRect(p.x, p.y, p.radius, md)) {
        this._pushCircleFromRect(p, md);
        this._damagePlayer(8, md.x + md.w / 2, md.y + md.h / 2, "Moving debris");
      }
    }

    // 3. Timed alternating structural gates / changing pathways
    if (this.dynamicGates.length > 0 && this.activeLayout.stageShiftPeriod) {
      const period = this.activeLayout.stageShiftPeriod * (this.difficulty === "intense" ? 0.85 : 1);
      const warnWindow = this.activeLayout.stageShiftWarn || 2.4;
      const prevWarn = this.stageShiftWarning;
      this.stageShiftTimer -= dt;

      if (this.stageShiftTimer <= warnWindow && this.stageShiftTimer > 0) {
        this.stageShiftWarning = true;
        if (!prevWarn) {
          this.sound.playCreakWarning();
        }
        const warnProg = clamp(1 - this.stageShiftTimer / warnWindow, 0, 1);
        for (const gate of this.dynamicGates) {
          const nextPhase = 1 - this.stagePhase;
          if (gate.closedInPhase === nextPhase) {
            gate.state = "warning";
            gate.warnProgress = warnProg;
          }
        }
      } else if (this.stageShiftTimer <= 0) {
        this.stagePhase = 1 - this.stagePhase;
        this.stageShiftTimer = period;
        this.stageShiftWarning = false;
        this.sound.playThud();
        this._triggerShake(0.22, 3.2);
        this._showMessage(
          "Pathways shifted — reroute around sealed breaches!",
          "signal",
          2.6
        );

        for (const gate of this.dynamicGates) {
          const shouldSeal = gate.closedInPhase === this.stagePhase;
          gate.state = shouldSeal ? "sealed" : "open";
          gate.warnProgress = 0;
          if (shouldSeal) {
            this._spawnDust(gate.x + gate.w / 2, gate.y + gate.h / 2, 12, "#94a3b8", 92);
            // Safely eject player perpendicular to wall if standing inside closing doorway
            if (this._circleHitsRect(p.x, p.y, p.radius, gate)) {
              if (gate.horiz) {
                const midY = gate.y + gate.h / 2;
                p.y = p.y <= midY ? gate.y - p.radius - 2 : gate.y + gate.h + p.radius + 2;
              } else {
                const midX = gate.x + gate.w / 2;
                p.x = p.x <= midX ? gate.x - p.radius - 2 : gate.x + gate.w + p.radius + 2;
              }
              this._damagePlayer(8, gate.x + gate.w / 2, gate.y + gate.h / 2, "Closing gate");
            }
          }
        }
      } else {
        this.stageShiftWarning = false;
      }
    }
  }

  _spawnDebrisStrike() {
    const cfg = SECTOR_CONFIGS[this.sectorIndex];
    const isTraining = this.activeLayout.isTraining;
    // Drop near player (fair dodge distance), avoiding rescue zones, doorways, and survivors
    const minRad = isTraining ? 64 : 40;
    const maxRad = isTraining ? 156 : 185;
    let tx = this.player.x;
    let ty = this.player.y;
    let found = false;

    for (let attempt = 0; attempt < 12; attempt++) {
      const ang = Math.random() * Math.PI * 2;
      const rad = minRad + Math.random() * (maxRad - minRad);
      const cx = clamp(this.player.x + Math.cos(ang) * rad, 114, 1166);
      const cy = clamp(this.player.y + Math.sin(ang) * rad, 130, 628);

      if (this._inAnyRescueZone(cx, cy)) continue;
      if (this._pointHitsStaticObstacle(cx, cy, 24)) continue;
      if (this.survivors.some((s) => !s.saved && dist(cx, cy, s.x, s.y) < 52)) continue;

      tx = cx;
      ty = cy;
      found = true;
      break;
    }

    if (!found) {
      const fallbackY = this.player.y > 380 ? 340 : 480;
      tx = clamp(this.player.x + (this.player.x < 640 ? 90 : -90), 120, 1160);
      ty = fallbackY;
      if (this._inAnyRescueZone(tx, ty)) return;
    }

    const windup = cfg.debrisWindup || 1.7;
    const baseRadius = cfg.debrisRadius || 48;
    this.debrisStrikes.push({
      x: tx,
      y: ty,
      radius: baseRadius + (this.difficulty === "intense" ? 6 : 0),
      timer: windup,
      duration: windup,
      damage: cfg.debrisDamage || 20,
      small: isTraining,
    });
  }

  _updateDebrisStrikes(dt) {
    for (let i = this.debrisStrikes.length - 1; i >= 0; i--) {
      const strike = this.debrisStrikes[i];
      strike.timer -= dt;
      if (strike.timer <= 0) {
        this._detonateDebrisStrike(strike);
        this.debrisStrikes.splice(i, 1);
      }
    }
  }

  _detonateDebrisStrike(strike) {
    const cfg = SECTOR_CONFIGS[this.sectorIndex];
    if (strike.small) {
      this.sound.playThud();
      this._triggerShake(0.2, 4.6);
      this.flashAlpha = 0.08;
    } else {
      this.sound.playImpact();
      this._triggerShake(0.34, cfg.debrisImpactShake || 8.5);
      this.hitstopTimer = 0.04;
      this.flashAlpha = 0.16;
    }

    this.craters.push({ x: strike.x, y: strike.y, radius: strike.radius * 0.48, alpha: 0.6 });
    if (this.craters.length > 14) this.craters.shift();
    this._spawnDust(strike.x, strike.y, strike.small ? 12 : 18, "#94a3b8", strike.small ? 120 : 160);
    this._spawnDust(strike.x, strike.y, strike.small ? 4 : 7, "#ef4444", strike.small ? 85 : 105);
    this._spawnDustCloud(
      strike.x,
      strike.y,
      strike.small ? 44 : 68,
      strike.small ? "rgba(148, 163, 184, 0.34)" : "rgba(148, 163, 184, 0.45)"
    );

    const d = dist(this.player.x, this.player.y, strike.x, strike.y);
    if (d < strike.radius + this.player.radius * 0.4) {
      this._damagePlayer(strike.damage || 20, strike.x, strike.y, "Falling debris");
    }

    // Spawn small solid clearable fallen debris obstacle on Level 1 (capped so paths stay open)
    if (cfg.debrisDropsRubble) {
      const activeQuakeRubble = this.rubble.filter((r) => r.fromQuake).length;
      const cap = cfg.maxQuakeRubble || 4;
      const clearOfPlayer = dist(this.player.x, this.player.y, strike.x, strike.y) > 40;
      const clearOfSurvivors = this.survivors.every(
        (s) => s.saved || dist(s.x, s.y, strike.x, strike.y) > 46
      );
      const clearOfRubble = this.rubble.every((r) => dist(r.x, r.y, strike.x, strike.y) > 48);
      const clearOfCracks = this.floorCracks.every((fc) => !this._circleHitsRect(strike.x, strike.y, 20, fc));
      const clearOfUnstable = this.unstableProps.every(
        (up) => !this._circleHitsRect(strike.x, strike.y, 22, this._getUnstablePropRect(up))
      );

      if (
        activeQuakeRubble < cap &&
        !this._inAnyRescueZone(strike.x, strike.y) &&
        !this._pointHitsStaticObstacle(strike.x, strike.y, 24) &&
        clearOfPlayer &&
        clearOfSurvivors &&
        clearOfRubble &&
        clearOfCracks &&
        clearOfUnstable
      ) {
        this.rubble.push({
          id: 1200 + Math.floor(Math.random() * 9000),
          x: strike.x,
          y: strike.y,
          radius: 16,
          hp: 36,
          maxHp: 36,
          seed: Math.floor(Math.random() * 1000),
          hitFlash: 0,
          hasSurvivor: false,
          fromQuake: true,
        });
      }
    }
  }

  _circleHitsRect(cx, cy, r, rect) {
    const closestX = clamp(cx, rect.x, rect.x + rect.w);
    const closestY = clamp(cy, rect.y, rect.y + rect.h);
    const dx = cx - closestX;
    const dy = cy - closestY;
    return dx * dx + dy * dy < r * r;
  }

  _pointHitsStaticObstacle(x, y, pad) {
    for (const w of this.activeLayout.walls) {
      if (this._circleHitsRect(x, y, pad, w)) return true;
    }
    for (const f of this.activeLayout.furniture) {
      if (this._circleHitsRect(x, y, pad, f)) return true;
    }
    for (const bf of this.brokenFloors) {
      if (this._circleHitsRect(x, y, pad, bf)) return true;
    }
    for (const md of this.movingDebris) {
      if (this._circleHitsRect(x, y, pad, md)) return true;
    }
    for (const gate of this.dynamicGates) {
      if (this._circleHitsRect(x, y, pad, gate)) return true;
    }
    for (const tb of this.tempBarricades) {
      if (this._circleHitsRect(x, y, pad, tb)) return true;
    }
    return false;
  }

  _getUnstablePropRect(up) {
    if (up.state === "tipped") {
      return { x: up.tipX, y: up.tipY, w: up.tipW, h: up.tipH };
    }
    return { x: up.baseX, y: up.baseY, w: up.baseW, h: up.baseH };
  }

  _startUnstableWarning(up) {
    if (up.state !== "idle") return;
    up.state = "warning";
    up.warnTimer = up.warnDur;
    this.sound.playCreakWarning();
  }

  _updateFloorCracks(dt) {
    const p = this.player;
    for (const fc of this.floorCracks) {
      const prevState = fc.state;
      fc.timer = (fc.timer + dt) % fc.cycle;
      const warnStart = fc.cycle - fc.openDur - fc.warnDur;
      const openStart = fc.cycle - fc.openDur;

      if (fc.timer >= openStart) {
        fc.state = "open";
        fc.warnProgress = 1;
        if (prevState !== "open") {
          this.sound.playThud();
          this._triggerShake(0.16, 2.5);
          this._spawnDust(fc.x + fc.w / 2, fc.y + fc.h / 2, 10, "#94a3b8", 85);

          // Safely push player to closest free edge if standing over seam when it opens
          if (this._circleHitsRect(p.x, p.y, p.radius, fc)) {
            const centerY = fc.y + fc.h / 2;
            p.y = p.y <= centerY ? fc.y - p.radius - 2 : fc.y + fc.h + p.radius + 2;
            this._damagePlayer(8, fc.x + fc.w / 2, centerY, "Floor crack");
          }
        }
      } else if (fc.timer >= warnStart) {
        fc.state = "warning";
        fc.warnProgress = clamp((fc.timer - warnStart) / fc.warnDur, 0, 1);
        if (prevState !== "warning") {
          this.sound.playCrackWarning();
        }
      } else {
        fc.state = "idle";
        fc.warnProgress = 0;
      }
    }
  }

  _updateUnstableProps(dt) {
    const p = this.player;
    for (const up of this.unstableProps) {
      if (up.state === "idle") {
        up.timer -= dt;
        if (up.timer <= 0) {
          this._startUnstableWarning(up);
        }
      } else if (up.state === "warning") {
        up.wobblePhase += dt * 36;
        up.warnTimer -= dt;
        if (Math.random() < 0.14) {
          this._spawnDust(up.baseX + up.baseW / 2, up.baseY + up.baseH / 2, 1, "#cbd5e1", 32);
        }
        if (up.warnTimer <= 0) {
          up.state = "tipped";
          up.tipAnim = 1;
          this.sound.playThud();
          this._triggerShake(0.24, 3.6);
          const tipRect = this._getUnstablePropRect(up);
          this._spawnDust(tipRect.x + tipRect.w / 2, tipRect.y + tipRect.h / 2, 14, "#94a3b8", 95);

          // Safely push player clear if caught in tip zone
          if (this._circleHitsRect(p.x, p.y, p.radius, tipRect)) {
            if (up.dir === "right") {
              p.x = tipRect.x + tipRect.w + p.radius + 2;
            } else {
              p.x = tipRect.x - p.radius - 2;
            }
            this._damagePlayer(8, tipRect.x + tipRect.w / 2, tipRect.y + tipRect.h / 2, "Falling rack");
          }
        }
      } else if (up.state === "tipped" && up.tipAnim > 0) {
        up.tipAnim = Math.max(0, up.tipAnim - dt * 5);
      }
    }
  }

  _updateVents(dt) {
    for (const v of this.vents) {
      v.timer = (v.timer + dt) % v.cycle;
      const warnStart = v.cycle - 2.6;
      const activeStart = v.cycle - 1.1;

      if (v.timer >= activeStart) {
        v.state = "active";
        if (Math.random() < 0.42) {
          this._spawnDust(v.x, v.y, 1, "#f59e0b", 82);
        }
        if (dist(this.player.x, this.player.y, v.x, v.y) < v.radius + this.player.radius * 0.35) {
          this._damagePlayer(14, v.x, v.y, "Steam vent");
        }
      } else if (v.timer >= warnStart) {
        v.state = "warning";
      } else {
        v.state = "idle";
      }
    }
  }

  _damagePlayer(amount, sourceX, sourceY, cause = "Structural hazard") {
    const p = this.player;
    if (p.invulnTimer > 0) return;

    p.hp = Math.max(0, p.hp - amount);
    p.invulnTimer = 0.75;
    p.hitFlash = 1;
    p.squash = 0.84;
    this.flashAlpha = Math.max(this.flashAlpha, 0.16);
    this.damageVignette = Math.min(0.9, 0.52 + amount * 0.018);
    this.hpHitTimer = 0.28;
    this.lastDamageCause = cause;
    if (amount >= 14) {
      this.hitstopTimer = Math.max(this.hitstopTimer, 0.032);
    }
    this.sound.playDamage();
    this._triggerShake(0.26, Math.max(7, amount * 0.45));
    this._spawnDust(p.x, p.y, 10, "#ef4444", 110);

    const dx = p.x - sourceX;
    const dy = p.y - sourceY;
    const len = Math.max(1, Math.hypot(dx, dy));
    p.vx += (dx / len) * 240;
    p.vy += (dy / len) * 240;
    this._addFloatText(p.x, p.y - 22, `-${amount} HP`, "#ef4444");

    // Escalating non-spammy warning messages for impacts & low suit integrity
    if (p.hp <= 0) {
      this._showMessage(`CRITICAL: ${cause} incapacitated responder!`, "danger", 2.5);
    } else if (p.hp <= 25 && !this.critHpWarned) {
      this.critHpWarned = true;
      this.lowHpWarned = true;
      this.sound.playAlertBeep(true);
      this._showMessage(
        `CRITICAL SUIT HP (${Math.round(p.hp)}%) — ${cause}! Find a medkit immediately!`,
        "danger",
        3.4
      );
    } else if (p.hp <= 50 && !this.lowHpWarned) {
      this.lowHpWarned = true;
      this.sound.playAlertBeep(false);
      this._showMessage(
        `Warning: Suit HP below 50% — watch ${cause.toLowerCase()} & grab a medkit!`,
        "danger",
        3.0
      );
    } else {
      this._showMessage(`Danger: Hit by ${cause.toLowerCase()} (-${amount} HP)`, "danger", 2.0);
    }
  }

  _updateSurvivors(dt) {
    const p = this.player;
    const quakeMult = this.quakeActiveTimer > 0 ? 1.85 : 1;

    // Track closest hidden survivor for acoustic detection indicator & radar ping
    let closestHidden = null;
    let closestDist = Infinity;

    for (const s of this.survivors) {
      s.pulsePhase += dt * 3.2;

      if (s.state === "waiting") {
        // Hidden survivors drain slightly slower until uncovered; Level 1 training prevents timeout losses
        const trapMult = s.trapped ? 1.12 : 0.78;
        const hiddenMult = s.located ? 1.0 : 0.72;
        const minStab = this.activeLayout.isTraining ? 15 : 0;
        s.stability = Math.max(
          minStab,
          s.stability - s.drainRate * trapMult * hiddenMult * quakeMult * dt
        );

        if (s.stability <= 0) {
          s.state = "lost";
          this.totalLosses += 1;
          this._addFloatText(s.x, s.y - 16, "LOST", "#ef4444");
          continue;
        }

        if (s.pickupCooldown > 0) s.pickupCooldown = Math.max(0, s.pickupCooldown - dt);

        if (!s.located) {
          const d = dist(p.x, p.y, s.x, s.y);
          if (d < closestDist) {
            closestDist = d;
            closestHidden = s;
          }
        } else if (
          !s.trapped &&
          !(s.pickupCooldown > 0) &&
          p.carrying.length < MAX_CARRY &&
          dist(p.x, p.y, s.x, s.y) < p.radius + s.radius + 14
        ) {
          s.state = "carried";
          p.carrying.push(s.id);
          p.squash = 1.12;
          this.sound.playPickup();
          this._spawnDust(s.x, s.y, 10, "#10b981", 72);
          this._addFloatText(s.x, s.y - 18, "ESCORTING", "#10b981");
          if (this.sectorLocated < SECTOR_CONFIGS[this.sectorIndex].survivorsTotal) {
            this._showMessage(
              this.activeLayout.isTraining
                ? "Escorting survivor — head to the Safe Exit Zone"
                : "Escorting survivor — head to Exit Zone or Triage Bay",
              "success",
              2.2
            );
          }
        }
      } else if (s.state === "carried") {
        const zone = this._getMatchingRescueZone(p.x, p.y);
        if (zone) {
          const cfg = SECTOR_CONFIGS[this.sectorIndex];
          const total = cfg.survivorsTotal;
          s.state = "rescued";
          p.carrying = p.carrying.filter((id) => id !== s.id);
          this.sectorSaved += 1;
          this.totalSaved += 1;
          const bonus = Math.round(250 + s.stability * 2);
          this.sectorRescuePts += bonus;
          this.score += bonus;
          p.hp = Math.min(p.maxHp, p.hp + 8);
          this.sound.playExtract();
          this._spawnDust(zone.cx, zone.cy, 16, "#10b981", 115);
          this._spawnRescueEffect(zone.cx, zone.cy, "save");
          this._addFloatText(zone.cx, zone.cy - 22, `SAVED +${bonus}`, "#10b981");

          const savedLeft = total - this.sectorSaved;
          const unlocatedLeft = total - this.sectorLocated;
          if (savedLeft === 0 && unlocatedLeft === 0) {
            this._showMessage(
              this.sectorIndex === 0
                ? "Level 1 Complete — All 3 survivors located & evacuated!"
                : `${cfg.name} Complete — All ${total} survivors evacuated!`,
              "success",
              3.5
            );
          } else if (unlocatedLeft > 0) {
            this._showMessage(
              `${s.callsign} saved (${this.sectorSaved}/${total}) — ${unlocatedLeft} signal${unlocatedLeft > 1 ? "s" : ""} still unlocated!`,
              "success",
              3.0
            );
          } else {
            this._showMessage(
              `${s.callsign} saved (${this.sectorSaved}/${total}) — ${savedLeft} left to escort!`,
              "success",
              2.6
            );
          }
        }
      }
    }

    // Update acoustic detector strength tier & periodic sonar chirp
    this.detectTarget = closestHidden;
    this.detectDist = closestDist;
    if (closestHidden && closestDist < 260) {
      if (closestDist < 84) {
        this.detectStrength = 3;
      } else if (closestDist < 155) {
        this.detectStrength = 2;
      } else {
        this.detectStrength = 1;
      }
      this.detectPingTimer -= dt;
      if (this.detectPingTimer <= 0) {
        this.sound.playPing(this.detectStrength);
        this.detectPingTimer =
          this.detectStrength === 3 ? 0.55 : this.detectStrength === 2 ? 0.95 : 1.45;
      }
    } else {
      this.detectStrength = 0;
      this.detectPingTimer = 0.25;
    }
  }

  _updateMedkits(dt) {
    this.medkitSpawnTimer -= dt;
    if (this.medkitSpawnTimer <= 0 && this.medkits.length < 2) {
      this.medkitSpawnTimer = 22;
      const mPts = this.activeLayout.medkitPoints || MEDKIT_POINTS;
      const pt = mPts[Math.floor(Math.random() * mPts.length)];
      this.medkits.push({ x: pt.x, y: pt.y, radius: 13, pulse: 0 });
    }

    for (let i = this.medkits.length - 1; i >= 0; i--) {
      const m = this.medkits[i];
      m.pulse += dt * 4;
      if (dist(this.player.x, this.player.y, m.x, m.y) < this.player.radius + m.radius + 8) {
        this.player.hp = Math.min(this.player.maxHp, this.player.hp + 30);
        this.player.stamina = this.player.maxStamina;
        if (this.player.hp > 55) this.lowHpWarned = false;
        if (this.player.hp > 30) this.critHpWarned = false;
        this.sound.playMedkit();
        this._spawnDust(m.x, m.y, 12, "#10b981", 80);
        this._addFloatText(m.x, m.y - 16, "+30 HP", "#10b981");
        this._showMessage("Medkit applied (+30 HP) — suit integrity restored", "success", 2.0);
        this.medkits.splice(i, 1);
      }
    }
  }

  _spawnDust(x, y, count, color, speed) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = speed * (0.28 + Math.random() * 0.72);
      this.particles.push({
        x,
        y,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp,
        size: 2.2 + Math.random() * 3.8,
        life: 0.35 + Math.random() * 0.42,
        maxLife: 0.77,
        color,
      });
    }
    if (this.particles.length > 200) {
      this.particles.splice(0, this.particles.length - 200);
    }
  }

  _addFloatText(x, y, text, color) {
    this.floatTexts.push({ x, y, text, color, life: 1.0, maxLife: 1.0 });
  }

  _spawnDustCloud(x, y, maxRadius = 52, color = "rgba(148, 163, 184, 0.36)") {
    const scale = this.prefersReducedMotion ? 0.55 : 1;
    const count = this.prefersReducedMotion ? 2 : 4;
    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2;
      const distOff = Math.random() * 14 * scale;
      this.dustClouds.push({
        x: x + Math.cos(ang) * distOff,
        y: y + Math.sin(ang) * distOff,
        radius: 8,
        maxRadius: (maxRadius * (0.68 + Math.random() * 0.42)) * scale,
        life: 0.72 + Math.random() * 0.38,
        maxLife: 1.1,
        color,
      });
    }
    if (this.dustClouds.length > 48) {
      this.dustClouds.splice(0, this.dustClouds.length - 48);
    }
  }

  _updateDustClouds(dt) {
    for (let i = this.dustClouds.length - 1; i >= 0; i--) {
      const c = this.dustClouds[i];
      c.life -= dt;
      const prog = clamp(1 - c.life / c.maxLife, 0, 1);
      c.radius = 8 + (c.maxRadius - 8) * Math.sqrt(prog);
      if (c.life <= 0) this.dustClouds.splice(i, 1);
    }
  }

  _spawnRescueEffect(x, y, kind = "locate") {
    const color = kind === "save" ? "#10b981" : kind === "free" ? "#fbbf24" : "#f59e0b";
    const rings = kind === "save" ? 3 : kind === "free" ? 2 : 2;
    const baseMaxR = kind === "save" ? 68 : kind === "free" ? 50 : 42;
    for (let i = 0; i < rings; i++) {
      this.rescueEffects.push({
        x,
        y,
        kind,
        color,
        delay: i * 0.12,
        life: 0.65,
        maxLife: 0.65,
        radius: 10,
        maxRadius: baseMaxR + i * 16,
      });
    }
  }

  _updateRescueEffects(dt) {
    for (let i = this.rescueEffects.length - 1; i >= 0; i--) {
      const ef = this.rescueEffects[i];
      let stepDt = dt;
      if (ef.delay > 0) {
        if (stepDt <= ef.delay) {
          ef.delay -= stepDt;
          continue;
        }
        stepDt -= ef.delay;
        ef.delay = 0;
      }
      ef.life -= stepDt;
      const prog = clamp(1 - ef.life / ef.maxLife, 0, 1);
      ef.radius = 10 + (ef.maxRadius - 10) * (1 - Math.pow(1 - prog, 2));
      if (ef.life <= 0) this.rescueEffects.splice(i, 1);
    }
  }

  _updateParticles(dt) {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const pt = this.particles[i];
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.vx *= 0.92;
      pt.vy *= 0.92;
      pt.life -= dt;
      if (pt.life <= 0) this.particles.splice(i, 1);
    }
  }

  _updateFloatTexts(dt) {
    for (let i = this.floatTexts.length - 1; i >= 0; i--) {
      const ft = this.floatTexts[i];
      ft.y -= 32 * dt;
      ft.life -= dt;
      if (ft.life <= 0) this.floatTexts.splice(i, 1);
    }
  }

  _triggerShake(duration, magnitude) {
    this.shakeTime = Math.max(this.shakeTime, duration);
    this.shakeMagnitude = Math.max(this.shakeMagnitude, magnitude);
  }

  _computeSectorBonuses() {
    const cfg = SECTOR_CONFIGS[this.sectorIndex];
    const maxTimeBonus = this.activeLayout.isTraining ? 300 : 350;
    let timeBonus = 0;
    if (this.sectorTimeLimit > 0) {
      timeBonus = Math.max(
        0,
        Math.round((this.sectorTimeRemaining / this.sectorTimeLimit) * maxTimeBonus)
      );
    } else {
      const parSeconds = this.activeLayout.isTraining ? 180 : 220;
      timeBonus = Math.max(
        0,
        Math.round(((parSeconds - this.sectorElapsedTime) / parSeconds) * maxTimeBonus)
      );
    }
    const healthBonus = Math.round(Math.max(0, this.player.hp) * 2);
    const totalEarned =
      this.sectorLocatePts + this.sectorRescuePts + this.sectorRubblePts + timeBonus + healthBonus;
    return { cfg, timeBonus, healthBonus, totalEarned };
  }

  _finalizeSectorClear() {
    this.sectorClearPending = false;
    this.sectorClearDelay = 0;
    const { cfg, timeBonus, healthBonus, totalEarned } = this._computeSectorBonuses();
    this.score += timeBonus + healthBonus;
    this._saveBestScore();
    this.sound.playSectorClear();

    if (this.sectorIndex + 1 < TOTAL_SECTORS) {
      const isLevel1 = this.sectorIndex === 0;
      if (this.elSectorKicker) {
        this.elSectorKicker.textContent = isLevel1 ? "Level 1 Complete" : `${cfg.name} Complete`;
      }
      this.elSectorTitle.textContent = isLevel1 ? "Level 1 Victory" : `${cfg.name} Cleared`;
      if (this.elSectorDesc) {
        this.elSectorDesc.textContent = isLevel1
          ? "All three survivors were located and escorted safely to the Exit Zone."
          : this.activeLayout.isLevel2
          ? "All four survivors were located, freed from the unstable wing, and evacuated safely."
          : `All evacuations on ${cfg.name} are finished. Proceed to the next floor.`;
      }
      this.elSectorLocated.textContent = `${this.sectorLocated} / ${cfg.survivorsTotal}`;
      this.elSectorSaved.textContent = `${this.sectorSaved} / ${cfg.survivorsTotal}`;
      if (this.elSectorTime) {
        this.elSectorTime.textContent = formatTime(this.sectorElapsedTime);
      }
      this.elSectorScore.textContent = this.score.toLocaleString();

      if (this.elBdLocate) this.elBdLocate.textContent = `+${this.sectorLocatePts.toLocaleString()}`;
      if (this.elBdRescue) this.elBdRescue.textContent = `+${this.sectorRescuePts.toLocaleString()}`;
      if (this.elBdRubble) this.elBdRubble.textContent = `+${this.sectorRubblePts.toLocaleString()}`;
      if (this.elBdTime) this.elBdTime.textContent = `+${timeBonus.toLocaleString()}`;
      if (this.elBdHealth) this.elBdHealth.textContent = `+${healthBonus.toLocaleString()}`;
      if (this.elBdTotal) this.elBdTotal.textContent = `+${totalEarned.toLocaleString()}`;

      if (this.elBtnNextSector) {
        this.elBtnNextSector.textContent =
          this.sectorIndex === 0 ? "Continue to Level 2" : `Continue to Level ${this.sectorIndex + 2}`;
      }
      if (this.elBtnReplaySector) {
        this.elBtnReplaySector.textContent = isLevel1 ? "Replay Level 1" : "Replay Floor";
      }
      this.setState(GameState.SECTOR_CLEAR);
    } else {
      this.score += 500;
      this._saveBestScore();
      this.elEndKicker.textContent = "Mission Complete";
      this.elEndKicker.className = "modal-kicker kicker-emerald";
      this.elEndTitle.textContent = "Building Evacuated";
      this.elEndDesc.textContent = "All three floors have been searched and evacuated.";
      this.elEndLocated.textContent = String(this.totalLocated);
      this.elEndSaved.textContent = String(this.totalSaved);
      this.elEndLosses.textContent = String(this.totalLosses);
      this.elEndScore.textContent = `${this.score.toLocaleString()} / ${this.bestScore.toLocaleString()}`;
      if (this.elBtnRestartEnd) this.elBtnRestartEnd.hidden = true;
      this.setState(GameState.VICTORY);
    }
  }

  _checkOutcome() {
    if (this.sectorClearPending) return;
    const timedOut = this.sectorTimeLimit > 0 && this.sectorTimeRemaining <= 0;
    if (this.player.hp <= 0 || this.totalLosses >= MAX_LOSSES || timedOut) {
      this._saveBestScore();
      this.sound.playGameOver();
      this.elQuakeBanner.hidden = true;
      this.elQuakeBanner.className = "quake-banner";
      this.elEndKicker.textContent = timedOut ? "Time Expired" : "Mission Failed";
      this.elEndKicker.className = "modal-kicker kicker-crimson";
      this.elEndTitle.textContent = timedOut
        ? "Structural Collapse"
        : this.player.hp <= 0
        ? "Unit Incapacitated"
        : "Casualty Limit Reached";
      this.elEndDesc.textContent = timedOut
        ? "The countdown reached zero before every survivor could be located and evacuated."
        : this.player.hp <= 0
        ? this.lastDamageCause
          ? `Responder incapacitated by ${this.lastDamageCause.toLowerCase()} before evacuation could be completed.`
          : "Responder suit failed under sustained impact. Regroup and redeploy."
        : "Three survivors were lost before evacuation could be completed.";
      this.elEndLocated.textContent = String(this.totalLocated);
      this.elEndSaved.textContent = String(this.totalSaved);
      this.elEndLosses.textContent = String(this.totalLosses);
      this.elEndScore.textContent = `${this.score.toLocaleString()} / ${this.bestScore.toLocaleString()}`;
      if (this.elBtnRestartEnd) this.elBtnRestartEnd.hidden = false;
      this.setState(GameState.GAME_OVER);
      return;
    }

    const cfg = SECTOR_CONFIGS[this.sectorIndex];
    const remaining = this.survivors.some(
      (s) => s.state === "waiting" || s.state === "carried"
    );
    const requireAllLocated = this.activeLayout.isTraining || this.activeLayout.isLevel2;
    const allLocatedForSector = !requireAllLocated || this.sectorLocated >= cfg.survivorsTotal;

    if (!remaining && allLocatedForSector) {
      this.sectorClearPending = true;
      this.sectorClearDelay = 0.78;
      this.elQuakeBanner.hidden = true;
      this.elQuakeBanner.className = "quake-banner";
      this.sound.playExtract();
    }
  }

  _syncHUD() {
    const cfg = SECTOR_CONFIGS[this.sectorIndex];
    this.elHudSector.textContent = `${this.sectorIndex + 1} / ${TOTAL_SECTORS}`;
    if (this.elHudLevelName) {
      this.elHudLevelName.textContent =
        this.sectorIndex === 0
          ? "Training"
          : this.sectorIndex === 1
          ? "Collapsed"
          : "Upper";
    }
    this.elHudLocated.textContent = `${this.sectorLocated} / ${cfg.survivorsTotal}`;
    this.elHudSaved.textContent = `${this.sectorSaved} / ${cfg.survivorsTotal}`;
    if (this.elHudRescuePct) {
      const rescuePct =
        cfg.survivorsTotal > 0
          ? Math.round((this.sectorSaved / cfg.survivorsTotal) * 100)
          : 0;
      this.elHudRescuePct.textContent = `${rescuePct}%`;
    }
    this.elHudCarrying.textContent = `${this.player.carrying.length} / ${MAX_CARRY}`;
    this.elHudLosses.textContent = `${this.totalLosses} / ${MAX_LOSSES}`;

    // Visual segmented rescue progress indicator (dim = hidden, amber = located, emerald = saved, crimson = lost)
    if (this.elHudRescueTrack) {
      const total = cfg.survivorsTotal;
      if (this.elHudRescueTrack.children.length !== total) {
        this.elHudRescueTrack.innerHTML = "";
        for (let i = 0; i < total; i++) {
          const seg = document.createElement("span");
          seg.className = "rescue-seg";
          this.elHudRescueTrack.appendChild(seg);
        }
      }
      const segs = this.elHudRescueTrack.children;
      let savedCount = 0;
      let lostCount = 0;
      let locatedOnlyCount = 0;
      for (const s of this.survivors) {
        if (s.state === "rescued") savedCount += 1;
        else if (s.state === "lost") lostCount += 1;
        else if (s.located) locatedOnlyCount += 1;
      }
      for (let i = 0; i < total; i++) {
        let cls = "rescue-seg";
        if (i < savedCount) cls += " is-saved";
        else if (i < savedCount + locatedOnlyCount) cls += " is-located";
        else if (i >= total - lostCount) cls += " is-lost";
        segs[i].className = cls;
      }
      this.elHudRescueTrack.setAttribute("aria-valuenow", String(savedCount));
      this.elHudRescueTrack.setAttribute("aria-valuemax", String(total));
    }

    // Acoustic survivor detection signal bars & non-hue-only text label
    if (this.elHudSignalBars && this.elHudSignalText) {
      const bars = this.elHudSignalBars.querySelectorAll(".sig-bar");
      const str = this.detectStrength;
      bars.forEach((bar, i) => {
        bar.className = "sig-bar";
        if (i < str) {
          bar.classList.add(str === 3 ? "is-strong" : str === 2 ? "is-med" : "is-weak");
        }
      });
      this.elHudSignalText.textContent =
        str === 3 ? "Strong" : str === 2 ? "Medium" : str === 1 ? "Weak" : "Clear";
      this.elHudSignalText.className =
        str === 3 ? "signal-label is-strong" : str === 2 ? "signal-label is-med" : "signal-label";
    }

    const hpPct = clamp(this.player.hp / this.player.maxHp, 0, 1);
    const hpRounded = Math.round(this.player.hp);
    this.elHudHpFill.style.transform = `scaleX(${hpPct})`;
    this.elHudHpFill.style.backgroundColor =
      hpPct > 0.5 ? "#10b981" : hpPct > 0.25 ? "#f59e0b" : "#ef4444";
    this.elHudHpText.textContent = String(hpRounded);
    if (this.elHudHpTrack) {
      this.elHudHpTrack.setAttribute("aria-valuenow", String(hpRounded));
      this.elHudHpTrack.setAttribute("aria-valuemax", String(this.player.maxHp));
    }
    if (this.elHudHpBox) {
      let hpCls = "hud-stat hud-hp-box";
      if (this.hpHitTimer > 0) {
        hpCls += " is-hit";
      } else if (hpPct <= 0.25) {
        hpCls += " is-crit";
      } else if (hpPct <= 0.5) {
        hpCls += " is-warn";
      }
      this.elHudHpBox.className = hpCls;
    }
    if (this.elHudHpState) {
      if (hpPct <= 0.25) {
        this.elHudHpState.hidden = false;
        this.elHudHpState.textContent = "CRIT";
      } else if (hpPct <= 0.5) {
        this.elHudHpState.hidden = false;
        this.elHudHpState.textContent = "LOW";
      } else {
        this.elHudHpState.hidden = true;
      }
    }

    this.elHudScore.textContent = this.score.toLocaleString();
    if (this.score > this.lastHudScore) {
      this.lastHudScore = this.score;
      this.elHudScore.className = "hud-value hud-score is-bump";
      clearTimeout(this.scoreBumpTimer);
      this.scoreBumpTimer = setTimeout(() => {
        if (this.elHudScore) this.elHudScore.className = "hud-value hud-score";
      }, 280);
    } else if (this.score < this.lastHudScore) {
      this.lastHudScore = this.score;
      this.elHudScore.className = "hud-value hud-score";
    }

    if (this.sectorTimeLimit > 0) {
      if (this.elHudTimerLabel) this.elHudTimerLabel.textContent = "Time Left";
      this.elHudTimer.textContent = formatTime(this.sectorTimeRemaining);
      if (this.sectorTimeRemaining <= 20) {
        this.elHudTimer.className = "hud-value hud-timer-val is-crit";
        if (this.elHudTimerBox) this.elHudTimerBox.className = "hud-stat hud-timer-box is-crit";
      } else if (this.sectorTimeRemaining <= 45) {
        this.elHudTimer.className = "hud-value hud-timer-val is-warn";
        if (this.elHudTimerBox) this.elHudTimerBox.className = "hud-stat hud-timer-box is-warn";
      } else {
        this.elHudTimer.className = "hud-value hud-timer-val";
        if (this.elHudTimerBox) this.elHudTimerBox.className = "hud-stat hud-timer-box";
      }
    } else {
      if (this.elHudTimerLabel) this.elHudTimerLabel.textContent = "Time";
      this.elHudTimer.textContent = formatTime(this.elapsedTime);
      this.elHudTimer.className = "hud-value hud-timer-val";
      if (this.elHudTimerBox) this.elHudTimerBox.className = "hud-stat hud-timer-box";
    }

    this._syncSurvivorTracker();
  }

  _buildSurvivorTracker() {
    this.survivorChipEls = [];
    if (!this.elSurvivorTracker) return;
    if (!this.activeLayout.isLevel2) {
      this.elSurvivorTracker.hidden = true;
      this.elSurvivorTracker.innerHTML = "";
      return;
    }
    this.elSurvivorTracker.hidden = false;
    this.elSurvivorTracker.innerHTML = "";
    for (const s of this.survivors) {
      const chip = document.createElement("div");
      chip.className = "surv-chip";

      const top = document.createElement("div");
      top.className = "surv-chip-top";
      const idEl = document.createElement("span");
      idEl.className = "surv-id";
      idEl.textContent = s.callsign || `S${s.id}`;
      const roomEl = document.createElement("span");
      roomEl.className = "surv-room";
      roomEl.textContent = s.shortRoom || "";
      top.appendChild(idEl);
      top.appendChild(roomEl);

      const mid = document.createElement("div");
      mid.className = "surv-chip-mid";
      const statusEl = document.createElement("span");
      statusEl.className = "surv-status";
      statusEl.textContent = "HIDDEN";
      const pctEl = document.createElement("span");
      pctEl.className = "surv-pct";
      pctEl.textContent = "--";
      mid.appendChild(statusEl);
      mid.appendChild(pctEl);

      const barTrack = document.createElement("div");
      barTrack.className = "surv-bar-track";
      const barFill = document.createElement("div");
      barFill.className = "surv-bar-fill";
      barTrack.appendChild(barFill);

      chip.appendChild(top);
      chip.appendChild(mid);
      chip.appendChild(barTrack);
      this.elSurvivorTracker.appendChild(chip);

      this.survivorChipEls.push({
        id: s.id,
        chip,
        statusEl,
        pctEl,
        barFill,
      });
    }
  }

  _syncSurvivorTracker() {
    if (!this.elSurvivorTracker) return;
    if (!this.activeLayout.isLevel2 || this.survivorChipEls.length === 0) {
      this.elSurvivorTracker.hidden = true;
      return;
    }
    this.elSurvivorTracker.hidden = false;

    for (const ref of this.survivorChipEls) {
      const s = this.survivors.find((item) => item.id === ref.id);
      if (!s) continue;
      const pct = clamp(s.stability / 100, 0, 1);
      const pctNum = Math.round(clamp(s.stability, 0, 100));
      const isPinged =
        !s.located &&
        s.state === "waiting" &&
        this.detectTarget &&
        this.detectTarget.id === s.id &&
        this.detectStrength >= 1;

      let cls = "surv-chip";
      let label = "HIDDEN";
      let pctText = "--";
      let barColor = "#64748b";
      let barScale = 0;

      if (s.state === "rescued") {
        cls += " is-saved";
        label = "SAVED";
        pctText = "OK";
        barColor = "#10b981";
        barScale = 1;
      } else if (s.state === "lost") {
        cls += " is-lost";
        label = "LOST";
        pctText = "X";
        barColor = "#ef4444";
        barScale = 1;
      } else if (s.state === "carried") {
        cls += " is-escort";
        label = "ESCORT";
        pctText = `${pctNum}%`;
        barColor = pct > 0.55 ? "#10b981" : pct > 0.28 ? "#f59e0b" : "#ef4444";
        barScale = pct;
      } else if (s.located && s.trapped) {
        cls += " is-trapped";
        label = "TRAPPED";
        pctText = `${pctNum}%`;
        barColor = pct > 0.55 ? "#10b981" : pct > 0.28 ? "#f59e0b" : "#ef4444";
        barScale = pct;
      } else if (s.located) {
        cls += " is-located";
        label = "LOCATED";
        pctText = `${pctNum}%`;
        barColor = pct > 0.55 ? "#10b981" : pct > 0.28 ? "#f59e0b" : "#ef4444";
        barScale = pct;
      } else if (isPinged) {
        cls += " is-signal";
        label = this.detectStrength === 3 ? "LOCK" : "SIGNAL";
        pctText = "??";
        barColor = this.detectStrength === 3 ? "#10b981" : "#f59e0b";
        barScale = this.detectStrength / 3;
      }

      if (
        (s.state === "waiting" || s.state === "carried") &&
        s.located &&
        pct <= 0.3
      ) {
        cls += " is-critical";
      }

      ref.chip.className = cls;
      ref.statusEl.textContent = label;
      ref.pctEl.textContent = pctText;
      ref.barFill.style.transform = `scaleX(${barScale.toFixed(3)})`;
      ref.barFill.style.backgroundColor = barColor;
    }
  }

  /* ==============================================================
     SINGLE-SCREEN RENDERING (ENTIRE BUILDING ALWAYS VISIBLE)
     ============================================================== */
  _render() {
    const ctx = this.ctx;
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);

    // Fill outer matte frame
    ctx.fillStyle = "#0b0f14";
    ctx.fillRect(0, 0, this.viewW, this.viewH);

    // Scale entire 1280×720 building floor plan cleanly inside viewport
    const scale = Math.min(this.viewW / WORLD_WIDTH, this.viewH / WORLD_HEIGHT);
    const drawW = WORLD_WIDTH * scale;
    const drawH = WORLD_HEIGHT * scale;
    const offsetX = (this.viewW - drawW) / 2;
    const offsetY = (this.viewH - drawH) / 2;

    if (this.state === GameState.PLAYING) {
      if (this.shakeTime > 0) {
        const reduce = this.prefersReducedMotion ? 0.3 : 1;
        const m = this.shakeMagnitude * Math.min(1, this.shakeTime * 5) * reduce;
        this._shakeX = (Math.random() * 2 - 1) * m;
        this._shakeY = (Math.random() * 2 - 1) * m;
      } else {
        this._shakeX = 0;
        this._shakeY = 0;
      }
    }
    const sx = this._shakeX;
    const sy = this._shakeY;

    ctx.save();
    ctx.translate(offsetX + sx * scale, offsetY + sy * scale);
    ctx.scale(scale, scale);

    // Draw pre-baked architectural building interior
    ctx.drawImage(this.staticCanvas, 0, 0);

    // Animated dynamic layers
    this._drawCraters(ctx);
    this._drawBrokenFloors(ctx);
    this._drawShiftingPlatforms(ctx);
    this._drawFloorCracks(ctx);
    this._drawDynamicGates(ctx);
    this._drawTempBarricades(ctx);
    this._drawRescueZones(ctx);
    this._drawMovingDebris(ctx);
    this._drawUnstableProps(ctx);
    this._drawVents(ctx);
    this._drawDebrisTelegraphs(ctx);
    this._drawRubble(ctx);
    this._drawMedkits(ctx);
    this._drawSurvivors(ctx);
    this._drawDetectionOverlay(ctx);
    this._drawPlayer(ctx);
    this._drawEmergencyLighting(ctx);
    this._drawWarningOverlay(ctx);
    this._drawDustClouds(ctx);
    this._drawRescueEffects(ctx);
    this._drawParticles(ctx);
    this._drawFloatTexts(ctx);
    this._drawAmbientDust(ctx);

    ctx.restore();

    if (this.flashAlpha > 0) {
      ctx.fillStyle = `rgba(245, 224, 195, ${this.flashAlpha.toFixed(3)})`;
      ctx.fillRect(0, 0, this.viewW, this.viewH);
    }

    this._drawDamageOverlay(ctx);
  }

  _drawDamageOverlay(ctx) {
    const lowHp =
      this.state === GameState.PLAYING && this.player.hp > 0 && this.player.hp <= 25;
    let alpha = this.damageVignette * 0.42;
    if (lowHp) {
      const pulse = this.prefersReducedMotion
        ? 0.55
        : 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(this.globalTime * 5.6));
      alpha = Math.max(alpha, 0.22 * pulse);
    }
    if (alpha <= 0.005) return;

    const cx = this.viewW / 2;
    const cy = this.viewH / 2;
    const outerR = Math.hypot(cx, cy);
    const innerR = Math.min(this.viewW, this.viewH) * 0.32;
    const grad = ctx.createRadialGradient(cx, cy, innerR, cx, cy, outerR);
    grad.addColorStop(0, "rgba(239, 68, 68, 0)");
    grad.addColorStop(1, `rgba(220, 38, 38, ${Math.min(0.62, alpha).toFixed(3)})`);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, this.viewW, this.viewH);
  }

  _drawCraters(ctx) {
    for (const c of this.craters) {
      ctx.fillStyle = `rgba(8, 11, 15, ${c.alpha})`;
      ctx.beginPath();
      ctx.arc(c.x, c.y, c.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "rgba(148, 163, 184, 0.16)";
      ctx.lineWidth = 1.6;
      ctx.stroke();
    }
  }

  _drawRescueZones(ctx) {
    const carrying = this.player.carrying.length > 0;
    const pulse = 0.5 + 0.5 * Math.sin(this.globalTime * 4.5);

    for (const z of this.activeLayout.rescueZones) {
      // Soft emerald staging floor wash
      ctx.fillStyle = carrying
        ? `rgba(16, 185, 129, ${0.18 + pulse * 0.1})`
        : "rgba(16, 185, 129, 0.11)";
      ctx.fillRect(z.x, z.y, z.w, z.h);

      // Solid outer emerald rim
      ctx.strokeStyle = carrying ? "#34d399" : "#10b981";
      ctx.lineWidth = carrying ? 3 : 2;
      ctx.strokeRect(z.x, z.y, z.w, z.h);

      // Animated inner dashed drop-off border
      ctx.save();
      ctx.strokeStyle = "rgba(16, 185, 129, 0.52)";
      ctx.lineWidth = 1.5;
      ctx.setLineDash([10, 8]);
      ctx.lineDashOffset = -this.globalTime * 16;
      ctx.strokeRect(z.x + 6, z.y + 6, z.w - 12, z.h - 12);
      ctx.restore();

      // Corner beacon LEDs
      [
        [z.x, z.y],
        [z.x + z.w, z.y],
        [z.x, z.y + z.h],
        [z.x + z.w, z.y + z.h],
      ].forEach(([bx, by]) => {
        ctx.fillStyle = pulse > 0.45 ? "#34d399" : "#065f46";
        ctx.beginPath();
        ctx.arc(bx, by, 3.8, 0, Math.PI * 2);
        ctx.fill();
      });

      // Medical cross / evac / exit icon inside zone
      if (z.id === "triage") {
        ctx.fillStyle = "rgba(16, 185, 129, 0.55)";
        ctx.fillRect(z.cx - 4, z.cy - 22, 8, 22);
        ctx.fillRect(z.cx - 11, z.cy - 15, 22, 8);
      } else if (z.id === "west_evac") {
        ctx.fillStyle = "rgba(16, 185, 129, 0.62)";
        ctx.font = "800 22px 'Barlow Condensed', sans-serif";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText("EVAC", z.cx, z.cy - 14);
      } else {
        ctx.fillStyle = "rgba(16, 185, 129, 0.62)";
        ctx.font = "800 26px 'Barlow Condensed', sans-serif";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText("H", z.cx, z.cy - 14);
      }

      ctx.fillStyle = "rgba(209, 250, 229, 0.9)";
      ctx.font = "700 11px 'IBM Plex Mono', monospace";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(z.label, z.cx, z.cy + 15);

      ctx.fillStyle = "rgba(167, 243, 208, 0.62)";
      ctx.font = "500 9px 'IBM Plex Mono', monospace";
      ctx.fillText(z.sublabel, z.cx, z.cy + 29);
    }
  }

  _drawVents(ctx) {
    for (const v of this.vents) {
      // Industrial pipe flange
      ctx.fillStyle = "#1e293b";
      ctx.beginPath();
      ctx.arc(v.x, v.y, 13, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "#64748b";
      ctx.lineWidth = 2;
      ctx.stroke();

      if (v.state === "warning") {
        const p = 0.5 + 0.5 * Math.sin(this.globalTime * 18);
        ctx.strokeStyle = `rgba(245, 158, 11, ${0.42 + p * 0.42})`;
        ctx.lineWidth = 2;
        ctx.setLineDash([7, 5]);
        ctx.beginPath();
        ctx.arc(v.x, v.y, v.radius, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
      } else if (v.state === "active") {
        const grad = ctx.createRadialGradient(v.x, v.y, 4, v.x, v.y, v.radius);
        grad.addColorStop(0, "rgba(239, 68, 68, 0.68)");
        grad.addColorStop(0.6, "rgba(245, 158, 11, 0.3)");
        grad.addColorStop(1, "rgba(245, 158, 11, 0)");
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(v.x, v.y, v.radius, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = "rgba(239, 68, 68, 0.8)";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(v.x, v.y, v.radius, 0, Math.PI * 2);
        ctx.stroke();
      }
    }
  }

  _drawBrokenFloors(ctx) {
    for (const bf of this.brokenFloors) {
      const rng = seededRandom(bf.seed || 77);

      // Collapsed dark void under-floor cavity
      ctx.fillStyle = "#040609";
      ctx.fillRect(bf.x, bf.y, bf.w, bf.h);

      // Exposed steel sub-floor beams / rebar grid inside pit
      ctx.save();
      ctx.beginPath();
      ctx.rect(bf.x + 2, bf.y + 2, bf.w - 4, bf.h - 4);
      ctx.clip();

      ctx.strokeStyle = "rgba(120, 53, 15, 0.55)";
      ctx.lineWidth = 2;
      for (let gx = bf.x + 12; gx < bf.x + bf.w; gx += 18) {
        ctx.beginPath();
        ctx.moveTo(gx, bf.y);
        ctx.lineTo(gx + (rng() - 0.5) * 6, bf.y + bf.h);
        ctx.stroke();
      }
      ctx.strokeStyle = "rgba(71, 85, 105, 0.48)";
      ctx.lineWidth = 2.4;
      for (let gy = bf.y + 12; gy < bf.y + bf.h; gy += 16) {
        ctx.beginPath();
        ctx.moveTo(bf.x, gy);
        ctx.lineTo(bf.x + bf.w, gy + (rng() - 0.5) * 4);
        ctx.stroke();
      }
      ctx.restore();

      // Broken jagged concrete rim framing the collapse
      ctx.strokeStyle = "#475569";
      ctx.lineWidth = 2.6;
      ctx.strokeRect(bf.x, bf.y, bf.w, bf.h);

      // Dashed amber-red hazard perimeter so players immediately read impassable depth
      ctx.save();
      ctx.strokeStyle = "rgba(239, 68, 68, 0.72)";
      ctx.lineWidth = 1.6;
      ctx.setLineDash([7, 5]);
      ctx.strokeRect(bf.x - 2, bf.y - 2, bf.w + 4, bf.h + 4);
      ctx.restore();

      // Clear non-hue-only stencil label inside pit
      const cx = bf.x + bf.w / 2;
      const cy = bf.y + bf.h / 2;
      ctx.fillStyle = "rgba(11, 15, 20, 0.78)";
      ctx.fillRect(cx - 42, cy - 8, 84, 16);
      ctx.fillStyle = "#fca5a5";
      ctx.font = "700 8px 'IBM Plex Mono', monospace";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(bf.label || "BROKEN FLOOR", cx, cy);
    }
  }

  _drawShiftingPlatforms(ctx) {
    for (const sp of this.shiftingPlatforms) {
      // Exposed steel slide rails spanning the broken floor pit
      ctx.strokeStyle = "#64748b";
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(sp.minX, sp.y + 10);
      ctx.lineTo(sp.maxX + sp.w, sp.y + 10);
      ctx.moveTo(sp.minX, sp.y + sp.h - 10);
      ctx.lineTo(sp.maxX + sp.w, sp.y + sp.h - 10);
      ctx.stroke();

      // Reinforced sliding bridge deck
      ctx.fillStyle = "#334155";
      ctx.fillRect(sp.x, sp.y + 2, sp.w, sp.h - 4);
      ctx.fillStyle = "#475569";
      ctx.fillRect(sp.x + 3, sp.y + 5, sp.w - 6, sp.h - 10);

      // Tread grip ribs
      ctx.strokeStyle = "rgba(15, 23, 42, 0.55)";
      ctx.lineWidth = 1.6;
      for (let gx = sp.x + 8; gx < sp.x + sp.w - 6; gx += 8) {
        ctx.beginPath();
        ctx.moveTo(gx, sp.y + 6);
        ctx.lineTo(gx, sp.y + sp.h - 6);
        ctx.stroke();
      }

      // Caution rim (flashes amber right before sliding!)
      const rim = sp.warning ? "#fbbf24" : "#10b981";
      ctx.strokeStyle = rim;
      ctx.lineWidth = sp.warning ? 2.4 : 1.8;
      ctx.strokeRect(sp.x + 1, sp.y + 2, sp.w - 2, sp.h - 4);

      // Direction chevron when moving or about to move
      const cx = sp.x + sp.w / 2;
      const cy = sp.y + sp.h / 2;
      ctx.strokeStyle = rim;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(cx - sp.dir * 5, cy - 6);
      ctx.lineTo(cx + sp.dir * 5, cy);
      ctx.lineTo(cx - sp.dir * 5, cy + 6);
      ctx.stroke();
    }
  }

  _drawMovingDebris(ctx) {
    for (const md of this.movingDebris) {
      // Scraped concrete floor track & end-stop bumpers
      ctx.save();
      ctx.strokeStyle = "rgba(148, 163, 184, 0.25)";
      ctx.lineWidth = 2.2;
      ctx.setLineDash([6, 5]);
      if (md.axis === "y") {
        const tx = md.x + md.w / 2;
        ctx.beginPath();
        ctx.moveTo(tx, md.minPos);
        ctx.lineTo(tx, md.maxPos + md.h);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = "rgba(245, 158, 11, 0.42)";
        ctx.fillRect(md.x + 6, md.minPos - 2, md.w - 12, 3);
        ctx.fillRect(md.x + 6, md.maxPos + md.h - 1, md.w - 12, 3);
      } else {
        const ty = md.y + md.h / 2;
        ctx.beginPath();
        ctx.moveTo(md.minPos, ty);
        ctx.lineTo(md.maxPos + md.w, ty);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = "rgba(245, 158, 11, 0.42)";
        ctx.fillRect(md.minPos - 2, md.y + 6, 3, md.h - 12);
        ctx.fillRect(md.maxPos + md.w - 1, md.y + 6, 3, md.h - 12);
      }
      ctx.restore();

      // Travel direction preview chevron before sliding
      if (md.warning) {
        const mx = md.x + md.w / 2;
        const my = md.y + md.h / 2;
        ctx.strokeStyle = "#fbbf24";
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        if (md.axis === "y") {
          const ay = md.dir > 0 ? md.y + md.h + 10 : md.y - 10;
          ctx.moveTo(mx - 6, ay - md.dir * 5);
          ctx.lineTo(mx, ay + md.dir * 4);
          ctx.lineTo(mx + 6, ay - md.dir * 5);
        } else {
          const ax = md.dir > 0 ? md.x + md.w + 10 : md.x - 10;
          ctx.moveTo(ax - md.dir * 5, my - 6);
          ctx.lineTo(ax + md.dir * 4, my);
          ctx.lineTo(ax - md.dir * 5, my + 6);
        }
        ctx.stroke();
      }

      // Drop shadow & heavy sliding concrete slab
      ctx.fillStyle = "rgba(0, 0, 0, 0.48)";
      ctx.fillRect(md.x + 3, md.y + 4, md.w, md.h);

      ctx.fillStyle = "#4b4642";
      ctx.fillRect(md.x, md.y, md.w, md.h);
      ctx.fillStyle = "#645f5a";
      ctx.fillRect(md.x + 3, md.y + 3, md.w - 6, md.h - 6);

      // Steel binding straps & hazard corner border
      ctx.strokeStyle = md.warning ? "#fbbf24" : "#f59e0b";
      ctx.lineWidth = 1.8;
      ctx.strokeRect(md.x + 0.5, md.y + 0.5, md.w - 1, md.h - 1);

      ctx.strokeStyle = "#1e293b";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(md.x + 6, md.y + 6);
      ctx.lineTo(md.x + md.w - 6, md.y + md.h - 6);
      ctx.moveTo(md.x + md.w - 6, md.y + 6);
      ctx.lineTo(md.x + 6, md.y + md.h - 6);
      ctx.stroke();
    }
  }

  _drawDynamicGates(ctx) {
    for (const gate of this.dynamicGates) {
      const cx = gate.x + gate.w / 2;
      const cy = gate.y + gate.h / 2;

      if (gate.state === "open") {
        // Subtle open passage marker with emerald guide rails
        ctx.save();
        ctx.strokeStyle = "rgba(16, 185, 129, 0.45)";
        ctx.lineWidth = 1.6;
        ctx.setLineDash([5, 4]);
        ctx.strokeRect(gate.x + 1, gate.y + 1, gate.w - 2, gate.h - 2);
        ctx.restore();
      } else if (gate.state === "warning") {
        const pulse = 0.5 + 0.5 * Math.sin(this.globalTime * 16);
        ctx.fillStyle = `rgba(245, 158, 11, ${0.18 + pulse * 0.22})`;
        ctx.fillRect(gate.x, gate.y, gate.w, gate.h);
        ctx.save();
        ctx.strokeStyle = "#fbbf24";
        ctx.lineWidth = 2;
        ctx.setLineDash([6, 4]);
        ctx.strokeRect(gate.x, gate.y, gate.w, gate.h);
        ctx.restore();

        // Compact warning label + countdown bar
        ctx.fillStyle = "rgba(11, 15, 20, 0.9)";
        ctx.fillRect(cx - 28, gate.y - 19, 56, 14);
        ctx.fillStyle = "#f59e0b";
        ctx.fillRect(cx - 28, gate.y - 7, 56 * gate.warnProgress, 2);
        ctx.font = "700 7.5px 'IBM Plex Mono', monospace";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText("! CLOSING", cx, gate.y - 13);
      } else if (gate.state === "sealed") {
        // Solid dropped concrete/steel bulkhead barrier
        ctx.fillStyle = "#1c1917";
        ctx.fillRect(gate.x, gate.y, gate.w, gate.h);
        ctx.strokeStyle = "#ef4444";
        ctx.lineWidth = 2;
        ctx.strokeRect(gate.x, gate.y, gate.w, gate.h);

        // Diagonal red/amber danger chevron stripes
        ctx.save();
        ctx.beginPath();
        ctx.rect(gate.x + 2, gate.y + 2, gate.w - 4, gate.h - 4);
        ctx.clip();
        ctx.strokeStyle = "rgba(245, 158, 11, 0.65)";
        ctx.lineWidth = 3;
        if (gate.horiz) {
          for (let sx = gate.x - 10; sx < gate.x + gate.w + 10; sx += 12) {
            ctx.beginPath();
            ctx.moveTo(sx, gate.y + gate.h);
            ctx.lineTo(sx + 10, gate.y);
            ctx.stroke();
          }
        } else {
          for (let sy = gate.y - 10; sy < gate.y + gate.h + 10; sy += 12) {
            ctx.beginPath();
            ctx.moveTo(gate.x, sy);
            ctx.lineTo(gate.x + gate.w, sy + 10);
            ctx.stroke();
          }
        }
        ctx.restore();

        // Non-hue-only SEALED badge
        ctx.fillStyle = "rgba(127, 29, 29, 0.88)";
        ctx.fillRect(cx - 22, cy - 6, 44, 12);
        ctx.fillStyle = "#fecaca";
        ctx.font = "700 7px 'IBM Plex Mono', monospace";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText("SEALED", cx, cy + 0.5);
      }
    }
  }

  _drawFloorCracks(ctx) {
    for (const fc of this.floorCracks) {
      const rng = seededRandom(fc.seed);
      const midY = fc.y + fc.h / 2;

      // Helper for consistent jagged fissure path
      const traceSeam = () => {
        ctx.beginPath();
        ctx.moveTo(fc.x + 3, midY + (rng() - 0.5) * 4);
        const steps = 6;
        for (let i = 1; i < steps; i++) {
          const px = fc.x + (fc.w * i) / steps;
          const py = midY + (i % 2 === 0 ? -1 : 1) * (2.5 + rng() * 2.5);
          ctx.lineTo(px, py);
        }
        ctx.lineTo(fc.x + fc.w - 3, midY + (rng() - 0.5) * 4);
      };

      if (fc.state === "idle") {
        // Subtle dormant hairline stress crack on floor
        ctx.strokeStyle = "rgba(15, 23, 42, 0.55)";
        ctx.lineWidth = 1.6;
        traceSeam();
        ctx.stroke();
      } else if (fc.state === "warning") {
        const pulse = 0.5 + 0.5 * Math.sin(this.globalTime * 16);

        // Amber warning perimeter around crack zone
        ctx.fillStyle = `rgba(245, 158, 11, ${0.12 + pulse * 0.14})`;
        ctx.fillRect(fc.x - 3, fc.y - 3, fc.w + 6, fc.h + 6);

        ctx.save();
        ctx.strokeStyle = `rgba(245, 158, 11, ${0.65 + pulse * 0.35})`;
        ctx.lineWidth = 1.8;
        ctx.setLineDash([6, 4]);
        ctx.strokeRect(fc.x - 3, fc.y - 3, fc.w + 6, fc.h + 6);
        ctx.restore();

        // Glowing fracture seam
        ctx.strokeStyle = `rgba(251, 191, 36, ${0.7 + pulse * 0.3})`;
        ctx.lineWidth = 2.4;
        traceSeam();
        ctx.stroke();

        // Non-hue-only warning badge + fill bar
        const cx = fc.x + fc.w / 2;
        ctx.fillStyle = "rgba(11, 15, 20, 0.88)";
        ctx.fillRect(cx - 28, fc.y - 20, 56, 14);
        ctx.fillStyle = "#fbbf24";
        ctx.fillRect(cx - 28, fc.y - 8, 56 * fc.warnProgress, 2);
        ctx.font = "700 8px 'IBM Plex Mono', monospace";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText("! CRACK", cx, fc.y - 14);
      } else if (fc.state === "open") {
        // Solid dangerous floor fissure with broken concrete rim
        ctx.fillStyle = "#06080c";
        ctx.fillRect(fc.x, fc.y, fc.w, fc.h);

        // Exposed jagged rim edges
        ctx.strokeStyle = "#475569";
        ctx.lineWidth = 2.2;
        ctx.strokeRect(fc.x, fc.y, fc.w, fc.h);

        // Subtle inner danger highlight so player reads it as impassable
        ctx.strokeStyle = "rgba(239, 68, 68, 0.65)";
        ctx.lineWidth = 1.4;
        ctx.strokeRect(fc.x - 2, fc.y - 2, fc.w + 4, fc.h + 4);

        // Deep jagged fault line inside dark gap
        ctx.strokeStyle = "#1e293b";
        ctx.lineWidth = 2.6;
        traceSeam();
        ctx.stroke();

        // Small warning label
        const cx = fc.x + fc.w / 2;
        ctx.fillStyle = "rgba(127, 29, 29, 0.82)";
        ctx.fillRect(cx - 24, fc.y - 16, 48, 12);
        ctx.fillStyle = "#fecaca";
        ctx.font = "700 7.5px 'IBM Plex Mono', monospace";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText("BLOCKED", cx, fc.y - 10);
      }
    }
  }

  _drawUnstableProps(ctx) {
    for (const up of this.unstableProps) {
      if (up.state === "warning") {
        const pulse = 0.5 + 0.5 * Math.sin(this.globalTime * 18);
        const prog = clamp(1 - up.warnTimer / up.warnDur, 0, 1);

        // Dashed amber danger zone showing exact landing footprint
        ctx.fillStyle = `rgba(245, 158, 11, ${0.1 + pulse * 0.12})`;
        ctx.fillRect(up.tipX, up.tipY, up.tipW, up.tipH);

        ctx.save();
        ctx.strokeStyle = `rgba(245, 158, 11, ${0.65 + pulse * 0.35})`;
        ctx.lineWidth = 1.8;
        ctx.setLineDash([7, 4]);
        ctx.strokeRect(up.tipX, up.tipY, up.tipW, up.tipH);
        ctx.restore();

        // Directional arrow indicating tip direction
        const arrowMidY = up.tipY + up.tipH / 2;
        const arrowX = up.dir === "right" ? up.baseX + up.baseW + 10 : up.baseX - 10;
        const sign = up.dir === "right" ? 1 : -1;
        ctx.strokeStyle = "#fbbf24";
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.moveTo(arrowX - sign * 5, arrowMidY - 7);
        ctx.lineTo(arrowX + sign * 4, arrowMidY);
        ctx.lineTo(arrowX - sign * 5, arrowMidY + 7);
        ctx.stroke();

        // Wobbling cabinet body
        const wobX = Math.sin(up.wobblePhase) * 3.0;
        const wobY = Math.cos(up.wobblePhase * 0.7) * 0.9;
        this._drawFurniturePiece(ctx, {
          x: up.baseX + wobX,
          y: up.baseY + wobY,
          w: up.baseW,
          h: up.baseH,
          type: up.type,
        });

        // Amber warning outline + badge + countdown bar
        ctx.strokeStyle = "#f59e0b";
        ctx.lineWidth = 2;
        ctx.strokeRect(up.baseX + wobX - 1, up.baseY + wobY - 1, up.baseW + 2, up.baseH + 2);

        const cx = up.baseX + up.baseW / 2;
        ctx.fillStyle = "rgba(11, 15, 20, 0.9)";
        ctx.fillRect(cx - 34, up.baseY - 22, 68, 15);
        ctx.fillStyle = "#f59e0b";
        ctx.fillRect(cx - 34, up.baseY - 9, 68 * prog, 2);
        ctx.font = "700 8px 'IBM Plex Mono', monospace";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText("! UNSTABLE", cx, up.baseY - 15);
      } else if (up.state === "tipped") {
        // Tipped furniture resting solidly in its new footprint
        ctx.fillStyle = "rgba(0, 0, 0, 0.45)";
        ctx.fillRect(up.tipX + 4, up.tipY + 5, up.tipW, up.tipH);

        ctx.fillStyle = up.type === "filing_cabinets" ? "#334155" : "#2f3a48";
        ctx.fillRect(up.tipX, up.tipY, up.tipW, up.tipH);
        ctx.strokeStyle = "#ef4444";
        ctx.lineWidth = 1.8;
        ctx.strokeRect(up.tipX, up.tipY, up.tipW, up.tipH);

        // Diagonal fallen shelf/drawer detailing
        ctx.strokeStyle = "rgba(245, 158, 11, 0.42)";
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(up.tipX + 6, up.tipY + 8);
        ctx.lineTo(up.tipX + up.tipW - 6, up.tipY + up.tipH - 8);
        ctx.moveTo(up.tipX + up.tipW - 6, up.tipY + 8);
        ctx.lineTo(up.tipX + 6, up.tipY + up.tipH - 8);
        ctx.stroke();

        const cx = up.tipX + up.tipW / 2;
        ctx.fillStyle = "rgba(127, 29, 29, 0.85)";
        ctx.fillRect(cx - 24, up.tipY - 16, 48, 12);
        ctx.fillStyle = "#fecaca";
        ctx.font = "700 7.5px 'IBM Plex Mono', monospace";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText("FALLEN", cx, up.tipY - 10);
      } else {
        // Idle unstable furniture with subtle amber caution stripe
        this._drawFurniturePiece(ctx, {
          x: up.baseX,
          y: up.baseY,
          w: up.baseW,
          h: up.baseH,
          type: up.type,
        });
        ctx.strokeStyle = "rgba(245, 158, 11, 0.42)";
        ctx.lineWidth = 1.4;
        ctx.strokeRect(up.baseX, up.baseY, up.baseW, up.baseH);
      }
    }
  }

  _drawDebrisTelegraphs(ctx) {
    for (const strike of this.debrisStrikes) {
      const progress = clamp(1 - strike.timer / strike.duration, 0, 1);

      ctx.fillStyle = `rgba(239, 68, 68, ${0.1 + progress * 0.16})`;
      ctx.beginPath();
      ctx.arc(strike.x, strike.y, strike.radius, 0, Math.PI * 2);
      ctx.fill();

      ctx.save();
      ctx.strokeStyle = "#ef4444";
      ctx.lineWidth = 2.2;
      ctx.setLineDash([8, 5]);
      ctx.beginPath();
      ctx.arc(strike.x, strike.y, strike.radius, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();

      ctx.strokeStyle = "#fbbf24";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(strike.x, strike.y, Math.max(4, strike.radius * (1 - progress)), 0, Math.PI * 2);
      ctx.stroke();

      // Clear non-hue-only falling debris warning icon
      ctx.fillStyle = "#fef3c7";
      ctx.font = "800 11px 'IBM Plex Mono', monospace";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("!", strike.x, strike.y);

      // Descending concrete/rebar chunk animation accelerating toward the target mark
      if (progress > 0.35 && !this.prefersReducedMotion) {
        const fallT = clamp((progress - 0.35) / 0.65, 0, 1);
        const eased = fallT * fallT;
        const dropY = strike.y - (1 - eased) * 185;
        const size = (strike.small ? 12 : 18) * (0.75 + eased * 0.45);
        const rot = fallT * 1.9 + strike.x * 0.05;

        // Ground drop shadow growing darker as slab approaches
        ctx.fillStyle = `rgba(11, 15, 20, ${(0.12 + eased * 0.42).toFixed(3)})`;
        ctx.beginPath();
        ctx.ellipse(strike.x, strike.y + 2, size * 0.85, size * 0.45, 0, 0, Math.PI * 2);
        ctx.fill();

        // Falling slab body
        ctx.save();
        ctx.translate(strike.x, dropY);
        ctx.rotate(rot);
        ctx.fillStyle = "#475569";
        ctx.fillRect(-size / 2, -size / 2, size, size * 0.78);
        ctx.strokeStyle = "#f59e0b";
        ctx.lineWidth = 1.4;
        ctx.strokeRect(-size / 2, -size / 2, size, size * 0.78);
        ctx.restore();
      }
    }
  }

  _drawRubble(ctx) {
    for (const r of this.rubble) {
      if (r.hitFlash > 0) r.hitFlash = Math.max(0, r.hitFlash - 0.04);
      const rng = seededRandom(r.seed);

      // Plaster dust halo
      ctx.fillStyle = "rgba(100, 116, 139, 0.24)";
      ctx.beginPath();
      ctx.arc(r.x, r.y, r.radius + 8, 0, Math.PI * 2);
      ctx.fill();

      // Angular concrete slabs + rebar rods (heavier & denser on large debris)
      const slabCount = r.isLarge ? 8 : 6;
      for (let i = 0; i < slabCount; i++) {
        const ang = (i / slabCount) * Math.PI * 2 + rng() * 0.5;
        const distOff = rng() * (r.radius * 0.48);
        const sx = r.x + Math.cos(ang) * distOff;
        const sy = r.y + Math.sin(ang) * distOff;
        const sw = (r.isLarge ? 14 : 12) + rng() * (r.isLarge ? 14 : 12);
        const sh = (r.isLarge ? 11 : 9) + rng() * 10;

        ctx.save();
        ctx.translate(sx, sy);
        ctx.rotate(rng() * Math.PI);
        ctx.fillStyle = r.hitFlash > 0.1 ? "#e2e8f0" : i % 2 === 0 ? "#64748b" : "#3f3834";
        ctx.fillRect(-sw / 2, -sh / 2, sw, sh);
        ctx.strokeStyle = "#1e293b";
        ctx.lineWidth = 1.5;
        ctx.strokeRect(-sw / 2, -sh / 2, sw, sh);
        ctx.restore();
      }
      if (r.isLarge) {
        // Protruding rusty rebar spikes signifying heavy structural debris
        ctx.strokeStyle = "#b45309";
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.moveTo(r.x - r.radius * 0.72, r.y - 6);
        ctx.lineTo(r.x + r.radius * 0.78, r.y + 8);
        ctx.moveTo(r.x - 8, r.y + r.radius * 0.65);
        ctx.lineTo(r.x + 10, r.y - r.radius * 0.72);
        ctx.stroke();
      }

      if (r.hasSurvivor) {
        const surv = this.survivors.find((s) => s.rubbleId === r.id);
        const d = dist(this.player.x, this.player.y, r.x, r.y);
        if (surv && surv.located) {
          const pulse = 0.5 + 0.5 * Math.sin(this.globalTime * 6);
          ctx.strokeStyle = `rgba(245, 158, 11, ${0.45 + pulse * 0.5})`;
          ctx.lineWidth = 2.2;
          ctx.beginPath();
          ctx.arc(r.x, r.y, r.radius + 4 + pulse * 5, 0, Math.PI * 2);
          ctx.stroke();

          ctx.fillStyle = "#f59e0b";
          ctx.font = "700 9px 'IBM Plex Mono', monospace";
          ctx.textAlign = "center";
          ctx.fillText(
            surv.callsign ? `${surv.callsign} · TRAPPED` : "TRAPPED",
            r.x,
            r.y - r.radius - 9
          );
        } else if (surv) {
          const detectRange = surv.hiddenSignal ? 140 : 175;
          const burstWindow = !surv.hiddenSignal || d < 80 || Math.sin(this.globalTime * 2.1 + surv.pulsePhase) > 0.35;
          if (d < detectRange && burstWindow) {
            // Faint acoustic knocking ripple from hidden trapped survivor
            const pulse = (this.globalTime * 1.4) % 1;
            ctx.strokeStyle = `rgba(245, 158, 11, ${(1 - pulse) * (d < 80 ? 0.76 : 0.36)})`;
            ctx.lineWidth = 1.6;
            ctx.beginPath();
            ctx.arc(r.x, r.y, r.radius * 0.6 + pulse * 24, 0, Math.PI * 2);
            ctx.stroke();
          }

          if (d < (surv.hiddenSignal ? 76 : 80)) {
            this._drawKeyBadge(ctx, r.x, r.y - r.radius - 14, "E");
          }
        }
      }

      if (r.hp < r.maxHp) {
        const pct = clamp(1 - r.hp / r.maxHp, 0, 1);
        ctx.strokeStyle = "rgba(11, 15, 20, 0.88)";
        ctx.lineWidth = 4.5;
        ctx.beginPath();
        ctx.arc(r.x, r.y, r.radius + 9, 0, Math.PI * 2);
        ctx.stroke();

        ctx.strokeStyle = "#f59e0b";
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(r.x, r.y, r.radius + 9, -Math.PI / 2, -Math.PI / 2 + pct * Math.PI * 2);
        ctx.stroke();
      }
    }
  }

  _drawMedkits(ctx) {
    for (const m of this.medkits) {
      const bob = Math.sin(m.pulse) * 1.8;
      ctx.fillStyle = "rgba(16, 185, 129, 0.2)";
      ctx.beginPath();
      ctx.arc(m.x, m.y, m.radius + 8 + bob, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = "#f1f5f9";
      ctx.fillRect(m.x - 10, m.y - 8, 20, 16);
      ctx.strokeStyle = "#0f172a";
      ctx.lineWidth = 1.6;
      ctx.strokeRect(m.x - 10, m.y - 8, 20, 16);

      ctx.fillStyle = "#10b981";
      ctx.fillRect(m.x - 2.2, m.y - 5.2, 4.4, 10.4);
      ctx.fillRect(m.x - 5.2, m.y - 2.2, 10.4, 4.4);
    }
  }

  _drawSurvivors(ctx) {
    for (const s of this.survivors) {
      if (s.state === "rescued" || s.state === "lost" || s.trapped) continue;

      const isWaiting = s.state === "waiting";
      const d = dist(this.player.x, this.player.y, s.x, s.y);

      // Hidden exposed survivor: subtle faint sound ripple until located via E key
      if (isWaiting && !s.located) {
        const wave = (s.pulsePhase * 0.45) % 1;
        const burstOn = !s.hiddenSignal || d < 80 || Math.sin(this.globalTime * 2.0 + s.id * 1.7) > 0.3;
        if (burstOn) {
          const alphaScale = s.hiddenSignal
            ? d < 76
              ? 0.85
              : d < 140
              ? 0.44
              : 0.14
            : d < 80
            ? 0.8
            : d < 175
            ? 0.46
            : 0.22;
          ctx.strokeStyle = `rgba(245, 158, 11, ${(1 - wave) * alphaScale})`;
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.arc(s.x, s.y, 10 + wave * (d < 80 ? 22 : 16), 0, Math.PI * 2);
          ctx.stroke();
        }

        // Low-contrast hidden silhouette shadow only revealed softly up close
        const silAlpha = s.hiddenSignal ? (d < 105 ? 0.24 : 0.05) : d < 120 ? 0.22 : 0.12;
        ctx.fillStyle = `rgba(226, 232, 240, ${silAlpha})`;
        ctx.beginPath();
        ctx.arc(s.x, s.y, 10, 0, Math.PI * 2);
        ctx.fill();

        if (d < (s.hiddenSignal ? 76 : 80)) {
          // Crisp dashed inspection bracket + E key prompt
          ctx.save();
          ctx.strokeStyle = "#fbbf24";
          ctx.lineWidth = 1.8;
          ctx.setLineDash([5, 4]);
          ctx.beginPath();
          ctx.arc(s.x, s.y, 20, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
          this._drawKeyBadge(ctx, s.x, s.y - 29, "E");
        } else if (d < (s.hiddenSignal ? 140 : 165) && burstOn) {
          ctx.fillStyle = "rgba(251, 191, 36, 0.78)";
          ctx.font = "700 10px 'IBM Plex Mono', monospace";
          ctx.textAlign = "center";
          ctx.fillText("?", s.x, s.y + 3.5);
        }
        continue;
      }

      const pct = clamp(s.stability / 100, 0, 1);
      const statusColor = pct > 0.55 ? "#10b981" : pct > 0.28 ? "#f59e0b" : "#ef4444";

      if (isWaiting) {
        const pulse = (s.pulsePhase % (Math.PI * 2)) / (Math.PI * 2);
        ctx.strokeStyle = `rgba(16, 185, 129, ${(1 - pulse) * 0.58})`;
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.radius + 5 + pulse * 18, 0, Math.PI * 2);
        ctx.stroke();
      }

      ctx.fillStyle = "rgba(0,0,0,0.4)";
      ctx.beginPath();
      ctx.arc(s.x + 2, s.y + 3, s.radius, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = "#e2e8f0";
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.radius - 1, 0, Math.PI * 2);
      ctx.fill();

      // Safety vest arc
      ctx.strokeStyle = "#f97316";
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.radius - 3.2, Math.PI * 0.15, Math.PI * 0.85);
      ctx.stroke();

      // Head
      ctx.fillStyle = "#334155";
      ctx.beginPath();
      ctx.arc(s.x, s.y - 2, 4.6, 0, Math.PI * 2);
      ctx.fill();

      if (isWaiting) {
        const bw = 34;
        const bh = 4.5;
        ctx.fillStyle = "rgba(11, 15, 20, 0.9)";
        ctx.fillRect(s.x - bw / 2, s.y - 25, bw, bh);
        ctx.fillStyle = statusColor;
        ctx.fillRect(s.x - bw / 2, s.y - 25, bw * pct, bh);

        if (pct <= 0.35) {
          ctx.fillStyle = "#fca5a5";
          ctx.font = "700 9px 'IBM Plex Mono', monospace";
          ctx.textAlign = "center";
          ctx.fillText(s.callsign ? `${s.callsign} CRIT` : "CRITICAL", s.x, s.y - 30);
        } else if (s.callsign && this.activeLayout.isLevel2 && d >= 80) {
          ctx.fillStyle = "#fde68a";
          ctx.font = "700 9px 'IBM Plex Mono', monospace";
          ctx.textAlign = "center";
          ctx.fillText(s.callsign, s.x, s.y - 30);
        } else if (d < 80 && this.player.carrying.length < MAX_CARRY) {
          this._drawKeyBadge(ctx, s.x, s.y - 35, "E");
        }
      }
    }
  }

  _drawKeyBadge(ctx, x, y, key) {
    ctx.fillStyle = "#0b0f14";
    ctx.fillRect(x - 10, y - 9, 20, 18);
    ctx.strokeStyle = "#f59e0b";
    ctx.lineWidth = 1.6;
    ctx.strokeRect(x - 10, y - 9, 20, 18);
    ctx.fillStyle = "#fde68a";
    ctx.font = "700 10px 'IBM Plex Mono', monospace";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(key, x, y + 0.5);
  }

  _drawDetectionOverlay(ctx) {
    if (this.state !== GameState.PLAYING || !this.detectTarget || this.detectStrength === 0) {
      return;
    }
    const p = this.player;
    const t = this.detectTarget;
    const tremorJitter =
      this.activeLayout.isLevel2 && this.quakeActiveTimer > 0 && !this.prefersReducedMotion
        ? Math.sin(this.globalTime * 41) * 0.14
        : 0;
    const ang = Math.atan2(t.y - p.y, t.x - p.x) + tremorJitter;
    const arcRadius = 32;
    const color =
      this.detectStrength === 3
        ? "#10b981"
        : this.detectStrength === 2
        ? "#f59e0b"
        : "#94a3b8";

    // Subtle expanding acoustic sweep ring around responder
    const sweep = (this.globalTime * (0.9 + this.detectStrength * 0.45)) % 1;
    ctx.strokeStyle = color;
    ctx.globalAlpha = (1 - sweep) * 0.35;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 20 + sweep * 26, 0, Math.PI * 2);
    ctx.stroke();

    // Directional radar arc toward nearest hidden survivor
    ctx.globalAlpha = tremorJitter !== 0 ? 0.68 : 0.85;
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    ctx.arc(p.x, p.y, arcRadius, ang - 0.42, ang + 0.42);
    ctx.stroke();

    // Small directional pointer tick on the arc
    const tx = p.x + Math.cos(ang) * (arcRadius + 6);
    const ty = p.y + Math.sin(ang) * (arcRadius + 6);
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(tx, ty, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
  }

  _drawPlayer(ctx) {
    const p = this.player;
    const isMoving = p.animState === "walk" || p.animState === "sprint" || (p.animState === "carry" && Math.hypot(p.vx, p.vy) > 18);
    const stepWave = isMoving ? Math.sin(p.stride) : 0;
    const bob = isMoving ? Math.abs(stepWave) * 1.4 : Math.sin(p.breathPhase) * 0.45;
    const blinkHide = p.invulnTimer > 0 && Math.floor(this.globalTime * 16) % 2 === 0;

    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(p.angle);

    // Focused headlamp cone illuminating interior dust
    const beamLen = p.animState === "sprint" ? 195 : 175;
    const beam = ctx.createRadialGradient(10, 0, 5, 10, 0, beamLen);
    beam.addColorStop(0, "rgba(253, 230, 138, 0.26)");
    beam.addColorStop(0.55, "rgba(245, 158, 11, 0.08)");
    beam.addColorStop(1, "rgba(245, 158, 11, 0)");
    ctx.fillStyle = beam;
    ctx.beginPath();
    ctx.moveTo(6, 0);
    ctx.arc(6, 0, beamLen, -0.45, 0.45);
    ctx.closePath();
    ctx.fill();

    // Subtle ground contact ring / shadow
    ctx.fillStyle = "rgba(0, 0, 0, 0.45)";
    ctx.beginPath();
    ctx.ellipse(-1, 3, 15.5, 14, 0, 0, Math.PI * 2);
    ctx.fill();

    // Slight invulnerability blink on hit
    if (blinkHide) {
      ctx.globalAlpha = 0.65;
    }

    // Dynamic squash & stretch based on state
    let sx = p.squash;
    let sy = 2 - p.squash;
    if (p.animState === "sprint") {
      sx *= 1.08;
      sy *= 0.94;
    } else if (p.animState === "clear") {
      sx *= 1.04;
    }
    ctx.scale(sx, sy);

    // 1. Alternating heavy steel-toe boots (stride animation)
    const bootOffsetL = stepWave * 6.5;
    const bootOffsetR = -stepWave * 6.5;
    ctx.fillStyle = "#0f172a";
    ctx.beginPath();
    ctx.ellipse(bootOffsetL, -7.5, 5.2, 3.6, 0, 0, Math.PI * 2);
    ctx.ellipse(bootOffsetR, 7.5, 5.2, 3.6, 0, 0, Math.PI * 2);
    ctx.fill();

    // 2. Articulated arms & high-vis gloves (react to walk, sprint, carry, clear)
    let armLX = -stepWave * 5;
    let armLY = -12.5;
    let armRX = stepWave * 5;
    let armRY = 12.5;

    if (p.animState === "carry") {
      armLX = -7;
      armLY = -14;
      armRX = -7;
      armRY = 14;
    } else if (p.animState === "clear") {
      const swing = Math.sin(p.toolSwing) * 4.5;
      armLX = 9 + swing;
      armLY = -9;
      armRX = 11 + swing;
      armRY = 7;
    } else if (p.animState === "sprint") {
      armLX = 2 - stepWave * 7;
      armRX = 2 + stepWave * 7;
    }

    // Arm sleeves
    ctx.strokeStyle = p.hitFlash > 0.2 ? "#ffffff" : "#1e293b";
    ctx.lineWidth = 6.5;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(0, -10.5);
    ctx.lineTo(armLX, armLY);
    ctx.moveTo(0, 10.5);
    ctx.lineTo(armRX, armRY);
    ctx.stroke();

    // Rescue gloves
    ctx.fillStyle = "#f59e0b";
    ctx.beginPath();
    ctx.arc(armLX, armLY, 3.3, 0, Math.PI * 2);
    ctx.arc(armRX, armRY, 3.3, 0, Math.PI * 2);
    ctx.fill();

    // Hydraulic pry/halligan bar visible during clearing state
    if (p.animState === "clear") {
      const strike = Math.sin(p.toolSwing) * 5;
      ctx.save();
      ctx.strokeStyle = "#cbd5e1";
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.moveTo(8 + strike, -8);
      ctx.lineTo(25 + strike, 5);
      ctx.stroke();
      ctx.fillStyle = "#f59e0b";
      ctx.beginPath();
      ctx.arc(25 + strike, 5, 2.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // 3. SCBA Oxygen tank pack with dual reflective straps
    ctx.fillStyle = "#475569";
    ctx.fillRect(-16, -6.5, 8.5, 13);
    ctx.strokeStyle = "#1e293b";
    ctx.lineWidth = 1.2;
    ctx.strokeRect(-16, -6.5, 8.5, 13);
    ctx.fillStyle = "#fbbf24";
    ctx.fillRect(-14.5, -5.5, 2, 11);

    // 4. Turnout coat torso (subtle breathing / bob scale)
    ctx.fillStyle = p.hitFlash > 0.2 ? "#ffffff" : "#1e293b";
    ctx.beginPath();
    ctx.ellipse(bob * 0.3, 0, 11.5 + bob * 0.4, 14, 0, 0, Math.PI * 2);
    ctx.fill();

    // High-vis reflective shoulder stripes
    ctx.strokeStyle = "#f59e0b";
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(-4, -12);
    ctx.lineTo(5, -11);
    ctx.moveTo(-4, 12);
    ctx.lineTo(5, 11);
    ctx.stroke();

    // Turnout coat outer trim
    ctx.strokeStyle = p.hitFlash > 0.2 ? "#fca5a5" : "#f59e0b";
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.ellipse(bob * 0.3, 0, 11.5 + bob * 0.4, 14, 0, 0, Math.PI * 2);
    ctx.stroke();

    // 5. Rescue Helmet with brim, ridge & headlamp
    const helmetShift = p.animState === "sprint" ? 3.5 : p.animState === "clear" ? 3 : 2;
    ctx.fillStyle = "#0b0f14";
    ctx.beginPath();
    ctx.ellipse(helmetShift - 1, 0, 9.6, 8.8, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = p.hitFlash > 0.2 ? "#fecaca" : "#f59e0b";
    ctx.beginPath();
    ctx.arc(helmetShift, 0, 8.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#0b0f14";
    ctx.lineWidth = 1.4;
    ctx.stroke();

    // Helmet center ridge crest
    ctx.fillStyle = "#fde68a";
    ctx.fillRect(helmetShift - 5.5, -1.6, 9, 3.2);

    // Visor & glowing headlamp lens
    ctx.fillStyle = "#fef9c3";
    ctx.fillRect(helmetShift + 6.2, -3.5, 3.6, 7);

    // Subtle green beacon dot on helmet when carrying survivors
    if (p.carrying.length > 0) {
      const pulse = Math.sin(this.globalTime * 8) > 0;
      ctx.fillStyle = pulse ? "#34d399" : "#065f46";
      ctx.beginPath();
      ctx.arc(helmetShift - 3, 0, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();

    // World-space stamina arc (shown only while sprinting / recharging)
    if (p.stamina < 96) {
      const pct = clamp(p.stamina / p.maxStamina, 0, 1);
      ctx.strokeStyle = "rgba(245, 158, 11, 0.72)";
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 23, Math.PI * 0.68, Math.PI * 0.68 + Math.PI * 0.64 * pct);
      ctx.stroke();
    }
  }

  _drawEmergencyLighting(ctx) {
    // Subtle overhead ambient emergency pool lighting for atmospheric depth
    for (const l of this.activeLayout.lights) {
      let intensity = 0.065;
      if (l.flicker) {
        const wave = Math.sin(this.globalTime * 7.2 + l.phase) * Math.sin(this.globalTime * 2.3 + l.phase);
        intensity = wave > 0.52 ? 0.025 : 0.075;
      }
      if (this.state === GameState.PLAYING && this.quakeActiveTimer > 0 && l.flicker) {
        intensity = Math.random() > 0.5 ? 0.095 : 0.02;
      }
      const grad = ctx.createRadialGradient(l.x, l.y, 8, l.x, l.y, l.r);
      grad.addColorStop(0, `rgba(${l.color}, ${intensity})`);
      grad.addColorStop(1, `rgba(${l.color}, 0)`);
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(l.x, l.y, l.r, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  _drawTempBarricades(ctx) {
    for (const tb of this.tempBarricades) {
      const cx = tb.x + tb.w / 2;
      const cy = tb.y + tb.h / 2;

      if (tb.state === "warning") {
        const prog = clamp(1 - tb.warnTimer / tb.warnDur, 0, 1);
        const pulse = this.prefersReducedMotion ? 0.5 : 0.5 + 0.5 * Math.sin(this.globalTime * 16);
        ctx.fillStyle = `rgba(245, 158, 11, ${0.18 + pulse * 0.24})`;
        ctx.fillRect(tb.x, tb.y, tb.w, tb.h);

        ctx.save();
        ctx.strokeStyle = "#fbbf24";
        ctx.lineWidth = 2;
        ctx.setLineDash([6, 4]);
        ctx.strokeRect(tb.x, tb.y, tb.w, tb.h);
        ctx.restore();

        // Compact non-hue-only warning badge + progress bar
        const labelW = 76;
        const labelY = Math.max(96, tb.y - 18);
        ctx.fillStyle = "rgba(11, 15, 20, 0.92)";
        ctx.fillRect(cx - labelW / 2, labelY, labelW, 14);
        ctx.fillStyle = "#f59e0b";
        ctx.fillRect(cx - labelW / 2, labelY + 12, labelW * prog, 2);
        ctx.font = "700 7.5px 'IBM Plex Mono', monospace";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText("! BLOCKED SOON", cx, labelY + 6.5);
      } else if (tb.state === "active") {
        const timeFrac = clamp(tb.activeTimer / tb.activeDur, 0, 1);
        ctx.fillStyle = "#292524";
        ctx.fillRect(tb.x, tb.y, tb.w, tb.h);

        // Diagonal crimson/amber barricade stripes
        ctx.save();
        ctx.beginPath();
        ctx.rect(tb.x + 2, tb.y + 2, tb.w - 4, tb.h - 4);
        ctx.clip();
        ctx.strokeStyle = "rgba(239, 68, 68, 0.65)";
        ctx.lineWidth = 3.2;
        if (tb.horiz) {
          for (let sx = tb.x - 12; sx < tb.x + tb.w + 12; sx += 12) {
            ctx.beginPath();
            ctx.moveTo(sx, tb.y + tb.h);
            ctx.lineTo(sx + 10, tb.y);
            ctx.stroke();
          }
        } else {
          for (let sy = tb.y - 12; sy < tb.y + tb.h + 12; sy += 12) {
            ctx.beginPath();
            ctx.moveTo(tb.x, sy);
            ctx.lineTo(tb.x + tb.w, sy + 10);
            ctx.stroke();
          }
        }
        ctx.restore();

        ctx.strokeStyle = "#f59e0b";
        ctx.lineWidth = 2;
        ctx.strokeRect(tb.x, tb.y, tb.w, tb.h);

        // Compact remaining-block timer bar & badge
        const badgeW = 58;
        const badgeY = Math.max(96, tb.y - 16);
        ctx.fillStyle = "rgba(11, 15, 20, 0.92)";
        ctx.fillRect(cx - badgeW / 2, badgeY, badgeW, 13);
        ctx.fillStyle = "#ef4444";
        ctx.fillRect(cx - badgeW / 2, badgeY + 11, badgeW * timeFrac, 2);
        ctx.fillStyle = "#fecaca";
        ctx.font = "700 7.5px 'IBM Plex Mono', monospace";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(`X ${Math.ceil(tb.activeTimer)}s`, cx, badgeY + 6);
      }
    }
  }

  _drawWarningOverlay(ctx) {
    const isDangerQuake = this.quakeActiveTimer > 0 && !this.activeLayout.isTraining;
    const isWarnQuake = this.quakeWarningTimer > 0 && !this.activeLayout.isTraining;
    const isCritTime = this.sectorTimeLimit > 0 && this.sectorTimeRemaining <= 20 && this.sectorTimeRemaining > 0;
    const isWarnTime = this.sectorTimeLimit > 0 && this.sectorTimeRemaining <= 45 && this.sectorTimeRemaining > 20;

    if (!isDangerQuake && !isWarnQuake && !isCritTime && !isWarnTime) return;

    const crimson = isDangerQuake || isCritTime;
    const speed = crimson ? 9.5 : 5.2;
    const pulse = this.prefersReducedMotion ? 0.65 : 0.4 + 0.6 * (0.5 + 0.5 * Math.sin(this.globalTime * speed));
    const borderAlpha = crimson ? 0.38 * pulse + 0.14 : 0.28 * pulse + 0.08;
    const color = crimson ? `rgba(239, 68, 68, ${borderAlpha.toFixed(3)})` : `rgba(245, 158, 11, ${borderAlpha.toFixed(3)})`;

    ctx.save();
    ctx.strokeStyle = color;
    ctx.lineWidth = crimson ? 6 : 4;
    ctx.strokeRect(59, 81, 1162, 596);

    // Subtle pulsing corner hazard beacons on the building frame
    const corners = [
      [64, 86],
      [1216, 86],
      [64, 672],
      [1216, 672],
    ];
    for (const [bx, by] of corners) {
      const r = crimson ? 26 : 18;
      const g = ctx.createRadialGradient(bx, by, 2, bx, by, r);
      g.addColorStop(0, crimson ? `rgba(239, 68, 68, ${(0.55 * pulse).toFixed(3)})` : `rgba(245, 158, 11, ${(0.42 * pulse).toFixed(3)})`);
      g.addColorStop(1, "rgba(0, 0, 0, 0)");
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(bx, by, r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  _drawDustClouds(ctx) {
    for (const c of this.dustClouds) {
      const alpha = clamp(c.life / c.maxLife, 0, 1);
      ctx.save();
      ctx.globalAlpha = alpha;
      const g = ctx.createRadialGradient(c.x, c.y, 2, c.x, c.y, c.radius);
      g.addColorStop(0, c.color);
      g.addColorStop(1, "rgba(100, 116, 139, 0)");
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(c.x, c.y, c.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  _drawRescueEffects(ctx) {
    for (const ef of this.rescueEffects) {
      if (ef.delay > 0) continue;
      const alpha = clamp(ef.life / ef.maxLife, 0, 1);
      ctx.save();
      if (ef.kind === "save") {
        // Subtle radiant emerald extraction glow
        const g = ctx.createRadialGradient(ef.x, ef.y, 4, ef.x, ef.y, ef.radius);
        g.addColorStop(0, `rgba(16, 185, 129, ${(alpha * 0.3).toFixed(3)})`);
        g.addColorStop(1, "rgba(16, 185, 129, 0)");
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(ef.x, ef.y, ef.radius, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.strokeStyle = ef.color;
      ctx.globalAlpha = alpha * 0.9;
      ctx.lineWidth = ef.kind === "save" ? 3.2 : 2.2;
      ctx.beginPath();
      ctx.arc(ef.x, ef.y, ef.radius, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
  }

  _drawParticles(ctx) {
    for (const pt of this.particles) {
      const alpha = clamp(pt.life / pt.maxLife, 0, 1);
      ctx.globalAlpha = alpha;
      ctx.fillStyle = pt.color;
      ctx.fillRect(pt.x - pt.size / 2, pt.y - pt.size / 2, pt.size, pt.size);
    }
    ctx.globalAlpha = 1;
  }

  _drawFloatTexts(ctx) {
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    for (const ft of this.floatTexts) {
      ctx.globalAlpha = clamp(ft.life / ft.maxLife, 0, 1);
      ctx.font = "700 12px 'IBM Plex Mono', monospace";
      ctx.fillStyle = "#0b0f14";
      ctx.fillText(ft.text, ft.x + 1, ft.y + 1);
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, ft.x, ft.y);
    }
    ctx.globalAlpha = 1;
  }

  _drawAmbientDust(ctx) {
    ctx.fillStyle = "#e2e8f0";
    for (const d of this.ambientDust) {
      ctx.globalAlpha = d.a;
      ctx.beginPath();
      ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }
}

window.addEventListener("DOMContentLoaded", () => {
  new EarthquakeGame();
});
