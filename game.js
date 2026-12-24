/**
 * G0979: Earthquake Response
 * Core HTML5 Canvas engine, simulation loop, procedural audio, and UI bindings.
 */

const STORAGE_BEST_KEY = "g0979_earthquake_best_score";
const STORAGE_MUTE_KEY = "g0979_earthquake_muted";

const WORLD_WIDTH = 1640;
const WORLD_HEIGHT = 1040;
const MAX_LOSSES = 3;
const MAX_CARRY = 2;
const TOTAL_SECTORS = 3;

const SAFE_ZONE = {
  x: WORLD_WIDTH / 2,
  y: WORLD_HEIGHT - 190,
  radius: 92,
};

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
    name: "Sector 1",
    survivorsTotal: 5,
    trappedCount: 2,
    quakeInterval: 19,
    debrisPerQuake: 2,
    ventCount: 2,
    drainRate: 1.55,
  },
  {
    name: "Sector 2",
    survivorsTotal: 7,
    trappedCount: 4,
    quakeInterval: 15.5,
    debrisPerQuake: 3,
    ventCount: 3,
    drainRate: 1.85,
  },
  {
    name: "Sector 3",
    survivorsTotal: 9,
    trappedCount: 5,
    quakeInterval: 13,
    debrisPerQuake: 4,
    ventCount: 4,
    drainRate: 2.15,
  },
];

// Deterministic urban block geometry with wide navigable rescue corridors
const BUILDINGS = [
  { x: 100, y: 90, w: 300, h: 190, label: "A-1", damage: 0.35 },
  { x: 520, y: 75, w: 260, h: 175, label: "B-2", damage: 0.6 },
  { x: 900, y: 75, w: 260, h: 175, label: "C-1", damage: 0.4 },
  { x: 1270, y: 90, w: 270, h: 210, label: "D-4", damage: 0.7 },

  { x: 95, y: 400, w: 230, h: 220, label: "A-3", damage: 0.5 },
  { x: 470, y: 390, w: 250, h: 165, label: "M-1", damage: 0.45 },
  { x: 920, y: 390, w: 250, h: 165, label: "M-2", damage: 0.55 },
  { x: 1315, y: 410, w: 230, h: 220, label: "D-2", damage: 0.3 },

  { x: 110, y: 750, w: 280, h: 185, label: "S-1", damage: 0.25 },
  { x: 1250, y: 750, w: 280, h: 185, label: "S-4", damage: 0.4 },
];

// Precomputed spawn points strictly inside wide streets & courtyards
const SURVIVOR_SPAWN_POINTS = [
  { x: 448, y: 205 },
  { x: 840, y: 180 },
  { x: 1212, y: 210 },
  { x: 250, y: 340 },
  { x: 600, y: 325 },
  { x: 1050, y: 325 },
  { x: 1410, y: 350 },
  { x: 395, y: 505 },
  { x: 820, y: 475 },
  { x: 1245, y: 515 },
  { x: 250, y: 685 },
  { x: 545, y: 645 },
  { x: 1110, y: 645 },
  { x: 1415, y: 690 },
  { x: 465, y: 865 },
  { x: 1175, y: 865 },
];

const VENT_POINTS = [
  { x: 600, y: 295, cycle: 7.5, offset: 1.5 },
  { x: 1050, y: 295, cycle: 8.2, offset: 4.1 },
  { x: 410, y: 625, cycle: 6.8, offset: 2.2 },
  { x: 1230, y: 625, cycle: 7.1, offset: 5.0 },
];

