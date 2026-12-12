const canvas = document.getElementById("gameCanvas");
const ctx = canvas.getContext("2d");

// --- Doimiy ma'lumotlar (localStorage) ---
const STORAGE_KEY = "kosmik_hujum_v2_save";

const SHIPS_CATALOG = [
  {
    id: "interceptor",
    name: "Qiruvchi",
    icon: "🚀",
    price: 0,
    color: "#00f0ff",
    speed: 390,
    maxHp: 3,
    fireRate: 0.21,
    desc: "Muvozanatli tezkor kema. Boshlang'ich standart qurol bilan jihozlangan."
  },
  {
    id: "volt",
    name: "Chaqmoq",
    icon: "⚡",
    price: 180,
    color: "#ffd166",
    speed: 475,
    maxHp: 3,
    fireRate: 0.145,
    desc: "O'ta yuqori tezlik va chaqmoqsimon otish sur'ati. Manavriy janglar ustasi."
  },
  {
    id: "titan",
    name: "Titan",
    icon: "🛡️",
    price: 360,
    color: "#ff2a85",
    speed: 340,
    maxHp: 5,
    fireRate: 0.185,
    desc: "Zirhli og'ir kema: 5 ta jon va kuchaytirilgan plazma zarbasi."
  }
];

const UPGRADES_CATALOG = [
  {
    key: "fireLevel",
    name: "Qurol Quvvati",
    icon: "🔫",
    basePrice: 90,
    stepPrice: 85,
    maxLevel: 5,
    desc: "O'q tezligi va zararini oshiradi."
  },
  {
    key: "magnetLevel",
    name: "Tanga Magnit",
    icon: "🧲",
    basePrice: 75,
    stepPrice: 70,
    maxLevel: 5,
    desc: "Tanga va bonuslarni uzoqdan tortib oladi."
  },
  {
    key: "novaLevel",
    name: "Nova Reaktori",
    icon: "💥",
    basePrice: 100,
    stepPrice: 95,
    maxLevel: 5,
    desc: "Mega Nova energiyasini tezroq to'ldiradi va portlash kuchini oshiradi."
  }
];

const MISSIONS_CATALOG = [
  { id: "m_kills_25", title: "25 ta dushmanni yo'q qiling", target: 25, stat: "kills", reward: 60 },
  { id: "m_wave_4", title: "4-to'lqinga yetib boring", target: 4, stat: "maxWave", reward: 80 },
  { id: "m_boss_1", title: "1 ta Galaktika Drednoutini yeng", target: 1, stat: "bossesDefeated", reward: 140 },
  { id: "m_nova_2", title: "Mega Nova zarbasini 2 marta ishlating", target: 2, stat: "novasUsed", reward: 75 }
];

function loadSave() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      return {
        coins: Number(parsed.coins) || 0,
        highScore: Number(parsed.highScore) || 0,
        ownedShips: Array.isArray(parsed.ownedShips) && parsed.ownedShips.length ? parsed.ownedShips : ["interceptor"],
        selectedShip: parsed.selectedShip || "interceptor",
        upgrades: {
          fireLevel: Number(parsed.upgrades?.fireLevel) || 1,
          magnetLevel: Number(parsed.upgrades?.magnetLevel) || 1,
          novaLevel: Number(parsed.upgrades?.novaLevel) || 1
        },
        missionStats: {
          kills: Number(parsed.missionStats?.kills) || 0,
          maxWave: Number(parsed.missionStats?.maxWave) || 1,
          bossesDefeated: Number(parsed.missionStats?.bossesDefeated) || 0,
          novasUsed: Number(parsed.missionStats?.novasUsed) || 0
        },
        claimedMissions: Array.isArray(parsed.claimedMissions) ? parsed.claimedMissions : []
      };
    }
  } catch (e) {}
  return {
    coins: 0,
    highScore: 0,
    ownedShips: ["interceptor"],
    selectedShip: "interceptor",
    upgrades: { fireLevel: 1, magnetLevel: 1, novaLevel: 1 },
    missionStats: { kills: 0, maxWave: 1, bossesDefeated: 0, novasUsed: 0 },
    claimedMissions: []
  };
}

let saveData = loadSave();
function persistSave() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(saveData));
  refreshMenuUI();
}

// --- Web Audio sintezatori (SFX + Synthwave fon) ---
class SoundEngine {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.musicTimer = null;
    this.step = 0;
  }

  init() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === "suspended") {
      this.ctx.resume().catch(() => {});
    }
  }

  toggleMute() {
    this.muted = !this.muted;
    document.getElementById("soundBtn").textContent = this.muted ? "🔇" : "🔊";
    if (this.muted) {
      this.stopMusic();
    } else if (state.mode === "playing") {
      this.startMusic();
    }
  }

  playTone(freq, endFreq, duration, type = "sine", gainVal = 0.08) {
    if (this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + duration);
    }
    gain.gain.setValueAtTime(gainVal, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + duration);
  }

  shoot() {
    this.playTone(760, 240, 0.09, "sawtooth", 0.045);
  }

  enemyShoot() {
    this.playTone(320, 130, 0.14, "square", 0.04);
  }

  explosion(big = false) {
    this.playTone(big ? 140 : 210, 32, big ? 0.45 : 0.22, "sawtooth", big ? 0.12 : 0.07);
  }

  pickup() {
    this.playTone(580, 980, 0.12, "triangle", 0.07);
  }

  nova() {
    this.playTone(120, 640, 0.55, "sawtooth", 0.13);
  }

  alert() {
    this.playTone(440, 660, 0.25, "square", 0.08);
  }

  startMusic() {
    this.stopMusic();
    if (this.muted) return;
    const bassNotes = [110, 110, 130.81, 146.83, 110, 110, 164.81, 146.83];
    const arpNotes = [220, 277.18, 329.63, 440, 293.66, 349.23, 440, 587.33];
    this.musicTimer = setInterval(() => {
      if (this.muted || state.mode !== "playing" || !this.ctx) return;
      const idx = this.step % bassNotes.length;
      this.playTone(bassNotes[idx], null, 0.16, "triangle", 0.032);
      if (this.step % 2 === 0) {
        this.playTone(arpNotes[idx], null, 0.1, "sine", 0.02);
      }
      this.step++;
    }, 185);
  }

  stopMusic() {
    if (this.musicTimer) {
      clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
  }
}

