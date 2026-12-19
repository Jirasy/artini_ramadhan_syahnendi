// Breakout — responsive brick breaker with levels, lives, power-ups and saved best score.
(function () {
  'use strict';

  const canvas = document.getElementById('gameCanvas');
  const ctx = canvas.getContext('2d');
  const W = 480;
  const H = 600;
  const MAX_LEVEL = 5;
  const BASE_PADDLE_W = 86;
  const WIDE_PADDLE_W = 124;
  const STORAGE_KEY = 'arcade:breakout:best';

  const el = {
    score: document.getElementById('scoreDisplay'),
    best: document.getElementById('bestDisplay'),
    level: document.getElementById('levelDisplay'),
    lives: document.getElementById('livesDisplay'),
    overlay: document.getElementById('overlay'),
    kicker: document.getElementById('overlayKicker'),
    title: document.getElementById('overlayTitle'),
    text: document.getElementById('overlayText'),
    result: document.getElementById('overlayResult'),
    colors: document.getElementById('colorOptions'),
    tips: document.getElementById('controlTips'),
    primary: document.getElementById('primaryBtn'),
    secondary: document.getElementById('secondaryBtn'),
    pause: document.getElementById('pauseBtn'),
    paddleColor: document.getElementById('paddleColor'),
    ballColor: document.getElementById('ballColor'),
    hint: document.getElementById('hintText'),
    effectToast: document.getElementById('effectToast'),
    leftBtn: document.getElementById('leftBtn'),
    rightBtn: document.getElementById('rightBtn'),
    launchBtn: document.getElementById('launchBtn')
  };

  const COLORS = ['#ff5d8f', '#ff9a5c', '#ffd166', '#39e6c3', '#5db8ff', '#8c7bff', '#d18cff'];
  const POWERS = {
    expand: { label: 'W', color: '#39e6c3', name: 'Paddle lebar!' },
    slow: { label: 'S', color: '#8ec5ff', name: 'Bola melambat!' },
    extra: { label: '+', color: '#ff5d8f', name: '+1 nyawa!' }
  };

  function loadBest() {
    try { return Number(localStorage.getItem(STORAGE_KEY)) || 0; } catch (e) { return 0; }
  }
  function saveBest(value) {
    try { localStorage.setItem(STORAGE_KEY, String(value)); } catch (e) {}
  }

  const game = {
    mode: 'menu',
    overlayType: 'menu',
    pausedFrom: 'playing',
    score: 0,
    best: loadBest(),
    level: 1,
    lives: 3,
    bricks: [],
    particles: [],
    drops: [],
    keys: { left: false, right: false },
    touchDir: 0,
    paddle: {
      x: W / 2 - BASE_PADDLE_W / 2,
      y: H - 42,
      w: BASE_PADDLE_W,
      h: 12,
      targetX: W / 2,
      color: '#39e6c3',
      prevX: W / 2
    },
    ball: {
      x: W / 2,
      y: H - 60,
      r: 7.5,
      vx: 0,
      vy: 0,
      stuck: true,
      color: '#ffd166'
    },
    expandTimer: 0,
    slowTimer: 0,
    shake: 0,
    toastTimer: null,
    lastTime: 0
  };

  // Crisp rendering on high-DPI screens without changing the logical 480×600 space.
  function setupCanvas() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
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

  function clamp(value, min, max) {
    return Math.max(min, Math.min(max, value));
  }

  function baseBallSpeed() {
    return 4.15 + game.level * 0.38;
  }

  // ---------- Level building ----------
  function buildLevel(level) {
    const rows = Math.min(5 + (level - 1), 7);
    const cols = 9;
    const side = 16;
    const gap = 5;
    const top = 52;
    const bh = 22;
    const bw = (W - side * 2 - gap * (cols - 1)) / cols;
    const bricks = [];

    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        let skip = false;
        if (level === 2 && (r === 0 || r === rows - 1) && (c === 0 || c === cols - 1)) skip = true;
        if (level === 3 && r === rows - 1 && c % 2 === 1) skip = true;
        if (level === 4 && (c === 0 || c === cols - 1) && r < 2) skip = true;
        if (skip) continue;

        let hp = 1;
        if (level === 2 && r === 0) hp = 2;
        if (level === 3 && r < 2) hp = 2;
        if (level === 4 && r < 3) hp = 2;
        if (level === 5) hp = r === 0 ? 3 : r < 3 ? 2 : 1;

        bricks.push({
          x: side + c * (bw + gap),
          y: top + r * (bh + gap),
          w: bw,
          h: bh,
          hp,
          maxHp: hp,
          row: r,
          alive: true
        });
      }
    }

    game.bricks = bricks;
    game.particles = [];
    game.drops = [];
  }

  function resetBall() {
    const ball = game.ball;
    ball.stuck = true;
    ball.vx = 0;
    ball.vy = 0;
    ball.x = game.paddle.x + game.paddle.w / 2;
    ball.y = game.paddle.y - ball.r - 2;
    game.paddle.targetX = game.paddle.x + game.paddle.w / 2;
  }

  function setPaddleWidth(width) {
    const center = game.paddle.x + game.paddle.w / 2;
    game.paddle.w = width;
    game.paddle.x = clamp(center - width / 2, 0, W - width);
  }

  // ---------- HUD & overlays ----------
  function updateHud() {
    el.score.textContent = String(game.score);
    el.best.textContent = String(game.best);
    el.level.textContent = `${game.level}/${MAX_LEVEL}`;
    const hearts = Math.max(0, game.lives);
    el.lives.textContent = hearts > 0 ? '♥'.repeat(Math.min(hearts, 5)) : '♡';
    el.lives.setAttribute('aria-label', `${hearts} nyawa`);
  }

  function showToast(message) {
    el.effectToast.textContent = message;
    el.effectToast.classList.add('is-visible');
    clearTimeout(game.toastTimer);
    game.toastTimer = setTimeout(() => el.effectToast.classList.remove('is-visible'), 1400);
  }

  function setResultVisible(visible) {
    el.result.hidden = !visible;
  }

  function showOverlay(type) {
    game.overlayType = type;
    const showSetup = type === 'menu';
    const isPause = type === 'pause';
    const isEnd = type === 'over' || type === 'won';

    el.colors.hidden = !showSetup;
    el.tips.hidden = !showSetup;
    el.secondary.hidden = !(isPause || isEnd);
    setResultVisible(isEnd);

    if (type === 'menu') {
      el.kicker.textContent = 'Arcade klasik';
      el.title.textContent = 'Siap memecahkan bata?';
      el.text.textContent = 'Geser paddle untuk memantulkan bola. Setiap level lebih cepat dan lebih padat.';
      el.primary.textContent = 'Mulai main';
    } else if (isPause) {
      el.kicker.textContent = 'Istirahat dulu';
      el.title.textContent = 'Permainan dijeda';
      el.text.textContent = 'Bola menunggu kamu. Lanjutkan saat sudah siap.';
      el.primary.textContent = 'Lanjutkan';
      el.secondary.textContent = 'Ulangi level';
    } else if (type === 'over') {
      el.kicker.textContent = 'Nyawa habis';
      el.title.textContent = 'Coba sekali lagi?';
      el.text.textContent = 'Sedikit lagi! Fokus ke pantulan paddle dan ambil power-up lebar.';
      el.primary.textContent = 'Main lagi';
      el.secondary.textContent = 'Menu utama';
    } else {
      el.kicker.textContent = 'Semua level selesai';
      el.title.textContent = 'Keren, kamu menang!';
      el.text.textContent = 'Lima level berhasil ditaklukkan. Coba lagi dan kalahkan rekor skormu.';
      el.primary.textContent = 'Main lagi';
      el.secondary.textContent = 'Menu utama';
    }

    if (isEnd) {
      el.result.innerHTML = `
        <div><span>Skor</span><strong>${game.score}</strong></div>
        <div><span>Level</span><strong>${game.level}</strong></div>
        <div><span>Rekor</span><strong>${game.best}</strong></div>`;
    }

    el.overlay.classList.remove('is-hidden');
    window.requestAnimationFrame(() => el.primary.focus({ preventScroll: true }));
  }

  function hideOverlay() {
    el.overlay.classList.add('is-hidden');
  }

  function updatePauseIcon() {
    const paused = game.mode === 'paused';
    el.launchBtn.textContent = paused ? 'Lanjut' : 'Lempar';
    el.pause.setAttribute('aria-label', paused ? 'Lanjutkan permainan' : 'Jeda permainan');
    el.pause.title = paused ? 'Lanjutkan (P)' : 'Jeda (P)';
    el.pause.innerHTML = paused
      ? '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M8 5.2v13.6a1 1 0 0 0 1.5.86l11-6.8a1 1 0 0 0 0-1.72l-11-6.8A1 1 0 0 0 8 5.2Z"/></svg>'
      : '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><rect x="6" y="5" width="4" height="14" rx="1.2"/><rect x="14" y="5" width="4" height="14" rx="1.2"/></svg>';
  }

  // ---------- Game flow ----------
  function showMenu() {
    game.mode = 'menu';
    game.score = 0;
    game.level = 1;
    game.lives = 3;
    game.expandTimer = 0;
    game.slowTimer = 0;
    setPaddleWidth(BASE_PADDLE_W);
    game.paddle.color = el.paddleColor.value;
    game.ball.color = el.ballColor.value;
    buildLevel(1);
    resetBall();
    game.paddle.x = W / 2 - game.paddle.w / 2;
    resetBall();
    el.pause.disabled = true;
    updateHud();
    updatePauseIcon();
    showOverlay('menu');
  }

  function startGame() {
    game.score = 0;
    game.level = 1;
    game.lives = 3;
    game.expandTimer = 0;
    game.slowTimer = 0;
    game.touchDir = 0;
    setPaddleWidth(BASE_PADDLE_W);
    game.paddle.color = el.paddleColor.value;
    game.ball.color = el.ballColor.value;
    buildLevel(1);
    resetBall();
    game.mode = 'ready';
    game.lastTime = performance.now();
    el.pause.disabled = false;
    hideOverlay();
    updateHud();
    updatePauseIcon();
    canvas.focus({ preventScroll: true });
  }

  function launchBall() {
    if (game.mode !== 'ready') return;
    const speed = baseBallSpeed();
    const angle = (Math.random() - 0.5) * 1.05;
    const ball = game.ball;
    ball.stuck = false;
    ball.vx = Math.sin(angle) * speed;
    ball.vy = -Math.cos(angle) * speed;
    game.mode = 'playing';
    game.lastTime = performance.now();
    updatePauseIcon();
    hideOverlay();
  }

  function pauseGame() {
    if (game.mode !== 'playing' && game.mode !== 'ready') return;
    game.pausedFrom = game.mode;
    game.mode = 'paused';
    game.keys.left = false;
    game.keys.right = false;
    game.touchDir = 0;
    updatePauseIcon();
    showOverlay('pause');
  }

  function resumeGame() {
    if (game.mode !== 'paused') return;
    game.mode = game.pausedFrom === 'ready' ? 'ready' : 'playing';
    game.lastTime = performance.now();
    updatePauseIcon();
    hideOverlay();
    canvas.focus({ preventScroll: true });
  }

  function retryLevel() {
    setPaddleWidth(BASE_PADDLE_W);
    game.expandTimer = 0;
    game.slowTimer = 0;
    buildLevel(game.level);
    resetBall();
    game.mode = 'ready';
    game.lastTime = performance.now();
    updatePauseIcon();
    updateHud();
    hideOverlay();
    canvas.focus({ preventScroll: true });
  }

  function finish(won) {
    game.mode = won ? 'won' : 'over';
    game.touchDir = 0;
    if (game.score > game.best) {
      game.best = game.score;
      saveBest(game.best);
    }
    updateHud();
    showOverlay(won ? 'won' : 'over');
  }

  function nextLevel() {
    if (game.level >= MAX_LEVEL) {
      finish(true);
      return;
    }
    game.level++;
    setPaddleWidth(BASE_PADDLE_W);
    game.expandTimer = 0;
    game.slowTimer = 0;
    buildLevel(game.level);
    resetBall();
    game.mode = 'ready';
    updateHud();
    showToast(`Level ${game.level} — ayo semangat!`);
  }

  function loseLife() {
    game.lives--;
    game.expandTimer = 0;
    game.slowTimer = 0;
    game.drops = [];
    setPaddleWidth(BASE_PADDLE_W);
    updateHud();
    if (game.lives <= 0) {
      finish(false);
    } else {
      game.mode = 'ready';
      resetBall();
      showToast(`Nyawa tersisa ${game.lives}`);
    }
  }

  // ---------- Effects & power-ups ----------
  function burst(x, y, color, count) {
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 1 + Math.random() * 3.2;
      game.particles.push({
        x, y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 0.6,
        size: 2 + Math.random() * 3,
        life: 26 + Math.random() * 18,
        maxLife: 44,
        color
      });
    }
  }

  function maybeDrop(brick) {
    if (Math.random() > 0.16) return;
    const roll = Math.random();
    const type = roll < 0.42 ? 'expand' : roll < 0.76 ? 'slow' : 'extra';
    game.drops.push({
      x: brick.x + brick.w / 2,
      y: brick.y + brick.h / 2,
      type,
      w: 32,
      h: 17
    });
  }

  function collectDrop(drop) {
    if (drop.type === 'expand') {
      setPaddleWidth(WIDE_PADDLE_W);
      game.expandTimer = 660;
    } else if (drop.type === 'slow') {
      game.slowTimer = 480;
    } else {
      game.lives = Math.min(5, game.lives + 1);
    }
    showToast(POWERS[drop.type].name);
    burst(drop.x, drop.y, POWERS[drop.type].color, 10);
    updateHud();
  }

  function hitBrick(brick) {
    brick.hp--;
    const color = COLORS[brick.row % COLORS.length];
    if (brick.hp <= 0) {
      brick.alive = false;
      game.score += 10 * game.level;
      game.shake = Math.min(5, game.shake + 2.5);
      burst(brick.x + brick.w / 2, brick.y + brick.h / 2, color, 10);
      maybeDrop(brick);
    } else {
      game.score += 5 * game.level;
      burst(brick.x + brick.w / 2, brick.y + brick.h / 2, '#ffffff', 4);
    }
    updateHud();
  }

  // ---------- Update ----------
  function updatePaddle(dt) {
    const paddle = game.paddle;
    paddle.prevX = paddle.x;
    let direction = 0;
    if (game.keys.left) direction -= 1;
    if (game.keys.right) direction += 1;
    direction += game.touchDir;
    if (direction !== 0) {
      paddle.targetX = clamp(paddle.targetX + direction * 8.4 * dt, 0, W);
    }

    const center = paddle.w / 2;
    paddle.targetX = clamp(paddle.targetX, center, W - center);
    // Smooth follow feels responsive with a mouse and forgiving with touch.
    const nextCenter = paddle.x + center + (paddle.targetX - (paddle.x + center)) * Math.min(1, 0.32 * dt);
    paddle.x = clamp(nextCenter - center, 0, W - paddle.w);

    if (game.ball.stuck) {
      game.ball.x = paddle.x + paddle.w / 2;
      game.ball.y = paddle.y - game.ball.r - 2;
    }
  }

  function updateParticles(dt) {
    for (let i = game.particles.length - 1; i >= 0; i--) {
      const p = game.particles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 0.11 * dt;
      p.life -= dt;
      if (p.life <= 0) game.particles.splice(i, 1);
    }
  }

  function updateDrops(dt) {
    const paddle = game.paddle;
    for (let i = game.drops.length - 1; i >= 0; i--) {
      const d = game.drops[i];
      d.y += 1.65 * dt;
      if (
        d.y + d.h / 2 >= paddle.y &&
        d.y - d.h / 2 <= paddle.y + paddle.h &&
        d.x + d.w / 2 >= paddle.x &&
        d.x - d.w / 2 <= paddle.x + paddle.w
      ) {
        collectDrop(d);
        game.drops.splice(i, 1);
        continue;
      }
      if (d.y - d.h / 2 > H) game.drops.splice(i, 1);
    }
  }

  function updateBall(dt) {
    const ball = game.ball;
    const paddle = game.paddle;
    const speedScale = game.slowTimer > 0 ? 0.74 : 1;
    ball.x += ball.vx * dt * speedScale;
    ball.y += ball.vy * dt * speedScale;

    // Walls
    if (ball.x - ball.r < 0) {
      ball.x = ball.r;
      ball.vx = Math.abs(ball.vx);
    } else if (ball.x + ball.r > W) {
      ball.x = W - ball.r;
      ball.vx = -Math.abs(ball.vx);
    }
    if (ball.y - ball.r < 0) {
      ball.y = ball.r;
      ball.vy = Math.abs(ball.vy);
    } else if (ball.y - ball.r > H) {
      loseLife();
      return;
    }

    // Paddle
    if (
      ball.vy > 0 &&
      ball.y + ball.r >= paddle.y &&
      ball.y - ball.r <= paddle.y + paddle.h &&
      ball.x + ball.r >= paddle.x &&
      ball.x - ball.r <= paddle.x + paddle.w
    ) {
      ball.y = paddle.y - ball.r - 0.1;
      const offset = clamp((ball.x - (paddle.x + paddle.w / 2)) / (paddle.w / 2), -1, 1);
      const angle = offset * 1.03;
      const speed = Math.max(Math.hypot(ball.vx, ball.vy), baseBallSpeed() * 0.96);
      ball.vx = Math.sin(angle) * speed + (paddle.x - paddle.prevX) * 0.3;
      ball.vy = -Math.max(0.3, Math.cos(angle)) * speed;
    }

    // Bricks
    let remaining = 0;
    for (let i = 0; i < game.bricks.length; i++) {
      const b = game.bricks[i];
      if (!b.alive) continue;
      remaining++;

      const nearestX = clamp(ball.x, b.x, b.x + b.w);
      const nearestY = clamp(ball.y, b.y, b.y + b.h);
      const dx = ball.x - nearestX;
      const dy = ball.y - nearestY;
      if (dx * dx + dy * dy > ball.r * ball.r) continue;

      const overlapX = ball.r - Math.abs(ball.x - (b.x + b.w / 2)) + b.w / 2;
      const overlapY = ball.r - Math.abs(ball.y - (b.y + b.h / 2)) + b.h / 2;

      if (overlapX < overlapY) {
        if (ball.x < b.x + b.w / 2) {
          ball.x = b.x - ball.r - 0.1;
          ball.vx = -Math.abs(ball.vx);
        } else {
          ball.x = b.x + b.w + ball.r + 0.1;
          ball.vx = Math.abs(ball.vx);
        }
      } else if (ball.y < b.y + b.h / 2) {
        ball.y = b.y - ball.r - 0.1;
        ball.vy = -Math.abs(ball.vy);
      } else {
        ball.y = b.y + b.h + ball.r + 0.1;
        ball.vy = Math.abs(ball.vy);
      }

      hitBrick(b);
      break; // one brick per frame avoids strange double bounces
    }

    if (remaining === 0) nextLevel();
  }

  function update(dt) {
    updatePaddle(dt);
    updateParticles(dt);

    if (game.mode !== 'playing') return;

    if (game.expandTimer > 0) {
      game.expandTimer -= dt;
      if (game.expandTimer <= 0) {
        setPaddleWidth(BASE_PADDLE_W);
        showToast('Paddle kembali normal');
      }
    }
    if (game.slowTimer > 0) {
      game.slowTimer -= dt;
    }
    game.shake *= Math.pow(0.86, dt);

    updateDrops(dt);
    updateBall(dt);
  }

  // ---------- Draw ----------
  function drawBackground() {
    const bg = ctx.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, '#101637');
    bg.addColorStop(0.55, '#0a0f26');
    bg.addColorStop(1, '#070a19');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    ctx.save();
    ctx.strokeStyle = 'rgba(255,255,255,0.035)';
    ctx.lineWidth = 1;
    for (let x = 30; x < W; x += 30) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, H);
      ctx.stroke();
    }
    for (let y = 30; y < H; y += 30) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(W, y);
      ctx.stroke();
    }
    ctx.restore();

    ctx.fillStyle = 'rgba(140,123,255,0.10)';
    ctx.fillRect(0, 0, W, 3);
  }

  function drawBricks() {
    for (const b of game.bricks) {
      if (!b.alive) continue;
      const color = COLORS[b.row % COLORS.length];
      const alpha = b.hp === 1 ? 1 : b.hp === 2 ? 0.94 : 0.9;

      ctx.save();
      ctx.globalAlpha = alpha;
      roundRect(b.x, b.y, b.w, b.h, 5.5);
      ctx.fillStyle = color;
      ctx.fill();

      // top highlight
      roundRect(b.x + 2, b.y + 2, b.w - 4, Math.max(3, b.h * 0.28), 3);
      ctx.fillStyle = 'rgba(255,255,255,0.32)';
      ctx.fill();

      if (b.hp > 1) {
        roundRect(b.x + 0.75, b.y + 0.75, b.w - 1.5, b.h - 1.5, 5);
        ctx.strokeStyle = 'rgba(8,11,28,0.55)';
        ctx.lineWidth = 1.5;
        ctx.stroke();
        ctx.fillStyle = 'rgba(8,11,28,0.72)';
        ctx.font = '700 10px Poppins, Arial, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(String(b.hp), b.x + b.w / 2, b.y + b.h / 2 + 0.5);
      }
      ctx.restore();
    }
  }

  function drawDrops() {
    for (const d of game.drops) {
      const power = POWERS[d.type];
      ctx.save();
      ctx.shadowColor = power.color;
      ctx.shadowBlur = 12;
      roundRect(d.x - d.w / 2, d.y - d.h / 2, d.w, d.h, 8);
      ctx.fillStyle = power.color;
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.fillStyle = '#07101f';
      ctx.font = '800 12px Poppins, Arial, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(power.label, d.x, d.y + 0.5);
      ctx.restore();
    }
  }

  function drawParticles() {
    for (const p of game.particles) {
      ctx.globalAlpha = clamp(p.life / p.maxLife, 0, 1);
      ctx.fillStyle = p.color;
      ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
    }
    ctx.globalAlpha = 1;
  }

  function drawPaddle() {
    const p = game.paddle;
    ctx.save();
    ctx.shadowColor = p.color;
    ctx.shadowBlur = 16;
    const grad = ctx.createLinearGradient(p.x, p.y, p.x + p.w, p.y);
    grad.addColorStop(0, p.color);
    grad.addColorStop(1, '#e8fff9');
    roundRect(p.x, p.y, p.w, p.h, 6);
    ctx.fillStyle = grad;
    ctx.fill();
    ctx.shadowBlur = 0;
    roundRect(p.x + 5, p.y + 2, p.w - 10, 3, 2);
    ctx.fillStyle = 'rgba(255,255,255,0.5)';
    ctx.fill();
    ctx.restore();
  }

  function drawBall() {
    const b = game.ball;
    ctx.save();
    ctx.shadowColor = b.color;
    ctx.shadowBlur = 18;
    const grad = ctx.createRadialGradient(b.x - 2, b.y - 3, 1, b.x, b.y, b.r);
    grad.addColorStop(0, '#ffffff');
    grad.addColorStop(0.35, b.color);
    grad.addColorStop(1, b.color);
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawReadyPrompt() {
    if (game.mode !== 'ready') return;
    const ball = game.ball;
    ctx.save();
    ctx.setLineDash([4, 6]);
    ctx.strokeStyle = 'rgba(255,255,255,0.3)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(ball.x, ball.y - 16);
    ctx.lineTo(ball.x, ball.y - 48);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    ctx.beginPath();
    ctx.moveTo(ball.x, ball.y - 58);
    ctx.lineTo(ball.x - 6, ball.y - 47);
    ctx.lineTo(ball.x + 6, ball.y - 47);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = 'rgba(255,255,255,0.78)';
    ctx.font = '600 13px Poppins, Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('Ketuk layar atau tekan Spasi untuk melempar', W / 2, H - 88);
    ctx.restore();
  }

  function draw() {
    ctx.save();
    if (game.shake > 0.2) {
      ctx.translate((Math.random() - 0.5) * game.shake, (Math.random() - 0.5) * game.shake);
    }
    drawBackground();
    drawBricks();
    drawDrops();
    drawPaddle();
    drawBall();
    drawParticles();
    drawReadyPrompt();

    // Remaining bricks counter (helpful without cluttering the HUD)
    const left = game.bricks.filter(b => b.alive).length;
    ctx.fillStyle = 'rgba(255,255,255,0.42)';
    ctx.font = '600 12px Poppins, Arial, sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText(`${left} bata lagi`, 16, 16);
    ctx.restore();
  }

  // ---------- Main loop ----------
  function frame(now) {
    const dt = Math.min((now - game.lastTime) / 16.667, 2.2) || 1;
    game.lastTime = now;
    update(dt);
    draw();
    requestAnimationFrame(frame);
  }

  // ---------- Input ----------
  function pointerToTarget(event) {
    const rect = canvas.getBoundingClientRect();
    game.paddle.targetX = clamp(((event.clientX - rect.left) / rect.width) * W, 0, W);
  }

  canvas.addEventListener('pointerdown', event => {
    if (game.mode !== 'playing' && game.mode !== 'ready') return;
    event.preventDefault();
    pointerToTarget(event);
    try { canvas.setPointerCapture(event.pointerId); } catch (e) {}
    if (game.mode === 'ready') launchBall();
    canvas.focus({ preventScroll: true });
  });

  canvas.addEventListener('pointermove', event => {
    if (event.pointerType === 'touch' && !(event.buttons || event.pressure)) return;
    if (game.mode === 'playing' || game.mode === 'ready') pointerToTarget(event);
  });

  document.addEventListener('keydown', event => {
    const key = event.key;
    const lower = key.toLowerCase();
    if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', ' '].includes(key)) {
      if (game.mode === 'playing' || game.mode === 'ready') event.preventDefault();
    }
    if (lower === 'arrowleft' || lower === 'a') game.keys.left = true;
    if (lower === 'arrowright' || lower === 'd') game.keys.right = true;
    if (key === ' ' || key === 'Spacebar') {
      if (game.mode === 'ready') launchBall();
      else if (game.mode === 'menu' && document.activeElement !== el.primary) startGame();
    }
    if (lower === 'p' || lower === 'escape') {
      if (game.mode === 'paused') resumeGame();
      else if (game.mode === 'playing' || game.mode === 'ready') pauseGame();
    }
  });

  document.addEventListener('keyup', event => {
    const lower = event.key.toLowerCase();
    if (lower === 'arrowleft' || lower === 'a') game.keys.left = false;
    if (lower === 'arrowright' || lower === 'd') game.keys.right = false;
  });

  function bindHold(button, direction) {
    const start = event => {
      if (game.mode !== 'playing' && game.mode !== 'ready') return;
      event.preventDefault();
      button.classList.add('is-held');
      game.touchDir = direction;
      try { button.setPointerCapture(event.pointerId); } catch (e) {}
    };
    const stop = () => {
      button.classList.remove('is-held');
      if (game.touchDir === direction) game.touchDir = 0;
    };
    button.addEventListener('pointerdown', start);
    button.addEventListener('pointerup', stop);
    button.addEventListener('pointercancel', stop);
    button.addEventListener('lostpointercapture', stop);
  }
  bindHold(el.leftBtn, -1);
  bindHold(el.rightBtn, 1);

  el.launchBtn.addEventListener('click', () => {
    if (game.mode === 'ready') launchBall();
    else if (game.mode === 'paused') resumeGame();
  });

  el.primary.addEventListener('click', () => {
    if (game.overlayType === 'pause') resumeGame();
    else startGame();
  });

  el.secondary.addEventListener('click', () => {
    if (game.overlayType === 'pause') retryLevel();
    else showMenu();
  });

  el.pause.addEventListener('click', () => {
    if (game.mode === 'paused') resumeGame();
    else pauseGame();
  });

  el.paddleColor.addEventListener('input', () => { game.paddle.color = el.paddleColor.value; });
  el.ballColor.addEventListener('input', () => { game.ball.color = el.ballColor.value; });

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) pauseGame();
  });
  window.addEventListener('blur', pauseGame);

  window.addEventListener('resize', () => {
    // keep the canvas sharp if it moves between screens with different pixel ratios
    setupCanvas();
  });

  // ---------- Boot ----------
  setupCanvas();
  showMenu();
  requestAnimationFrame(frame);
})();
