// Tank Battle — arena duel top-down dengan stik kiri (gerak) dan stik kanan (bidik + tembak).
// Keyboard: WASD/panah, mouse untuk membidik, klik/Spasi menembak, P jeda.
(function () {
  'use strict';

  const TAU = Math.PI * 2;
  const BEST_KEY = 'arcade:tank:best';

  const DIFFS = {
    easy:   { enemyHp: 40, enemySpeed: 66,  fireRate: 1.95, maxAlive: 3, spawnGap: 1.7,  bulletSpeed: 280, dmg: 8,  scoreMul: 1 },
    normal: { enemyHp: 55, enemySpeed: 86,  fireRate: 1.45, maxAlive: 4, spawnGap: 1.25, bulletSpeed: 330, dmg: 10, scoreMul: 1.5 },
    hard:   { enemyHp: 72, enemySpeed: 106, fireRate: 1.05, maxAlive: 5, spawnGap: 0.95, bulletSpeed: 385, dmg: 13, scoreMul: 2 }
  };
  const ENEMY_COLORS = ['#a76bff', '#ff5d8f', '#ffb703', '#38bdf8', '#34d399'];

  const canvas = document.getElementById('gameCanvas');
  const ctx = canvas.getContext('2d');
  const hud = document.getElementById('hud');
  const els = {
    score: document.getElementById('scoreDisplay'),
    best: document.getElementById('bestDisplay'),
    wave: document.getElementById('waveDisplay'),
    hpFill: document.getElementById('hpFill'),
    hpBar: document.querySelector('.tk-hp-bar'),
    hpText: document.getElementById('hpText'),
    pause: document.getElementById('pauseBtn'),
    overlay: document.getElementById('overlay'),
    kicker: document.getElementById('overlayKicker'),
    title: document.getElementById('overlayTitle'),
    text: document.getElementById('overlayText'),
    result: document.getElementById('overlayResult'),
    options: document.getElementById('menuOptions'),
    tips: document.getElementById('controlTips'),
    primary: document.getElementById('primaryBtn'),
    secondary: document.getElementById('secondaryBtn'),
    tankColor: document.getElementById('tankColor'),
    toast: document.getElementById('toast')
  };

  function loadBest() {
    try { return Number(localStorage.getItem(BEST_KEY)) || 0; } catch (e) { return 0; }
  }
  function saveBest(value) {
    try { localStorage.setItem(BEST_KEY, String(value)); } catch (e) {}
  }

  // ---------- Canvas state ----------
  let W = 0, H = 0, DPR = 1, R = 52;
  const FLOOR = document.createElement('canvas');
  const fctx = FLOOR.getContext('2d');

  const game = {
    state: 'menu', overlay: 'menu', diff: 'normal',
    score: 0, best: loadBest(), wave: 1,
    player: null,
    enemies: [], bullets: [], particles: [],
    toSpawn: 0, spawnTimer: 0, waveDelay: 0,
    shake: 0, hitFlash: 0,
    arena: { left: 16, top: 130, right: 300, bottom: 600 },
    sizeK: 1, speedMul: 1, senseRange: 520,
    keys: {}, mouse: { x: 0, y: 0, down: false },
    inputMode: 'mouse',
    last: performance.now()
  };

  function newStick() { return { active: false, id: null, ox: 0, oy: 0, dx: 0, dy: 0, mag: 0 }; }
  const sticks = { move: newStick(), aim: newStick() };

  // ---------- Helpers ----------
  function clamp(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }
  function angleDiff(from, to) {
    let d = (to - from) % TAU;
    if (d > Math.PI) d -= TAU;
    if (d < -Math.PI) d += TAU;
    return d;
  }
  function lerpAngle(from, to, t) { return from + angleDiff(from, to) * t; }

  function shade(hex, factor) {
    const m = /^#?([0-9a-f]{6})$/i.exec(hex || '');
    if (!m) return hex;
    const n = parseInt(m[1], 16);
    const ch = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map(v => clamp(Math.round(v * factor), 0, 255));
    return `rgb(${ch[0]}, ${ch[1]}, ${ch[2]})`;
  }

  // ---------- Layout ----------
  function computeArena() {
    const hudRect = hud.getBoundingClientRect();
    const inset = Math.max(8, Math.round(Math.min(W, H) * 0.02));
    const top = Math.round(hudRect.bottom) + 10;
    game.arena = {
      left: inset + 12, top,
      right: W - inset - 12, bottom: H - inset - 42
    };
    const aw = game.arena.right - game.arena.left;
    const ah = game.arena.bottom - game.arena.top;
    game.sizeK = clamp(Math.max(aw, ah) / 640, 0.85, 2.2);
    game.speedMul = 0.8 + 0.25 * game.sizeK;
    game.senseRange = Math.min(760, Math.max(aw, ah) * 0.95);
  }

  function buildFloor() {
    FLOOR.width = Math.max(1, Math.round(W * DPR));
    FLOOR.height = Math.max(1, Math.round(H * DPR));
    fctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    fctx.clearRect(0, 0, W, H);

    const g = fctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, '#0b1226');
    g.addColorStop(1, '#070b16');
    fctx.fillStyle = g;
    fctx.fillRect(0, 0, W, H);

    // soft glow in the middle of the arena
    const cx = W / 2, cy = H / 2;
    const glow = fctx.createRadialGradient(cx, cy, 0, cx, cy, Math.max(W, H) * 0.6);
    glow.addColorStop(0, 'rgba(80, 120, 220, 0.14)');
    glow.addColorStop(1, 'rgba(80, 120, 220, 0)');
    fctx.fillStyle = glow;
    fctx.fillRect(0, 0, W, H);

    // floor grid
    const step = 48;
    fctx.strokeStyle = 'rgba(140, 175, 255, 0.055)';
    fctx.lineWidth = 1;
    fctx.beginPath();
    for (let x = (W / 2) % step; x < W; x += step) { fctx.moveTo(x + 0.5, 0); fctx.lineTo(x + 0.5, H); }
    for (let y = (H / 2) % step; y < H; y += step) { fctx.moveTo(0, y + 0.5); fctx.lineTo(W, y + 0.5); }
    fctx.stroke();

    // faint centre circle
    fctx.beginPath();
    fctx.arc(cx, cy, Math.min(W, H) * 0.26, 0, TAU);
    fctx.strokeStyle = 'rgba(140, 175, 255, 0.05)';
    fctx.lineWidth = 2;
    fctx.stroke();
  }

  function resize() {
    const rect = canvas.getBoundingClientRect();
    W = Math.max(1, Math.round(rect.width));
    H = Math.max(1, Math.round(rect.height));
    DPR = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(W * DPR);
    canvas.height = Math.round(H * DPR);
    R = clamp(Math.min(W, H) * 0.105, 44, 78);

    buildFloor();
    computeArena();

    if (game.player) {
      clampToArena(game.player);
      game.player.speed = 205 * game.sizeK;
    }
    // Origins may be stale after a rotation / resize.
    resetStick(sticks.move);
    resetStick(sticks.aim);
  }

  function clampToArena(t) {
    const a = game.arena;
    const m = t.radius + 4;
    t.x = clamp(t.x, a.left + m, a.right - m);
    t.y = clamp(t.y, a.top + m, a.bottom - m);
  }

  // ---------- HUD ----------
  function updateHud() {
    els.score.textContent = String(game.score);
    els.best.textContent = String(game.best);
    els.wave.textContent = String(game.wave);
    const hp = game.player ? Math.max(0, Math.round(game.player.hp)) : 100;
    els.hpText.textContent = String(hp);
    els.hpFill.style.width = `${hp}%`;
    els.hpBar.classList.toggle('is-mid', hp <= 55 && hp > 28);
    els.hpBar.classList.toggle('is-low', hp <= 28);
  }

  let toastTimer = null;
  function showToast(message) {
    els.toast.textContent = message;
    els.toast.classList.add('is-visible');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => els.toast.classList.remove('is-visible'), 1700);
  }

  function updatePauseButton() {
    const paused = game.state === 'paused';
    els.pause.setAttribute('aria-label', paused ? 'Lanjutkan permainan' : 'Jeda permainan');
    els.pause.title = paused ? 'Lanjutkan (P)' : 'Jeda (P)';
    els.pause.innerHTML = paused
      ? '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M8 5.2v13.6a1 1 0 0 0 1.5.86l11-6.8a1 1 0 0 0 0-1.72l-11-6.8A1 1 0 0 0 8 5.2Z"/></svg>'
      : '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><rect x="6" y="5" width="4" height="14" rx="1.2"/><rect x="14" y="5" width="4" height="14" rx="1.2"/></svg>';
  }

  // ---------- Overlay ----------
  function showOverlay(type) {
    game.overlay = type;
    const isMenu = type === 'menu';
    const isPause = type === 'pause';
    const isOver = type === 'over';

    els.options.hidden = !isMenu;
    els.tips.hidden = !isMenu;
    els.result.hidden = !isOver;
    els.secondary.hidden = isMenu;

    if (isMenu) {
      els.kicker.textContent = 'Arena duel';
      els.title.textContent = 'Tank Battle';
      els.text.textContent = 'Kalahkan gelombang tank musuh, hindari tembakannya, dan kumpulkan skor setinggi mungkin.';
      els.primary.textContent = 'Mulai main';
    } else if (isPause) {
      els.kicker.textContent = 'Istirahat dulu';
      els.title.textContent = 'Permainan dijeda';
      els.text.textContent = 'Tank menunggu di tempatnya. Lanjutkan saat sudah siap.';
      els.primary.textContent = 'Lanjutkan';
      els.secondary.textContent = 'Ulangi dari awal';
    } else {
      els.kicker.textContent = game.score > 0 && game.score >= game.best ? 'Rekor baru!' : 'Tank kamu hancur';
      els.title.textContent = 'Coba sekali lagi?';
      els.text.textContent = 'Gunakan stik kiri untuk menjauh dan terus bergerak agar tidak mudah dibidik.';
      els.result.innerHTML = `
        <div><span>Skor</span><strong>${game.score}</strong></div>
        <div><span>Gelombang</span><strong>${game.wave}</strong></div>
        <div><span>Rekor</span><strong>${game.best}</strong></div>`;
      els.primary.textContent = 'Main lagi';
      els.secondary.textContent = 'Menu utama';
    }

    els.overlay.classList.remove('is-hidden');
    window.requestAnimationFrame(() => els.primary.focus({ preventScroll: true }));
  }

  function hideOverlay() { els.overlay.classList.add('is-hidden'); }

  // ---------- Flow ----------
  function makePlayer() {
    const a = game.arena;
    return {
      x: (a.left + a.right) / 2, y: (a.top + a.bottom) / 2,
      radius: 20, hp: 100, maxHp: 100,
      angle: -Math.PI / 2, turret: -Math.PI / 2,
      speed: 205 * game.sizeK, cool: 0, fireDelay: 0.19, flash: 0,
      color: els.tankColor.value
    };
  }

  function resetStick(s) { s.active = false; s.id = null; s.dx = 0; s.dy = 0; s.mag = 0; }

  function showMenu() {
    game.state = 'menu';
    game.enemies = [];
    game.bullets = [];
    game.particles = [];
    game.score = 0;
    game.wave = 1;
    game.shake = 0;
    game.hitFlash = 0;
    game.player = makePlayer();
    resetStick(sticks.move);
    resetStick(sticks.aim);
    els.pause.disabled = true;
    updatePauseButton();
    updateHud();
    showOverlay('menu');
  }

  function startGame() {
    game.score = 0;
    game.wave = 1;
    game.enemies = [];
    game.bullets = [];
    game.particles = [];
    game.shake = 0;
    game.hitFlash = 0;
    game.player = makePlayer();
    resetStick(sticks.move);
    resetStick(sticks.aim);
    game.state = 'playing';
    game.last = performance.now();
    els.pause.disabled = false;
    updatePauseButton();
    beginWave(1);
    updateHud();
    hideOverlay();
    canvas.focus({ preventScroll: true });
  }

  function pauseGame() {
    if (game.state !== 'playing') return;
    game.state = 'paused';
    resetStick(sticks.move);
    resetStick(sticks.aim);
    game.mouse.down = false;
    game.keys = {};
    updatePauseButton();
    showOverlay('pause');
  }

  function resumeGame() {
    if (game.state !== 'paused') return;
    game.state = 'playing';
    game.last = performance.now();
    updatePauseButton();
    hideOverlay();
    canvas.focus({ preventScroll: true });
  }

  function finishGame() {
    game.state = 'over';
    resetStick(sticks.move);
    resetStick(sticks.aim);
    game.mouse.down = false;
    if (game.score > game.best) {
      game.best = game.score;
      saveBest(game.best);
    }
    els.pause.disabled = true;
    updatePauseButton();
    updateHud();
    showOverlay('over');
  }

  function beginWave(n) {
    game.wave = n;
    game.toSpawn = Math.min(9, 2 + n);       // wave 1 → 3 musuh
    game.spawnTimer = 0.7;
    game.waveDelay = 0;
    updateHud();
    showToast(`Gelombang ${n} dimulai`);
  }

  // ---------- Entities ----------
  function burst(x, y, color, count, speed) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * TAU;
      const s = 30 + Math.random() * speed;
      game.particles.push({
        x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s,
        life: 0.25 + Math.random() * 0.3, max: 0.55,
        size: 1.6 + Math.random() * 2.6, color, drag: 2.6, ring: false
      });
    }
  }

  function explode(x, y, color, big) {
    const n = big ? 26 : 12;
    for (let i = 0; i < n; i++) {
      const a = Math.random() * TAU;
      const s = 50 + Math.random() * (big ? 250 : 140);
      game.particles.push({
        x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s,
        life: 0.32 + Math.random() * 0.42, max: 0.74,
        size: 2 + Math.random() * 3.4, color: i % 3 === 0 ? '#ffe27a' : color, drag: 2.3, ring: false
      });
    }
    game.particles.push({ x, y, vx: 0, vy: 0, life: 0.3, max: 0.3, size: big ? 20 : 10, color: '#ffd9a3', drag: 0, ring: true });
  }

  function fire(owner, angle, fromPlayer, speed, dmg, color) {
    const off = owner.radius + 16;
    game.bullets.push({
      x: owner.x + Math.cos(angle) * off,
      y: owner.y + Math.sin(angle) * off,
      vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed,
      r: fromPlayer ? 4.2 : 4.8, life: 2.2, fromPlayer, dmg, color
    });
    burst(owner.x + Math.cos(angle) * off, owner.y + Math.sin(angle) * off, '#ffe9a8', 3, 70);
  }

  function nearestEnemy(x, y) {
    let best = null, bestD = Infinity;
    for (const e of game.enemies) {
      const d = (e.x - x) * (e.x - x) + (e.y - y) * (e.y - y);
      if (d < bestD) { bestD = d; best = e; }
    }
    return best;
  }

  function spawnEnemy() {
    const cfg = DIFFS[game.diff];
    const a = game.arena, p = game.player;
    const m = 30;
    let x = a.left + m, y = a.top + m;
    for (let tries = 0; tries < 12; tries++) {
      const side = Math.floor(Math.random() * 4);
      if (side === 0) { x = a.left + m + Math.random() * (a.right - a.left - m * 2); y = a.top + m; }
      else if (side === 1) { x = a.right - m; y = a.top + m + Math.random() * (a.bottom - a.top - m * 2); }
      else if (side === 2) { x = a.left + m + Math.random() * (a.right - a.left - m * 2); y = a.bottom - m; }
      else { x = a.left + m; y = a.top + m + Math.random() * (a.bottom - a.top - m * 2); }
      if (Math.hypot(x - p.x, y - p.y) > 180) break;
    }

    const waveK = 1 + Math.min(game.wave - 1, 8) * 0.07;
    const hp = Math.round(cfg.enemyHp * waveK);
    game.enemies.push({
      x, y, radius: 19, hp, maxHp: hp,
      angle: Math.atan2(p.y - y, p.x - x), turret: Math.atan2(p.y - y, p.x - x),
      speed: cfg.enemySpeed * game.sizeK * (0.85 + Math.min(game.wave - 1, 8) * 0.02),
      cool: 0.8 + Math.random() * 1.0, flash: 0,
      color: ENEMY_COLORS[(game.wave + game.enemies.length) % ENEMY_COLORS.length],
      strafeDir: Math.random() < 0.5 ? -1 : 1, strafeTimer: 0.8 + Math.random() * 1.6,
      rangeOffset: (Math.random() - 0.5) * 110
    });
  }

  function killEnemy(index) {
    const e = game.enemies[index];
    game.enemies.splice(index, 1);
    explode(e.x, e.y, e.color, true);
    game.shake = Math.max(game.shake, 7);
    const gain = Math.round(100 * DIFFS[game.diff].scoreMul);
    game.score += gain;
    updateHud();
  }

  // ---------- Update ----------
  function update(dt) {
    const p = game.player;
    const a = game.arena;
    const cfg = DIFFS[game.diff];
    const k = game.keys;

    if (game.shake > 0) game.shake = Math.max(0, game.shake - dt * 24);
    if (game.hitFlash > 0) game.hitFlash = Math.max(0, game.hitFlash - dt * 2.4);
    if (p.flash > 0) p.flash = Math.max(0, p.flash - dt * 5);

    // ----- Player movement: keys + left stick -----
    let ix = 0, iy = 0;
    if (k['a'] || k['arrowleft']) ix -= 1;
    if (k['d'] || k['arrowright']) ix += 1;
    if (k['w'] || k['arrowup']) iy -= 1;
    if (k['s'] || k['arrowdown']) iy += 1;
    if (sticks.move.active) { ix += sticks.move.dx / R; iy += sticks.move.dy / R; }
    const inLen = Math.hypot(ix, iy);
    if (inLen > 1) { ix /= inLen; iy /= inLen; }
    if (inLen > 0.06) {
      p.x += ix * p.speed * dt;
      p.y += iy * p.speed * dt;
      p.angle = lerpAngle(p.angle, Math.atan2(iy, ix), 1 - Math.pow(0.0006, dt));
    }
    clampToArena(p);

    // ----- Aiming & shooting -----
    let desired = null;
    let wantFire = false;
    const target = nearestEnemy(p.x, p.y);

    if (sticks.aim.active) {
      wantFire = true;
      if (sticks.aim.mag > 0.26) {
        desired = Math.atan2(sticks.aim.dy, sticks.aim.dx);        // manual aim
      } else if (target) {
        desired = Math.atan2(target.y - p.y, target.x - p.x);      // hold → auto-aim
      }
    }
    if (game.mouse.down) {
      wantFire = true;
      desired = Math.atan2(game.mouse.y - p.y, game.mouse.x - p.x);
    } else if (k[' ']) {
      wantFire = true;
      if (target) desired = Math.atan2(target.y - p.y, target.x - p.x);
    }
    if (desired === null && game.inputMode === 'mouse') {
      desired = Math.atan2(game.mouse.y - p.y, game.mouse.x - p.x);
    }
    if (desired !== null) p.turret = lerpAngle(p.turret, desired, 1 - Math.pow(0.00002, dt));

    p.cool -= dt;
    if (wantFire && p.cool <= 0 && (desired === null || Math.abs(angleDiff(p.turret, desired)) < 0.26)) {
      p.cool = p.fireDelay;
      fire(p, p.turret, true, 660 * game.speedMul, 26, '#ffe27a');
      game.shake = Math.max(game.shake, 1.4);
    }

    // ----- Spawning -----
    if (game.toSpawn > 0) {
      game.spawnTimer -= dt;
      if (game.spawnTimer <= 0) {
        if (game.enemies.length < cfg.maxAlive) {
          spawnEnemy();
          game.toSpawn--;
          game.spawnTimer = cfg.spawnGap * (0.85 + Math.random() * 0.3);
        } else {
          game.spawnTimer = 0.25;
        }
      }
    } else if (game.enemies.length === 0) {
      if (game.waveDelay <= 0) {
        game.waveDelay = 1.6;
        const bonus = 50 * game.wave;
        game.score += bonus;
        updateHud();
        showToast(`Gelombang ${game.wave} bersih! +${bonus}`);
      } else {
        game.waveDelay -= dt;
        if (game.waveDelay <= 0) beginWave(game.wave + 1);
      }
    }

    // ----- Enemies -----
    const diag = Math.hypot(a.right - a.left, a.bottom - a.top);
    for (const e of game.enemies) {
      if (e.flash > 0) e.flash = Math.max(0, e.flash - dt * 6);
      const dx = p.x - e.x, dy = p.y - e.y;
      const dist = Math.hypot(dx, dy) || 1;
      const ux = dx / dist, uy = dy / dist;

      e.strafeTimer -= dt;
      if (e.strafeTimer <= 0) {
        e.strafeDir = Math.random() < 0.5 ? -1 : 1;
        e.strafeTimer = 1.1 + Math.random() * 1.7;
        e.rangeOffset = (Math.random() - 0.5) * 130;
      }
      const ideal = clamp(diag * 0.26 + e.rangeOffset, 90, diag * 0.6);
      let mx = 0, my = 0;
      if (dist > ideal + 50) { mx += ux; my += uy; }
      else if (dist < ideal - 55) { mx -= ux; my -= uy; }
      mx += -uy * e.strafeDir * 0.8;
      my += ux * e.strafeDir * 0.8;

      // keep some space between enemies
      for (const o of game.enemies) {
        if (o === e) continue;
        const ox = e.x - o.x, oy = e.y - o.y;
        const od = Math.hypot(ox, oy);
        if (od > 0.01 && od < 76) { mx += (ox / od) * (76 - od) / 26; my += (oy / od) * (76 - od) / 26; }
      }
      const ml = Math.hypot(mx, my);
      if (ml > 0.02) {
        const nx = mx / Math.max(1, ml), ny = my / Math.max(1, ml);
        e.x += nx * e.speed * dt;
        e.y += ny * e.speed * dt;
        e.angle = lerpAngle(e.angle, Math.atan2(ny, nx), 1 - Math.pow(0.002, dt));
      }
      clampToArena(e);

      const aim = Math.atan2(dy, dx);
      e.turret = lerpAngle(e.turret, aim, 1 - Math.pow(0.03, dt));
      e.cool -= dt;
      if (e.cool <= 0 && dist < game.senseRange) {
        if (Math.abs(angleDiff(e.turret, aim)) < 0.32) {
          const spread = (Math.random() - 0.5) * 0.14;
          fire(e, e.turret + spread, false, cfg.bulletSpeed * game.speedMul, cfg.dmg, '#ff6b81');
          e.cool = cfg.fireRate * (0.75 + Math.random() * 0.5);
        } else {
          e.cool = 0.1;
        }
      }
    }

    // ----- Bullets -----
    for (let i = game.bullets.length - 1; i >= 0; i--) {
      const b = game.bullets[i];
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.life -= dt;
      let dead = b.life <= 0 || b.x < a.left - 30 || b.x > a.right + 30 || b.y < a.top - 30 || b.y > a.bottom + 30;

      if (!dead && b.fromPlayer) {
        for (let j = game.enemies.length - 1; j >= 0; j--) {
          const e = game.enemies[j];
          if (Math.hypot(b.x - e.x, b.y - e.y) < b.r + e.radius * 0.92) {
            dead = true;
            e.hp -= b.dmg;
            e.flash = 1;
            burst(b.x, b.y, '#ffe27a', 5, 90);
            if (e.hp <= 0) killEnemy(j);
            break;
          }
        }
      } else if (!dead) {
        if (Math.hypot(b.x - p.x, b.y - p.y) < b.r + p.radius * 0.86) {
          dead = true;
          p.hp -= b.dmg;
          p.flash = 1;
          game.shake = Math.max(game.shake, 8);
          game.hitFlash = 1;
          burst(b.x, b.y, '#ff8fa3', 6, 110);
          updateHud();
          if (p.hp <= 0) {
            p.hp = 0;
            explode(p.x, p.y, p.color, true);
            updateHud();
            finishGame();
            return;
          }
        }
      }
      if (dead) game.bullets.splice(i, 1);
    }

    // ----- Particles -----
    for (let i = game.particles.length - 1; i >= 0; i--) {
      const q = game.particles[i];
      q.life -= dt;
      if (q.life <= 0) { game.particles.splice(i, 1); continue; }
      if (!q.ring) {
        q.x += q.vx * dt;
        q.y += q.vy * dt;
        const drag = Math.exp(-q.drag * dt);
        q.vx *= drag;
        q.vy *= drag;
      }
    }
  }

  // ---------- Drawing ----------
  function rr(x, y, w, h, r) {
    const radius = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + radius, y);
    ctx.arcTo(x + w, y, x + w, y + h, radius);
    ctx.arcTo(x + w, y + h, x, y + h, radius);
    ctx.arcTo(x, y + h, x, y, radius);
    ctx.arcTo(x, y, x + w, y, radius);
    ctx.closePath();
  }

  function drawArenaFrame() {
    const a = game.arena;
    ctx.save();
    ctx.strokeStyle = 'rgba(120, 170, 255, 0.16)';
    ctx.lineWidth = 2;
    rr(a.left - 6, a.top - 6, a.right - a.left + 12, a.bottom - a.top + 12, 18);
    ctx.stroke();

    // corner brackets
    ctx.strokeStyle = 'rgba(120, 220, 255, 0.45)';
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    const L = 18, x1 = a.left - 6, y1 = a.top - 6, x2 = a.right + 6, y2 = a.bottom + 6;
    ctx.beginPath();
    ctx.moveTo(x1, y1 + L); ctx.lineTo(x1, y1 + 6); ctx.quadraticCurveTo(x1, y1, x1 + 6, y1); ctx.lineTo(x1 + L, y1);
    ctx.moveTo(x2 - L, y1); ctx.lineTo(x2 - 6, y1); ctx.quadraticCurveTo(x2, y1, x2, y1 + 6); ctx.lineTo(x2, y1 + L);
    ctx.moveTo(x1, y2 - L); ctx.lineTo(x1, y2 - 6); ctx.quadraticCurveTo(x1, y2, x1 + 6, y2); ctx.lineTo(x1 + L, y2);
    ctx.moveTo(x2 - L, y2); ctx.lineTo(x2 - 6, y2); ctx.quadraticCurveTo(x2, y2, x2, y2 - 6); ctx.lineTo(x2, y2 - L);
    ctx.stroke();
    ctx.restore();
  }

  function drawTank(t, isPlayer) {
    const s = t.radius / 20;

    // grounded shadow
    ctx.save();
    ctx.translate(t.x + 2, t.y + 5);
    ctx.scale(1, 0.72);
    ctx.beginPath();
    ctx.arc(0, 0, t.radius * 1.26, 0, TAU);
    ctx.fillStyle = 'rgba(0, 0, 0, 0.34)';
    ctx.fill();
    ctx.restore();

    // body + treads
    ctx.save();
    ctx.translate(t.x, t.y);
    ctx.rotate(t.angle);
    ctx.scale(s, s);

    ctx.fillStyle = '#1a2238';
    rr(-21, -21, 42, 9, 3.5); ctx.fill();
    rr(-21, 12, 42, 9, 3.5); ctx.fill();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.16)';
    for (let i = -18; i <= 16; i += 6) { ctx.fillRect(i, -21, 2, 9); ctx.fillRect(i, 12, 2, 9); }

    const base = t.flash > 0.35 ? '#ffffff' : t.color;
    const grad = ctx.createLinearGradient(0, -15, 0, 15);
    grad.addColorStop(0, shade(base, 1.22));
    grad.addColorStop(0.55, base);
    grad.addColorStop(1, shade(base, 0.72));
    ctx.fillStyle = grad;
    rr(-17, -15, 34, 30, 8); ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = 'rgba(5, 9, 20, 0.65)';
    ctx.stroke();

    ctx.fillStyle = 'rgba(255, 255, 255, 0.22)';
    rr(-12, -12, 24, 5, 2.5); ctx.fill();
    ctx.restore();

    // barrel + turret hub (aims independently)
    ctx.save();
    ctx.translate(t.x, t.y);
    ctx.rotate(t.turret);
    ctx.scale(s, s);
    ctx.fillStyle = '#0e1424';
    rr(4, -4.2, 29, 8.4, 3); ctx.fill();
    ctx.fillStyle = t.flash > 0.35 ? '#ffffff' : shade(t.color, 1.32);
    rr(5, -2.2, 27, 4.4, 2); ctx.fill();
    ctx.fillStyle = shade(t.color, 0.86);
    rr(27, -5.6, 7, 11.2, 2.6); ctx.fill();
    ctx.beginPath(); ctx.arc(0, 0, 8.6, 0, TAU);
    ctx.fillStyle = shade(t.color, 1.14); ctx.fill();
    ctx.lineWidth = 1.6; ctx.strokeStyle = 'rgba(5, 9, 20, 0.55)'; ctx.stroke();
    ctx.beginPath(); ctx.arc(-1.6, -1.8, 2.5, 0, TAU); ctx.fillStyle = 'rgba(255, 255, 255, 0.42)'; ctx.fill();
    ctx.restore();

    if (isPlayer) {
      ctx.save();
      ctx.beginPath();
      ctx.arc(t.x, t.y, t.radius * 1.52, 0, TAU);
      ctx.strokeStyle = t.flash > 0 ? 'rgba(255, 120, 140, 0.9)' : 'rgba(93, 230, 195, 0.34)';
      ctx.lineWidth = 2;
      ctx.setLineDash([6, 7]);
      ctx.stroke();
      ctx.restore();
    } else if (t.hp < t.maxHp) {
      const w = 46, x = t.x - w / 2, y = t.y - t.radius - 19;
      ctx.fillStyle = 'rgba(5, 9, 20, 0.72)';
      rr(x - 1, y - 1, w + 2, 7, 3.5); ctx.fill();
      ctx.fillStyle = '#ff5c7a';
      rr(x, y, w, 5, 2.5); ctx.fill();
      ctx.fillStyle = '#7df0a5';
      rr(x, y, w * clamp(t.hp / t.maxHp, 0, 1), 5, 2.5); ctx.fill();
    }
  }

  function drawBullets() {
    for (const b of game.bullets) {
      ctx.save();
      ctx.globalAlpha = 0.28;
      ctx.fillStyle = b.color;
      ctx.beginPath(); ctx.arc(b.x, b.y, b.r * 2.4, 0, TAU); ctx.fill();
      ctx.globalAlpha = 1;
      ctx.fillStyle = b.color;
      ctx.beginPath(); ctx.arc(b.x, b.y, b.r, 0, TAU); ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath(); ctx.arc(b.x - b.r * 0.2, b.y - b.r * 0.2, b.r * 0.45, 0, TAU); ctx.fill();
      ctx.restore();
    }
  }

  function drawParticles(rings) {
    for (const q of game.particles) {
      if (!!q.ring !== rings) continue;
      const k = clamp(q.life / q.max, 0, 1);
      ctx.save();
      if (q.ring) {
        ctx.globalAlpha = k * 0.8;
        ctx.strokeStyle = q.color;
        ctx.lineWidth = 3 * k + 1;
        ctx.beginPath();
        ctx.arc(q.x, q.y, q.size + (1 - k) * q.size * 2.6, 0, TAU);
        ctx.stroke();
      } else {
        ctx.globalAlpha = k;
        ctx.fillStyle = q.color;
        ctx.beginPath();
        ctx.arc(q.x, q.y, q.size * (0.5 + k * 0.5), 0, TAU);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  function hintBase(which) {
    const pad = 20;
    const y = H - pad - R * 1.25;
    return which === 'move'
      ? { x: pad + R * 1.25, y }
      : { x: W - pad - R * 1.25, y };
  }

  function drawStick(s, which) {
    const base = hintBase(which);
    const x = s.active ? s.ox : base.x;
    const y = s.active ? s.oy : base.y;
    const alpha = s.active ? 0.94 : 0.42;
    const accent = which === 'move' ? '93, 230, 195' : '255, 138, 61';

    ctx.save();
    ctx.globalAlpha = alpha;

    // base plate
    ctx.beginPath();
    ctx.arc(x, y, R, 0, TAU);
    ctx.fillStyle = 'rgba(10, 16, 34, 0.62)';
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = `rgba(${accent}, ${s.active ? 0.9 : 0.5})`;
    ctx.stroke();

    // direction ticks
    ctx.strokeStyle = `rgba(${accent}, 0.35)`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let i = 0; i < 4; i++) {
      const ang = i * Math.PI / 2;
      ctx.moveTo(x + Math.cos(ang) * R * 0.72, y + Math.sin(ang) * R * 0.72);
      ctx.lineTo(x + Math.cos(ang) * R * 0.88, y + Math.sin(ang) * R * 0.88);
    }
    ctx.stroke();

    // thumb knob
    const kx = x + (s.active ? s.dx : 0);
    const ky = y + (s.active ? s.dy : 0);
    ctx.beginPath();
    ctx.arc(kx, ky, R * 0.42, 0, TAU);
    ctx.fillStyle = `rgba(${accent}, 0.92)`;
    ctx.fill();
    ctx.lineWidth = 1.6;
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
    ctx.stroke();

    // label
    ctx.globalAlpha = alpha * 0.96;
    ctx.fillStyle = '#dbe7ff';
    ctx.font = '700 11px Poppins, Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(which === 'move' ? 'GERAK' : 'BIDIK', x, y + R + 15);
    ctx.restore();
  }

  function draw() {
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    ctx.clearRect(0, 0, W, H);
    ctx.drawImage(FLOOR, 0, 0, W, H);

    ctx.save();
    if (game.shake > 0.2) {
      ctx.translate((Math.random() - 0.5) * game.shake, (Math.random() - 0.5) * game.shake);
    }

    drawArenaFrame();
    if (game.state !== 'menu') {
      drawParticles(false);
      for (const e of game.enemies) drawTank(e, false);
      if (game.player && game.state !== 'over') drawTank(game.player, true);
      drawBullets();
      drawParticles(true);
    }
    ctx.restore();

    if (game.hitFlash > 0.01) {
      ctx.fillStyle = `rgba(255, 70, 90, ${0.2 * game.hitFlash})`;
      ctx.fillRect(0, 0, W, H);
    }

    if (game.state === 'playing') {
      drawStick(sticks.move, 'move');
      drawStick(sticks.aim, 'aim');
    }
  }

  // ---------- Main loop ----------
  function frame(now) {
    const dt = Math.min((now - game.last) / 1000, 0.05) || 0.016;
    game.last = now;
    if (game.state === 'playing') update(dt);
    draw();
    requestAnimationFrame(frame);
  }

  // ---------- Touch sticks ----------
  canvas.addEventListener('pointerdown', event => {
    if (game.state !== 'playing') return;

    if (event.pointerType === 'mouse') {
      game.inputMode = 'mouse';
      const rect = canvas.getBoundingClientRect();
      game.mouse.x = event.clientX - rect.left;
      game.mouse.y = event.clientY - rect.top;
      game.mouse.down = true;
      event.preventDefault();
      canvas.focus({ preventScroll: true });
      return;
    }

    // Touch / pen: left half = move stick, right half = aim & fire stick.
    // The stick's base appears where the thumb lands, so no looking down is needed.
    event.preventDefault();
    game.inputMode = 'touch';
    const side = event.clientX < W / 2 ? 'move' : 'aim';
    const s = sticks[side];
    if (s.active) return;
    s.active = true;
    s.id = event.pointerId;
    s.ox = clamp(event.clientX, R + 8, W - R - 8);
    s.oy = clamp(event.clientY, R + 26, H - R - 26);
    s.dx = 0; s.dy = 0; s.mag = 0;
    try { canvas.setPointerCapture(event.pointerId); } catch (e) {}
  });

  canvas.addEventListener('pointermove', event => {
    if (event.pointerType === 'mouse') {
      const rect = canvas.getBoundingClientRect();
      game.mouse.x = event.clientX - rect.left;
      game.mouse.y = event.clientY - rect.top;
      if (game.state === 'playing') game.inputMode = 'mouse';
      return;
    }
    for (const key of ['move', 'aim']) {
      const s = sticks[key];
      if (s.active && s.id === event.pointerId) {
        s.dx = event.clientX - s.ox;
        s.dy = event.clientY - s.oy;
        const len = Math.hypot(s.dx, s.dy);
        if (len > R) { s.dx = s.dx / len * R; s.dy = s.dy / len * R; }
        s.mag = Math.min(1, len / R);
      }
    }
  });

  function releasePointer(event) {
    if (event.pointerType === 'mouse') {
      game.mouse.down = false;
      return;
    }
    for (const key of ['move', 'aim']) {
      if (sticks[key].active && sticks[key].id === event.pointerId) resetStick(sticks[key]);
    }
  }
  canvas.addEventListener('pointerup', releasePointer);
  canvas.addEventListener('pointercancel', releasePointer);
  canvas.addEventListener('lostpointercapture', releasePointer);
  canvas.addEventListener('contextmenu', event => event.preventDefault());

  // Mouse aiming even when the pointer is not pressed (fine pointers only).
  window.addEventListener('pointermove', event => {
    if (event.pointerType !== 'mouse' || game.state !== 'playing') return;
    if (event.target !== canvas) return;
    const rect = canvas.getBoundingClientRect();
    game.mouse.x = event.clientX - rect.left;
    game.mouse.y = event.clientY - rect.top;
  });
  window.addEventListener('pointerup', event => {
    if (event.pointerType === 'mouse') game.mouse.down = false;
  });

  // ---------- Keyboard ----------
  document.addEventListener('keydown', event => {
    const target = event.target;
    const typing = target instanceof HTMLElement && (target.matches('input, select, textarea') || target.isContentEditable);
    const key = event.key.toLowerCase();

    if (key === 'p' || key === 'escape') {
      if (game.state === 'paused') resumeGame();
      else if (game.state === 'playing') pauseGame();
      return;
    }
    if (typing) return;

    if (['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(key)) {
      if (game.state === 'playing' || game.state === 'paused') event.preventDefault();
      game.keys[key] = true;
      if (game.state === 'playing' && key !== ' ') {
        game.inputMode = 'keyboard';
      }
    }
    if (key === ' ' && game.state === 'playing') {
      // Space also fires; hovering mouse aiming is disabled so the auto-aim can take over.
      game.inputMode = 'keyboard';
    }
    if (key === 'r' && (game.state === 'over' || game.state === 'paused')) startGame();
    if ((key === ' ' || key === 'enter') && game.state === 'menu') {
      if (!(target instanceof HTMLElement && target.closest('button, a, input'))) {
        event.preventDefault();
        startGame();
      }
    }
  });

  document.addEventListener('keyup', event => {
    game.keys[event.key.toLowerCase()] = false;
  });
  window.addEventListener('blur', () => {
    game.keys = {};
    pauseGame();
  });

  // ---------- Buttons ----------
  document.querySelectorAll('.tk-seg-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.tk-seg-btn').forEach(other => {
        other.classList.remove('is-active');
        other.setAttribute('aria-checked', 'false');
      });
      btn.classList.add('is-active');
      btn.setAttribute('aria-checked', 'true');
      game.diff = btn.dataset.diff || 'normal';
    });
  });

  els.tankColor.addEventListener('change', () => {
    if (game.player) game.player.color = els.tankColor.value;
  });
  els.tankColor.addEventListener('input', () => {
    if (game.player) game.player.color = els.tankColor.value;
  });

  els.primary.addEventListener('click', () => {
    if (game.overlay === 'pause') resumeGame();
    else startGame();
  });
  els.secondary.addEventListener('click', () => {
    if (game.overlay === 'pause') startGame();
    else showMenu();
  });
  els.pause.addEventListener('click', () => {
    if (game.state === 'paused') resumeGame();
    else pauseGame();
  });

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) pauseGame();
  });

  window.addEventListener('resize', resize);
  window.addEventListener('orientationchange', () => setTimeout(resize, 120));
  if (window.visualViewport) window.visualViewport.addEventListener('resize', resize);

  // ---------- Boot ----------
  resize();
  showMenu();
  requestAnimationFrame(frame);
})();