const sound = new SoundEngine();

// --- O'yin holati ---
const state = {
  mode: "menu", // menu | playing | paused | gameover
  width: window.innerWidth,
  height: window.innerHeight,
  score: 0,
  sessionCoins: 0,
  wave: 1,
  waveKills: 0,
  waveTargetKills: 10,
  combo: 1,
  comboTimer: 0,
  novaEnergy: 0,
  screenShake: 0,
  boss: null,
  bossAlertTimer: 0,
  player: null,
  bullets: [],
  enemyBullets: [],
  enemies: [],
  pickups: [],
  particles: [],
  stars: [],
  keys: {},
  pointerActive: false,
  pointerTargetX: null,
  pointerTargetY: null
};

function resizeCanvas() {
  state.width = window.innerWidth;
  state.height = window.innerHeight;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = state.width * dpr;
  canvas.height = state.height * dpr;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  initStars();
}

function initStars() {
  state.stars = [];
  const count = Math.floor((state.width * state.height) / 9500) + 45;
  for (let i = 0; i < count; i++) {
    state.stars.push({
      x: Math.random() * state.width,
      y: Math.random() * state.height,
      size: Math.random() * 2.2 + 0.6,
      speed: Math.random() * 140 + 35,
      alpha: Math.random() * 0.75 + 0.25
    });
  }
}

function getSelectedShip() {
  return SHIPS_CATALOG.find(s => s.id === saveData.selectedShip) || SHIPS_CATALOG[0];
}

function createPlayer() {
  const ship = getSelectedShip();
  return {
    x: state.width / 2,
    y: state.height - 110,
    radius: 22,
    ship,
    hp: ship.maxHp,
    maxHp: ship.maxHp,
    fireCooldown: 0,
    invulnTimer: 1.0,
    shieldTimer: 0,
    tripleTimer: 0,
    rapidTimer: 0
  };
}

function startNewGame() {
  sound.init();
  state.mode = "playing";
  state.score = 0;
  state.sessionCoins = 0;
  state.wave = 1;
  state.waveKills = 0;
  state.waveTargetKills = 10;
  state.combo = 1;
  state.comboTimer = 0;
  state.novaEnergy = 0;
  state.screenShake = 0;
  state.boss = null;
  state.bossAlertTimer = 0;
  state.player = createPlayer();
  state.bullets = [];
  state.enemyBullets = [];
  state.enemies = [];
  state.pickups = [];
  state.particles = [];

  hideAllOverlays();
  document.getElementById("hud").classList.remove("hidden");
  document.getElementById("bossHud").classList.add("hidden");
  updateHUD();
  sound.startMusic();
}

function togglePause() {
  if (state.mode === "playing") {
    state.mode = "paused";
    sound.stopMusic();
    document.getElementById("pauseScreen").classList.remove("hidden");
  } else if (state.mode === "paused") {
    state.mode = "playing";
    document.getElementById("pauseScreen").classList.add("hidden");
    sound.startMusic();
  }
}

function triggerGameOver() {
  state.mode = "gameover";
  sound.stopMusic();
  sound.explosion(true);

  if (state.score > saveData.highScore) {
    saveData.highScore = Math.floor(state.score);
  }
  saveData.coins += state.sessionCoins;
  checkMissionClaims();
  persistSave();

  document.getElementById("hud").classList.add("hidden");
  document.getElementById("bossHud").classList.add("hidden");
  document.getElementById("finalScoreVal").textContent = Math.floor(state.score).toLocaleString();
  document.getElementById("finalWaveVal").textContent = state.wave;
  document.getElementById("earnedCoinsVal").textContent = `+${state.sessionCoins}`;
  document.getElementById("finalHighScoreVal").textContent = saveData.highScore.toLocaleString();
  document.getElementById("gameOverScreen").classList.remove("hidden");
}

// --- Missiyalar tekshiruvi ---
let toastTimeout = null;
function showMissionToast(text) {
  const el = document.getElementById("missionToast");
  document.getElementById("missionToastText").textContent = text;
  el.classList.remove("hidden");
  clearTimeout(toastTimeout);
  toastTimeout = setTimeout(() => el.classList.add("hidden"), 3200);
}

function checkMissionClaims() {
  let newlyClaimed = false;
  for (const m of MISSIONS_CATALOG) {
    if (saveData.claimedMissions.includes(m.id)) continue;
    const current = saveData.missionStats[m.stat] || 0;
    if (current >= m.target) {
      saveData.claimedMissions.push(m.id);
      saveData.coins += m.reward;
      newlyClaimed = true;
      showMissionToast(`🎯 Missiya bajarildi: "${m.title}" (+${m.reward} 🪙)`);
    }
  }
  if (newlyClaimed) {
    persistSave();
  }
}