const MEDKIT_POINTS = [
  { x: 840, y: 615 },
  { x: 455, y: 345 },
  { x: 1200, y: 345 },
  { x: 650, y: 840 },
  { x: 1030, y: 840 },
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
 * Procedural Web Audio FX synthesizer (no external audio files required).
 */
class SoundEngine {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.noiseBuffer = null;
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

  toggleMute() {
    this.muted = !this.muted;
    try {
      localStorage.setItem(STORAGE_MUTE_KEY, this.muted ? "1" : "0");
    } catch {
      // Ignore storage failures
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
    this.playNoiseBurst(0.08, 900, 0.09);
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

    this.state = GameState.TITLE;
    this.difficulty = "standard";
    this.sectorIndex = 0;
    this.score = 0;
    this.bestScore = this._loadBestScore();
    this.totalSaved = 0;
    this.totalLosses = 0;
    this.sectorSaved = 0;
    this.sectorRubbleCleared = 0;
    this.elapsedTime = 0;

    this.lastFrameTime = 0;
    this.rafId = null;
    this.dpr = 1;
    this.viewW = window.innerWidth;
    this.viewH = window.innerHeight;

    // Camera & feel
    this.camX = WORLD_WIDTH / 2;
    this.camY = WORLD_HEIGHT / 2;
    this.shakeTime = 0;
    this.shakeMagnitude = 0;
    this.hitstopTimer = 0;
    this.flashAlpha = 0;
    this.globalTime = 0;

    // World entities
    this.player = this._createPlayer();
    this.survivors = [];
    this.rubble = [];
    this.debrisStrikes = [];
    this.vents = [];
    this.medkits = [];
    this.craters = [];
    this.particles = [];
    this.floatTexts = [];
    this.cracks = [];

    // Quake cycle
    this.quakeCooldown = 14;
    this.quakeWarningTimer = 0;
    this.quakeActiveTimer = 0;
    this.quakeSpawnTimer = 0;
    this.medkitSpawnTimer = 14;
    this.chipSoundTimer = 0;

    // Input state
    this.heldKeys = new Set();
    this.justPressed = new Set();
    this.actionBufferTimer = 0;

    // Ambient title demo sparks/dust
    this.ambientDust = Array.from({ length: 28 }, (_, i) => ({
      x: (i * 197) % WORLD_WIDTH,
      y: (i * 131) % WORLD_HEIGHT,
      r: 1 + (i % 3) * 0.9,
      vx: 8 + (i % 5) * 4,
      vy: 3 + (i % 4) * 2.5,
      a: 0.1 + (i % 4) * 0.05,
    }));

    this._bindDOM();
    this._bindEvents();
    this._generateDistrictCracks(101);
    this._updateMuteIcons();
    this._updateTitleBest();
    this._handleResize();

    this.lastFrameTime = performance.now();
    this.rafId = requestAnimationFrame((t) => this._loop(t));
  }

  _createPlayer() {
    return {
      x: SAFE_ZONE.x,
      y: SAFE_ZONE.y,
      vx: 0,
      vy: 0,
      radius: 17,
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
        // Ignore storage errors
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

    this.elHudSector = document.getElementById("hud-sector");
    this.elHudSaved = document.getElementById("hud-saved");
    this.elHudCarrying = document.getElementById("hud-carrying");
    this.elHudLosses = document.getElementById("hud-losses");
    this.elHudHpFill = document.getElementById("hud-hp-fill");
    this.elHudHpText = document.getElementById("hud-hp-text");
    this.elHudScore = document.getElementById("hud-score");
    this.elHudTimer = document.getElementById("hud-timer");
    this.elQuakeBanner = document.getElementById("quake-banner");
    this.elQuakeBannerText = document.getElementById("quake-banner-text");
    this.elActionHint = document.getElementById("action-hint");
    this.elActionHintText = document.getElementById("action-hint-text");
    this.elTitleBest = document.getElementById("title-best-score");

    this.elSectorTitle = document.getElementById("sector-title");
    this.elSectorSaved = document.getElementById("sector-saved");
    this.elSectorRubble = document.getElementById("sector-rubble");
    this.elSectorScore = document.getElementById("sector-score");

    this.elEndKicker = document.getElementById("end-kicker");
    this.elEndTitle = document.getElementById("end-title");
    this.elEndDesc = document.getElementById("end-desc");
    this.elEndSaved = document.getElementById("end-saved");
    this.elEndLosses = document.getElementById("end-losses");
    this.elEndScore = document.getElementById("end-score");
    this.elEndBest = document.getElementById("end-best");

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
    document.getElementById("btn-pause").addEventListener("click", () => this.togglePause());
    document.getElementById("btn-resume").addEventListener("click", () => this.togglePause());
    document.getElementById("btn-restart-pause").addEventListener("click", () => {
      this.sound.unlock();
      this.startNewGame();
    });
    document.getElementById("btn-exit-title").addEventListener("click", () => this.returnToTitle());
    document.getElementById("btn-next-sector").addEventListener("click", () => {
      this.sound.unlock();
      this.startSector(this.sectorIndex + 1);
    });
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
    if (onIcon && offIcon) {
      onIcon.hidden = muted;
      offIcon.hidden = !muted;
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

  setState(next) {
    this.state = next;
    this.elTitleScreen.hidden = next !== GameState.TITLE;
    this.elHud.hidden = next === GameState.TITLE;
    this.elPauseModal.hidden = next !== GameState.PAUSED;
    this.elSectorModal.hidden = next !== GameState.SECTOR_CLEAR;
    this.elEndModal.hidden = next !== GameState.VICTORY && next !== GameState.GAME_OVER;
    this.heldKeys.clear();
  }

  startNewGame() {
    this.score = 0;
    this.totalSaved = 0;
    this.totalLosses = 0;
    this.elapsedTime = 0;
    this.sectorIndex = 0;
    this.sound.playStart();
    this.startSector(0);
  }

  returnToTitle() {
    this.setState(GameState.TITLE);
    this._updateTitleBest();
  }

  togglePause() {
    if (this.state === GameState.PLAYING) {
      this.setState(GameState.PAUSED);
    } else if (this.state === GameState.PAUSED) {
      this.setState(GameState.PLAYING);
      this.lastFrameTime = performance.now();
    }
  }

  startSector(index) {
    this.sectorIndex = clamp(index, 0, TOTAL_SECTORS - 1);
    const cfg = SECTOR_CONFIGS[this.sectorIndex];
    const intenseMul = this.difficulty === "intense" ? 0.78 : 1;

    this.sectorSaved = 0;
    this.sectorRubbleCleared = 0;
    this.player = this._createPlayer();
    this.camX = this.player.x;
    this.camY = this.player.y - 60;
    this.shakeTime = 0;
    this.hitstopTimer = 0;
    this.flashAlpha = 0;

    this.survivors = [];
    this.rubble = [];
    this.debrisStrikes = [];
    this.craters = [];
    this.medkits = [];
    this.particles = [];
    this.floatTexts = [];

    this._generateDistrictCracks(300 + this.sectorIndex * 71);

    // Pick shuffled spawn points
    const rng = seededRandom(Math.floor(Math.random() * 999999) + this.sectorIndex * 17);
    const pool = [...SURVIVOR_SPAWN_POINTS];
    for (let i = pool.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [pool[i], pool[j]] = [pool[j], pool[i]];
    }

    for (let i = 0; i < cfg.survivorsTotal; i++) {
      const pt = pool[i % pool.length];
      const trapped = i < cfg.trappedCount;
      const survivorId = i + 1;
      let rubbleId = null;

      if (trapped) {
        rubbleId = survivorId * 10;
        this.rubble.push({
          id: rubbleId,
          x: pt.x,
          y: pt.y,
          radius: 30,
          hp: 100,
          maxHp: 100,
          seed: Math.floor(rng() * 1000),
          hitFlash: 0,
          hasSurvivor: true,
        });
      }

      this.survivors.push({
        id: survivorId,
        x: pt.x,
        y: pt.y,
        homeX: pt.x,
        homeY: pt.y,
        radius: 13,
        trapped,
        rubbleId,
        state: "waiting", // waiting | carried | rescued | lost
        stability: 100,
        drainRate: cfg.drainRate * (this.difficulty === "intense" ? 1.25 : 1),
        wavePhase: rng() * Math.PI * 2,
        pulsePhase: rng() * Math.PI * 2,
      });
    }

    // Add 3 extra loose rubble obstacles for authentic disaster terrain
    for (let i = 0; i < 3; i++) {
      const pt = pool[cfg.survivorsTotal + i];
      if (!pt) continue;
      this.rubble.push({
        id: 900 + i,
        x: pt.x,
        y: pt.y,
        radius: 26,
        hp: 70,
        maxHp: 70,
        seed: Math.floor(rng() * 1000),
        hitFlash: 0,
        hasSurvivor: false,
      });
    }

    // Configure gas/steam vents
    this.vents = VENT_POINTS.slice(0, cfg.ventCount).map((vp, idx) => ({
      x: vp.x,
      y: vp.y,
      radius: 48,
      cycle: vp.cycle * intenseMul,
      timer: vp.offset % (vp.cycle * intenseMul),
      state: "idle", // idle | warning | active
      id: idx,
    }));

    // Initial medkit at mid corridor
    this.medkits.push({ x: MEDKIT_POINTS[0].x, y: MEDKIT_POINTS[0].y, radius: 15, pulse: 0 });
    this.medkitSpawnTimer = 18;

    this.quakeCooldown = cfg.quakeInterval * intenseMul * 0.72;
    this.quakeWarningTimer = 0;
    this.quakeActiveTimer = 0;
    this.quakeSpawnTimer = 0;

    this.elQuakeBanner.hidden = true;
    this.elActionHint.hidden = true;
    this.setState(GameState.PLAYING);
    this._syncHUD();
  }

  _generateDistrictCracks(seed) {
    const rng = seededRandom(seed);
    this.cracks = [];
    for (let i = 0; i < 24; i++) {
      let cx = 80 + rng() * (WORLD_WIDTH - 160);
      let cy = 80 + rng() * (WORLD_HEIGHT - 160);
      const pts = [{ x: cx, y: cy }];
      const segs = 3 + Math.floor(rng() * 4);
      let ang = rng() * Math.PI * 2;
      for (let s = 0; s < segs; s++) {
        ang += (rng() - 0.5) * 1.1;
        const len = 26 + rng() * 42;
        cx += Math.cos(ang) * len;
        cy += Math.sin(ang) * len;
        pts.push({ x: cx, y: cy });
      }
      this.cracks.push(pts);
    }
  }

  _loop(now) {
    const rawDt = (now - this.lastFrameTime) / 1000;
    this.lastFrameTime = now;
    const dt = Math.min(Math.max(rawDt, 0), 0.05);

    this.globalTime += dt;

    if (this.state === GameState.PLAYING) {
      if (this.hitstopTimer > 0) {
        this.hitstopTimer -= dt;
      } else {
        this._update(dt);
      }
    } else if (this.state === GameState.TITLE) {
      this._updateAmbientDust(dt);
    }

    this._render();
    this.justPressed.clear();
    this.rafId = requestAnimationFrame((t) => this._loop(t));
  }

  _updateAmbientDust(dt) {
    for (const d of this.ambientDust) {
      d.x = (d.x + d.vx * dt) % WORLD_WIDTH;
      d.y = (d.y + d.vy * dt) % WORLD_HEIGHT;
    }
  }

  _update(dt) {
    this.elapsedTime += dt;
    this._updateAmbientDust(dt);

    if (this.actionBufferTimer > 0) this.actionBufferTimer -= dt;
    if (this.shakeTime > 0) this.shakeTime = Math.max(0, this.shakeTime - dt);
    if (this.flashAlpha > 0) this.flashAlpha = Math.max(0, this.flashAlpha - dt * 2.8);

    this._updatePlayer(dt);
    this._updateQuakeCycle(dt);
    this._updateDebrisStrikes(dt);
    this._updateVents(dt);
    this._updateSurvivors(dt);
    this._updateMedkits(dt);
    this._updateParticles(dt);
    this._updateFloatTexts(dt);

    // Smooth camera follow clamped nicely to world edges (centers on ultrawide screens)
    const minCamX = Math.min(WORLD_WIDTH / 2, this.viewW * 0.34);
    const maxCamX = Math.max(WORLD_WIDTH / 2, WORLD_WIDTH - this.viewW * 0.34);
    const minCamY = Math.min(WORLD_HEIGHT / 2, this.viewH * 0.34);
    const maxCamY = Math.max(WORLD_HEIGHT / 2, WORLD_HEIGHT - this.viewH * 0.34);
    const targetX = clamp(this.player.x, minCamX, maxCamX);
    const targetY = clamp(this.player.y, minCamY, maxCamY);
    const lerp = 1 - Math.exp(-7.5 * dt);
    this.camX += (targetX - this.camX) * lerp;
    this.camY += (targetY - this.camY) * lerp;

    // Check sector clear / victory / loss conditions
    this._checkOutcome();
    this._syncHUD();
  }

  _updatePlayer(dt) {
    const p = this.player;
    if (p.hitFlash > 0) p.hitFlash = Math.max(0, p.hitFlash - dt * 4);
    if (p.invulnTimer > 0) p.invulnTimer = Math.max(0, p.invulnTimer - dt);
    p.squash += (1 - p.squash) * Math.min(1, dt * 12);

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

    const carryPenalty = p.carrying.length * 24;
    const baseSpeed = 248 - carryPenalty;
    const speed = sprinting ? baseSpeed * 1.44 : baseSpeed;

    const accel = moving ? 13 : 11;
    p.vx += (ix * speed - p.vx) * Math.min(1, accel * dt);
    p.vy += (iy * speed - p.vy) * Math.min(1, accel * dt);

    p.x += p.vx * dt;
    p.y += p.vy * dt;

    if (moving) {
      const targetAngle = Math.atan2(iy, ix);
      let diff = targetAngle - p.angle;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      p.angle += diff * Math.min(1, 12 * dt);
      p.stride += dt * (sprinting ? 14 : 9.5);
    }

    // Clamp inside world perimeter
    const pad = 28;
    p.x = clamp(p.x, pad, WORLD_WIDTH - pad);
    p.y = clamp(p.y, pad, WORLD_HEIGHT - pad);

    // Resolve sliding collisions against buildings
    for (const b of BUILDINGS) {
      this._pushCircleFromRect(p, b);
    }

    // Resolve soft collisions against intact rubble piles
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

    // Contextual rubble clearing action (Space / E)
    const holdingAction =
      this.heldKeys.has("Space") || this.heldKeys.has("KeyE") || this.actionBufferTimer > 0;
    let nearestRubble = null;
    let nearestDist = 72;
    for (const r of this.rubble) {
      const d = dist(p.x, p.y, r.x, r.y);
      if (d < nearestDist) {
        nearestDist = d;
        nearestRubble = r;
      }
    }

    if (nearestRubble && holdingAction) {
      p.clearingTargetId = nearestRubble.id;
      const clearPower = 92; // clears standard rubble in ~1.1s
      nearestRubble.hp -= clearPower * dt;
      nearestRubble.hitFlash = 0.45;
      this.chipSoundTimer -= dt;
      if (this.chipSoundTimer <= 0) {
        this.chipSoundTimer = 0.14;
        this.sound.playChip();
        this._spawnDust(nearestRubble.x, nearestRubble.y, 4, "#a8a29e", 75);
      }

      if (nearestRubble.hp <= 0) {
        this._breakRubble(nearestRubble);
        p.clearingTargetId = null;
        this.actionBufferTimer = 0;
      }
    } else {
      p.clearingTargetId = null;
    }

    // Update contextual bottom prompt (only when meaningful)
    if (nearestRubble) {
      this.elActionHint.hidden = false;
      this.elActionHintText.textContent = nearestRubble.hasSurvivor
        ? "Hold Space to free trapped survivor"
        : "Hold Space to clear rubble";
    } else if (p.carrying.length > 0 && dist(p.x, p.y, SAFE_ZONE.x, SAFE_ZONE.y) > SAFE_ZONE.radius) {
      this.elActionHint.hidden = false;
      this.elActionHintText.textContent = "Return to the emerald H-Pad to extract";
    } else {
      this.elActionHint.hidden = true;
    }

    // Follow positions for carried survivors
    p.carrying.forEach((sid, idx) => {
      const s = this.survivors.find((item) => item.id === sid);
      if (!s) return;
      const sideAngle = p.angle + Math.PI + (idx === 0 ? -0.52 : 0.52);
      const tx = p.x + Math.cos(sideAngle) * 28;
      const ty = p.y + Math.sin(sideAngle) * 28;
      s.x += (tx - s.x) * Math.min(1, 14 * dt);
      s.y += (ty - s.y) * Math.min(1, 14 * dt);
    });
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
    this.score += rubbleItem.hasSurvivor ? 120 : 60;
    this.sound.playRubbleBreak();
    this._triggerShake(0.24, 6);
    this.hitstopTimer = 0.04;
    this.player.squash = 1.16;
    this._spawnDust(rubbleItem.x, rubbleItem.y, 18, "#cbd5e1", 150);
    this._spawnDust(rubbleItem.x, rubbleItem.y, 10, "#f59e0b", 120);
    this._addFloatText(
      rubbleItem.x,
      rubbleItem.y - 18,
      rubbleItem.hasSurvivor ? "FREED +120" : "CLEARED +60",
      "#f59e0b"
    );

    if (rubbleItem.hasSurvivor) {
      const surv = this.survivors.find((s) => s.rubbleId === rubbleItem.id);
      if (surv) {
        surv.trapped = false;
        surv.stability = Math.min(100, surv.stability + 18);
      }
    }
  }

  _updateQuakeCycle(dt) {
    const cfg = SECTOR_CONFIGS[this.sectorIndex];
    const intenseMul = this.difficulty === "intense" ? 0.78 : 1;

    if (this.quakeActiveTimer > 0) {
      this.quakeActiveTimer -= dt;
      this.quakeSpawnTimer -= dt;
      this.shakeTime = Math.max(this.shakeTime, 0.14);
      this.shakeMagnitude = Math.max(this.shakeMagnitude, 4.2);
      this.elQuakeBanner.hidden = false;
      this.elQuakeBannerText.textContent = "Aftershock in progress — watch falling zones";

      if (this.quakeSpawnTimer <= 0) {
        this._spawnDebrisStrike();
        this.quakeSpawnTimer = 0.95;
      }

      if (this.quakeActiveTimer <= 0) {
        this.quakeCooldown = cfg.quakeInterval * intenseMul;
        this.elQuakeBanner.hidden = true;
      }
      return;
    }

    if (this.quakeWarningTimer > 0) {
      this.quakeWarningTimer -= dt;
      this.shakeTime = Math.max(this.shakeTime, 0.1);
      this.shakeMagnitude = Math.max(this.shakeMagnitude, 1.8);
      this.elQuakeBanner.hidden = false;
      this.elQuakeBannerText.textContent = `Aftershock warning · ${this.quakeWarningTimer.toFixed(1)}s`;
      if (this.quakeWarningTimer <= 0) {
        this.quakeActiveTimer = 3.2;
        this.quakeSpawnTimer = 0.1;
      }
      return;
    }

    this.elQuakeBanner.hidden = true;
    this.quakeCooldown -= dt;
    if (this.quakeCooldown <= 0) {
      this.quakeWarningTimer = 2.0;
      this.sound.playQuakeWarning();
    }
  }

  _spawnDebrisStrike() {
    // Drop near player (fair dodge distance) or along random corridor, never directly inside safe zone center
    const offsetAng = Math.random() * Math.PI * 2;
    const offsetDist = 45 + Math.random() * 190;
    let tx = clamp(this.player.x + Math.cos(offsetAng) * offsetDist, 120, WORLD_WIDTH - 120);
    let ty = clamp(this.player.y + Math.sin(offsetAng) * offsetDist, 120, WORLD_HEIGHT - 120);

    if (dist(tx, ty, SAFE_ZONE.x, SAFE_ZONE.y) < SAFE_ZONE.radius + 35) {
      ty -= 150;
    }

    this.debrisStrikes.push({
      x: tx,
      y: ty,
      radius: 56 + (this.difficulty === "intense" ? 8 : 0),
      timer: 1.75,
      duration: 1.75,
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
    this.sound.playImpact();
    this._triggerShake(0.32, 9.5);
    this.hitstopTimer = 0.045;
    this.flashAlpha = 0.18;
    this.craters.push({ x: strike.x, y: strike.y, radius: strike.radius * 0.52, alpha: 0.72 });
    if (this.craters.length > 18) this.craters.shift();
    this._spawnDust(strike.x, strike.y, 20, "#94a3b8", 185);
    this._spawnDust(strike.x, strike.y, 8, "#ef4444", 120);

    const d = dist(this.player.x, this.player.y, strike.x, strike.y);
    if (d < strike.radius + this.player.radius * 0.5) {
      this._damagePlayer(22, strike.x, strike.y);
    }
  }

  _updateVents(dt) {
    for (const v of this.vents) {
      v.timer = (v.timer + dt) % v.cycle;
      const warnStart = v.cycle - 2.6;
      const activeStart = v.cycle - 1.1;

      if (v.timer >= activeStart) {
        v.state = "active";
        if (Math.random() < 0.45) {
          this._spawnDust(v.x, v.y, 1, "#f59e0b", 95);
        }
        if (dist(this.player.x, this.player.y, v.x, v.y) < v.radius + this.player.radius * 0.4) {
          this._damagePlayer(14, v.x, v.y);
        }
      } else if (v.timer >= warnStart) {
        v.state = "warning";
      } else {
        v.state = "idle";
      }
    }
  }

  _damagePlayer(amount, sourceX, sourceY) {
    const p = this.player;
    if (p.invulnTimer > 0) return;

    p.hp = Math.max(0, p.hp - amount);
    p.invulnTimer = 0.75;
    p.hitFlash = 1;
    p.squash = 0.84;
    this.flashAlpha = 0.24;
    this.sound.playDamage();
    this._triggerShake(0.28, 8);

    const dx = p.x - sourceX;
    const dy = p.y - sourceY;
    const len = Math.max(1, Math.hypot(dx, dy));
    p.vx += (dx / len) * 280;
    p.vy += (dy / len) * 280;
    this._addFloatText(p.x, p.y - 24, `-${amount} HP`, "#ef4444");
  }

  _updateSurvivors(dt) {
    const p = this.player;
    const quakeMult = this.quakeActiveTimer > 0 ? 1.85 : 1;

    for (const s of this.survivors) {
      s.wavePhase += dt * 4.5;
      s.pulsePhase += dt * 3.2;

      if (s.state === "waiting") {
        // Stability drains faster while trapped or during aftershocks
        const trapMult = s.trapped ? 1.15 : 0.8;
        s.stability = Math.max(0, s.stability - s.drainRate * trapMult * quakeMult * dt);

        if (s.stability <= 0) {
          s.state = "lost";
          this.totalLosses += 1;
          this._addFloatText(s.x, s.y - 16, "LOST", "#ef4444");
          continue;
        }

        // Smooth automatic pickup when responder reaches an exposed survivor
        if (
          !s.trapped &&
          p.carrying.length < MAX_CARRY &&
          dist(p.x, p.y, s.x, s.y) < p.radius + s.radius + 14
        ) {
          s.state = "carried";
          p.carrying.push(s.id);
          p.squash = 1.12;
          this.sound.playPickup();
          this._spawnDust(s.x, s.y, 10, "#10b981", 80);
          this._addFloatText(s.x, s.y - 20, "ESCORTING", "#10b981");
        }
      } else if (s.state === "carried") {
        // Deliver safely to emerald Helipad
        if (dist(p.x, p.y, SAFE_ZONE.x, SAFE_ZONE.y) < SAFE_ZONE.radius - 10) {
          s.state = "rescued";
          p.carrying = p.carrying.filter((id) => id !== s.id);
          this.sectorSaved += 1;
          this.totalSaved += 1;
          const bonus = Math.round(250 + s.stability * 2);
          this.score += bonus;
          p.hp = Math.min(p.maxHp, p.hp + 8);
          this.sound.playExtract();
          this._spawnDust(SAFE_ZONE.x, SAFE_ZONE.y, 16, "#10b981", 130);
          this._addFloatText(SAFE_ZONE.x, SAFE_ZONE.y - 28, `SAVED +${bonus}`, "#10b981");
        }
      }
    }
  }

  _updateMedkits(dt) {
    this.medkitSpawnTimer -= dt;
    if (this.medkitSpawnTimer <= 0 && this.medkits.length < 2) {
      this.medkitSpawnTimer = 22;
      const pt = MEDKIT_POINTS[Math.floor(Math.random() * MEDKIT_POINTS.length)];
      this.medkits.push({ x: pt.x, y: pt.y, radius: 15, pulse: 0 });
    }

    for (let i = this.medkits.length - 1; i >= 0; i--) {
      const m = this.medkits[i];
      m.pulse += dt * 4;
      if (dist(this.player.x, this.player.y, m.x, m.y) < this.player.radius + m.radius + 8) {
        this.player.hp = Math.min(this.player.maxHp, this.player.hp + 30);
        this.player.stamina = this.player.maxStamina;
        this.sound.playMedkit();
        this._spawnDust(m.x, m.y, 12, "#10b981", 90);
        this._addFloatText(m.x, m.y - 16, "+30 HP", "#10b981");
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
        size: 2.5 + Math.random() * 4.5,
        life: 0.35 + Math.random() * 0.45,
        maxLife: 0.8,
        color,
      });
    }
    if (this.particles.length > 220) {
      this.particles.splice(0, this.particles.length - 220);
    }
  }

  _addFloatText(x, y, text, color) {
    this.floatTexts.push({ x, y, text, color, life: 1.0, maxLife: 1.0 });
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
      ft.y -= 36 * dt;
      ft.life -= dt;
      if (ft.life <= 0) this.floatTexts.splice(i, 1);
    }
  }

  _triggerShake(duration, magnitude) {
    this.shakeTime = Math.max(this.shakeTime, duration);
    this.shakeMagnitude = Math.max(this.shakeMagnitude, magnitude);
  }

  _checkOutcome() {
    if (this.player.hp <= 0 || this.totalLosses >= MAX_LOSSES) {
      this._saveBestScore();
      this.sound.playGameOver();
      this.elEndKicker.textContent = "Mission Failed";
      this.elEndKicker.className = "modal-kicker kicker-crimson";
      this.elEndTitle.textContent =
        this.player.hp <= 0 ? "Unit Incapacitated" : "Casualty Limit Reached";
      this.elEndDesc.textContent =
        this.player.hp <= 0
          ? "Responder suit failed under sustained impact. Regroup and redeploy."
          : "Three survivors were lost before extraction could be completed.";
      this.elEndSaved.textContent = String(this.totalSaved);
      this.elEndLosses.textContent = String(this.totalLosses);
      this.elEndScore.textContent = this.score.toLocaleString();
      this.elEndBest.textContent = this.bestScore.toLocaleString();
      this.setState(GameState.GAME_OVER);
      return;
    }

    const remaining = this.survivors.some(
      (s) => s.state === "waiting" || s.state === "carried"
    );
    if (!remaining) {
      if (this.sectorIndex + 1 < TOTAL_SECTORS) {
        this.sound.playSectorClear();
        this.elSectorTitle.textContent = `${SECTOR_CONFIGS[this.sectorIndex].name} Cleared`;
        this.elSectorSaved.textContent = String(this.sectorSaved);
        this.elSectorRubble.textContent = String(this.sectorRubbleCleared);
        this.elSectorScore.textContent = this.score.toLocaleString();
        this.setState(GameState.SECTOR_CLEAR);
      } else {
        this.score += 500;
        this._saveBestScore();
        this.sound.playSectorClear();
        this.elEndKicker.textContent = "Mission Complete";
        this.elEndKicker.className = "modal-kicker kicker-emerald";
        this.elEndTitle.textContent = "All Sectors Secured";
        this.elEndDesc.textContent =
          "Emergency extraction complete across every damaged district.";
        this.elEndSaved.textContent = String(this.totalSaved);
        this.elEndLosses.textContent = String(this.totalLosses);
        this.elEndScore.textContent = this.score.toLocaleString();
        this.elEndBest.textContent = this.bestScore.toLocaleString();
        this.setState(GameState.VICTORY);
      }
    }
  }

  _syncHUD() {
    const cfg = SECTOR_CONFIGS[this.sectorIndex];
    this.elHudSector.textContent = `${this.sectorIndex + 1} / ${TOTAL_SECTORS}`;
    this.elHudSaved.textContent = `${this.sectorSaved} / ${cfg.survivorsTotal}`;
    this.elHudCarrying.textContent = `${this.player.carrying.length} / ${MAX_CARRY}`;
    this.elHudLosses.textContent = `${this.totalLosses} / ${MAX_LOSSES}`;

    const hpPct = clamp(this.player.hp / this.player.maxHp, 0, 1);
    this.elHudHpFill.style.transform = `scaleX(${hpPct})`;
    this.elHudHpFill.style.backgroundColor =
      hpPct > 0.5 ? "#10b981" : hpPct > 0.25 ? "#f59e0b" : "#ef4444";
    this.elHudHpText.textContent = String(Math.round(this.player.hp));

    this.elHudScore.textContent = this.score.toLocaleString();
    this.elHudTimer.textContent = formatTime(this.elapsedTime);
  }

  /* ===========================
     RENDERING
     =========================== */
  _render() {
    const ctx = this.ctx;
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);

    // Base dark slate background
    ctx.fillStyle = "#0b0f14";
    ctx.fillRect(0, 0, this.viewW, this.viewH);

    // Compute shake offset
    let sx = 0;
    let sy = 0;
    if (this.shakeTime > 0) {
      const m = this.shakeMagnitude * Math.min(1, this.shakeTime * 5);
      sx = (Math.random() * 2 - 1) * m;
      sy = (Math.random() * 2 - 1) * m;
    }

    ctx.save();
    ctx.translate(
      Math.round(this.viewW / 2 - this.camX + sx),
      Math.round(this.viewH / 2 - this.camY + sy)
    );

    this._drawDistrictGround(ctx);
    this._drawCraters(ctx);
    this._drawSafeZone(ctx);
    this._drawVents(ctx);
    this._drawDebrisTelegraphs(ctx);
    this._drawBuildings(ctx);
    this._drawRubble(ctx);
    this._drawMedkits(ctx);
    this._drawSurvivors(ctx);
    this._drawPlayer(ctx);
    this._drawParticles(ctx);
    this._drawFloatTexts(ctx);
    this._drawAmbientDust(ctx);

    ctx.restore();

    // Off-screen guidance chevrons during active play
    if (this.state === GameState.PLAYING) {
      this._drawEdgeIndicators(ctx);
    }

    // Brief subtle screen impact flash
    if (this.flashAlpha > 0) {
      ctx.fillStyle = `rgba(245, 224, 195, ${this.flashAlpha.toFixed(3)})`;
      ctx.fillRect(0, 0, this.viewW, this.viewH);
    }
  }

  _drawDistrictGround(ctx) {
    // District perimeter slab
    ctx.fillStyle = "#131921";
    ctx.fillRect(0, 0, WORLD_WIDTH, WORLD_HEIGHT);

    // Subtle concrete grid paving
    ctx.strokeStyle = "rgba(148, 163, 184, 0.05)";
    ctx.lineWidth = 1;
    for (let x = 0; x <= WORLD_WIDTH; x += 80) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, WORLD_HEIGHT);
      ctx.stroke();
    }
    for (let y = 0; y <= WORLD_HEIGHT; y += 80) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(WORLD_WIDTH, y);
      ctx.stroke();
    }

    // Main asphalt road avenues
    ctx.fillStyle = "#1a222c";
    // Horizontal avenues
    ctx.fillRect(0, 290, WORLD_WIDTH, 90);
    ctx.fillRect(0, 620, WORLD_WIDTH, 96);
    // Vertical avenues
    ctx.fillRect(398, 0, 74, WORLD_HEIGHT);
    ctx.fillRect(780, 0, 120, WORLD_HEIGHT);
    ctx.fillRect(1170, 0, 74, WORLD_HEIGHT);

    // Dashed amber-slate center road markings
    ctx.save();
    ctx.strokeStyle = "rgba(245, 158, 11, 0.28)";
    ctx.lineWidth = 3;
    ctx.setLineDash([22, 18]);

    [335, 668].forEach((ry) => {
      ctx.beginPath();
      ctx.moveTo(20, ry);
      ctx.lineTo(WORLD_WIDTH - 20, ry);
      ctx.stroke();
    });

    ctx.strokeStyle = "rgba(148, 163, 184, 0.22)";
    [435, 840, 1207].forEach((rx) => {
      ctx.beginPath();
      ctx.moveTo(rx, 20);
      ctx.lineTo(rx, WORLD_HEIGHT - 20);
      ctx.stroke();
    });
    ctx.restore();

    // Fractured earthquake fissures across asphalt
    ctx.strokeStyle = "rgba(5, 8, 12, 0.85)";
    ctx.lineWidth = 2.6;
    for (const crack of this.cracks) {
      ctx.beginPath();
      crack.forEach((pt, idx) => {
        if (idx === 0) ctx.moveTo(pt.x, pt.y);
        else ctx.lineTo(pt.x, pt.y);
      });
      ctx.stroke();
    }

    // District boundary hazard border
    ctx.strokeStyle = "rgba(245, 158, 11, 0.35)";
    ctx.lineWidth = 4;
    ctx.strokeRect(10, 10, WORLD_WIDTH - 20, WORLD_HEIGHT - 20);
  }

  _drawCraters(ctx) {
    for (const c of this.craters) {
      ctx.fillStyle = `rgba(6, 9, 13, ${c.alpha})`;
      ctx.beginPath();
      ctx.arc(c.x, c.y, c.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "rgba(148, 163, 184, 0.14)";
      ctx.lineWidth = 2;
      ctx.stroke();
    }
  }

  _drawSafeZone(ctx) {
    const z = SAFE_ZONE;
    const carrying = this.player.carrying.length > 0;
    const pulse = 0.5 + 0.5 * Math.sin(this.globalTime * 4);

    // Subtle ground floodlight glow
    const grad = ctx.createRadialGradient(z.x, z.y, 12, z.x, z.y, z.radius + 36);
    grad.addColorStop(0, `rgba(16, 185, 129, ${carrying ? 0.24 + pulse * 0.08 : 0.15})`);
    grad.addColorStop(1, "rgba(16, 185, 129, 0)");
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(z.x, z.y, z.radius + 36, 0, Math.PI * 2);
    ctx.fill();

    // Concrete helipad ring
    ctx.fillStyle = "#162027";
    ctx.beginPath();
    ctx.arc(z.x, z.y, z.radius, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = carrying ? "#34d399" : "#10b981";
    ctx.lineWidth = carrying ? 4.5 : 3;
    ctx.beginPath();
    ctx.arc(z.x, z.y, z.radius - 4, 0, Math.PI * 2);
    ctx.stroke();

    // Inner dashed extraction perimeter
    ctx.save();
    ctx.strokeStyle = "rgba(16, 185, 129, 0.55)";
    ctx.lineWidth = 2;
    ctx.setLineDash([12, 10]);
    ctx.lineDashOffset = -this.globalTime * 18;
    ctx.beginPath();
    ctx.arc(z.x, z.y, z.radius - 16, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    // Helipad "H" stencil
    ctx.fillStyle = "rgba(16, 185, 129, 0.72)";
    ctx.font = "800 58px 'Barlow Condensed', sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("H", z.x, z.y - 4);

    ctx.fillStyle = "rgba(209, 250, 229, 0.78)";
    ctx.font = "600 11px 'IBM Plex Mono', monospace";
    ctx.fillText("SAFE ZONE", z.x, z.y + 42);

    // 4 corner perimeter strobe beacons
    for (let i = 0; i < 4; i++) {
      const a = Math.PI / 4 + (i * Math.PI) / 2;
      const bx = z.x + Math.cos(a) * (z.radius + 4);
      const by = z.y + Math.sin(a) * (z.radius + 4);
      ctx.fillStyle = pulse > 0.45 ? "#34d399" : "#065f46";
      ctx.beginPath();
      ctx.arc(bx, by, 4.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  _drawBuildings(ctx) {
    for (const b of BUILDINGS) {
      // Soft directional shadow
      ctx.fillStyle = "rgba(0, 0, 0, 0.48)";
      ctx.fillRect(b.x + 10, b.y + 12, b.w, b.h);

      // Rooftop body
      ctx.fillStyle = "#1e2733";
      ctx.fillRect(b.x, b.y, b.w, b.h);

      // Inner sunken roof deck
      ctx.fillStyle = "#161d26";
      ctx.fillRect(b.x + 12, b.y + 12, b.w - 24, b.h - 24);

      // Concrete parapet border
      ctx.strokeStyle = "#334155";
      ctx.lineWidth = 2;
      ctx.strokeRect(b.x, b.y, b.w, b.h);

      // Simple rooftop HVAC blocks for urban scale
      ctx.fillStyle = "#263140";
      ctx.fillRect(b.x + 26, b.y + 24, 34, 24);
      ctx.fillRect(b.x + b.w - 58, b.y + b.h - 46, 30, 22);

      // Diagonal structural fracture line on damaged roofs
      if (b.damage > 0.35) {
        ctx.strokeStyle = "#0b0f14";
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.moveTo(b.x + b.w * 0.25, b.y + 14);
        ctx.lineTo(b.x + b.w * 0.48, b.y + b.h * 0.48);
        ctx.lineTo(b.x + b.w * 0.36, b.y + b.h - 14);
        ctx.stroke();
      }

      // Quiet stenciled block identifier
      ctx.fillStyle = "rgba(148, 163, 184, 0.28)";
      ctx.font = "600 18px 'IBM Plex Mono', monospace";
      ctx.textAlign = "left";
      ctx.textBaseline = "top";
      ctx.fillText(b.label, b.x + 20, b.y + b.h - 32);

      // Subtle amber warning strip near bottom edge
      ctx.fillStyle = "rgba(245, 158, 11, 0.42)";
      ctx.fillRect(b.x + 16, b.y + b.h - 3, 42, 3);
    }
  }

  _drawRubble(ctx) {
    for (const r of this.rubble) {
      if (r.hitFlash > 0) r.hitFlash = Math.max(0, r.hitFlash - 0.04);
      const rng = seededRandom(r.seed);

      // Ground dust halo
      ctx.fillStyle = "rgba(71, 85, 105, 0.25)";
      ctx.beginPath();
      ctx.arc(r.x, r.y, r.radius + 9, 0, Math.PI * 2);
      ctx.fill();

      // Cluster of angular concrete slabs
      const count = 6;
      for (let i = 0; i < count; i++) {
        const ang = (i / count) * Math.PI * 2 + rng() * 0.5;
        const distOff = rng() * (r.radius * 0.45);
        const sx = r.x + Math.cos(ang) * distOff;
        const sy = r.y + Math.sin(ang) * distOff;
        const sw = 14 + rng() * 14;
        const sh = 10 + rng() * 12;

        ctx.save();
        ctx.translate(sx, sy);
        ctx.rotate(rng() * Math.PI);
        ctx.fillStyle = r.hitFlash > 0.1 ? "#cbd5e1" : i % 2 === 0 ? "#475569" : "#3f4c5d";
        ctx.fillRect(-sw / 2, -sh / 2, sw, sh);
        ctx.strokeStyle = "#1e293b";
        ctx.lineWidth = 1.5;
        ctx.strokeRect(-sw / 2, -sh / 2, sw, sh);
        ctx.restore();
      }

      // If trapping a survivor, pulse an amber beacon through the rubble
      if (r.hasSurvivor) {
        const pulse = 0.5 + 0.5 * Math.sin(this.globalTime * 6);
        ctx.strokeStyle = `rgba(245, 158, 11, ${0.45 + pulse * 0.5})`;
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(r.x, r.y, r.radius + 4 + pulse * 6, 0, Math.PI * 2);
        ctx.stroke();

        ctx.fillStyle = "#f59e0b";
        ctx.font = "700 10px 'IBM Plex Mono', monospace";
        ctx.textAlign = "center";
        ctx.fillText("TRAPPED", r.x, r.y - r.radius - 10);
      }

      // Progress ring if partially cleared
      if (r.hp < r.maxHp) {
        const pct = clamp(1 - r.hp / r.maxHp, 0, 1);
        ctx.strokeStyle = "rgba(15, 23, 42, 0.85)";
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.arc(r.x, r.y, r.radius + 10, 0, Math.PI * 2);
        ctx.stroke();

        ctx.strokeStyle = "#f59e0b";
        ctx.lineWidth = 3.5;
        ctx.beginPath();
        ctx.arc(r.x, r.y, r.radius + 10, -Math.PI / 2, -Math.PI / 2 + pct * Math.PI * 2);
        ctx.stroke();
      }
    }
  }

  _drawVents(ctx) {
    for (const v of this.vents) {
      // Base grated pipe
      ctx.fillStyle = "#1f2937";
      ctx.beginPath();
      ctx.arc(v.x, v.y, 16, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "#475569";
      ctx.lineWidth = 2;
      ctx.stroke();

      if (v.state === "warning") {
        const p = 0.5 + 0.5 * Math.sin(this.globalTime * 18);
        ctx.strokeStyle = `rgba(245, 158, 11, ${0.4 + p * 0.4})`;
        ctx.lineWidth = 2;
        ctx.setLineDash([8, 6]);
        ctx.beginPath();
        ctx.arc(v.x, v.y, v.radius, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
      } else if (v.state === "active") {
        const grad = ctx.createRadialGradient(v.x, v.y, 6, v.x, v.y, v.radius);
        grad.addColorStop(0, "rgba(239, 68, 68, 0.65)");
        grad.addColorStop(0.6, "rgba(245, 158, 11, 0.32)");
        grad.addColorStop(1, "rgba(245, 158, 11, 0)");
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(v.x, v.y, v.radius, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = "rgba(239, 68, 68, 0.78)";
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(v.x, v.y, v.radius, 0, Math.PI * 2);
        ctx.stroke();
      }
    }
  }

  _drawDebrisTelegraphs(ctx) {
    for (const strike of this.debrisStrikes) {
      const progress = clamp(1 - strike.timer / strike.duration, 0, 1);

      ctx.fillStyle = `rgba(239, 68, 68, ${0.08 + progress * 0.16})`;
      ctx.beginPath();
      ctx.arc(strike.x, strike.y, strike.radius, 0, Math.PI * 2);
      ctx.fill();

      ctx.save();
      ctx.strokeStyle = "#ef4444";
      ctx.lineWidth = 2.5;
      ctx.setLineDash([10, 7]);
      ctx.beginPath();
      ctx.arc(strike.x, strike.y, strike.radius, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();

      // Shrinking shadow impact ring
      ctx.strokeStyle = "#fbbf24";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(strike.x, strike.y, Math.max(4, strike.radius * (1 - progress)), 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  _drawMedkits(ctx) {
    for (const m of this.medkits) {
      const bob = Math.sin(m.pulse) * 2;
      ctx.fillStyle = "rgba(16, 185, 129, 0.18)";
      ctx.beginPath();
      ctx.arc(m.x, m.y, m.radius + 9 + bob, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = "#f1f5f9";
      ctx.fillRect(m.x - 11, m.y - 9, 22, 18);
      ctx.strokeStyle = "#0f172a";
      ctx.lineWidth = 1.8;
      ctx.strokeRect(m.x - 11, m.y - 9, 22, 18);

      ctx.fillStyle = "#10b981";
      ctx.fillRect(m.x - 2.5, m.y - 6, 5, 12);
      ctx.fillRect(m.x - 6, m.y - 2.5, 12, 5);
    }
  }

  _drawSurvivors(ctx) {
    for (const s of this.survivors) {
      if (s.state === "rescued" || s.state === "lost") continue;
      if (s.trapped) continue; // visual handled by glowing rubble beacon

      const isWaiting = s.state === "waiting";
      const pct = clamp(s.stability / 100, 0, 1);
      const statusColor = pct > 0.55 ? "#10b981" : pct > 0.28 ? "#f59e0b" : "#ef4444";

      if (isWaiting) {
        // Pulsing locator ring
        const pulse = (s.pulsePhase % (Math.PI * 2)) / (Math.PI * 2);
        ctx.strokeStyle = `rgba(245, 158, 11, ${(1 - pulse) * 0.55})`;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.radius + 6 + pulse * 20, 0, Math.PI * 2);
        ctx.stroke();
      }

      // Survivor top-down body
      ctx.fillStyle = "rgba(0,0,0,0.4)";
      ctx.beginPath();
      ctx.arc(s.x + 2, s.y + 3, s.radius, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = "#e2e8f0";
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.radius - 1, 0, Math.PI * 2);
      ctx.fill();

      // Safety vest shoulder arc
      ctx.strokeStyle = "#f97316";
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.radius - 3.5, Math.PI * 0.15, Math.PI * 0.85);
      ctx.stroke();

      // Head
      ctx.fillStyle = "#334155";
      ctx.beginPath();
      ctx.arc(s.x, s.y - 2, 5.2, 0, Math.PI * 2);
      ctx.fill();

      // Stability bar + text label (non-hue-only affordance)
      if (isWaiting) {
        const bw = 38;
        const bh = 5;
        ctx.fillStyle = "rgba(11, 15, 20, 0.88)";
        ctx.fillRect(s.x - bw / 2, s.y - 28, bw, bh);
        ctx.fillStyle = statusColor;
        ctx.fillRect(s.x - bw / 2, s.y - 28, bw * pct, bh);

        if (pct <= 0.35) {
          ctx.fillStyle = "#fca5a5";
          ctx.font = "700 10px 'IBM Plex Mono', monospace";
          ctx.textAlign = "center";
          ctx.fillText("CRITICAL", s.x, s.y - 33);
        }
      }
    }
  }

  _drawPlayer(ctx) {
    const p = this.player;

    // Directional rescue headlamp cone
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(p.angle);
    const beam = ctx.createRadialGradient(12, 0, 6, 12, 0, 210);
    beam.addColorStop(0, "rgba(253, 230, 138, 0.24)");
    beam.addColorStop(0.55, "rgba(245, 158, 11, 0.08)");
    beam.addColorStop(1, "rgba(245, 158, 11, 0)");
    ctx.fillStyle = beam;
    ctx.beginPath();
    ctx.moveTo(8, 0);
    ctx.arc(8, 0, 210, -0.46, 0.46);
    ctx.closePath();
    ctx.fill();

    // Squash & stretch during actions
    const sx = p.squash;
    const sy = 2 - p.squash;
    ctx.scale(sx, sy);

    // Shadow
    ctx.fillStyle = "rgba(0,0,0,0.45)";
    ctx.beginPath();
    ctx.ellipse(-1, 3, 17, 15, 0, 0, Math.PI * 2);
    ctx.fill();

    // Oxygen pack
    ctx.fillStyle = "#64748b";
    ctx.fillRect(-17, -7, 8, 14);

    // Shoulders / turnout coat
    ctx.fillStyle = p.hitFlash > 0.2 ? "#ffffff" : "#1e293b";
    ctx.beginPath();
    ctx.ellipse(0, 0, 13, 16, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#f59e0b";
    ctx.lineWidth = 2.5;
    ctx.stroke();

    // High-vis rescue helmet
    ctx.fillStyle = p.hitFlash > 0.2 ? "#fecaca" : "#f59e0b";
    ctx.beginPath();
    ctx.arc(2, 0, 9.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#0b0f14";
    ctx.lineWidth = 1.6;
    ctx.stroke();

    // Headlamp lens glint
    ctx.fillStyle = "#fef9c3";
    ctx.fillRect(9, -3.5, 4, 7);

    ctx.restore();

    // Subtle world-space stamina arc when below 96%
    if (p.stamina < 96) {
      const pct = clamp(p.stamina / p.maxStamina, 0, 1);
      ctx.strokeStyle = "rgba(245, 158, 11, 0.65)";
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 25, Math.PI * 0.68, Math.PI * 0.68 + Math.PI * 0.64 * pct);
      ctx.stroke();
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
      ctx.font = "700 13px 'IBM Plex Mono', monospace";
      ctx.fillStyle = "#0b0f14";
      ctx.fillText(ft.text, ft.x + 1, ft.y + 1);
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, ft.x, ft.y);
    }
    ctx.globalAlpha = 1;
  }

  _drawAmbientDust(ctx) {
    ctx.fillStyle = "#cbd5e1";
    for (const d of this.ambientDust) {
      ctx.globalAlpha = d.a;
      ctx.beginPath();
      ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  _drawEdgeIndicators(ctx) {
    const targets = [];
    for (const s of this.survivors) {
      if (s.state === "waiting") {
        targets.push({
          x: s.x,
          y: s.y,
          color: s.stability < 35 ? "#ef4444" : "#f59e0b",
          label: s.trapped ? "T" : "S",
        });
      }
    }
    if (this.player.carrying.length > 0) {
      targets.push({ x: SAFE_ZONE.x, y: SAFE_ZONE.y, color: "#10b981", label: "H" });
    }

    const margin = 42;
    const halfW = this.viewW / 2 - margin;
    const halfH = this.viewH / 2 - margin;

    for (const t of targets) {
      const dx = t.x - this.camX;
      const dy = t.y - this.camY;
      if (Math.abs(dx) < halfW && Math.abs(dy) < halfH) continue;

      const ang = Math.atan2(dy, dx);
      const scale = Math.min(halfW / Math.max(1, Math.abs(dx)), halfH / Math.max(1, Math.abs(dy)));
      const ix = this.viewW / 2 + dx * scale;
      const iy = this.viewH / 2 + dy * scale;

      ctx.save();
      ctx.translate(ix, iy);
      ctx.rotate(ang);
      ctx.fillStyle = t.color;
      ctx.beginPath();
      ctx.moveTo(11, 0);
      ctx.lineTo(-7, -7);
      ctx.lineTo(-4, 0);
      ctx.lineTo(-7, 7);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
  }
}

window.addEventListener("DOMContentLoaded", () => {
  new EarthquakeGame();
});
