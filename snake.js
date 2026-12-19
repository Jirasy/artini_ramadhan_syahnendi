// Snake — smooth, responsive arcade snake with swipe, keyboard, D-pad and bonuses.
(function () {
  'use strict';

  const canvas = document.getElementById('gameCanvas');
  const ctx = canvas.getContext('2d');
  const SIZE = 480;
  const GRID = 20;
  const TILE = SIZE / GRID;
  const BEST_KEY = 'arcade:snake:best';

  const MODES = {
    easy: { label: 'Santai', tick: 165 },
    normal: { label: 'Normal', tick: 112 },
    hard: { label: 'Cepat', tick: 76 },
    endless: { label: 'Endless', tick: 132 }
  };

  const el = {
    score: document.getElementById('scoreDisplay'),
    best: document.getElementById('bestDisplay'),
    length: document.getElementById('lengthDisplay'),
    mode: document.getElementById('modeDisplay'),
    pause: document.getElementById('pauseBtn'),
    overlays: document.getElementById('overlays'),
    menuPanel: document.getElementById('menuPanel'),
    pausePanel: document.getElementById('pausePanel'),
    overPanel: document.getElementById('overPanel'),
    start: document.getElementById('startBtn'),
    resume: document.getElementById('resumeBtn'),
    restart: document.getElementById('restartBtn'),
    pauseMenu: document.getElementById('pauseMenuBtn'),
    again: document.getElementById('againBtn'),
    overMenu: document.getElementById('overMenuBtn'),
    menuBest: document.getElementById('menuBest'),
    customColor: document.getElementById('customColor'),
    overKicker: document.getElementById('overKicker'),
    overTitle: document.getElementById('overTitle'),
    overText: document.getElementById('overText'),
    finalScore: document.getElementById('finalScore'),
    finalLength: document.getElementById('finalLength'),
    finalBest: document.getElementById('finalBest')
  };

  function loadBest() {
    try {
      const raw = JSON.parse(localStorage.getItem(BEST_KEY) || '{}');
      return {
        easy: Number(raw.easy) || 0,
        normal: Number(raw.normal) || 0,
        hard: Number(raw.hard) || 0,
        endless: Number(raw.endless) || 0
      };
    } catch (e) {
      return { easy: 0, normal: 0, hard: 0, endless: 0 };
    }
  }

  function saveBest() {
    try { localStorage.setItem(BEST_KEY, JSON.stringify(game.best)); } catch (e) {}
  }

  const game = {
    state: 'menu',
    playMode: 'normal',
    color: 'rainbow',
    customColor: '#3ddc97',
    best: loadBest(),
    snake: [],
    dir: { x: 1, y: 0 },
    queue: [],
    food: null,
    bonus: null,
    score: 0,
    foods: 0,
    tickMs: MODES.normal.tick,
    accumulator: 0,
    tickCount: 0,
    particles: [],
    lastTime: performance.now()
  };

  // ---------- Canvas setup ----------
  function setupCanvas() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(SIZE * dpr);
    canvas.height = Math.round(SIZE * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function roundRect(x, y, w, h, r) {
    const radius = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + radius, y);
    ctx.arcTo(x + w, y, x + w, y + h, radius);
    ctx.arcTo(x + w, y + h, x, y + h, radius);
    ctx.arcTo(x, y + h, x, y, radius);
    ctx.arcTo(x, y, x + w, y, radius);
    ctx.closePath();
  }

  function sameCell(a, b) {
    return a && b && a.x === b.x && a.y === b.y;
  }

  // ---------- HUD & panels ----------
  function updateHud() {
    el.score.textContent = String(game.score);
    el.best.textContent = String(game.best[game.playMode] || 0);
    el.length.textContent = String(game.snake.length);
    el.mode.textContent = MODES[game.playMode].label;
    el.menuBest.textContent = String(game.best[game.playMode] || 0);
  }

  function showPanel(name) {
    el.overlays.classList.add('is-active');
    el.menuPanel.classList.toggle('is-hidden', name !== 'menu');
    el.pausePanel.classList.toggle('is-hidden', name !== 'pause');
    el.overPanel.classList.toggle('is-hidden', name !== 'over');
  }

  function hidePanels() {
    el.overlays.classList.remove('is-active');
  }

  function updatePauseButton() {
    const paused = game.state === 'paused';
    el.pause.setAttribute('aria-label', paused ? 'Lanjutkan permainan' : 'Jeda permainan');
    el.pause.title = paused ? 'Lanjutkan (P)' : 'Jeda (P)';
    el.pause.innerHTML = paused
      ? '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M8 5.2v13.6a1 1 0 0 0 1.5.86l11-6.8a1 1 0 0 0 0-1.72l-11-6.8A1 1 0 0 0 8 5.2Z"/></svg>'
      : '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><rect x="6" y="5" width="4" height="14" rx="1.2"/><rect x="14" y="5" width="4" height="14" rx="1.2"/></svg>';
  }

  // ---------- Spawning ----------
  function freeCells() {
    const blocked = new Set(game.snake.map(p => p.x + ',' + p.y));
    if (game.food) blocked.add(game.food.x + ',' + game.food.y);
    if (game.bonus) blocked.add(game.bonus.x + ',' + game.bonus.y);
    const cells = [];
    for (let y = 0; y < GRID; y++) {
      for (let x = 0; x < GRID; x++) {
        if (!blocked.has(x + ',' + y)) cells.push({ x, y });
      }
    }
    return cells;
  }

  function spawnFood() {
    const cells = freeCells();
    if (!cells.length) return null;
    return cells[Math.floor(Math.random() * cells.length)];
  }

  function spawnBonus() {
    const cells = freeCells();
    if (!cells.length) return;
    game.bonus = {
      ...cells[Math.floor(Math.random() * cells.length)],
      ttl: Math.max(26, Math.round(5200 / game.tickMs)),
      maxTtl: Math.max(26, Math.round(5200 / game.tickMs))
    };
  }

  // ---------- Flow ----------
  function previewSnake() {
    game.snake = [
      { x: 9, y: 10 }, { x: 8, y: 10 }, { x: 7, y: 10 },
      { x: 6, y: 10 }, { x: 6, y: 11 }, { x: 5, y: 11 }
    ];
    game.dir = { x: 1, y: 0 };
    game.queue = [];
    game.food = { x: 13, y: 10 };
    game.bonus = { x: 15, y: 7, ttl: 1, maxTtl: 1 };
    game.particles = [];
  }

  function showMenu() {
    game.state = 'menu';
    game.score = 0;
    game.foods = 0;
    game.tickCount = 0;
    previewSnake();
    el.pause.disabled = true;
    updatePauseButton();
    updateHud();
    showPanel('menu');
    window.requestAnimationFrame(() => el.start.focus({ preventScroll: true }));
  }

  function startGame() {
    game.snake = [
      { x: 9, y: 10 }, { x: 8, y: 10 }, { x: 7, y: 10 }
    ];
    game.dir = { x: 1, y: 0 };
    game.queue = [];
    game.score = 0;
    game.foods = 0;
    game.bonus = null;
    game.particles = [];
    game.tickCount = 0;
    game.tickMs = MODES[game.playMode].tick;
    game.food = null;
    game.food = spawnFood();
    game.accumulator = -300; // short grace period before the first move
    game.state = 'playing';
    game.lastTime = performance.now();
    el.pause.disabled = false;
    hidePanels();
    updateHud();
    updatePauseButton();
    canvas.focus({ preventScroll: true });
  }

  function pauseGame() {
    if (game.state !== 'playing') return;
    game.state = 'paused';
    updatePauseButton();
    showPanel('pause');
    window.requestAnimationFrame(() => el.resume.focus({ preventScroll: true }));
  }

  function resumeGame() {
    if (game.state !== 'paused') return;
    game.state = 'playing';
    game.lastTime = performance.now();
    hidePanels();
    updatePauseButton();
    canvas.focus({ preventScroll: true });
  }

  function finishRound(title, text, kicker) {
    game.state = 'over';
    const previousBest = game.best[game.playMode] || 0;
    const isRecord = game.score > previousBest;
    if (isRecord) {
      game.best[game.playMode] = game.score;
      saveBest();
    }
    el.pause.disabled = true;
    updatePauseButton();
    updateHud();

    el.overKicker.textContent = isRecord && game.score > 0 ? 'Rekor baru!' : (kicker || 'Ronde selesai');
    el.overTitle.textContent = title;
    el.overText.textContent = isRecord && game.score > 0
      ? `Skor ${game.score} jadi rekor baru di mode ${MODES[game.playMode].label.toLowerCase()}. Pertahankan!`
      : text;
    el.finalScore.textContent = String(game.score);
    el.finalLength.textContent = String(game.snake.length);
    el.finalBest.textContent = String(game.best[game.playMode] || 0);
    showPanel('over');
    window.requestAnimationFrame(() => el.again.focus({ preventScroll: true }));
  }

  // ---------- Turning ----------
  function turn(next) {
    if (game.state !== 'playing' && game.state !== 'paused') return;
    const last = game.queue.length ? game.queue[game.queue.length - 1] : game.dir;
    if (next.x === last.x && next.y === last.y) return; // same direction
    if (next.x === -last.x && next.y === -last.y) return; // no 180° turns
    if (game.queue.length >= 2) return;
    game.queue.push(next);
  }

  // ---------- Simulation ----------
  function addBurst(cell, color, count) {
    const cx = (cell.x + 0.5) * TILE;
    const cy = (cell.y + 0.5) * TILE;
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 0.6 + Math.random() * 2.4;
      game.particles.push({
        x: cx, y: cy,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        size: 2 + Math.random() * 3,
        life: 380 + Math.random() * 220,
        maxLife: 600,
        color
      });
    }
  }

  function tick() {
    if (game.queue.length) game.dir = game.queue.shift();

    const head = {
      x: game.snake[0].x + game.dir.x,
      y: game.snake[0].y + game.dir.y
    };

    if (head.x < 0 || head.y < 0 || head.x >= GRID || head.y >= GRID) {
      addBurst(game.snake[0], '#ff6b7a', 14);
      finishRound('Nabrak dinding!', 'Ular menabrak tepi papan. Belok lebih awal di putaran berikutnya.', 'Ronde selesai');
      return;
    }

    const eating = sameCell(head, game.food);
    const checking = eating ? game.snake : game.snake.slice(0, -1);
    if (checking.some(part => part.x === head.x && part.y === head.y)) {
      addBurst(head, '#ff6b7a', 14);
      finishRound('Menggigit ekor!', 'Ular menabrak tubuhnya sendiri. Beri jarak saat berbelok tajam.', 'Ronde selesai');
      return;
    }

    game.snake.unshift(head);

    if (eating) {
      game.score += 10;
      game.foods++;
      addBurst(head, '#ff6b7a', 9);
      game.food = spawnFood();
      if (game.foods % 5 === 0 && !game.bonus) spawnBonus();

      if (game.playMode === 'endless') {
        game.tickMs = Math.max(56, game.tickMs - 2.2);
      }

      if (!game.food) {
        updateHud();
        finishRound('Papan penuh!', 'Kamu berhasil mengisi seluruh papan. Luar biasa!', 'Sempurna');
        return;
      }
    } else {
      game.snake.pop();
    }

    if (game.bonus) {
      if (sameCell(head, game.bonus)) {
        game.score += 30;
        addBurst(head, '#ffd166', 16);
        game.bonus = null;
      } else {
        game.bonus.ttl--;
        if (game.bonus.ttl <= 0) game.bonus = null;
      }
    }

    game.tickCount++;
    updateHud();
  }

  // ---------- Drawing ----------
  function segmentColor(index) {
    if (game.color === 'rainbow') {
      return `hsl(${(game.tickCount * 5 + (game.snake.length - index) * 13) % 360}, 84%, 62%)`;
    }
    if (game.color === 'custom') return game.customColor;
    return game.color;
  }

  function drawBackground() {
    const grad = ctx.createLinearGradient(0, 0, SIZE, SIZE);
    grad.addColorStop(0, '#0e2236');
    grad.addColorStop(1, '#081522');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, SIZE, SIZE);

    // subtle checker pattern
    ctx.fillStyle = 'rgba(255,255,255,0.022)';
    for (let y = 0; y < GRID; y++) {
      for (let x = 0; x < GRID; x++) {
        if ((x + y) % 2 === 0) ctx.fillRect(x * TILE, y * TILE, TILE, TILE);
      }
    }

    ctx.strokeStyle = 'rgba(255,255,255,0.035)';
    ctx.lineWidth = 1;
    for (let i = 1; i < GRID; i++) {
      ctx.beginPath();
      ctx.moveTo(i * TILE, 0);
      ctx.lineTo(i * TILE, SIZE);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, i * TILE);
      ctx.lineTo(SIZE, i * TILE);
      ctx.stroke();
    }

    // inner frame accent
    ctx.strokeStyle = 'rgba(114,241,165,0.20)';
    ctx.lineWidth = 3;
    ctx.strokeRect(4, 4, SIZE - 8, SIZE - 8);
  }

  function drawFood(time) {
    if (!game.food) return;
    const cx = (game.food.x + 0.5) * TILE;
    const cy = (game.food.y + 0.5) * TILE;
    const pulse = 1 + Math.sin(time / 220) * 0.07;
    const radius = TILE * 0.33 * pulse;

    ctx.save();
    ctx.shadowColor = '#ff6b7a';
    ctx.shadowBlur = 16;
    ctx.fillStyle = '#ff6b7a';
    ctx.beginPath();
    ctx.arc(cx, cy + 1, radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;

    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    ctx.beginPath();
    ctx.arc(cx - radius * 0.32, cy - radius * 0.3, radius * 0.24, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = '#8ef0a8';
    ctx.lineWidth = 2.2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(cx, cy - radius * 0.8);
    ctx.quadraticCurveTo(cx + 5, cy - radius - 5, cx + 9, cy - radius - 2);
    ctx.stroke();
    ctx.restore();
  }

  function drawBonus(time) {
    if (!game.bonus) return;
    const cx = (game.bonus.x + 0.5) * TILE;
    const cy = (game.bonus.y + 0.5) * TILE;
    const pulse = 1 + Math.sin(time / 150) * 0.1;
    const outer = TILE * 0.42 * pulse;
    const inner = TILE * 0.2 * pulse;

    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(time / 900);
    ctx.shadowColor = '#ffd166';
    ctx.shadowBlur = 16;
    ctx.fillStyle = '#ffd166';
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const radius = i % 2 === 0 ? outer : inner;
      const angle = (i / 8) * Math.PI * 2;
      const px = Math.cos(angle) * radius;
      const py = Math.sin(angle) * radius;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    // time ring
    const ratio = game.bonus.ttl / game.bonus.maxTtl;
    ctx.save();
    ctx.strokeStyle = 'rgba(255,209,102,0.8)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(cx, cy, TILE * 0.46, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * ratio);
    ctx.stroke();
    ctx.restore();
  }

  function drawSnake() {
    const snake = game.snake;
    for (let i = snake.length - 1; i >= 0; i--) {
      const part = snake[i];
      const color = segmentColor(i);
      const isHead = i === 0;
      const inset = isHead ? 2 : 3.2;
      const size = TILE - inset * 2;

      ctx.save();
      ctx.globalAlpha = isHead ? 1 : Math.max(0.55, 1 - i * 0.022);
      ctx.fillStyle = color;
      if (isHead) {
        ctx.shadowColor = color;
        ctx.shadowBlur = 14;
      }
      roundRect(part.x * TILE + inset, part.y * TILE + inset, size, size, isHead ? 9 : 7);
      ctx.fill();
      ctx.shadowBlur = 0;

      if (isHead) {
        // glossy top edge
        roundRect(part.x * TILE + 4.5, part.y * TILE + 4.2, size - 5, 4.5, 3);
        ctx.fillStyle = 'rgba(255,255,255,0.32)';
        ctx.fill();

        // eyes look toward the current direction
        const cx = (part.x + 0.5) * TILE;
        const cy = (part.y + 0.5) * TILE;
        const dx = game.dir.x;
        const dy = game.dir.y;
        const sideX = dy !== 0 ? 5 : 0;
        const sideY = dx !== 0 ? 5 : 0;
        const forward = 4.5;
        const eyes = [
          { x: cx + dx * forward + sideX, y: cy + dy * forward + sideY },
          { x: cx + dx * forward - sideX, y: cy + dy * forward - sideY }
        ];
        for (const eye of eyes) {
          ctx.fillStyle = '#ffffff';
          ctx.beginPath();
          ctx.arc(eye.x, eye.y, 3.2, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#07131f';
          ctx.beginPath();
          ctx.arc(eye.x + dx * 1.1, eye.y + dy * 1.1, 1.6, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.restore();
    }
  }

  function drawParticles() {
    for (const p of game.particles) {
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
      ctx.fillStyle = p.color;
      ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
    }
    ctx.globalAlpha = 1;
  }

  function draw(time) {
    drawBackground();
    drawFood(time);
    drawBonus(time);
    drawSnake();
    drawParticles();
  }

  function updateParticles(dt) {
    for (let i = game.particles.length - 1; i >= 0; i--) {
      const p = game.particles[i];
      p.x += p.vx * dt * 0.06;
      p.y += p.vy * dt * 0.06;
      p.vy += 0.0018 * dt;
      p.life -= dt;
      if (p.life <= 0) game.particles.splice(i, 1);
    }
  }

  // ---------- Main loop ----------
  function frame(now) {
    const dt = Math.min(now - game.lastTime, 100) || 16;
    game.lastTime = now;

    if (game.state === 'playing') {
      game.accumulator += dt;
      let safety = 0;
      while (game.accumulator >= game.tickMs && game.state === 'playing' && safety < 4) {
        game.accumulator -= game.tickMs;
        tick();
        safety++;
      }
    }

    updateParticles(dt);
    draw(now);
    window.requestAnimationFrame(frame);
  }

  // ---------- Input ----------
  const DIRECTIONS = {
    up: { x: 0, y: -1 }, down: { x: 0, y: 1 }, left: { x: -1, y: 0 }, right: { x: 1, y: 0 }
  };

  const KEY_MAP = {
    arrowup: 'up', w: 'up',
    arrowdown: 'down', s: 'down',
    arrowleft: 'left', a: 'left',
    arrowright: 'right', d: 'right'
  };

  document.addEventListener('keydown', event => {
    const target = event.target;
    const typing = target instanceof HTMLElement && (target.matches('input, textarea, select') || target.isContentEditable);
    const key = event.key.toLowerCase();

    if (game.state === 'playing' && KEY_MAP[key]) {
      event.preventDefault();
      turn(DIRECTIONS[KEY_MAP[key]]);
      return;
    }

    if (typing) return;

    if (key === 'p' || key === 'escape') {
      if (game.state === 'paused') resumeGame();
      else if (game.state === 'playing') pauseGame();
    } else if ((key === ' ' || key === 'enter') && game.state === 'menu') {
      // Let a focused button handle its own click; otherwise start a round.
      if (!(target instanceof HTMLElement && target.closest('button'))) {
        event.preventDefault();
        startGame();
      }
    }
  });

  function bindDirection(button, direction) {
    const act = event => {
      if (event.type === 'pointerdown') event.preventDefault();
      turn(DIRECTIONS[direction]);
    };
    button.addEventListener('pointerdown', act);
    button.addEventListener('click', event => {
      if (event.detail === 0) act(event); // keyboard activation
    });
  }
  bindDirection(document.getElementById('btnUp'), 'up');
  bindDirection(document.getElementById('btnDown'), 'down');
  bindDirection(document.getElementById('btnLeft'), 'left');
  bindDirection(document.getElementById('btnRight'), 'right');

  // Swipe anywhere on the canvas.
  let swipe = null;
  canvas.addEventListener('pointerdown', event => {
    if (game.state !== 'playing') return;
    swipe = { id: event.pointerId, x: event.clientX, y: event.clientY };
    try { canvas.setPointerCapture(event.pointerId); } catch (e) {}
  });
  canvas.addEventListener('pointermove', event => {
    if (!swipe || swipe.id !== event.pointerId || game.state !== 'playing') return;
    const dx = event.clientX - swipe.x;
    const dy = event.clientY - swipe.y;
    if (Math.max(Math.abs(dx), Math.abs(dy)) < 24) return;
    if (Math.abs(dx) > Math.abs(dy)) turn(DIRECTIONS[dx > 0 ? 'right' : 'left']);
    else turn(DIRECTIONS[dy > 0 ? 'down' : 'up']);
    swipe = { id: event.pointerId, x: event.clientX, y: event.clientY };
  });
  const endSwipe = () => { swipe = null; };
  canvas.addEventListener('pointerup', endSwipe);
  canvas.addEventListener('pointercancel', endSwipe);

  // ---------- Menu controls ----------
  document.querySelectorAll('.sn-swatch[data-color]').forEach(button => {
    button.addEventListener('click', () => {
      game.color = button.dataset.color;
      document.querySelectorAll('.sn-swatch').forEach(swatch => {
        const active = swatch === button;
        swatch.classList.toggle('is-active', active);
        if (swatch.hasAttribute('aria-pressed')) swatch.setAttribute('aria-pressed', String(active));
      });
    });
  });

  el.customColor.addEventListener('input', () => {
    game.customColor = el.customColor.value;
    game.color = 'custom';
    document.querySelectorAll('.sn-swatch').forEach(swatch => {
      const active = swatch.classList.contains('sn-swatch-custom');
      swatch.classList.toggle('is-active', active);
      if (swatch.hasAttribute('aria-pressed')) swatch.setAttribute('aria-pressed', String(active));
    });
  });
  el.customColor.closest('.sn-swatch').addEventListener('click', () => {
    game.color = 'custom';
  });

  document.querySelectorAll('.sn-mode').forEach(button => {
    button.addEventListener('click', () => {
      game.playMode = button.dataset.mode;
      document.querySelectorAll('.sn-mode').forEach(modeButton => {
        const active = modeButton === button;
        modeButton.classList.toggle('is-active', active);
        modeButton.setAttribute('aria-pressed', String(active));
      });
      updateHud();
    });
  });

  el.start.addEventListener('click', startGame);
  el.again.addEventListener('click', startGame);
  el.resume.addEventListener('click', resumeGame);
  el.restart.addEventListener('click', startGame);
  el.pauseMenu.addEventListener('click', showMenu);
  el.overMenu.addEventListener('click', showMenu);
  el.pause.addEventListener('click', () => {
    if (game.state === 'paused') resumeGame();
    else pauseGame();
  });

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) pauseGame();
  });
  window.addEventListener('blur', pauseGame);
  window.addEventListener('resize', setupCanvas);

  // ---------- Boot ----------
  setupCanvas();
  showMenu();
  window.requestAnimationFrame(frame);
})();