// --- Dushmanlar va Boss ---
function spawnEnemy() {
  if (state.boss) return;
  const roll = Math.random();
  let kind = "drone";
  if (state.wave >= 2 && roll > 0.72) kind = "kamikaze";
  if (state.wave >= 3 && roll > 0.86) kind = "sniper";
  if (roll < 0.14) kind = "asteroid";

  const x = Math.random() * (state.width - 70) + 35;
  const waveScale = 1 + (state.wave - 1) * 0.16;

  if (kind === "asteroid") {
    state.enemies.push({
      kind,
      x,
      y: -30,
      radius: 24,
      hp: Math.ceil(2 * waveScale),
      vy: (120 + Math.random() * 60) * Math.min(1.6, 1 + state.wave * 0.05),
      vx: (Math.random() - 0.5) * 70,
      rot: 0,
      vRot: (Math.random() - 0.5) * 3,
      shootTimer: 999,
      points: 20,
      coins: 3
    });
  } else if (kind === "kamikaze") {
    state.enemies.push({
      kind,
      x,
      y: -26,
      radius: 18,
      hp: Math.ceil(1.5 * waveScale),
      vy: 195 + state.wave * 10,
      vx: 0,
      rot: 0,
      vRot: 0,
      shootTimer: 999,
      points: 35,
      coins: 5
    });
  } else if (kind === "sniper") {
    state.enemies.push({
      kind,
      x,
      y: -28,
      radius: 21,
      hp: Math.ceil(3 * waveScale),
      vy: 95 + state.wave * 5,
      vx: (Math.random() < 0.5 ? -1 : 1) * 95,
      rot: 0,
      vRot: 0,
      shootTimer: 1.4,
      points: 50,
      coins: 7
    });
  } else {
    state.enemies.push({
      kind: "drone",
      x,
      y: -26,
      radius: 20,
      hp: Math.ceil(2 * waveScale),
      vy: 115 + state.wave * 7,
      vx: Math.sin(x * 0.02) * 80,
      rot: 0,
      vRot: 0,
      shootTimer: 1.7 + Math.random() * 1.1,
      points: 25,
      coins: 4
    });
  }
}

function spawnBoss() {
  const maxHp = 140 + state.wave * 55;
  state.boss = {
    x: state.width / 2,
    y: -90,
    targetY: 125,
    radius: 62,
    hp: maxHp,
    maxHp,
    vx: 130 + state.wave * 10,
    attackTimer: 1.4,
    patternIndex: 0
  };
  state.bossAlertTimer = 2.2;
  sound.alert();
  document.getElementById("bossAlert").classList.remove("hidden");
  document.getElementById("bossHud").classList.remove("hidden");
  updateBossHud();
}

function updateBossHud() {
  if (!state.boss) return;
  const pct = Math.max(0, (state.boss.hp / state.boss.maxHp) * 100);
  document.getElementById("bossHpFill").style.width = `${pct}%`;
}

// --- O'qlar, Bonuslar va Zarralar ---
function firePlayerWeapons() {
  const p = state.player;
  if (!p) return;
  const fireMult = p.rapidTimer > 0 ? 0.55 : 1;
  const upgradeBonus = 1 - (saveData.upgrades.fireLevel - 1) * 0.08;
  p.fireCooldown = Math.max(0.075, p.ship.fireRate * fireMult * upgradeBonus);

  const dmg = 1 + (saveData.upgrades.fireLevel - 1) * 0.35;
  const speed = -640;

  if (p.tripleTimer > 0 || saveData.upgrades.fireLevel >= 4) {
    state.bullets.push({ x: p.x, y: p.y - 22, vx: 0, vy: speed, dmg, color: p.ship.color });
    state.bullets.push({ x: p.x - 14, y: p.y - 14, vx: -115, vy: speed * 0.97, dmg: dmg * 0.85, color: p.ship.color });
    state.bullets.push({ x: p.x + 14, y: p.y - 14, vx: 115, vy: speed * 0.97, dmg: dmg * 0.85, color: p.ship.color });
  } else {
    state.bullets.push({ x: p.x - 7, y: p.y - 18, vx: 0, vy: speed, dmg, color: p.ship.color });
    state.bullets.push({ x: p.x + 7, y: p.y - 18, vx: 0, vy: speed, dmg, color: p.ship.color });
  }
  sound.shoot();
}

function triggerMegaNova() {
  if (state.mode !== "playing" || state.novaEnergy < 100) return;
  state.novaEnergy = 0;
  state.enemyBullets = [];
  state.screenShake = 18;
  sound.nova();

  saveData.missionStats.novasUsed += 1;
  checkMissionClaims();
  persistSave();

  const novaDmg = 28 + (saveData.upgrades.novaLevel - 1) * 12;

  // Ekran bo'ylab plazma zarbasi
  for (let i = 0; i < 65; i++) {
    const angle = (Math.PI * 2 * i) / 65;
    const spd = 220 + Math.random() * 420;
    state.particles.push({
      x: state.player.x,
      y: state.player.y,
      vx: Math.cos(angle) * spd,
      vy: Math.sin(angle) * spd,
      life: 0.75,
      maxLife: 0.75,
      color: i % 2 === 0 ? "#00f0ff" : "#ff2a85",
      size: 4
    });
  }

  for (let i = state.enemies.length - 1; i >= 0; i--) {
    const e = state.enemies[i];
    e.hp -= novaDmg;
    if (e.hp <= 0) {
      destroyEnemy(i);
    }
  }

  if (state.boss) {
    state.boss.hp -= novaDmg * 2.2;
    updateBossHud();
    if (state.boss.hp <= 0) {
      defeatBoss();
    }
  }

  updateHUD();
}

