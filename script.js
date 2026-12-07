'use strict';

(() => {
  /* =========================================================================
     Configuration & Commissions Data
     ========================================================================= */
  const COMMISSIONS = [
    {
      id: 1,
      eyebrow: 'THE FIRST COMMISSION',
      title: 'Escapement',
      accent: 'Mainspring Blade',
      instruction: 'Pump the bellows to keep the furnace bright, then strike when the needle crosses the gold temper zone.',
      strikesNeeded: 4,
      needleSpeed: 0.72,
      sweetWidth: 0.24,
      perfectWidth: 0.08,
      coolingRate: 0.022,
      driftAmp: 0.0,
      parTime: 16
    },
    {
      id: 2,
      eyebrow: 'THE SECOND COMMISSION',
      title: 'Balance Wheel',
      accent: 'Brass Arbor',
      instruction: 'A finer horological spindle. Keep hearth pressure steady before each measured hammer fall.',
      strikesNeeded: 5,
      needleSpeed: 0.92,
      sweetWidth: 0.21,
      perfectWidth: 0.07,
      coolingRate: 0.028,
      driftAmp: 0.04,
      parTime: 19
    },
    {
      id: 3,
      eyebrow: 'THE THIRD COMMISSION',
      title: 'Copper Tuyere',
      accent: 'Regulator Valve',
      instruction: 'Heavy copper draws heat quickly. Alternate bellows pumps with decisive strikes.',
      strikesNeeded: 6,
      needleSpeed: 1.08,
      sweetWidth: 0.19,
      perfectWidth: 0.065,
      coolingRate: 0.036,
      driftAmp: 0.07,
      parTime: 22
    },
    {
      id: 4,
      eyebrow: 'THE FOURTH COMMISSION',
      title: 'Chronograph',
      accent: 'Tourbillon Cage',
      instruction: 'The temper zone shifts subtly with the pendulum. Wait for alignment—never rush hot brass.',
      strikesNeeded: 7,
      needleSpeed: 1.24,
      sweetWidth: 0.17,
      perfectWidth: 0.058,
      coolingRate: 0.042,
      driftAmp: 0.11,
      parTime: 26
    },
    {
      id: 5,
      eyebrow: 'THE MASTER COMMISSION',
      title: 'Grand Foundry',
      accent: 'Sovereign Calibre',
      instruction: 'Forge the guild timepiece core. Maintain peak hearth draft under rapid escapement cadence.',
      strikesNeeded: 8,
      needleSpeed: 1.42,
      sweetWidth: 0.15,
      perfectWidth: 0.05,
      coolingRate: 0.05,
      driftAmp: 0.14,
      parTime: 30
    }
  ];

  const STORAGE_KEY = 'cinder_hearth_chronograph_v1';

  const defaultSave = {
    settings: {
      soundEnabled: true,
      volume: 0.65,
      particles: 'balanced',
      parallax: true,
      clockTicks: true
    },
    records: {}
  };

  function loadSave() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return structuredClone(defaultSave);
      const parsed = JSON.parse(raw);
      return {
        settings: { ...defaultSave.settings, ...(parsed.settings || {}) },
        records: parsed.records || {}
      };
    } catch {
      return structuredClone(defaultSave);
    }
  }

  function persistSave() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(saveData));
    } catch {
      // Ignore storage quota errors in restricted contexts
    }
  }

  const saveData = loadSave();

  /* =========================================================================
     DOM References
     ========================================================================= */
  const workshopEl = document.getElementById('workshop');
  const canvas = document.getElementById('scene');
  const ctx = canvas.getContext('2d');

  const chronoClockEl = document.getElementById('chronoClock');
  const statusTextEl = document.getElementById('statusText');
  const soundToggleBtn = document.getElementById('soundToggle');
  const soundLabelEl = document.getElementById('soundLabel');
  const brandHomeEl = document.getElementById('brandHome');

  const menuBestRankEl = document.getElementById('menuBestRank');
  const menuClearedCountEl = document.getElementById('menuClearedCount');
  const menuHearthTempEl = document.getElementById('menuHearthTemp');

  const gameScreenEl = document.getElementById('gameScreen');
  const backButtonEl = document.getElementById('backButton');
  const levelCountEl = document.getElementById('levelCount');
  const commissionEyebrowEl = document.getElementById('commissionEyebrow');
  const gameTitleEl = document.getElementById('gameTitle');
  const gameInstructionEl = document.getElementById('gameInstruction');
  const gameTimerEl = document.getElementById('gameTimer');
  const hearthTempEl = document.getElementById('hearthTemp');
  const accuracyStatEl = document.getElementById('accuracyStat');
  const streakStatEl = document.getElementById('streakStat');
  const sweetZoneEl = document.getElementById('sweetZone');
  const perfectZoneEl = document.getElementById('perfectZone');
  const meterNeedleEl = document.getElementById('meterNeedle');
  const heatBarFillEl = document.getElementById('heatBarFill');
  const strikeButtonEl = document.getElementById('strikeButton');
  const bellowsButtonEl = document.getElementById('bellowsButton');
  const progressTextEl = document.getElementById('progressText');
  const progressFillEl = document.getElementById('progressFill');
  const gameFeedbackEl = document.getElementById('gameFeedback');
  const commissionCompleteEl = document.getElementById('commissionComplete');
  const completeRankEl = document.getElementById('completeRank');
  const completeSummaryEl = document.getElementById('completeSummary');
  const nextLevelButtonEl = document.getElementById('nextLevelButton');
  const replayLevelButtonEl = document.getElementById('replayLevelButton');

  const modalBackdropEl = document.getElementById('modalBackdrop');
  const dialogEl = document.getElementById('dialog');
  const dialogCloseEl = document.getElementById('dialogClose');
  const dialogEyebrowEl = document.getElementById('dialogEyebrow');
  const dialogTitleEl = document.getElementById('dialogTitle');
  const dialogContentEl = document.getElementById('dialogContent');

  /* =========================================================================
     Procedural Web Audio Synthesizer
     ========================================================================= */
  class SoundEngine {
    constructor() {
      this.ctx = null;
      this.noiseBuffer = null;
    }

    ensureContext() {
      if (!saveData.settings.soundEnabled) return null;
      if (!this.ctx) {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) return null;
        this.ctx = new AudioCtx();
      }
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      if (!this.noiseBuffer && this.ctx) {
        const len = this.ctx.sampleRate * 1.2;
        const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
        const data = buf.getChannelData(0);
        for (let i = 0; i < len; i++) {
          data[i] = Math.random() * 2 - 1;
        }
        this.noiseBuffer = buf;
      }
      return this.ctx;
    }

    gainLevel(scale = 1) {
      return Math.max(0.0001, saveData.settings.volume * scale);
    }

    playMechanicalClick(pitch = 680) {
      const ac = this.ensureContext();
      if (!ac) return;
      const now = ac.currentTime;
      const osc = ac.createOscillator();
      const gain = ac.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(pitch, now);
      osc.frequency.exponentialRampToValueAtTime(pitch * 0.45, now + 0.045);
      gain.gain.setValueAtTime(this.gainLevel(0.12), now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.05);
      osc.connect(gain).connect(ac.destination);
      osc.start(now);
      osc.stop(now + 0.055);
    }

    playClockTick(isAccent = false) {
      if (!saveData.settings.clockTicks) return;
      const ac = this.ensureContext();
      if (!ac || ac.state !== 'running') return;
      const now = ac.currentTime;
      const osc = ac.createOscillator();
      const gain = ac.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(isAccent ? 1420 : 1080, now);
      osc.frequency.exponentialRampToValueAtTime(420, now + 0.018);
      gain.gain.setValueAtTime(this.gainLevel(0.032), now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.024);
      osc.connect(gain).connect(ac.destination);
      osc.start(now);
      osc.stop(now + 0.03);
    }

    playBellowsWhoosh() {
      const ac = this.ensureContext();
      if (!ac || !this.noiseBuffer) return;
      const now = ac.currentTime;

      const src = ac.createBufferSource();
      src.buffer = this.noiseBuffer;

      const filter = ac.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(220, now);
      filter.frequency.exponentialRampToValueAtTime(760, now + 0.18);
      filter.frequency.exponentialRampToValueAtTime(190, now + 0.68);
      filter.Q.value = 1.6;

      const gain = ac.createGain();
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(this.gainLevel(0.24), now + 0.14);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.72);

      src.connect(filter).connect(gain).connect(ac.destination);
      src.start(now);
      src.stop(now + 0.75);
    }

    playAnvilStrike(quality) {
      const ac = this.ensureContext();
      if (!ac) return;
      const now = ac.currentTime;

      const base = quality === 'perfect' ? 980 : quality === 'good' ? 840 : 410;
      const partials = quality === 'miss' ? [1, 1.38] : [1, 1.5, 2.24, 3.02];

      partials.forEach((ratio, idx) => {
        const osc = ac.createOscillator();
        const gain = ac.createGain();
        osc.type = idx === 0 ? 'triangle' : 'sine';
        osc.frequency.setValueAtTime(base * ratio, now);
        const amp = this.gainLevel((quality === 'miss' ? 0.16 : 0.22) / (idx + 1));
        gain.gain.setValueAtTime(amp, now);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + (quality === 'miss' ? 0.22 : 0.78 - idx * 0.1));
        osc.connect(gain).connect(ac.destination);
        osc.start(now);
        osc.stop(now + 0.85);
      });
    }

    playCommissionFanfare() {
      const ac = this.ensureContext();
      if (!ac) return;
      const notes = [523.25, 659.25, 783.99, 1046.5];
      notes.forEach((freq, i) => {
        const now = ac.currentTime + i * 0.09;
        const osc = ac.createOscillator();
        const gain = ac.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, now);
        gain.gain.setValueAtTime(this.gainLevel(0.16), now);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.75);
        osc.connect(gain).connect(ac.destination);
        osc.start(now);
        osc.stop(now + 0.8);
      });
    }
  }

  const audio = new SoundEngine();

  /* =========================================================================
     Simulation & Game State
     ========================================================================= */
  const state = {
    mode: 'menu', // 'menu' | 'playing'
    width: 1280,
    height: 720,
    dpr: 1,
    time: 0,
    lastSecond: -1,

    pointer: { x: 0.5, y: 0.5, tx: 0.5, ty: 0.5 },
    cameraZoom: 1,
    targetZoom: 1,
    cameraShiftX: 0,
    targetShiftX: 0,

    // Workshop environmental dynamics
    bellowsPhase: 0, // 0 = open, 1 = compressed
    bellowsVelocity: 0,
    bellowsImpulse: 0,
    furnaceHeat: 0.72, // 0.25 .. 1.0
    furnacePulse: 0,
    gaugeValue: 0.52,
    hammerSwing: 0, // 0..1 animation
    anvilFlash: 0,
    screenShake: 0,
    bellowsHitbox: { x: 0, y: 0, w: 0, h: 0 },
    anvilHitbox: { x: 0, y: 0, w: 0, h: 0 },

    // Forging gameplay state
    levelIndex: 0,
    commissionDone: false,
    elapsed: 0,
    needlePos: 0.5,
    needleDir: 1,
    sweetCenter: 0.5,
    strikesHit: 0,
    attempts: 0,
    perfects: 0,
    streak: 0,
    bestStreak: 0
  };

  /* =========================================================================
     Particle Systems (Embers, Sparks, Smoke, Dust Motes)
     ========================================================================= */
  const embers = [];
  const sparks = [];
  const smokePlumes = [];
  const dustMotes = [];
  const shockwaves = [];

  function densityMultiplier() {
    const p = saveData.settings.particles;
    if (p === 'low') return 0.5;
    if (p === 'lush') return 1.5;
    return 1.0;
  }

  function seedParticles() {
    embers.length = 0;
    smokePlumes.length = 0;
    dustMotes.length = 0;

    const mult = densityMultiplier();
    const emberCount = Math.round(46 * mult);
    const smokeCount = Math.round(18 * mult);
    const dustCount = Math.round(28 * mult);

    for (let i = 0; i < emberCount; i++) {
      embers.push(createEmber(true));
    }
    for (let i = 0; i < smokeCount; i++) {
      smokePlumes.push(createSmoke(true));
    }
    for (let i = 0; i < dustCount; i++) {
      dustMotes.push({
        x: Math.random(),
        y: Math.random(),
        r: 0.8 + Math.random() * 1.6,
        vx: (Math.random() - 0.5) * 0.008,
        vy: -0.003 - Math.random() * 0.006,
        phase: Math.random() * Math.PI * 2,
        alpha: 0.15 + Math.random() * 0.3
      });
    }
  }

  function createEmber(randomY = false) {
    return {
      x: 0.53 + (Math.random() - 0.5) * 0.32,
      y: randomY ? 0.15 + Math.random() * 0.75 : 0.66 + Math.random() * 0.12,
      vx: (Math.random() - 0.5) * 0.018,
      vy: -(0.032 + Math.random() * 0.055),
      size: 1.2 + Math.random() * 2.8,
      life: randomY ? Math.random() : 0,
      maxLife: 3.5 + Math.random() * 4.5,
      swayAmp: 0.006 + Math.random() * 0.014,
      swayFreq: 1.2 + Math.random() * 2.1,
      phase: Math.random() * Math.PI * 2,
      hue: Math.random() < 0.35 ? '#ffd98e' : '#ef8337'
    };
  }

  function createSmoke(randomY = false) {
    return {
      x: 0.63 + (Math.random() - 0.5) * 0.09,
      y: randomY ? 0.12 + Math.random() * 0.48 : 0.56,
      vx: (Math.random() - 0.5) * 0.012,
      vy: -(0.025 + Math.random() * 0.025),
      radius: 18 + Math.random() * 34,
      life: randomY ? Math.random() * 6 : 0,
      maxLife: 6 + Math.random() * 4,
      alpha: 0.045 + Math.random() * 0.055
    };
  }

  function spawnSparkBurst(normX, normY, count, speedScale = 1) {
    const mult = densityMultiplier();
    const total = Math.round(count * mult);
    for (let i = 0; i < total; i++) {
      const angle = -Math.PI * 0.92 + Math.random() * Math.PI * 0.84;
      const speed = (0.14 + Math.random() * 0.42) * speedScale;
      sparks.push({
        x: normX,
        y: normY,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 0.08,
        life: 0,
        maxLife: 0.45 + Math.random() * 0.65,
        size: 1.3 + Math.random() * 2.2,
        color: Math.random() < 0.45 ? '#fff3cf' : '#ff9a42'
      });
    }
  }

  function spawnShockwave(normX, normY, color = '#ffd98e') {
    shockwaves.push({
      x: normX,
      y: normY,
      radius: 6,
      maxRadius: 115,
      alpha: 0.72,
      color
    });
  }

  /* =========================================================================
     Canvas Sizing & Pre-rendered Stone Texture Pattern
     ========================================================================= */
  function resizeCanvas() {
    state.dpr = Math.min(window.devicePixelRatio || 1, 2);
    state.width = window.innerWidth;
    state.height = window.innerHeight;
    canvas.width = Math.round(state.width * state.dpr);
    canvas.height = Math.round(state.height * state.dpr);
  }

  window.addEventListener('resize', resizeCanvas);
  resizeCanvas();
  seedParticles();

  /* =========================================================================
     2D Canvas Art Direction: The Blacksmith Bellows Room
     ========================================================================= */
  function drawScene() {
    const w = state.width;
    const h = state.height;
    ctx.save();
    ctx.scale(state.dpr, state.dpr);

    // Subtle camera focus & mouse parallax
    const parX = saveData.settings.parallax ? (state.pointer.x - 0.5) * -18 : 0;
    const parY = saveData.settings.parallax ? (state.pointer.y - 0.5) * -10 : 0;
    const shakeX = state.screenShake > 0 ? (Math.random() - 0.5) * state.screenShake * 10 : 0;
    const shakeY = state.screenShake > 0 ? (Math.random() - 0.5) * state.screenShake * 8 : 0;

    // Base deep warm charcoal room tone
    const bgGrad = ctx.createLinearGradient(0, 0, w, h);
    bgGrad.addColorStop(0, '#131518');
    bgGrad.addColorStop(0.55, '#191b1f');
    bgGrad.addColorStop(1, '#121316');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, w, h);

    // Apply subtle zoom toward forge when playing
    const anchorX = w * 0.68;
    const anchorY = h * 0.54;
    ctx.translate(anchorX + state.cameraShiftX + shakeX, anchorY + shakeY);
    ctx.scale(state.cameraZoom, state.cameraZoom);
    ctx.translate(-anchorX, -anchorY);

    const heatGlow = 0.55 + state.furnaceHeat * 0.45 + state.furnacePulse * 0.25;
    const flicker = Math.sin(state.time * 7.2) * 0.03 + Math.sin(state.time * 13.7) * 0.02;
    const lightIntensity = Math.min(1.25, heatGlow + flicker);

    // Layer 1: Detailed Stone Walls & Clerestory Window
    drawStoneArchitecture(w, h, parX * 0.35, parY * 0.35, lightIntensity);

    // Layer 2: Background Mechanical Clockwork Gears, Pendulum & Chronograph Dial
    drawChronographAssembly(w, h, parX * 0.5, parY * 0.5, lightIntensity);

    // Layer 3: Polished Iron Overhead Gantry & Suspended Chains (back)
    drawIronStructure(w, h, parX * 0.65, parY * 0.65, lightIntensity);

    // Layer 4: Copper Pipes, Flanges & Pressure Gauge
    drawCopperPiping(w, h, parX * 0.72, parY * 0.72, lightIntensity);

    // Layer 5: Glowing Furnace Chamber & Chimney Smoke
    drawFurnaceChamber(w, h, parX * 0.78, parY * 0.78, lightIntensity);
    drawSmokeLayer(w, h, parX * 0.78, parY * 0.78);

    // Layer 6: Leather & Bronze Blacksmith Bellows
    drawBellowsAssembly(w, h, parX * 0.85, parY * 0.85, lightIntensity);

    // Layer 7: Floor, Equipment Rack, Quench Trough & Horned Steel Anvil
    drawWorkshopFloorAndTools(w, h, parX * 0.92, parY * 0.92, lightIntensity);

    // Layer 8: Soft Volumetric Light Cones & Dust Motes
    drawVolumetricLighting(w, h, parX * 0.6, parY * 0.6, lightIntensity);

    // Layer 9: Embers, Sparks, Shockwaves & Foreground Chains
    drawParticlesAndEffects(w, h, parX, parY);
    drawForegroundChains(w, h, parX * 1.15, parY * 1.15, lightIntensity);

    ctx.restore();
  }

  function drawStoneArchitecture(w, h, ox, oy, light) {
    ctx.save();
    ctx.translate(ox, oy);

    // Warm furnace bounce light on the rear stone wall
    const wallBounce = ctx.createRadialGradient(w * 0.68, h * 0.56, 20, w * 0.65, h * 0.5, w * 0.58);
    wallBounce.addColorStop(0, `rgba(217, 107, 39, ${0.22 * light})`);
    wallBounce.addColorStop(0.45, `rgba(164, 124, 72, ${0.11 * light})`);
    wallBounce.addColorStop(1, 'rgba(18, 20, 23, 0)');
    ctx.fillStyle = wallBounce;
    ctx.fillRect(-40, -40, w + 80, h + 80);

    // Clean Ashlar Stone Block Grid
    const blockH = Math.max(46, Math.round(h / 13));
    const blockW = Math.round(blockH * 2.15);
    const rows = Math.ceil(h / blockH) + 2;
    const cols = Math.ceil(w / blockW) + 2;

    for (let r = -1; r < rows; r++) {
      const y = r * blockH;
      const offset = (r % 2) * (blockW * 0.5);
      for (let c = -1; c < cols; c++) {
        const x = c * blockW + offset;
        const hash = Math.abs(Math.sin(r * 19.3 + c * 7.7));
        const shade = 21 + Math.floor(hash * 9);
        ctx.fillStyle = `rgb(${shade}, ${shade + 2}, ${shade + 5})`;
        ctx.fillRect(x + 1.5, y + 1.5, blockW - 3, blockH - 3);

        // Subtle top bevel catching overhead light
        ctx.fillStyle = `rgba(195, 202, 210, ${0.025 + hash * 0.015})`;
        ctx.fillRect(x + 2, y + 2, blockW - 4, 2);

        // Warm edge catch near furnace
        const dx = (x + blockW * 0.5) - w * 0.68;
        const dy = (y + blockH * 0.5) - h * 0.58;
        const dist = Math.hypot(dx, dy);
        if (dist < w * 0.42) {
          const proximity = 1 - dist / (w * 0.42);
          ctx.fillStyle = `rgba(230, 145, 72, ${proximity * 0.055 * light})`;
          ctx.fillRect(x + 2, y + 2, blockW - 4, blockH - 4);
        }
      }
    }

    // Recessed Stone Arch behind the Clockwork & Hearth
    const archCenterX = w * 0.68;
    const archY = h * 0.42;
    const archRadius = Math.min(w * 0.22, h * 0.34);

    ctx.save();
    ctx.beginPath();
    ctx.arc(archCenterX, archY, archRadius, Math.PI, 0, false);
    ctx.lineTo(archCenterX + archRadius, h * 0.82);
    ctx.lineTo(archCenterX - archRadius, h * 0.82);
    ctx.closePath();

    const recessGrad = ctx.createLinearGradient(archCenterX, archY - archRadius, archCenterX, h * 0.82);
    recessGrad.addColorStop(0, '#101215');
    recessGrad.addColorStop(0.55, '#17191d');
    recessGrad.addColorStop(1, '#221b17');
    ctx.fillStyle = recessGrad;
    ctx.fill();

    // Voussoir arch stone trim
    ctx.lineWidth = 14;
    ctx.strokeStyle = '#25292f';
    ctx.stroke();
    ctx.lineWidth = 2;
    ctx.strokeStyle = `rgba(230, 184, 106, ${0.22 * light})`;
    ctx.stroke();
    ctx.restore();

    // Tall Industrial Clerestory Window (Upper Right) for cool-warm contrast
    const winX = w * 0.89;
    const winY = h * 0.14;
    const winW = Math.max(54, w * 0.052);
    const winH = h * 0.22;

    ctx.save();
    ctx.beginPath();
    ctx.roundRect(winX - winW * 0.5, winY, winW, winH, [winW * 0.5, winW * 0.5, 4, 4]);
    const skyGrad = ctx.createLinearGradient(winX, winY, winX, winY + winH);
    skyGrad.addColorStop(0, '#2a3c4d');
    skyGrad.addColorStop(1, '#1b242d');
    ctx.fillStyle = skyGrad;
    ctx.fill();

    // Iron mullions
    ctx.strokeStyle = '#181a1d';
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(winX, winY);
    ctx.lineTo(winX, winY + winH);
    ctx.moveTo(winX - winW * 0.5, winY + winH * 0.45);
    ctx.lineTo(winX + winW * 0.5, winY + winH * 0.45);
    ctx.stroke();
    ctx.restore();

    ctx.restore();
  }

  function drawGear(cx, cy, outerR, teeth, angle, metalStyle, spokeCount = 6) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(angle);

    const innerR = outerR * 0.84;
    const rimR = outerR * 0.68;
    const hubR = outerR * 0.22;

    ctx.beginPath();
    const step = (Math.PI * 2) / teeth;
    for (let i = 0; i < teeth; i++) {
      const a0 = i * step;
      const a1 = a0 + step * 0.18;
      const a2 = a0 + step * 0.34;
      const a3 = a0 + step * 0.66;
      const a4 = a0 + step * 0.82;
      if (i === 0) {
        ctx.moveTo(Math.cos(a0) * innerR, Math.sin(a0) * innerR);
      } else {
        ctx.lineTo(Math.cos(a0) * innerR, Math.sin(a0) * innerR);
      }
      ctx.lineTo(Math.cos(a1) * innerR, Math.sin(a1) * innerR);
      ctx.lineTo(Math.cos(a2) * outerR, Math.sin(a2) * outerR);
      ctx.lineTo(Math.cos(a3) * outerR, Math.sin(a3) * outerR);
      ctx.lineTo(Math.cos(a4) * innerR, Math.sin(a4) * innerR);
    }
    ctx.closePath();

    // Cutout spokes
    for (let s = 0; s < spokeCount; s++) {
      const sa0 = (s / spokeCount) * Math.PI * 2 + 0.14;
      const sa1 = ((s + 1) / spokeCount) * Math.PI * 2 - 0.14;
      ctx.moveTo(Math.cos(sa0) * rimR, Math.sin(sa0) * rimR);
      ctx.arc(0, 0, rimR, sa0, sa1, false);
      ctx.lineTo(Math.cos(sa1) * hubR, Math.sin(sa1) * hubR);
      ctx.arc(0, 0, hubR, sa1, sa0, true);
      ctx.closePath();
    }

    const grad = ctx.createLinearGradient(-outerR, -outerR, outerR, outerR);
    if (metalStyle === 'gold') {
      grad.addColorStop(0, '#f3cf87');
      grad.addColorStop(0.5, '#b68642');
      grad.addColorStop(1, '#5e4320');
    } else if (metalStyle === 'copper') {
      grad.addColorStop(0, '#e88b4f');
      grad.addColorStop(0.5, '#9e4c23');
      grad.addColorStop(1, '#4c2210');
    } else {
      grad.addColorStop(0, '#9ba4ae');
      grad.addColorStop(0.5, '#555d66');
      grad.addColorStop(1, '#262a30');
    }

    ctx.fillStyle = grad;
    ctx.fill('evenodd');

    ctx.lineWidth = 1.4;
    ctx.strokeStyle = 'rgba(255, 226, 172, 0.28)';
    ctx.stroke();

    // Hub pin
    ctx.beginPath();
    ctx.arc(0, 0, hubR * 0.45, 0, Math.PI * 2);
    ctx.fillStyle = '#181a1e';
    ctx.fill();
    ctx.strokeStyle = 'rgba(230, 184, 106, 0.5)';
    ctx.stroke();

    ctx.restore();
  }

  function drawChronographAssembly(w, h, ox, oy, light) {
    ctx.save();
    ctx.translate(ox, oy);

    const cx = w * 0.68;
    const cy = h * 0.30;
    const scale = Math.min(w, h) / 760;

    // Interlocking clockwork gears behind the dial
    const t = state.time * 0.35;
    drawGear(cx - 118 * scale, cy + 44 * scale, 78 * scale, 18, t, 'bronze', 6);
    drawGear(cx + 114 * scale, cy + 28 * scale, 64 * scale, 15, -t * (18 / 15) + 0.12, 'steel', 5);
    drawGear(cx - 42 * scale, cy - 84 * scale, 52 * scale, 14, -t * (18 / 14) + 0.2, 'gold', 5);
    drawGear(cx + 56 * scale, cy + 92 * scale, 48 * scale, 12, t * 1.4, 'copper', 4);

    // Swinging Brass Pendulum
    const pendPivotX = cx;
    const pendPivotY = cy + 32 * scale;
    const pendLen = 215 * scale;
    const pendAngle = Math.sin(state.time * 2.15) * 0.14;
    const bobX = pendPivotX + Math.sin(pendAngle) * pendLen;
    const bobY = pendPivotY + Math.cos(pendAngle) * pendLen;

    ctx.save();
    ctx.strokeStyle = '#9c7844';
    ctx.lineWidth = Math.max(2.5, 3.5 * scale);
    ctx.beginPath();
    ctx.moveTo(pendPivotX, pendPivotY);
    ctx.lineTo(bobX, bobY);
    ctx.stroke();

    const bobGrad = ctx.createRadialGradient(bobX - 5 * scale, bobY - 5 * scale, 2, bobX, bobY, 20 * scale);
    bobGrad.addColorStop(0, '#ffe3a3');
    bobGrad.addColorStop(0.55, '#b68642');
    bobGrad.addColorStop(1, '#583e1c');
    ctx.beginPath();
    ctx.arc(bobX, bobY, 19 * scale, 0, Math.PI * 2);
    ctx.fillStyle = bobGrad;
    ctx.fill();
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = 'rgba(255, 224, 160, 0.55)';
    ctx.stroke();
    ctx.restore();

    // Main Chronograph Dial
    const dialR = 72 * scale;
    ctx.save();
    ctx.translate(cx, cy);

    // Outer bronze bezel
    const bezelGrad = ctx.createLinearGradient(-dialR, -dialR, dialR, dialR);
    bezelGrad.addColorStop(0, '#f0cc82');
    bezelGrad.addColorStop(0.45, '#9d743e');
    bezelGrad.addColorStop(1, '#3e2c15');
    ctx.beginPath();
    ctx.arc(0, 0, dialR + 9 * scale, 0, Math.PI * 2);
    ctx.fillStyle = bezelGrad;
    ctx.fill();

    // Dial face
    const faceGrad = ctx.createRadialGradient(0, 0, 4, 0, 0, dialR);
    faceGrad.addColorStop(0, '#202227');
    faceGrad.addColorStop(0.85, '#131518');
    faceGrad.addColorStop(1, '#0b0c0e');
    ctx.beginPath();
    ctx.arc(0, 0, dialR, 0, Math.PI * 2);
    ctx.fillStyle = faceGrad;
    ctx.fill();

    // Inner chapter ring & ticks
    ctx.strokeStyle = `rgba(230, 184, 106, ${0.45 + 0.15 * light})`;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(0, 0, dialR * 0.84, 0, Math.PI * 2);
    ctx.stroke();

    for (let i = 0; i < 60; i++) {
      const a = (i / 60) * Math.PI * 2 - Math.PI / 2;
      const isMajor = i % 5 === 0;
      const r1 = dialR * (isMajor ? 0.72 : 0.78);
      const r2 = dialR * 0.84;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * r1, Math.sin(a) * r1);
      ctx.lineTo(Math.cos(a) * r2, Math.sin(a) * r2);
      ctx.strokeStyle = isMajor ? '#e6b86a' : 'rgba(200, 207, 214, 0.35)';
      ctx.lineWidth = isMajor ? 2 : 1;
      ctx.stroke();
    }

    // Real-time hands
    const now = new Date();
    const sec = now.getSeconds() + now.getMilliseconds() / 1000;
    const min = now.getMinutes() + sec / 60;
    const hr = (now.getHours() % 12) + min / 60;

    drawDialHand((hr / 12) * Math.PI * 2 - Math.PI / 2, dialR * 0.44, 3.2 * scale, '#e6b86a');
    drawDialHand((min / 60) * Math.PI * 2 - Math.PI / 2, dialR * 0.64, 2.2 * scale, '#f3ece1');
    drawDialHand((sec / 60) * Math.PI * 2 - Math.PI / 2, dialR * 0.72, 1.4 * scale, '#d96b27');

    // Center cap
    ctx.beginPath();
    ctx.arc(0, 0, 5 * scale, 0, Math.PI * 2);
    ctx.fillStyle = '#ffd98e';
    ctx.fill();

    // Glass specular crescent reflection
    ctx.beginPath();
    ctx.arc(0, 0, dialR * 0.92, -Math.PI * 0.85, -Math.PI * 0.18);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
    ctx.lineWidth = 4 * scale;
    ctx.lineCap = 'round';
    ctx.stroke();

    ctx.restore();
    ctx.restore();
  }

  function drawDialHand(angle, length, width, color) {
    ctx.save();
    ctx.rotate(angle);
    ctx.beginPath();
    ctx.moveTo(-length * 0.18, 0);
    ctx.lineTo(length, 0);
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.lineCap = 'round';
    ctx.stroke();
    ctx.restore();
  }

  function drawIronStructure(w, h, ox, oy, light) {
    ctx.save();
    ctx.translate(ox, oy);

    // Overhead Iron Gantry Beam
    const beamY = h * 0.085;
    const beamH = 24;
    const beamGrad = ctx.createLinearGradient(0, beamY, 0, beamY + beamH);
    beamGrad.addColorStop(0, '#444b54');
    beamGrad.addColorStop(0.28, '#282c32');
    beamGrad.addColorStop(0.75, '#191c20');
    beamGrad.addColorStop(1, '#31363d');

    ctx.fillStyle = beamGrad;
    ctx.fillRect(0, beamY, w, beamH);

    // Metallic rim highlight catching furnace warmth
    ctx.fillStyle = `rgba(230, 170, 100, ${0.18 * light})`;
    ctx.fillRect(0, beamY + beamH - 2, w, 2);

    // Rivets along beam
    for (let x = 28; x < w; x += 64) {
      ctx.beginPath();
      ctx.arc(x, beamY + beamH * 0.5, 2.6, 0, Math.PI * 2);
      ctx.fillStyle = '#5a636e';
      ctx.fill();
    }

    // Vertical Structural Iron Pillars
    const pillars = [w * 0.44, w * 0.94];
    pillars.forEach((px) => {
      const pw = 22;
      const pGrad = ctx.createLinearGradient(px, 0, px + pw, 0);
      pGrad.addColorStop(0, '#1d2024');
      pGrad.addColorStop(0.4, '#363c44');
      pGrad.addColorStop(1, '#141619');
      ctx.fillStyle = pGrad;
      ctx.fillRect(px, beamY + beamH, pw, h * 0.78);

      // Gusset bracket
      ctx.beginPath();
      ctx.moveTo(px + pw, beamY + beamH);
      ctx.lineTo(px + pw + 34, beamY + beamH);
      ctx.lineTo(px + pw, beamY + beamH + 34);
      ctx.closePath();
      ctx.fillStyle = '#25292f';
      ctx.fill();
    });

    ctx.restore();
  }

  function drawChain(x, topY, length, swayAmp, phaseOffset, linkSize = 11) {
    const links = Math.floor(length / (linkSize * 1.45));
    const sway = Math.sin(state.time * 1.1 + phaseOffset) * swayAmp;

    ctx.save();
    for (let i = 0; i < links; i++) {
      const progress = i / Math.max(1, links);
      const lx = x + sway * progress * progress;
      const ly = topY + i * linkSize * 1.42;

      ctx.save();
      ctx.translate(lx, ly);
      ctx.rotate(sway * 0.008 * progress);

      if (i % 2 === 0) {
        ctx.beginPath();
        ctx.ellipse(0, 0, linkSize * 0.44, linkSize * 0.75, 0, 0, Math.PI * 2);
        ctx.lineWidth = Math.max(2, linkSize * 0.24);
        ctx.strokeStyle = '#565e68';
        ctx.stroke();
        ctx.lineWidth = 1;
        ctx.strokeStyle = 'rgba(235, 184, 118, 0.35)';
        ctx.stroke();
      } else {
        ctx.beginPath();
        ctx.moveTo(0, -linkSize * 0.65);
        ctx.lineTo(0, linkSize * 0.65);
        ctx.lineWidth = Math.max(2.5, linkSize * 0.28);
        ctx.strokeStyle = '#3e444c';
        ctx.stroke();
      }
      ctx.restore();
    }
    ctx.restore();
  }

  function drawCopperPipeSegment(points, radius) {
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    const drawPath = () => {
      ctx.beginPath();
      ctx.moveTo(points[0].x, points[0].y);
      for (let i = 1; i < points.length; i++) {
        ctx.lineTo(points[i].x, points[i].y);
      }
    };

    // Base dark bronze shadow stroke
    drawPath();
    ctx.lineWidth = radius * 2;
    ctx.strokeStyle = '#4e2714';
    ctx.stroke();

    // Mid copper body
    drawPath();
    ctx.lineWidth = radius * 1.45;
    ctx.strokeStyle = '#b95927';
    ctx.stroke();

    // Specular copper-gold highlight strip
    drawPath();
    ctx.lineWidth = radius * 0.55;
    ctx.strokeStyle = '#ef9e5c';
    ctx.stroke();

    // Fine bright specular core
    drawPath();
    ctx.lineWidth = Math.max(1.5, radius * 0.18);
    ctx.strokeStyle = 'rgba(255, 228, 184, 0.72)';
    ctx.stroke();

    // Flanged collars at vertices
    for (let i = 1; i < points.length - 1; i++) {
      const p = points[i];
      ctx.beginPath();
      ctx.arc(p.x, p.y, radius * 1.28, 0, Math.PI * 2);
      ctx.fillStyle = '#9c723c';
      ctx.fill();
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = 'rgba(255, 217, 142, 0.45)';
      ctx.stroke();
    }

    ctx.restore();
  }

  function drawCopperPiping(w, h, ox, oy, light) {
    ctx.save();
    ctx.translate(ox, oy);

    // Overhead supply pipe feeding down to furnace & bellows
    drawCopperPipeSegment([
      { x: w * 0.46, y: h * 0.16 },
      { x: w * 0.85, y: h * 0.16 },
      { x: w * 0.85, y: h * 0.48 },
      { x: w * 0.76, y: h * 0.48 }
    ], 8.5);

    // Air blast tuyere pipe connecting Bellows nozzle -> Furnace firebox
    drawCopperPipeSegment([
      { x: w * 0.53, y: h * 0.65 },
      { x: w * 0.59, y: h * 0.65 },
      { x: w * 0.61, y: h * 0.69 }
    ], 9.5);

    // Inline Brass Pressure Gauge on the upper pipe
    const gx = w * 0.85;
    const gy = h * 0.30;
    const gr = 20;

    ctx.beginPath();
    ctx.arc(gx, gy, gr + 4, 0, Math.PI * 2);
    ctx.fillStyle = '#8b6534';
    ctx.fill();
    ctx.beginPath();
    ctx.arc(gx, gy, gr, 0, Math.PI * 2);
    ctx.fillStyle = '#15171a';
    ctx.fill();
    ctx.strokeStyle = `rgba(230, 184, 106, ${0.65 * light})`;
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // Gauge ticks & needle
    for (let i = 0; i <= 8; i++) {
      const a = Math.PI * 0.75 + (i / 8) * Math.PI * 1.5;
      ctx.beginPath();
      ctx.moveTo(gx + Math.cos(a) * (gr - 5), gy + Math.sin(a) * (gr - 5));
      ctx.lineTo(gx + Math.cos(a) * (gr - 1), gy + Math.sin(a) * (gr - 1));
      ctx.strokeStyle = i >= 6 ? '#d96b27' : '#c8cfd6';
      ctx.stroke();
    }

    const needleAngle = Math.PI * 0.75 + state.gaugeValue * Math.PI * 1.5;
    ctx.beginPath();
    ctx.moveTo(gx, gy);
    ctx.lineTo(gx + Math.cos(needleAngle) * (gr - 5), gy + Math.sin(needleAngle) * (gr - 5));
    ctx.strokeStyle = '#ffd98e';
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.restore();
  }

  function drawFurnaceChamber(w, h, ox, oy, light) {
    ctx.save();
    ctx.translate(ox, oy);

    const fx = w * 0.68;
    const fy = h * 0.64;
    const fw = Math.min(230, w * 0.19);
    const fh = Math.min(210, h * 0.30);

    // Chimney Hood & Flue rising into upper shadow
    ctx.beginPath();
    ctx.moveTo(fx - fw * 0.34, h * 0.08);
    ctx.lineTo(fx + fw * 0.34, h * 0.08);
    ctx.lineTo(fx + fw * 0.56, fy - fh * 0.45);
    ctx.lineTo(fx - fw * 0.56, fy - fh * 0.45);
    ctx.closePath();

    const hoodGrad = ctx.createLinearGradient(fx - fw * 0.5, 0, fx + fw * 0.5, 0);
    hoodGrad.addColorStop(0, '#191b1f');
    hoodGrad.addColorStop(0.35, '#2b3036');
    hoodGrad.addColorStop(0.75, '#1d2025');
    hoodGrad.addColorStop(1, '#121417');
    ctx.fillStyle = hoodGrad;
    ctx.fill();
    ctx.strokeStyle = 'rgba(164, 124, 72, 0.32)';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Furnace Masonry & Iron Housing
    const bodyX = fx - fw * 0.58;
    const bodyY = fy - fh * 0.45;
    const bodyW = fw * 1.16;
    const bodyH = fh * 1.02;

    const bodyGrad = ctx.createLinearGradient(bodyX, bodyY, bodyX + bodyW, bodyY);
    bodyGrad.addColorStop(0, '#22252a');
    bodyGrad.addColorStop(0.5, '#2f3339');
    bodyGrad.addColorStop(1, '#181a1e');
    ctx.fillStyle = bodyGrad;
    ctx.beginPath();
    ctx.roundRect(bodyX, bodyY, bodyW, bodyH, [8, 8, 2, 2]);
    ctx.fill();

    // Bronze trim band
    ctx.fillStyle = '#8b6534';
    ctx.fillRect(bodyX - 4, bodyY, bodyW + 8, 9);

    // Arched Glowing Firebox Mouth
    const mouthW = fw * 0.68;
    const mouthH = fh * 0.52;
    const mouthX = fx - mouthW * 0.5;
    const mouthY = fy - mouthH * 0.38;

    // Outer ambient bloom around firebox
    const bloom = ctx.createRadialGradient(fx, mouthY + mouthH * 0.55, 8, fx, mouthY + mouthH * 0.55, fw * 1.45);
    bloom.addColorStop(0, `rgba(255, 198, 108, ${0.42 * light})`);
    bloom.addColorStop(0.35, `rgba(217, 107, 39, ${0.22 * light})`);
    bloom.addColorStop(1, 'rgba(217, 107, 39, 0)');
    ctx.fillStyle = bloom;
    ctx.beginPath();
    ctx.arc(fx, mouthY + mouthH * 0.55, fw * 1.45, 0, Math.PI * 2);
    ctx.fill();

    ctx.save();
    ctx.beginPath();
    ctx.roundRect(mouthX, mouthY, mouthW, mouthH, [mouthW * 0.48, mouthW * 0.48, 6, 6]);
    ctx.clip();

    // Molten Core Gradient
    const coreGrad = ctx.createRadialGradient(fx, mouthY + mouthH * 0.78, 6, fx, mouthY + mouthH * 0.55, mouthW * 0.78);
    coreGrad.addColorStop(0, '#fff7d4');
    coreGrad.addColorStop(0.28, '#ffbe55');
    coreGrad.addColorStop(0.65, '#d9581e');
    coreGrad.addColorStop(1, '#4a180a');
    ctx.fillStyle = coreGrad;
    ctx.fillRect(mouthX, mouthY, mouthW, mouthH);

    // Animated Layered Flame Tongues
    for (let f = 0; f < 5; f++) {
      const fPhase = state.time * (3.8 + f * 0.6) + f * 1.3;
      const flameX = fx + (f - 2) * (mouthW * 0.14) + Math.sin(fPhase) * 4;
      const flameH = mouthH * (0.42 + state.furnaceHeat * 0.3 + Math.sin(fPhase * 1.3) * 0.08);
      ctx.beginPath();
      ctx.moveTo(flameX - 14, mouthY + mouthH);
      ctx.quadraticCurveTo(flameX - 4, mouthY + mouthH - flameH * 0.6, flameX + Math.sin(fPhase) * 6, mouthY + mouthH - flameH);
      ctx.quadraticCurveTo(flameX + 8, mouthY + mouthH - flameH * 0.5, flameX + 14, mouthY + mouthH);
      ctx.closePath();
      ctx.fillStyle = f % 2 === 0 ? 'rgba(255, 224, 148, 0.55)' : 'rgba(244, 134, 48, 0.48)';
      ctx.fill();
    }

    // Cast-Iron Grate Bars
    ctx.fillStyle = '#181414';
    const bars = 4;
    for (let b = 1; b <= bars; b++) {
      const bx = mouthX + (mouthW / (bars + 1)) * b - 2.5;
      ctx.fillRect(bx, mouthY + mouthH * 0.42, 5, mouthH * 0.58);
    }
    ctx.restore();

    // Crisp riveted iron frame around firebox
    ctx.beginPath();
    ctx.roundRect(mouthX, mouthY, mouthW, mouthH, [mouthW * 0.48, mouthW * 0.48, 6, 6]);
    ctx.lineWidth = 5;
    ctx.strokeStyle = '#1c1f24';
    ctx.stroke();
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = `rgba(255, 192, 108, ${0.45 * light})`;
    ctx.stroke();

    ctx.restore();
  }

  function drawSmokeLayer(w, h, ox, oy) {
    ctx.save();
    ctx.translate(ox, oy);
    for (const s of smokePlumes) {
      const t = s.life / s.maxLife;
      const fade = Math.sin(t * Math.PI);
      const sx = s.x * w + Math.sin(state.time * 0.9 + s.life) * 14;
      const sy = s.y * h;
      const r = s.radius * (0.7 + t * 0.85);
      const grad = ctx.createRadialGradient(sx, sy, r * 0.1, sx, sy, r);
      grad.addColorStop(0, `rgba(170, 168, 166, ${s.alpha * fade})`);
      grad.addColorStop(1, 'rgba(30, 32, 36, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(sx, sy, r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawBellowsAssembly(w, h, ox, oy, light) {
    ctx.save();
    ctx.translate(ox, oy);

    // Positioned cleanly beside the furnace (left of firebox, right of menu panel)
    const bx = w * 0.49;
    const by = h * 0.65;
    const bw = Math.min(132, w * 0.11);
    const bh = Math.min(108, h * 0.15);

    // Save hitbox in screen coordinates for interactive clicks
    state.bellowsHitbox = {
      x: bx - bw * 0.85,
      y: by - bh * 0.9,
      w: bw * 1.4,
      h: bh * 1.6
    };

    // Timber A-frame Stand
    ctx.strokeStyle = '#3a2b1e';
    ctx.lineWidth = 7;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(bx - bw * 0.55, by + bh * 0.72);
    ctx.lineTo(bx - bw * 0.15, by);
    ctx.lineTo(bx + bw * 0.2, by + bh * 0.72);
    ctx.stroke();

    // Bellows compression angle
    const squeeze = state.bellowsPhase * 0.36;
    const topAngle = -0.32 + squeeze;
    const botAngle = 0.24 - squeeze * 0.45;
    const noseX = bx + bw * 0.34;
    const noseY = by;
    const backLen = bw * 0.98;

    const topBackX = noseX - Math.cos(topAngle) * backLen;
    const topBackY = noseY - Math.sin(topAngle) * backLen;
    const botBackX = noseX - Math.cos(botAngle) * backLen;
    const botBackY = noseY + Math.sin(botAngle) * backLen;

    // Pleated Leather Body
    const pleats = 5;
    const leatherGrad = ctx.createLinearGradient(topBackX, topBackY, botBackX, botBackY);
    leatherGrad.addColorStop(0, '#3a2a22');
    leatherGrad.addColorStop(0.5, '#221a16');
    leatherGrad.addColorStop(1, '#141110');

    ctx.beginPath();
    ctx.moveTo(noseX, noseY - 7);
    for (let i = 0; i <= pleats; i++) {
      const f = i / pleats;
      const px = topBackX + (botBackX - topBackX) * f + (i % 2 === 1 ? 8 : -2);
      const py = topBackY + (botBackY - topBackY) * f;
      ctx.lineTo(px, py);
    }
    ctx.lineTo(noseX, noseY + 7);
    ctx.closePath();
    ctx.fillStyle = leatherGrad;
    ctx.fill();
    ctx.strokeStyle = 'rgba(164, 124, 72, 0.45)';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // Upper & Lower Hardwood + Bronze Paddles
    ctx.lineWidth = 8;
    ctx.strokeStyle = '#6f4c2b';
    ctx.beginPath();
    ctx.moveTo(noseX, noseY - 5);
    ctx.lineTo(topBackX - 10, topBackY - 3);
    ctx.moveTo(noseX, noseY + 5);
    ctx.lineTo(botBackX - 6, botBackY + 3);
    ctx.stroke();

    // Brass Rivets & Nozzle Collar
    ctx.beginPath();
    ctx.roundRect(noseX - 4, noseY - 12, 16, 24, 4);
    ctx.fillStyle = '#a47c48';
    ctx.fill();
    ctx.strokeStyle = `rgba(255, 217, 142, ${0.55 * light})`;
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // Hanging Pull-Chain & Lever Handle
    const leverX = topBackX - 14;
    const leverY = topBackY - 6;
    drawChain(leverX, leverY, 74 + state.bellowsPhase * 14, 3, 1.8, 7);
    ctx.beginPath();
    ctx.arc(leverX, leverY + 78 + state.bellowsPhase * 14, 6, 0, Math.PI * 2);
    ctx.fillStyle = '#d4a359';
    ctx.fill();

    ctx.restore();
  }

  function drawWorkshopFloorAndTools(w, h, ox, oy, light) {
    ctx.save();
    ctx.translate(ox, oy);

    const floorY = h * 0.78;

    // Flagstone Workshop Floor
    const floorGrad = ctx.createLinearGradient(0, floorY, 0, h);
    floorGrad.addColorStop(0, '#1e2024');
    floorGrad.addColorStop(0.4, '#15171a');
    floorGrad.addColorStop(1, '#0d0e10');
    ctx.fillStyle = floorGrad;
    ctx.fillRect(-40, floorY, w + 80, h - floorY + 40);

    // Warm furnace reflection pool on floor
    const floorGlow = ctx.createRadialGradient(w * 0.68, floorY + 10, 10, w * 0.68, floorY + 10, w * 0.36);
    floorGlow.addColorStop(0, `rgba(235, 130, 48, ${0.28 * light})`);
    floorGlow.addColorStop(0.55, `rgba(164, 104, 52, ${0.1 * light})`);
    floorGlow.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = floorGlow;
    ctx.fillRect(-40, floorY, w + 80, h - floorY + 40);

    // Crisp floor horizon trim
    ctx.fillStyle = 'rgba(164, 124, 72, 0.22)';
    ctx.fillRect(-40, floorY, w + 80, 1.5);

    // Organized Blacksmith Tool Rack on Right Wall
    const rackX = w * 0.86;
    const rackY = h * 0.51;
    ctx.fillStyle = '#2d241d';
    ctx.fillRect(rackX - 48, rackY, 96, 8);
    ctx.fillStyle = '#8b6534';
    ctx.fillRect(rackX - 48, rackY, 96, 2);

    // Hanging Tongs, Ball-Peen Hammer, and Calipers
    const tools = [-32, -8, 16, 36];
    tools.forEach((tx, idx) => {
      const px = rackX + tx;
      ctx.strokeStyle = '#6c7580';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(px, rackY + 6);
      ctx.lineTo(px, rackY + (idx % 2 === 0 ? 58 : 46));
      ctx.stroke();

      if (idx === 1) {
        // Hammer head
        ctx.fillStyle = '#8c95a0';
        ctx.fillRect(px - 10, rackY + 44, 20, 9);
      } else if (idx === 0 || idx === 2) {
        // Tongs jaws
        ctx.beginPath();
        ctx.arc(px, rackY + 16, 5, 0, Math.PI * 2);
        ctx.stroke();
      }
    });

    // Quench Trough / Banded Barrel (far right floor)
    const tubX = w * 0.87;
    const tubY = floorY - 12;
    ctx.fillStyle = '#2d2017';
    ctx.beginPath();
    ctx.roundRect(tubX - 38, tubY, 76, 54, 6);
    ctx.fill();
    ctx.fillStyle = '#5f6770';
    ctx.fillRect(tubX - 39, tubY + 12, 78, 4);
    ctx.fillRect(tubX - 39, tubY + 36, 78, 4);
    // Water surface catching ember shimmer
    ctx.fillStyle = `rgba(92, 128, 148, ${0.42 + 0.1 * light})`;
    ctx.beginPath();
    ctx.ellipse(tubX, tubY + 2, 34, 6, 0, 0, Math.PI * 2);
    ctx.fill();

    // Hero Station: Banded Oak Stump + Horned Steel Anvil
    const ax = w * 0.72;
    const ay = floorY - 22;

    state.anvilHitbox = {
      x: ax - 90,
      y: ay - 70,
      w: 180,
      h: 110
    };

    // Oak Stump
    const stumpGrad = ctx.createLinearGradient(ax - 36, ay, ax + 36, ay);
    stumpGrad.addColorStop(0, '#2a1e16');
    stumpGrad.addColorStop(0.5, '#3e2c20');
    stumpGrad.addColorStop(1, '#1d150f');
    ctx.fillStyle = stumpGrad;
    ctx.fillRect(ax - 34, ay + 12, 68, 52);

    // Iron bands on stump
    ctx.fillStyle = '#4f5760';
    ctx.fillRect(ax - 35, ay + 20, 70, 5);
    ctx.fillRect(ax - 35, ay + 46, 70, 5);

    // London-pattern Horned Steel Anvil
    ctx.save();
    ctx.translate(ax, ay);

    // Anvil foot & waist
    ctx.beginPath();
    ctx.moveTo(-42, 14);
    ctx.lineTo(42, 14);
    ctx.lineTo(28, 0);
    ctx.lineTo(24, -18);
    ctx.lineTo(54, -22); // Heel
    ctx.lineTo(54, -34); // Top face right
    ctx.lineTo(-34, -34); // Top face left
    ctx.quadraticCurveTo(-68, -33, -78, -24); // Tapered horn tip
    ctx.quadraticCurveTo(-56, -16, -26, -15);
    ctx.lineTo(-26, 0);
    ctx.closePath();

    const anvilGrad = ctx.createLinearGradient(-60, -34, 48, 14);
    anvilGrad.addColorStop(0, '#727b85');
    anvilGrad.addColorStop(0.35, '#434a52');
    anvilGrad.addColorStop(0.75, '#262a30');
    anvilGrad.addColorStop(1, '#181b1f');
    ctx.fillStyle = anvilGrad;
    ctx.fill();

    // Polished top anvil face catching furnace light
    ctx.fillStyle = `rgba(255, 206, 138, ${0.28 * light + state.anvilFlash * 0.5})`;
    ctx.fillRect(-34, -35, 88, 3.5);
    ctx.strokeStyle = 'rgba(200, 210, 220, 0.25)';
    ctx.lineWidth = 1.2;
    ctx.stroke();

    // Glowing Hot Workpiece on Anvil during Gameplay
    if (state.mode === 'playing') {
      const pieceGlow = 0.55 + state.furnaceHeat * 0.45;
      const wpGrad = ctx.createLinearGradient(-16, -40, 32, -34);
      wpGrad.addColorStop(0, `rgba(255, 224, 140, ${pieceGlow})`);
      wpGrad.addColorStop(0.6, `rgba(235, 118, 42, ${pieceGlow})`);
      wpGrad.addColorStop(1, '#72351a');
      ctx.fillStyle = wpGrad;
      ctx.beginPath();
      ctx.roundRect(-18, -41, 52, 6.5, 2);
      ctx.fill();
    }

    // Animated Forging Hammer Swing
    if (state.hammerSwing > 0) {
      const swingProgress = 1 - state.hammerSwing;
      const arc = Math.sin(swingProgress * Math.PI);
      const hAngle = -1.15 + swingProgress * 1.22;
      ctx.save();
      ctx.translate(46, -54);
      ctx.rotate(hAngle);
      // Handle
      ctx.fillStyle = '#734f2c';
      ctx.fillRect(-52, -3, 52, 6);
      // Hammer head
      ctx.fillStyle = '#9aa3ad';
      ctx.fillRect(-60, -13, 18, 26);
      ctx.fillStyle = 'rgba(255, 225, 170, 0.5)';
      ctx.fillRect(-60, -13, 4, 26);
      ctx.restore();
      void arc;
    }

    ctx.restore();
    ctx.restore();
  }

  function drawVolumetricLighting(w, h, ox, oy, light) {
    ctx.save();
    ctx.translate(ox, oy);
    ctx.globalCompositeOperation = 'screen';

    // Cool diagonal beam from upper-right clerestory window
    const winBeam = ctx.createLinearGradient(w * 0.89, h * 0.16, w * 0.56, h * 0.78);
    winBeam.addColorStop(0, 'rgba(138, 168, 198, 0.11)');
    winBeam.addColorStop(1, 'rgba(138, 168, 198, 0)');
    ctx.fillStyle = winBeam;
    ctx.beginPath();
    ctx.moveTo(w * 0.86, h * 0.16);
    ctx.lineTo(w * 0.92, h * 0.34);
    ctx.lineTo(w * 0.62, h * 0.86);
    ctx.lineTo(w * 0.48, h * 0.78);
    ctx.closePath();
    ctx.fill();

    // Warm volumetric light cone from the furnace mouth
    const fx = w * 0.68;
    const fy = h * 0.64;
    const cone = ctx.createRadialGradient(fx, fy, 12, fx - w * 0.04, fy + h * 0.04, w * 0.38);
    cone.addColorStop(0, `rgba(255, 178, 86, ${0.14 * light})`);
    cone.addColorStop(0.45, `rgba(217, 107, 39, ${0.06 * light})`);
    cone.addColorStop(1, 'rgba(217, 107, 39, 0)');
    ctx.fillStyle = cone;
    ctx.beginPath();
    ctx.moveTo(fx - 30, fy - 24);
    ctx.lineTo(fx + w * 0.25, fy + h * 0.24);
    ctx.lineTo(fx - w * 0.34, fy + h * 0.24);
    ctx.closePath();
    ctx.fill();

    // Floating dust motes inside the volumetric rays
    for (const m of dustMotes) {
      const mx = (m.x + Math.sin(state.time * 0.4 + m.phase) * 0.012) * w;
      const my = m.y * h;
      ctx.fillStyle = `rgba(255, 228, 185, ${m.alpha * (0.6 + 0.4 * Math.sin(state.time + m.phase))})`;
      ctx.beginPath();
      ctx.arc(mx, my, m.r, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }

  function drawParticlesAndEffects(w, h, ox, oy) {
    ctx.save();
    ctx.translate(ox, oy);
    ctx.globalCompositeOperation = 'lighter';

    // Slowly floating embers
    for (const e of embers) {
      const t = e.life / e.maxLife;
      const alpha = Math.sin(t * Math.PI);
      const ex = (e.x + Math.sin(state.time * e.swayFreq + e.phase) * e.swayAmp) * w;
      const ey = e.y * h;

      const glow = ctx.createRadialGradient(ex, ey, 0, ex, ey, e.size * 4.2);
      glow.addColorStop(0, e.hue);
      glow.addColorStop(0.35, `rgba(217, 107, 39, ${0.45 * alpha})`);
      glow.addColorStop(1, 'rgba(217, 107, 39, 0)');

      ctx.globalAlpha = Math.max(0, alpha * 0.9);
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(ex, ey, e.size * 4.2, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#fff5da';
      ctx.beginPath();
      ctx.arc(ex, ey, e.size * 0.65, 0, Math.PI * 2);
      ctx.fill();
    }

    // Anvil strike sparks
    for (const s of sparks) {
      const alpha = 1 - s.life / s.maxLife;
      const sx = s.x * w;
      const sy = s.y * h;
      ctx.globalAlpha = Math.max(0, alpha);
      ctx.strokeStyle = s.color;
      ctx.lineWidth = s.size;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(sx - s.vx * 18, sy - s.vy * 18);
      ctx.stroke();
    }

    // Shockwave rings
    for (const sw of shockwaves) {
      ctx.globalAlpha = Math.max(0, sw.alpha);
      ctx.strokeStyle = sw.color;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(sw.x * w, sw.y * h, sw.radius, 0, Math.PI * 2);
      ctx.stroke();
    }

    ctx.restore();
  }

  function drawForegroundChains(w, h, ox, oy, light) {
    ctx.save();
    ctx.translate(ox, oy);
    drawChain(w * 0.56, h * 0.095, h * 0.25, 6, 0.2, 11);
    drawChain(w * 0.80, h * 0.095, h * 0.21, 5, 2.4, 10);
    drawChain(w * 0.91, h * 0.095, h * 0.31, 7, 4.1, 11);

    // Small warm lantern hanging from the left-center chain
    const lanternX = w * 0.56 + Math.sin(state.time * 1.1 + 0.2) * 6;
    const lanternY = h * 0.345;
    const lGlow = ctx.createRadialGradient(lanternX, lanternY, 2, lanternX, lanternY, 44);
    lGlow.addColorStop(0, `rgba(255, 224, 152, ${0.48 * light})`);
    lGlow.addColorStop(1, 'rgba(217, 107, 39, 0)');
    ctx.fillStyle = lGlow;
    ctx.beginPath();
    ctx.arc(lanternX, lanternY, 44, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#33271d';
    ctx.fillRect(lanternX - 7, lanternY - 10, 14, 20);
    ctx.fillStyle = '#ffd98e';
    ctx.fillRect(lanternX - 4, lanternY - 6, 8, 12);
    ctx.restore();
  }

  /* =========================================================================
     Simulation Update Loop
     ========================================================================= */
  let lastTs = performance.now();

  function tick(now) {
    const dt = Math.min(0.05, (now - lastTs) / 1000);
    lastTs = now;
    state.time += dt;

    // Smooth pointer parallax & camera focus
    state.pointer.x += (state.pointer.tx - state.pointer.x) * Math.min(1, dt * 6);
    state.pointer.y += (state.pointer.ty - state.pointer.y) * Math.min(1, dt * 6);
    state.cameraZoom += (state.targetZoom - state.cameraZoom) * Math.min(1, dt * 4.5);
    state.cameraShiftX += (state.targetShiftX - state.cameraShiftX) * Math.min(1, dt * 4.5);

    // Update topbar chronograph clock
    const d = new Date();
    const secNow = d.getSeconds();
    if (secNow !== state.lastSecond) {
      state.lastSecond = secNow;
      chronoClockEl.textContent = d.toTimeString().slice(0, 8);
      if (state.mode === 'menu') {
        audio.playClockTick(secNow % 2 === 0);
      }
    }

    // Idle gentle bellows breath + active pump spring physics
    const idleBreath = (Math.sin(state.time * 1.15) * 0.5 + 0.5) * 0.22;
    const targetBellows = Math.min(1, idleBreath + state.bellowsImpulse);
    state.bellowsPhase += (targetBellows - state.bellowsPhase) * Math.min(1, dt * 11);
    state.bellowsImpulse = Math.max(0, state.bellowsImpulse - dt * 1.8);

    state.furnacePulse = Math.max(0, state.furnacePulse - dt * 1.4);
    state.anvilFlash = Math.max(0, state.anvilFlash - dt * 2.8);
    state.screenShake = Math.max(0, state.screenShake - dt * 3.5);
    if (state.hammerSwing > 0) {
      state.hammerSwing = Math.max(0, state.hammerSwing - dt * 4.6);
    }

    // Gauge needle tracks heat + bellows air pressure
    const targetGauge = Math.min(0.96, 0.25 + state.furnaceHeat * 0.52 + state.bellowsImpulse * 0.28);
    state.gaugeValue += (targetGauge - state.gaugeValue) * Math.min(1, dt * 6);

    // Update Embers
    for (let i = 0; i < embers.length; i++) {
      const e = embers[i];
      e.life += dt;
      e.x += e.vx * dt;
      e.y += e.vy * dt * (0.7 + state.furnaceHeat * 0.6);
      if (e.life >= e.maxLife || e.y < 0.05) {
        embers[i] = createEmber(false);
      }
    }

    // Update Smoke
    for (let i = 0; i < smokePlumes.length; i++) {
      const s = smokePlumes[i];
      s.life += dt;
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      if (s.life >= s.maxLife || s.y < 0.04) {
        smokePlumes[i] = createSmoke(false);
      }
    }

    // Update Dust
    for (const m of dustMotes) {
      m.x += m.vx * dt;
      m.y += m.vy * dt;
      if (m.y < 0) m.y = 1;
      if (m.x < 0) m.x = 1;
      if (m.x > 1) m.x = 0;
    }

    // Update Sparks
    for (let i = sparks.length - 1; i >= 0; i--) {
      const s = sparks[i];
      s.life += dt;
      s.vy += 0.72 * dt; // gravity
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      if (s.life >= s.maxLife) {
        sparks.splice(i, 1);
      }
    }

    // Update Shockwaves
    for (let i = shockwaves.length - 1; i >= 0; i--) {
      const sw = shockwaves[i];
      sw.radius += 260 * dt;
      sw.alpha -= 1.6 * dt;
      if (sw.alpha <= 0 || sw.radius >= sw.maxRadius) {
        shockwaves.splice(i, 1);
      }
    }

    // Active Forging Gameplay Update
    if (state.mode === 'playing' && !state.commissionDone) {
      updateGameplay(dt);
    } else {
      // Keep menu hearth temperature display gently reactive
      const displayTemp = Math.round(740 + state.furnaceHeat * 220 + Math.sin(state.time * 2) * 4);
      menuHearthTempEl.textContent = `${displayTemp}°C`;
    }

    drawScene();
    requestAnimationFrame(tick);
  }

  /* =========================================================================
     Gameplay Mechanics
     ========================================================================= */
  function currentCommission() {
    return COMMISSIONS[state.levelIndex];
  }

  function updateGameplay(dt) {
    const level = currentCommission();
    state.elapsed += dt;

    // Furnace slowly cools unless bellows are pumped
    state.furnaceHeat = Math.max(0.28, state.furnaceHeat - level.coolingRate * dt);

    // Needle sweeps smoothly across track
    const heatFactor = 0.85 + (1 - state.furnaceHeat) * 0.25;
    state.needlePos += state.needleDir * level.needleSpeed * heatFactor * dt;
    if (state.needlePos >= 0.96) {
      state.needlePos = 0.96;
      state.needleDir = -1;
    } else if (state.needlePos <= 0.04) {
      state.needlePos = 0.04;
      state.needleDir = 1;
    }

    // Dynamic drift on higher levels
    if (level.driftAmp > 0) {
      state.sweetCenter = 0.5 + Math.sin(state.time * 1.35) * level.driftAmp;
    } else {
      state.sweetCenter = 0.5;
    }

    // Sweet zone expands slightly when furnace is well-stoked
    const heatBonus = (state.furnaceHeat - 0.5) * 0.1;
    const effectiveSweet = Math.max(0.09, level.sweetWidth + heatBonus);
    const effectivePerfect = Math.max(0.035, level.perfectWidth + heatBonus * 0.35);

    sweetZoneEl.style.left = `${(state.sweetCenter - effectiveSweet * 0.5) * 100}%`;
    sweetZoneEl.style.width = `${effectiveSweet * 100}%`;

    perfectZoneEl.style.left = `${(state.sweetCenter - effectivePerfect * 0.5) * 100}%`;
    perfectZoneEl.style.width = `${effectivePerfect * 100}%`;

    meterNeedleEl.style.left = `${state.needlePos * 100}%`;

    // Telemetry updates
    gameTimerEl.textContent = `${state.elapsed.toFixed(1).padStart(4, '0')}s`;
    const tempC = Math.round(680 + state.furnaceHeat * 340);
    hearthTempEl.textContent = `${tempC}°C`;
    heatBarFillEl.style.width = `${Math.round(state.furnaceHeat * 100)}%`;
  }

  function pumpBellows(fromCanvas = false) {
    state.bellowsImpulse = 1.0;
    state.furnacePulse = 0.85;
    state.furnaceHeat = Math.min(1.0, state.furnaceHeat + 0.24);
    audio.playBellowsWhoosh();

    // Launch celebratory ember flare from furnace mouth
    for (let i = 0; i < 6; i++) {
      embers.push({
        ...createEmber(false),
        x: 0.65 + (Math.random() - 0.5) * 0.08,
        y: 0.62,
        vy: -(0.08 + Math.random() * 0.09),
        size: 2 + Math.random() * 2.5
      });
      if (embers.length > 90) embers.shift();
    }

    if (state.mode === 'playing' && !state.commissionDone && !fromCanvas) {
      setFeedback('BELLOWS STOKED — HEARTH DRAFT RISING.', 'is-good');
    }
  }

  function strikeAnvil() {
    if (state.mode !== 'playing' || state.commissionDone) return;

    const level = currentCommission();
    state.attempts += 1;
    state.hammerSwing = 1.0;
    state.anvilFlash = 1.0;

    const heatBonus = (state.furnaceHeat - 0.5) * 0.1;
    const effectiveSweet = Math.max(0.09, level.sweetWidth + heatBonus);
    const effectivePerfect = Math.max(0.035, level.perfectWidth + heatBonus * 0.35);

    const dist = Math.abs(state.needlePos - state.sweetCenter);
    const anvilX = 0.72;
    const anvilY = 0.71;

    if (dist <= effectivePerfect * 0.5) {
      state.strikesHit += 1;
      state.perfects += 1;
      state.streak += 1;
      state.bestStreak = Math.max(state.bestStreak, state.streak);
      state.screenShake = 0.65;
      audio.playAnvilStrike('perfect');
      spawnSparkBurst(anvilX, anvilY, 34, 1.25);
      spawnShockwave(anvilX, anvilY, '#ffd98e');
      setFeedback('TRUE TEMPER! RINGING CHRONOGRAPH STRIKE.', 'is-perfect');
    } else if (dist <= effectiveSweet * 0.5) {
      state.strikesHit += 1;
      state.streak += 1;
      state.bestStreak = Math.max(state.bestStreak, state.streak);
      state.screenShake = 0.38;
      audio.playAnvilStrike('good');
      spawnSparkBurst(anvilX, anvilY, 20, 0.95);
      spawnShockwave(anvilX, anvilY, '#ef8e44');
      setFeedback('SOLID BLOW — GRAIN ALIGNED.', 'is-good');
    } else {
      state.streak = 0;
      state.screenShake = 0.25;
      audio.playAnvilStrike('miss');
      spawnSparkBurst(anvilX, anvilY, 7, 0.55);
      setFeedback(state.needlePos < state.sweetCenter ? 'TOO COLD — WAIT FOR TRUE TEMPER.' : 'OVER-FIRED — CATCH THE RETURN SWEEP.', 'is-miss');
    }

    updateGameHUDStats();

    if (state.strikesHit >= level.strikesNeeded) {
      completeCommission();
    }
  }

  function updateGameHUDStats() {
    const level = currentCommission();
    const pct = Math.min(100, (state.strikesHit / level.strikesNeeded) * 100);
    progressFillEl.style.width = `${pct}%`;
    progressTextEl.textContent = `${state.strikesHit} / ${level.strikesNeeded} TRUE STRIKES`;

    const acc = state.attempts === 0 ? 100 : Math.round((state.strikesHit / state.attempts) * 100);
    accuracyStatEl.textContent = `${acc}%`;
    streakStatEl.textContent = `×${state.streak}`;
  }

  function computeRank(acc, elapsed, parTime) {
    if (acc >= 90 && elapsed <= parTime * 1.1) return 'S';
    if (acc >= 75 && elapsed <= parTime * 1.4) return 'A';
    if (acc >= 55) return 'B';
    return 'C';
  }

  function completeCommission() {
    state.commissionDone = true;
    const level = currentCommission();
    const acc = state.attempts === 0 ? 100 : Math.round((state.strikesHit / state.attempts) * 100);
    const rank = computeRank(acc, state.elapsed, level.parTime);

    audio.playCommissionFanfare();
    spawnSparkBurst(0.72, 0.71, 48, 1.4);

    // Save record if improved
    const rankOrder = { S: 4, A: 3, B: 2, C: 1 };
    const existing = saveData.records[level.id];
    if (!existing || rankOrder[rank] > rankOrder[existing.rank] || (rank === existing.rank && state.elapsed < existing.bestTime)) {
      saveData.records[level.id] = {
        rank,
        bestTime: Number(state.elapsed.toFixed(1)),
        accuracy: acc
      };
      persistSave();
      refreshMenuStats();
    }

    completeRankEl.textContent = `RANK ${rank}`;
    completeSummaryEl.textContent = `Tempered in ${state.elapsed.toFixed(1)}s · ${acc}% Precision · Best Streak ×${state.bestStreak}`;
    nextLevelButtonEl.hidden = state.levelIndex >= COMMISSIONS.length - 1;
    commissionCompleteEl.hidden = false;
    setFeedback('COMMISSION TEMPERED AND CALIBRATED.', 'is-perfect');
  }

  function setFeedback(text, toneClass = '') {
    gameFeedbackEl.textContent = text;
    gameFeedbackEl.className = `game-feedback ${toneClass}`.trim();
  }

  function startLevel(index) {
    state.levelIndex = Math.max(0, Math.min(COMMISSIONS.length - 1, index));
    const level = currentCommission();

    state.mode = 'playing';
    state.commissionDone = false;
    state.elapsed = 0;
    state.needlePos = 0.15;
    state.needleDir = 1;
    state.sweetCenter = 0.5;
    state.strikesHit = 0;
    state.attempts = 0;
    state.perfects = 0;
    state.streak = 0;
    state.bestStreak = 0;
    state.furnaceHeat = 0.78;

    state.targetZoom = 1.07;
    state.targetShiftX = -32;

    workshopEl.classList.add('is-playing');
    gameScreenEl.hidden = false;
    commissionCompleteEl.hidden = true;
    statusTextEl.textContent = `FORGING COMMISSION 0${level.id}`;

    levelCountEl.textContent = `COMMISSION 0${level.id} / 0${COMMISSIONS.length}`;
    commissionEyebrowEl.textContent = level.eyebrow;
    gameTitleEl.innerHTML = `${level.title}<br><span>${level.accent}</span>`;
    gameInstructionEl.textContent = level.instruction;

    updateGameHUDStats();
    setFeedback('THE STEEL IS AT TEMPER. WATCH THE NEEDLE.');
    closeDialog();
  }

  function returnToMenu() {
    state.mode = 'menu';
    state.commissionDone = false;
    state.targetZoom = 1.0;
    state.targetShiftX = 0;
    workshopEl.classList.remove('is-playing');
    gameScreenEl.hidden = true;
    statusTextEl.textContent = 'BELLOWS CHAMBER ACTIVE';
    audio.playMechanicalClick(520);
  }

  /* =========================================================================
     Menu Summary & Modal Dialog Views
     ========================================================================= */
  function refreshMenuStats() {
    const records = Object.values(saveData.records);
    menuClearedCountEl.textContent = `${records.length} / ${COMMISSIONS.length}`;
    if (records.length === 0) {
      menuBestRankEl.textContent = '—';
    } else {
      const order = { S: 4, A: 3, B: 2, C: 1 };
      const best = records.reduce((acc, r) => (order[r.rank] > order[acc] ? r.rank : acc), 'C');
      menuBestRankEl.textContent = `RANK ${best}`;
    }
  }

  function openDialog(eyebrow, title, htmlBuilder) {
    dialogEyebrowEl.textContent = eyebrow;
    dialogTitleEl.textContent = title;
    dialogContentEl.innerHTML = '';
    htmlBuilder(dialogContentEl);
    modalBackdropEl.hidden = false;
    dialogCloseEl.focus();
  }

  function closeDialog() {
    modalBackdropEl.hidden = true;
  }

  function showLevelSelection() {
    openDialog('COMMISSION LEDGER', 'Level Selection', (container) => {
      const grid = document.createElement('div');
      grid.className = 'level-grid';

      COMMISSIONS.forEach((lvl, idx) => {
        const rec = saveData.records[lvl.id];
        const card = document.createElement('button');
        card.type = 'button';
        card.className = 'level-card';
        card.innerHTML = `
          <div>
            <div class="level-card-eyebrow">${lvl.eyebrow}</div>
            <div class="level-card-title">${lvl.title} — ${lvl.accent}</div>
            <div class="level-card-desc">${lvl.strikesNeeded} true strikes · Par ${lvl.parTime}s</div>
          </div>
          <div class="level-card-meta">
            ${rec ? `RANK ${rec.rank}<br>${rec.bestTime}s` : 'UNFORGED<br>ENTER →'}
          </div>
        `;
        card.addEventListener('click', () => {
          audio.playMechanicalClick(740);
          startLevel(idx);
        });
        grid.appendChild(card);
      });

      container.appendChild(grid);
    });
  }

  function showHowToPlay() {
    openDialog('APPRENTICE MANUAL', 'How to Play', (container) => {
      container.innerHTML = `
        <ol class="manual-list">
          <li class="manual-item">
            <span class="manual-num">01</span>
            <div>
              <strong>Watch the Chronograph Needle</strong>
              The illuminated needle sweeps smoothly across the temper gauge. Wait until it enters the glowing gold True Temper band.
            </div>
          </li>
          <li class="manual-item">
            <span class="manual-num">02</span>
            <div>
              <strong>Strike with Precision</strong>
              Press <code>SPACE</code>, click <em>Strike Anvil</em>, or click directly on the steel anvil to deliver a blow. Center-gold strikes build higher streaks and rank.
            </div>
          </li>
          <li class="manual-item">
            <span class="manual-num">03</span>
            <div>
              <strong>Pump the Bellows</strong>
              Press <code>B</code>, click <em>Pump Bellows</em>, or click the leather bellows in the room to stoke furnace draft, brighten the coals, and widen your True Temper zone.
            </div>
          </li>
          <li class="manual-item">
            <span class="manual-num">04</span>
            <div>
              <strong>Earn Guild Ranks</strong>
              Complete all five commissions swiftly with high accuracy to earn <em>Rank S</em> honours in the Foundry Ledger.
            </div>
          </li>
        </ol>
      `;
    });
  }

  function showSettings() {
    openDialog('WORKSHOP CALIBRATION', 'Settings', (container) => {
      const list = document.createElement('div');
      list.className = 'settings-list';

      // Volume
      const volRow = document.createElement('div');
      volRow.className = 'setting-row';
      volRow.innerHTML = `
        <div>
          <div class="setting-title">Acoustics Volume</div>
          <div class="setting-sub">Adjust anvil chimes, bellows draft, and clockwork ticks</div>
        </div>
        <div class="setting-control">
          <input id="setVolume" type="range" min="0" max="1" step="0.05" value="${saveData.settings.volume}">
        </div>
      `;

      // Particle Density
      const partRow = document.createElement('div');
      partRow.className = 'setting-row';
      partRow.innerHTML = `
        <div>
          <div class="setting-title">Ember & Smoke Density</div>
          <div class="setting-sub">Control floating cinders, volumetric dust, and anvil sparks</div>
        </div>
        <div class="setting-control">
          <select id="setParticles">
            <option value="low" ${saveData.settings.particles === 'low' ? 'selected' : ''}>Measured (Low)</option>
            <option value="balanced" ${saveData.settings.particles === 'balanced' ? 'selected' : ''}>Balanced</option>
            <option value="lush" ${saveData.settings.particles === 'lush' ? 'selected' : ''}>Lush Foundry</option>
          </select>
        </div>
      `;

      // Parallax
      const parRow = document.createElement('div');
      parRow.className = 'setting-row';
      parRow.innerHTML = `
        <div>
          <div class="setting-title">Depth Parallax</div>
          <div class="setting-sub">Subtle camera shift responding to cursor movement</div>
        </div>
        <div class="setting-control">
          <select id="setParallax">
            <option value="true" ${saveData.settings.parallax ? 'selected' : ''}>Enabled</option>
            <option value="false" ${!saveData.settings.parallax ? 'selected' : ''}>Static</option>
          </select>
        </div>
      `;

      // Escapement Ticks
      const tickRow = document.createElement('div');
      tickRow.className = 'setting-row';
      tickRow.innerHTML = `
        <div>
          <div class="setting-title">Chronograph Escapement Tick</div>
          <div class="setting-sub">Soft mechanical pulse synced to the workshop dial</div>
        </div>
        <div class="setting-control">
          <select id="setTicks">
            <option value="true" ${saveData.settings.clockTicks ? 'selected' : ''}>Enabled</option>
            <option value="false" ${!saveData.settings.clockTicks ? 'selected' : ''}>Muted</option>
          </select>
        </div>
      `;

      list.append(volRow, partRow, parRow, tickRow);
      container.appendChild(list);

      container.querySelector('#setVolume').addEventListener('input', (e) => {
        saveData.settings.volume = parseFloat(e.target.value);
        persistSave();
      });
      container.querySelector('#setParticles').addEventListener('change', (e) => {
        saveData.settings.particles = e.target.value;
        seedParticles();
        persistSave();
      });
      container.querySelector('#setParallax').addEventListener('change', (e) => {
        saveData.settings.parallax = e.target.value === 'true';
        persistSave();
      });
      container.querySelector('#setTicks').addEventListener('change', (e) => {
        saveData.settings.clockTicks = e.target.value === 'true';
        persistSave();
      });
    });
  }

  function showCredits() {
    openDialog('THE GUILD ROLL', 'Credits', (container) => {
      container.innerHTML = `
        <div class="credits-grid">
          <div class="credit-row">
            <span class="credit-role">ART DIRECTION & ARCHITECTURE</span>
            <span class="credit-name">Cinder-Hearth Foundry</span>
          </div>
          <div class="credit-row">
            <span class="credit-role">2D CANVAS & LIGHTING ENGINE</span>
            <span class="credit-name">HTML5 Procedural Renderer</span>
          </div>
          <div class="credit-row">
            <span class="credit-role">ACOUSTIC SYNTHESIS</span>
            <span class="credit-name">Web Audio Horological Synth</span>
          </div>
          <div class="credit-row">
            <span class="credit-role">TYPOGRAPHY</span>
            <span class="credit-name">Cinzel · DM Sans · IBM Plex Mono</span>
          </div>
        </div>
        <p style="margin-top: 16px; color: var(--steel-light); font-size: 0.88rem;">
          Crafted as a clean, atmospheric industrial-fantasy bellows room celebrating precision timing, brass clockwork, and living hearth light.
        </p>
      `;
    });
  }

  /* =========================================================================
     Event Listeners & Initialization
     ========================================================================= */
  function syncSoundUI() {
    const on = saveData.settings.soundEnabled;
    soundLabelEl.textContent = on ? 'SOUND ON' : 'SOUND OFF';
    soundToggleBtn.classList.toggle('muted', !on);
  }

  soundToggleBtn.addEventListener('click', () => {
    saveData.settings.soundEnabled = !saveData.settings.soundEnabled;
    syncSoundUI();
    persistSave();
    if (saveData.settings.soundEnabled) {
      audio.playMechanicalClick(720);
    }
  });

  brandHomeEl.addEventListener('click', (e) => {
    e.preventDefault();
    if (state.mode === 'playing') returnToMenu();
    closeDialog();
  });

  document.querySelectorAll('.menu-button[data-action]').forEach((btn) => {
    btn.addEventListener('mouseenter', () => audio.playMechanicalClick(840));
    btn.addEventListener('click', () => {
      audio.playMechanicalClick(620);
      const action = btn.dataset.action;
      if (action === 'play') startLevel(state.levelIndex);
      else if (action === 'levels') showLevelSelection();
      else if (action === 'howto') showHowToPlay();
      else if (action === 'settings') showSettings();
      else if (action === 'credits') showCredits();
    });
  });

  backButtonEl.addEventListener('click', returnToMenu);
  strikeButtonEl.addEventListener('click', strikeAnvil);
  bellowsButtonEl.addEventListener('click', () => pumpBellows(false));

  nextLevelButtonEl.addEventListener('click', () => {
    audio.playMechanicalClick(720);
    if (state.levelIndex < COMMISSIONS.length - 1) {
      startLevel(state.levelIndex + 1);
    }
  });

  replayLevelButtonEl.addEventListener('click', () => {
    audio.playMechanicalClick(620);
    startLevel(state.levelIndex);
  });

  dialogCloseEl.addEventListener('click', () => {
    audio.playMechanicalClick(540);
    closeDialog();
  });

  modalBackdropEl.addEventListener('click', (e) => {
    if (e.target === modalBackdropEl) closeDialog();
  });

  window.addEventListener('pointermove', (e) => {
    state.pointer.tx = e.clientX / Math.max(1, window.innerWidth);
    state.pointer.ty = e.clientY / Math.max(1, window.innerHeight);
  });

  // Interactive Canvas Clicks (Bellows pump & Anvil strike directly in the room)
  canvas.addEventListener('pointerdown', (e) => {
    if (!modalBackdropEl.hidden) return;
    const anchorX = state.width * 0.68;
    const anchorY = state.height * 0.54;
    const x = (e.clientX - (anchorX + state.cameraShiftX)) / state.cameraZoom + anchorX;
    const y = (e.clientY - anchorY) / state.cameraZoom + anchorY;
    const b = state.bellowsHitbox;
    const a = state.anvilHitbox;

    if (x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) {
      pumpBellows(true);
    } else if (state.mode === 'playing' && x >= a.x && x <= a.x + a.w && y >= a.y && y <= a.y + a.h) {
      strikeAnvil();
    }
  });

  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      if (!modalBackdropEl.hidden) closeDialog();
      else if (state.mode === 'playing') returnToMenu();
      return;
    }

    if (state.mode === 'playing' && modalBackdropEl.hidden) {
      if (e.code === 'Space') {
        e.preventDefault();
        strikeAnvil();
      } else if (e.key === 'b' || e.key === 'B') {
        e.preventDefault();
        pumpBellows(false);
      }
    }
  });

  syncSoundUI();
  refreshMenuStats();
  requestAnimationFrame(tick);
})();