function spawnExplosion(x, y, color, count = 16) {
  for (let i = 0; i < count; i++) {
    const angle = Math.random() * Math.PI * 2;
    const speed = Math.random() * 210 + 40;
    const life = Math.random() * 0.45 + 0.2;
    state.particles.push({
      x,
      y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      life,
      maxLife: life,
      color,
      size: Math.random() * 3.5 + 1.5
    });
  }
}

function maybeDropPickup(x, y, extraCoins = 0) {
  const coinCount = extraCoins > 0 ? extraCoins : (Math.random() < 0.65 ? 1 : 0);
  for (let i = 0; i < coinCount; i++) {
    state.pickups.push({
      type: "coin",
      x: x + (Math.random() - 0.5) * 26,
      y: y + (Math.random() - 0.5) * 16,
      vy: 95 + Math.random() * 40,
      radius: 11,
      value: 2
    });
  }

  if (Math.random() < 0.16) {
    const types = ["triple", "rapid", "shield", "heal"];
    const type = types[Math.floor(Math.random() * types.length)];
    state.pickups.push({
      type,
      x,
      y,
      vy: 105,
      radius: 14
    });
  }
}

function destroyEnemy(index) {
  const e = state.enemies[index];
  state.enemies.splice(index, 1);

  state.combo = Math.min(8, state.combo + (state.comboTimer > 0 ? 1 : 0) || 1);
  state.comboTimer = 3.2;

  const gainedScore = e.points * state.combo;
  state.score += gainedScore;
  state.waveKills += 1;

  const novaGain = (8 + (saveData.upgrades.novaLevel - 1) * 2.5);
  state.novaEnergy = Math.min(100, state.novaEnergy + novaGain);

  saveData.missionStats.kills += 1;
  checkMissionClaims();

  spawnExplosion(e.x, e.y, e.kind === "kamikaze" ? "#ff9e00" : "#ff2a85", 18);
  maybeDropPickup(e.x, e.y, e.coins);
  sound.explosion(false);

  if (!state.boss && state.waveKills >= state.waveTargetKills) {
    state.wave += 1;
    state.waveKills = 0;
    state.waveTargetKills = 10 + state.wave * 3;
    if (state.wave > saveData.missionStats.maxWave) {
      saveData.missionStats.maxWave = state.wave;
      checkMissionClaims();
    }
    if (state.wave % 5 === 0) {
      spawnBoss();
    }
  }
}

function defeatBoss() {
  if (!state.boss) return;
  const bx = state.boss.x;
  const by = state.boss.y;
  state.boss = null;
  state.screenShake = 22;
  state.score += 500 * state.combo;
  state.sessionCoins += 25;
  saveData.missionStats.bossesDefeated += 1;
  checkMissionClaims();
  persistSave();

  document.getElementById("bossHud").classList.add("hidden");
  spawnExplosion(bx, by, "#ffd166", 55);
  maybeDropPickup(bx, by, 8);
  sound.explosion(true);
}

function damagePlayer() {
  const p = state.player;
  if (!p || p.invulnTimer > 0) return;

  if (p.shieldTimer > 0) {
    p.shieldTimer = 0;
    p.invulnTimer = 0.8;
    spawnExplosion(p.x, p.y, "#00f0ff", 16);
    return;
  }

  p.hp -= 1;
  p.invulnTimer = 1.35;
  state.combo = 1;
  state.screenShake = 14;
  spawnExplosion(p.x, p.y, "#ff4d6d", 24);
  sound.explosion(false);

  if (p.hp <= 0) {
    triggerGameOver();
  }
}

// --- Yangilash (Update) ---
let spawnTimer = 0;
function update(dt) {
  // Yulduzlar har doim siljiydi
  for (const s of state.stars) {
    s.y += s.speed * dt;
    if (s.y > state.height) {
      s.y = -4;
      s.x = Math.random() * state.width;
    }
  }

  if (state.mode !== "playing") return;

  const p = state.player;
  if (!p) return;

  if (state.screenShake > 0) {
    state.screenShake = Math.max(0, state.screenShake - dt * 45);
  }

  if (state.comboTimer > 0) {
    state.comboTimer -= dt;
    if (state.comboTimer <= 0) {
      state.combo = 1;
    }
  }

  if (state.bossAlertTimer > 0) {
    state.bossAlertTimer -= dt;
    if (state.bossAlertTimer <= 0) {
      document.getElementById("bossAlert").classList.add("hidden");
    }
  }

  // Taymerlar
  p.fireCooldown = Math.max(0, p.fireCooldown - dt);
  p.invulnTimer = Math.max(0, p.invulnTimer - dt);
  p.shieldTimer = Math.max(0, p.shieldTimer - dt);
  p.tripleTimer = Math.max(0, p.tripleTimer - dt);
  p.rapidTimer = Math.max(0, p.rapidTimer - dt);

  // Kema harakati (klaviatura + pointer)
  let mx = 0;
  let my = 0;
  if (state.keys["ArrowLeft"] || state.keys["KeyA"]) mx -= 1;
  if (state.keys["ArrowRight"] || state.keys["KeyD"]) mx += 1;
  if (state.keys["ArrowUp"] || state.keys["KeyW"]) my -= 1;
  if (state.keys["ArrowDown"] || state.keys["KeyS"]) my += 1;

  if (mx !== 0 || my !== 0) {
    const len = Math.hypot(mx, my);
    p.x += (mx / len) * p.ship.speed * dt;
    p.y += (my / len) * p.ship.speed * dt;
  } else if (state.pointerActive && state.pointerTargetX !== null) {
    const dx = state.pointerTargetX - p.x;
    const dy = state.pointerTargetY - p.y;
    p.x += dx * Math.min(1, dt * 14);
    p.y += dy * Math.min(1, dt * 14);
  }

  p.x = Math.max(p.radius + 10, Math.min(state.width - p.radius - 10, p.x));
  p.y = Math.max(70, Math.min(state.height - p.radius - 14, p.y));

  // Avtomatik yoki Space bilan otish
  if (p.fireCooldown <= 0) {
    firePlayerWeapons();
  }

  // Dushman spawn
  if (!state.boss) {
    spawnTimer -= dt;
    if (spawnTimer <= 0) {
      spawnEnemy();
      spawnTimer = Math.max(0.35, 1.18 - state.wave * 0.07);
    }
  }

  // O'yinchi o'qlari
  for (let i = state.bullets.length - 1; i >= 0; i--) {
    const b = state.bullets[i];
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    if (b.y < -20 || b.x < -20 || b.x > state.width + 20) {
      state.bullets.splice(i, 1);
      continue;
    }

    // Bossga tegish
    if (state.boss) {
      const distBoss = Math.hypot(b.x - state.boss.x, b.y - state.boss.y);
      if (distBoss < state.boss.radius) {
        state.boss.hp -= b.dmg;
        state.bullets.splice(i, 1);
        spawnExplosion(b.x, b.y, "#ff70a6", 4);
        updateBossHud();
        if (state.boss.hp <= 0) {
          defeatBoss();
        }
        continue;
      }
    }

    // Dushmanlarga tegish
    for (let j = state.enemies.length - 1; j >= 0; j--) {
      const e = state.enemies[j];
      if (Math.hypot(b.x - e.x, b.y - e.y) < e.radius + 5) {
        e.hp -= b.dmg;
        state.bullets.splice(i, 1);
        spawnExplosion(b.x, b.y, "#00f0ff", 4);
        if (e.hp <= 0) {
          destroyEnemy(j);
        }
        break;
      }
    }
  }

  // Boss harakati va hujumi
  if (state.boss) {
    const boss = state.boss;
    if (boss.y < boss.targetY) {
      boss.y += 95 * dt;
    } else {
      boss.x += boss.vx * dt;
      if (boss.x < boss.radius + 20 || boss.x > state.width - boss.radius - 20) {
        boss.vx *= -1;
      }
    }

    boss.attackTimer -= dt;
    if (boss.attackTimer <= 0 && boss.y >= boss.targetY - 10) {
      boss.attackTimer = Math.max(0.85, 1.55 - state.wave * 0.06);
      boss.patternIndex = (boss.patternIndex + 1) % 2;
      sound.enemyShoot();

      if (boss.patternIndex === 0) {
        // Yelpig'ichsimon o'qlar
        for (let k = -2; k <= 2; k++) {
          const ang = Math.PI / 2 + k * 0.24;
          state.enemyBullets.push({
            x: boss.x,
            y: boss.y + 35,
            vx: Math.cos(ang) * 250,
            vy: Math.sin(ang) * 250,
            color: "#ff2a85"
          });
        }
      } else {
        // Kema tomon yo'nalgan o'qlar
        const baseAng = Math.atan2(p.y - boss.y, p.x - boss.x);
        for (let k = -1; k <= 1; k++) {
          const ang = baseAng + k * 0.16;
          state.enemyBullets.push({
            x: boss.x,
            y: boss.y + 20,
            vx: Math.cos(ang) * 310,
            vy: Math.sin(ang) * 310,
            color: "#ffd166"
          });
        }
      }
    }
  }

  // Dushmanlar harakati
  for (let i = state.enemies.length - 1; i >= 0; i--) {
    const e = state.enemies[i];
    if (e.kind === "kamikaze") {
      const ang = Math.atan2(p.y - e.y, p.x - e.x);
      e.vx = Math.cos(ang) * 165;
      e.vy = Math.sin(ang) * 165 + 75;
    } else if (e.kind === "sniper") {
      if (e.x < 35 || e.x > state.width - 35) e.vx *= -1;
    }

    e.x += e.vx * dt;
    e.y += e.vy * dt;
    e.rot += e.vRot * dt;

    if (e.kind === "drone" || e.kind === "sniper") {
      e.shootTimer -= dt;
      if (e.shootTimer <= 0 && e.y > 40 && e.y < state.height * 0.65) {
        e.shootTimer = e.kind === "sniper" ? 2.1 : 2.5;
        const ang = Math.atan2(p.y - e.y, p.x - e.x);
        const spd = e.kind === "sniper" ? 320 : 210;
        state.enemyBullets.push({
          x: e.x,
          y: e.y + 12,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd,
          color: e.kind === "sniper" ? "#ff9e00" : "#ff4d6d"
        });
        sound.enemyShoot();
      }
    }

    // Kema bilan to'qnashuv
    if (Math.hypot(e.x - p.x, e.y - p.y) < e.radius + p.radius - 4) {
      spawnExplosion(e.x, e.y, "#ff4d6d", 16);
      state.enemies.splice(i, 1);
      damagePlayer();
      continue;
    }

    if (e.y > state.height + 60) {
      state.enemies.splice(i, 1);
    }
  }

  // Dushman o'qlari
  for (let i = state.enemyBullets.length - 1; i >= 0; i--) {
    const eb = state.enemyBullets[i];
    eb.x += eb.vx * dt;
    eb.y += eb.vy * dt;
    if (eb.y > state.height + 30 || eb.y < -30 || eb.x < -30 || eb.x > state.width + 30) {
      state.enemyBullets.splice(i, 1);
      continue;
    }
    if (Math.hypot(eb.x - p.x, eb.y - p.y) < p.radius - 3) {
      state.enemyBullets.splice(i, 1);
      damagePlayer();
    }
  }

  // Bonuslar va tangalar
  const magnetRadius = 90 + (saveData.upgrades.magnetLevel - 1) * 45;
  for (let i = state.pickups.length - 1; i >= 0; i--) {
    const pk = state.pickups[i];
    const dist = Math.hypot(p.x - pk.x, p.y - pk.y);
    if (dist < magnetRadius) {
      const ang = Math.atan2(p.y - pk.y, p.x - pk.x);
      pk.x += Math.cos(ang) * 340 * dt;
      pk.y += Math.sin(ang) * 340 * dt;
    } else {
      pk.y += pk.vy * dt;
    }

    if (dist < p.radius + pk.radius + 6) {
      sound.pickup();
      if (pk.type === "coin") {
        state.sessionCoins += pk.value;
        state.score += 15;
      } else if (pk.type === "triple") {
        p.tripleTimer = 8;
      } else if (pk.type === "rapid") {
        p.rapidTimer = 8;
      } else if (pk.type === "shield") {
        p.shieldTimer = 10;
      } else if (pk.type === "heal") {
        p.hp = Math.min(p.maxHp, p.hp + 1);
      }
      state.pickups.splice(i, 1);
      continue;
    }

    if (pk.y > state.height + 40) {
      state.pickups.splice(i, 1);
    }
  }

  // Zarralar
  for (let i = state.particles.length - 1; i >= 0; i--) {
    const pt = state.particles[i];
    pt.x += pt.vx * dt;
    pt.y += pt.vy * dt;
    pt.life -= dt;
    if (pt.life <= 0) {
      state.particles.splice(i, 1);
    }
  }

  updateHUD();
}

// --- Chizish (Render) ---
function render() {
  ctx.save();
  ctx.fillStyle = "#060813";
  ctx.fillRect(0, 0, state.width, state.height);

  if (state.screenShake > 0) {
    const sx = (Math.random() - 0.5) * state.screenShake;
    const sy = (Math.random() - 0.5) * state.screenShake;
    ctx.translate(sx, sy);
  }

  // Yulduzlar
  for (const s of state.stars) {
    ctx.fillStyle = `rgba(210, 235, 255, ${s.alpha})`;
    ctx.beginPath();
    ctx.arc(s.x, s.y, s.size, 0, Math.PI * 2);
    ctx.fill();
  }

  // Bonuslar
  for (const pk of state.pickups) {
    ctx.save();
    ctx.translate(pk.x, pk.y);
    if (pk.type === "coin") {
      ctx.fillStyle = "#ffd166";
      ctx.beginPath();
      ctx.arc(0, 0, pk.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "#fff3c4";
      ctx.lineWidth = 2;
      ctx.stroke();
    } else {
      const labelMap = { triple: "3X", rapid: "⚡", shield: "🛡️", heal: "+" };
      const colorMap = { triple: "#00f0ff", rapid: "#ffd166", shield: "#06d6a0", heal: "#ff4d6d" };
      ctx.fillStyle = colorMap[pk.type] || "#fff";
      ctx.beginPath();
      ctx.arc(0, 0, pk.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#060813";
      ctx.font = "900 11px sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(labelMap[pk.type] || "★", 0, 1);
    }
    ctx.restore();
  }

  // O'yinchi o'qlari
  for (const b of state.bullets) {
    ctx.save();
    ctx.strokeStyle = b.color;
    ctx.lineWidth = 3.5;
    ctx.shadowColor = b.color;
    ctx.shadowBlur = 10;
    ctx.beginPath();
    ctx.moveTo(b.x, b.y);
    ctx.lineTo(b.x, b.y + 14);
    ctx.stroke();
    ctx.restore();
  }

  // Dushman o'qlari
  for (const eb of state.enemyBullets) {
    ctx.save();
    ctx.fillStyle = eb.color;
    ctx.shadowColor = eb.color;
    ctx.shadowBlur = 10;
    ctx.beginPath();
    ctx.arc(eb.x, eb.y, 5.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Dushmanlar
  for (const e of state.enemies) {
    ctx.save();
    ctx.translate(e.x, e.y);
    ctx.rotate(e.rot);
    if (e.kind === "asteroid") {
      ctx.fillStyle = "#475569";
      ctx.strokeStyle = "#94a3b8";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, e.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else if (e.kind === "kamikaze") {
      ctx.fillStyle = "#ff7b00";
      ctx.beginPath();
      ctx.moveTo(0, e.radius);
      ctx.lineTo(-e.radius, -e.radius);
      ctx.lineTo(e.radius, -e.radius);
      ctx.closePath();
      ctx.fill();
    } else {
      ctx.fillStyle = e.kind === "sniper" ? "#b5179e" : "#ff2a85";
      ctx.beginPath();
      ctx.moveTo(0, e.radius);
      ctx.lineTo(-e.radius * 0.9, -e.radius * 0.5);
      ctx.lineTo(0, -e.radius);
      ctx.lineTo(e.radius * 0.9, -e.radius * 0.5);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  // Boss
  if (state.boss) {
    const b = state.boss;
    ctx.save();
    ctx.translate(b.x, b.y);
    ctx.shadowColor = "#ff2a85";
    ctx.shadowBlur = 24;
    ctx.fillStyle = "#2b0938";
    ctx.strokeStyle = "#ff2a85";
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(0, b.radius);
    ctx.lineTo(-b.radius * 1.15, -b.radius * 0.35);
    ctx.lineTo(-b.radius * 0.6, -b.radius);
    ctx.lineTo(b.radius * 0.6, -b.radius);
    ctx.lineTo(b.radius * 1.15, -b.radius * 0.35);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = "#ffd166";
    ctx.beginPath();
    ctx.arc(0, 0, 16, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Kema
  const p = state.player;
  if (p && (state.mode === "playing" || state.mode === "paused")) {
    const blink = p.invulnTimer > 0 && Math.floor(p.invulnTimer * 18) % 2 === 0;
    if (!blink) {
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.shadowColor = p.ship.color;
      ctx.shadowBlur = 18;
      ctx.fillStyle = p.ship.color;
      ctx.beginPath();
      ctx.moveTo(0, -p.radius - 6);
      ctx.lineTo(-p.radius, p.radius);
      ctx.lineTo(0, p.radius * 0.6);
      ctx.lineTo(p.radius, p.radius);
      ctx.closePath();
      ctx.fill();

      // Kokpit
      ctx.fillStyle = "#0b132b";
      ctx.beginPath();
      ctx.arc(0, 0, 7, 0, Math.PI * 2);
      ctx.fill();

      // Qalqon halqasi
      if (p.shieldTimer > 0) {
        ctx.strokeStyle = "#00f0ff";
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(0, 0, p.radius + 10, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  // Zarralar
  for (const pt of state.particles) {
    ctx.save();
    ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
    ctx.fillStyle = pt.color;
    ctx.beginPath();
    ctx.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  ctx.restore();
}

// --- HUD va Menyu UI ---
function updateHUD() {
  const p = state.player;
  if (!p) return;
  document.getElementById("scoreVal").textContent = Math.floor(state.score).toLocaleString();
  document.getElementById("highScoreVal").textContent = Math.max(saveData.highScore, Math.floor(state.score)).toLocaleString();
  document.getElementById("waveVal").textContent = state.wave;
  document.getElementById("hudCoinsVal").textContent = saveData.coins + state.sessionCoins;

  const comboEl = document.getElementById("comboBadge");
  if (state.combo > 1) {
    comboEl.textContent = `x${state.combo}`;
    comboEl.classList.remove("hidden");
  } else {
    comboEl.classList.add("hidden");
  }

  const hpBar = document.getElementById("hpBar");
  hpBar.innerHTML = "";
  for (let i = 0; i < p.maxHp; i++) {
    const span = document.createElement("span");
    span.textContent = i < p.hp ? "❤️" : "🖤";
    hpBar.appendChild(span);
  }

  const novaPct = Math.floor(state.novaEnergy);
  document.getElementById("novaFill").style.width = `${novaPct}%`;
  document.getElementById("novaText").textContent = `${novaPct}%`;
  document.getElementById("novaBtn").disabled = novaPct < 100;
}

function hideAllOverlays() {
  ["startScreen", "hangarScreen", "missionsScreen", "pauseScreen", "gameOverScreen"].forEach(id => {
    document.getElementById(id).classList.add("hidden");
  });
}

function refreshMenuUI() {
  const ship = getSelectedShip();
  document.getElementById("menuCoinsVal").textContent = saveData.coins;
  document.getElementById("menuHighScoreVal").textContent = saveData.highScore.toLocaleString();
  document.getElementById("menuShipName").textContent = ship.name;
  document.getElementById("hangarCoinsVal").textContent = saveData.coins;
  document.getElementById("missionsCoinsVal").textContent = saveData.coins;
}

function renderHangar() {
  refreshMenuUI();
  const shipsList = document.getElementById("shipsList");
  shipsList.innerHTML = "";

  for (const s of SHIPS_CATALOG) {
    const owned = saveData.ownedShips.includes(s.id);
    const equipped = saveData.selectedShip === s.id;
    const card = document.createElement("div");
    card.className = `shop-card ${equipped ? "equipped" : ""}`;

    let btnHtml = "";
    if (equipped) {
      btnHtml = `<button class="btn secondary-btn" disabled>✅ Tanlangan</button>`;
    } else if (owned) {
      btnHtml = `<button class="btn primary-btn" data-select-ship="${s.id}">🚀 Tanlash</button>`;
    } else {
      const canBuy = saveData.coins >= s.price;
      btnHtml = `<button class="btn primary-btn" data-buy-ship="${s.id}" ${canBuy ? "" : "disabled"}>🪙 ${s.price} — Sotib olish</button>`;
    }

    card.innerHTML = `
      <div>
        <div class="shop-card-top">
          <span class="shop-card-name">${s.icon} ${s.name}</span>
          <span class="cyan" style="font-size:0.78rem;font-weight:800;">❤️ ${s.maxHp}</span>
        </div>
        <p class="shop-card-desc" style="margin-top:6px;">${s.desc}</p>
      </div>
      ${btnHtml}
    `;
    shipsList.appendChild(card);
  }

  const upgradesList = document.getElementById("upgradesList");
  upgradesList.innerHTML = "";
  for (const u of UPGRADES_CATALOG) {
    const lvl = saveData.upgrades[u.key] || 1;
    const isMax = lvl >= u.maxLevel;
    const cost = u.basePrice + (lvl - 1) * u.stepPrice;
    const card = document.createElement("div");
    card.className = "shop-card";
    card.innerHTML = `
      <div>
        <div class="shop-card-top">
          <span class="shop-card-name">${u.icon} ${u.name}</span>
          <span class="gold" style="font-size:0.8rem;font-weight:800;">Lv.${lvl}/${u.maxLevel}</span>
        </div>
        <p class="shop-card-desc" style="margin-top:6px;">${u.desc}</p>
      </div>
      <button class="btn primary-btn" data-buy-upgrade="${u.key}" ${isMax || saveData.coins < cost ? "disabled" : ""}>
        ${isMax ? "MAKSIMAL DARAJA" : `🪙 ${cost} — Kuchaytirish`}
      </button>
    `;
    upgradesList.appendChild(card);
  }

  shipsList.querySelectorAll("[data-buy-ship]").forEach(btn => {
    btn.addEventListener("click", () => {
      const id = btn.getAttribute("data-buy-ship");
      const ship = SHIPS_CATALOG.find(item => item.id === id);
      if (ship && !saveData.ownedShips.includes(id) && saveData.coins >= ship.price) {
        saveData.coins -= ship.price;
        saveData.ownedShips.push(id);
        saveData.selectedShip = id;
        persistSave();
        renderHangar();
      }
    });
  });

  shipsList.querySelectorAll("[data-select-ship]").forEach(btn => {
    btn.addEventListener("click", () => {
      const id = btn.getAttribute("data-select-ship");
      if (saveData.ownedShips.includes(id)) {
        saveData.selectedShip = id;
        persistSave();
        renderHangar();
      }
    });
  });

  upgradesList.querySelectorAll("[data-buy-upgrade]").forEach(btn => {
    btn.addEventListener("click", () => {
      const key = btn.getAttribute("data-buy-upgrade");
      const upg = UPGRADES_CATALOG.find(item => item.key === key);
      const lvl = saveData.upgrades[key] || 1;
      const cost = upg.basePrice + (lvl - 1) * upg.stepPrice;
      if (upg && lvl < upg.maxLevel && saveData.coins >= cost) {
        saveData.coins -= cost;
        saveData.upgrades[key] = lvl + 1;
        persistSave();
        renderHangar();
      }
    });
  });
}

function renderMissions() {
  refreshMenuUI();
  const list = document.getElementById("missionsList");
  list.innerHTML = "";
  for (const m of MISSIONS_CATALOG) {
    const claimed = saveData.claimedMissions.includes(m.id);
    const prog = Math.min(m.target, saveData.missionStats[m.stat] || 0);
    const row = document.createElement("div");
    row.className = "mission-item";
    row.innerHTML = `
      <div class="mission-info">
        <h4>${m.title}</h4>
        <p>Jarayon: ${prog} / ${m.target} • Mukofot: <span class="gold">+${m.reward} 🪙</span></p>
      </div>
      <div class="mission-status ${claimed ? "done" : "pending"}">
        ${claimed ? "✅ Bajarilgan" : "⏳ Faol"}
      </div>
    `;
    list.appendChild(row);
  }
}

// --- Hodisalar (Events) ---
window.addEventListener("resize", resizeCanvas);
window.addEventListener("keydown", e => {
  state.keys[e.code] = true;
  if (e.code === "KeyP" || e.code === "Escape") {
    if (state.mode === "playing" || state.mode === "paused") {
      togglePause();
    }
  }
  if (e.code === "KeyE" || e.code === "ShiftLeft" || e.code === "ShiftRight") {
    triggerMegaNova();
  }
});
window.addEventListener("keyup", e => {
  state.keys[e.code] = false;
});

canvas.addEventListener("pointerdown", e => {
  state.pointerActive = true;
  state.pointerTargetX = e.clientX;
  state.pointerTargetY = e.clientY;
});
canvas.addEventListener("pointermove", e => {
  if (!state.pointerActive) return;
  state.pointerTargetX = e.clientX;
  state.pointerTargetY = e.clientY;
});
window.addEventListener("pointerup", () => {
  state.pointerActive = false;
});

document.getElementById("startBtn").addEventListener("click", startNewGame);
document.getElementById("retryBtn").addEventListener("click", startNewGame);
document.getElementById("restartFromPauseBtn").addEventListener("click", startNewGame);

document.getElementById("hangarBtn").addEventListener("click", () => {
  hideAllOverlays();
  renderHangar();
  document.getElementById("hangarScreen").classList.remove("hidden");
});
document.getElementById("goHangarFromEndBtn").addEventListener("click", () => {
  hideAllOverlays();
  renderHangar();
  document.getElementById("hangarScreen").classList.remove("hidden");
});
document.getElementById("closeHangarBtn").addEventListener("click", () => {
  hideAllOverlays();
  refreshMenuUI();
  document.getElementById("startScreen").classList.remove("hidden");
});

document.getElementById("missionsBtn").addEventListener("click", () => {
  hideAllOverlays();
  renderMissions();
  document.getElementById("missionsScreen").classList.remove("hidden");
});
document.getElementById("closeMissionsBtn").addEventListener("click", () => {
  hideAllOverlays();
  refreshMenuUI();
  document.getElementById("startScreen").classList.remove("hidden");
});

document.getElementById("pauseBtn").addEventListener("click", togglePause);
document.getElementById("resumeBtn").addEventListener("click", togglePause);
document.getElementById("soundBtn").addEventListener("click", () => sound.toggleMute());
document.getElementById("novaBtn").addEventListener("click", triggerMegaNova);

document.getElementById("exitToMenuBtn").addEventListener("click", () => {
  state.mode = "menu";
  sound.stopMusic();
  document.getElementById("hud").classList.add("hidden");
  document.getElementById("bossHud").classList.add("hidden");
  hideAllOverlays();
  refreshMenuUI();
  document.getElementById("startScreen").classList.remove("hidden");
});

document.getElementById("goMenuFromEndBtn").addEventListener("click", () => {
  state.mode = "menu";
  hideAllOverlays();
  refreshMenuUI();
  document.getElementById("startScreen").classList.remove("hidden");
});

// --- Boshlang'ich ishga tushirish ---
resizeCanvas();
refreshMenuUI();

let lastTime = performance.now();
function loop(now) {
  const dt = Math.min(0.05, (now - lastTime) / 1000);
  lastTime = now;
  update(dt);
  render();
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
