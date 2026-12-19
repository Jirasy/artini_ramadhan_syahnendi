// Tetris — 7-bag randomizer, hold, next previews, ghost piece, pause and saved best score.
(function () {
  'use strict';

  const COLS = 10;
  const ROWS = 20;
  const CELL = 30;
  const BOARD_W = COLS * CELL;
  const BOARD_H = ROWS * CELL;
  const BEST_KEY = 'arcade:tetris:best';

  const SHAPES = {
    I: { color: '#4dd9f5', matrix: [[0,0,0,0],[1,1,1,1],[0,0,0,0],[0,0,0,0]] },
    O: { color: '#ffd44d', matrix: [[1,1],[1,1]] },
    T: { color: '#b183ff', matrix: [[0,1,0],[1,1,1],[0,0,0]] },
    S: { color: '#5ee68b', matrix: [[0,1,1],[1,1,0],[0,0,0]] },
    Z: { color: '#ff657d', matrix: [[1,1,0],[0,1,1],[0,0,0]] },
    J: { color: '#5b9bff', matrix: [[1,0,0],[1,1,1],[0,0,0]] },
    L: { color: '#ffa24d', matrix: [[0,0,1],[1,1,1],[0,0,0]] }
  };
  const TYPES = Object.keys(SHAPES);

  const boardCanvas = document.getElementById('board');
  const nextCanvas = document.getElementById('next');
  const holdCanvas = document.getElementById('hold');
  const bctx = boardCanvas.getContext('2d');
  const nctx = nextCanvas.getContext('2d');
  const hctx = holdCanvas.getContext('2d');

  const el = {
    score: document.getElementById('scoreDisplay'),
    best: document.getElementById('bestDisplay'),
    level: document.getElementById('levelDisplay'),
    lines: document.getElementById('linesDisplay'),
    overlay: document.getElementById('overlay'),
    kicker: document.getElementById('overlayKicker'),
    title: document.getElementById('overlayTitle'),
    text: document.getElementById('overlayText'),
    result: document.getElementById('overlayResult'),
    primary: document.getElementById('primaryBtn'),
    secondary: document.getElementById('secondaryBtn'),
    pause: document.getElementById('pauseBtn')
  };

  function loadBest() {
    try { return Number(localStorage.getItem(BEST_KEY)) || 0; } catch (e) { return 0; }
  }
  function saveBest(value) {
    try { localStorage.setItem(BEST_KEY, String(value)); } catch (e) {}
  }

  const game = {
    state: 'menu',
    overlayMode: 'menu',
    board: [],
    active: null,
    bag: [],
    nextQueue: [],
    holdType: null,
    canHold: true,
    score: 0,
    best: loadBest(),
    lines: 0,
    level: 1,
    dropCounter: 0,
    dropInterval: 820,
    lastTime: performance.now()
  };

  // ---------- Canvas & drawing helpers ----------
  function setupCanvas(canvas, context, width, height) {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    canvas.dataset.logicalWidth = String(width);
    canvas.dataset.logicalHeight = String(height);
    context.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function setupAllCanvases() {
    setupCanvas(boardCanvas, bctx, BOARD_W, BOARD_H);
    setupCanvas(nextCanvas, nctx, 100, 210);
    setupCanvas(holdCanvas, hctx, 100, 80);
  }

  function rr(context, x, y, w, h, r) {
    const radius = Math.min(r, w / 2, h / 2);
    context.beginPath();
    context.moveTo(x + radius, y);
    context.arcTo(x + w, y, x + w, y + h, radius);
    context.arcTo(x + w, y + h, x, y + h, radius);
    context.arcTo(x, y + h, x, y, radius);
    context.arcTo(x, y, x + w, y, radius);
    context.closePath();
  }

  function drawBlock(context, px, py, size, color, alpha) {
    context.save();
    context.globalAlpha = alpha === undefined ? 1 : alpha;
    const pad = Math.max(1.2, size * 0.065);
    const x = px + pad;
    const y = py + pad;
    const w = size - pad * 2;
    rr(context, x, y, w, w, Math.max(2.5, size * 0.2));
    context.fillStyle = color;
    context.fill();

    // glossy top face
    rr(context, x + w * 0.11, y + w * 0.09, w * 0.78, w * 0.2, w * 0.09);
    context.fillStyle = 'rgba(255,255,255,0.3)';
    context.fill();

    // subtle bottom shade
    rr(context, x + w * 0.11, y + w * 0.76, w * 0.78, w * 0.14, w * 0.07);
    context.fillStyle = 'rgba(5,8,24,0.2)';
    context.fill();
    context.restore();
  }

  function emptyBoard() {
    return Array.from({ length: ROWS }, () => Array(COLS).fill(null));
  }

  function drawBoardBackground() {
    const grad = bctx.createLinearGradient(0, 0, 0, BOARD_H);
    grad.addColorStop(0, '#101533');
    grad.addColorStop(1, '#080b1b');
    bctx.fillStyle = grad;
    bctx.fillRect(0, 0, BOARD_W, BOARD_H);

    bctx.strokeStyle = 'rgba(255,255,255,0.038)';
    bctx.lineWidth = 1;
    for (let x = 1; x < COLS; x++) {
      bctx.beginPath();
      bctx.moveTo(x * CELL + 0.5, 0);
      bctx.lineTo(x * CELL + 0.5, BOARD_H);
      bctx.stroke();
    }
    for (let y = 1; y < ROWS; y++) {
      bctx.beginPath();
      bctx.moveTo(0, y * CELL + 0.5);
      bctx.lineTo(BOARD_W, y * CELL + 0.5);
      bctx.stroke();
    }

    // top danger line
    bctx.fillStyle = 'rgba(255,101,125,0.22)';
    bctx.fillRect(0, 0, BOARD_W, 2);
  }

  function drawMatrix(context, matrix, offsetX, offsetY, type, size, alpha) {
    const color = SHAPES[type].color;
    for (let y = 0; y < matrix.length; y++) {
      for (let x = 0; x < matrix[y].length; x++) {
        if (!matrix[y][x]) continue;
        const py = offsetY + y * size;
        if (py + size < 0) continue;
        drawBlock(context, offsetX + x * size, py, size, color, alpha);
      }
    }
  }

  function ghostY(piece) {
    let y = piece.y;
    while (!collide(piece, 0, y + 1 - piece.y)) y++;
    return y;
  }

  function drawGhost(piece) {
    const color = SHAPES[piece.type].color;
    const y = ghostY(piece);
    for (let row = 0; row < piece.matrix.length; row++) {
      for (let col = 0; col < piece.matrix[row].length; col++) {
        if (!piece.matrix[row][col]) continue;
        const px = (piece.x + col) * CELL;
        const py = (y + row) * CELL;
        if (py < 0) continue;
        bctx.save();
        rr(bctx, px + 3, py + 3, CELL - 6, CELL - 6, 6);
        bctx.fillStyle = color;
        bctx.globalAlpha = 0.12;
        bctx.fill();
        bctx.globalAlpha = 0.55;
        bctx.strokeStyle = color;
        bctx.lineWidth = 1.6;
        bctx.stroke();
        bctx.restore();
      }
    }
  }

  function centerPieceInSlot(context, type, slotTop, slotHeight, cell) {
    const matrix = SHAPES[type].matrix;
    let minX = 99, maxX = -1, minY = 99, maxY = -1;
    for (let y = 0; y < matrix.length; y++) {
      for (let x = 0; x < matrix[y].length; x++) {
        if (!matrix[y][x]) continue;
        minX = Math.min(minX, x); maxX = Math.max(maxX, x);
        minY = Math.min(minY, y); maxY = Math.max(maxY, y);
      }
    }
    const width = (maxX - minX + 1) * cell;
    const height = (maxY - minY + 1) * cell;
    const startX = (100 - width) / 2 - minX * cell;
    const startY = slotTop + (slotHeight - height) / 2 - minY * cell;
    drawMatrix(context, matrix, startX, startY, type, cell, 1);
  }

  function drawPreviews() {
    // Next queue: three pieces stacked vertically.
    nctx.clearRect(0, 0, 100, 210);
    const nextTypes = game.nextQueue.slice(0, 3);
    nextTypes.forEach((type, index) => {
      if (index > 0) {
        nctx.fillStyle = 'rgba(255,255,255,0.08)';
        nctx.fillRect(14, index * 70 - 0.5, 72, 1);
      }
      centerPieceInSlot(nctx, type, index * 70, 70, 13);
    });

    // Hold slot
    hctx.clearRect(0, 0, 100, 80);
    if (game.holdType) {
      hctx.globalAlpha = game.canHold || game.state === 'menu' ? 1 : 0.45;
      centerPieceInSlot(hctx, game.holdType, 0, 80, 14);
      hctx.globalAlpha = 1;
    } else {
      hctx.fillStyle = 'rgba(255,255,255,0.22)';
      hctx.font = '600 10px Poppins, Arial, sans-serif';
      hctx.textAlign = 'center';
      hctx.textBaseline = 'middle';
      hctx.fillText('kosong', 50, 42);
    }
  }

  function draw() {
    drawBoardBackground();

    for (let y = 0; y < ROWS; y++) {
      for (let x = 0; x < COLS; x++) {
        const type = game.board[y][x];
        if (type) drawBlock(bctx, x * CELL, y * CELL, CELL, SHAPES[type].color, 1);
      }
    }

    if (game.active) {
      if (game.state === 'playing' || game.state === 'paused') drawGhost(game.active);
      drawMatrix(bctx, game.active.matrix, game.active.x * CELL, game.active.y * CELL, game.active.type, CELL, 1);
    }

    drawPreviews();
  }

  // ---------- Pieces & queue ----------
  function makeBag() {
    const bag = TYPES.slice();
    for (let i = bag.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [bag[i], bag[j]] = [bag[j], bag[i]];
    }
    return bag;
  }

  function fillQueue() {
    while (game.nextQueue.length < 5) {
      if (!game.bag.length) game.bag = makeBag();
      game.nextQueue.push(game.bag.pop());
    }
  }

  function makePiece(type) {
    const matrix = SHAPES[type].matrix.map(row => row.slice());
    return {
      type,
      matrix,
      x: Math.floor((COLS - matrix[0].length) / 2),
      y: 0
    };
  }

  function collide(piece, dx, dy, matrix) {
    const shape = matrix || piece.matrix;
    const px = piece.x + (dx || 0);
    const py = piece.y + (dy || 0);
    for (let y = 0; y < shape.length; y++) {
      for (let x = 0; x < shape[y].length; x++) {
        if (!shape[y][x]) continue;
        const nx = px + x;
        const ny = py + y;
        if (nx < 0 || nx >= COLS || ny >= ROWS) return true;
        if (ny >= 0 && game.board[ny][nx]) return true;
      }
    }
    return false;
  }

  function rotateMatrix(matrix, direction) {
    const size = matrix.length;
    const result = Array.from({ length: size }, () => Array(size).fill(0));
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        if (direction > 0) result[x][size - 1 - y] = matrix[y][x];
        else result[size - 1 - x][y] = matrix[y][x];
      }
    }
    return result;
  }

  function spawnNext(forcedType) {
    fillQueue();
    const type = forcedType || game.nextQueue.shift();
    fillQueue();
    game.active = makePiece(type);
    game.dropCounter = 0;
    if (collide(game.active, 0, 0)) {
      game.active = null;
      finishGame();
      return false;
    }
    game.canHold = true;
    return true;
  }

  function updateHud() {
    el.score.textContent = String(game.score);
    el.best.textContent = String(game.best);
    el.level.textContent = String(game.level);
    el.lines.textContent = String(game.lines);
  }

  // ---------- Actions ----------
  function move(dx) {
    if (game.state !== 'playing' || !game.active) return;
    if (!collide(game.active, dx, 0)) game.active.x += dx;
  }

  function rotate(direction) {
    if (game.state !== 'playing' || !game.active) return;
    if (game.active.type === 'O') return;
    const rotated = rotateMatrix(game.active.matrix, direction);
    for (const kick of [0, -1, 1, -2, 2]) {
      if (!collide(game.active, kick, 0, rotated)) {
        game.active.matrix = rotated;
        game.active.x += kick;
        return;
      }
    }
  }

  function softDrop(userAction) {
    if (game.state !== 'playing' || !game.active) return;
    if (!collide(game.active, 0, 1)) {
      game.active.y++;
      if (userAction) {
        game.score += 1;
        updateHud();
      }
    } else {
      lockPiece();
    }
    game.dropCounter = 0;
  }

  function hardDrop() {
    if (game.state !== 'playing' || !game.active) return;
    let distance = 0;
    while (!collide(game.active, 0, 1)) {
      game.active.y++;
      distance++;
    }
    game.score += distance * 2;
    lockPiece();
    game.dropCounter = 0;
  }

  function holdPiece() {
    if (game.state !== 'playing' || !game.active || !game.canHold) return;
    const currentType = game.active.type;
    if (game.holdType === null) {
      game.holdType = currentType;
      game.canHold = false;
      spawnNext();
    } else {
      const swapType = game.holdType;
      game.holdType = currentType;
      game.canHold = false;
      spawnNext(swapType);
    }
    game.canHold = false;
    updateHud();
  }

  function clearLines() {
    let cleared = 0;
    for (let y = ROWS - 1; y >= 0; y--) {
      if (game.board[y].every(cell => cell !== null)) {
        game.board.splice(y, 1);
        game.board.unshift(Array(COLS).fill(null));
        cleared++;
        y++; // check the same index again after shifting rows down
      }
    }
    if (!cleared) return;
    const points = [0, 100, 300, 500, 800][cleared];
    game.score += points * game.level;
    game.lines += cleared;
    const nextLevel = Math.floor(game.lines / 10) + 1;
    if (nextLevel !== game.level) {
      game.level = nextLevel;
      game.dropInterval = Math.max(85, 820 * Math.pow(0.84, nextLevel - 1));
    }
    updateHud();
  }

  function lockPiece() {
    const piece = game.active;
    let lockedAbove = false;
    for (let y = 0; y < piece.matrix.length; y++) {
      for (let x = 0; x < piece.matrix[y].length; x++) {
        if (!piece.matrix[y][x]) continue;
        const ny = piece.y + y;
        const nx = piece.x + x;
        if (ny < 0) lockedAbove = true;
        else if (ny < ROWS && nx >= 0 && nx < COLS) game.board[ny][nx] = piece.type;
      }
    }
    game.active = null;
    clearLines();
    if (lockedAbove) {
      finishGame();
      return;
    }
    spawnNext();
  }

  // ---------- Flow & overlays ----------
  function setOverlay(mode) {
    game.overlayMode = mode;
    const isPause = mode === 'pause';
    const isOver = mode === 'over';
    el.secondary.hidden = mode === 'menu';
    el.result.hidden = !isOver;

    if (mode === 'menu') {
      el.kicker.textContent = 'Puzzle klasik';
      el.title.textContent = 'Susun, hapus, ulangi.';
      el.text.textContent = 'Bersihkan baris tanpa membuat tumpukan menyentuh atap.';
      el.primary.textContent = 'Mulai main';
    } else if (isPause) {
      el.kicker.textContent = 'Istirahat dulu';
      el.title.textContent = 'Permainan dijeda';
      el.text.textContent = 'Balok menunggu di tempatnya. Lanjutkan saat sudah siap.';
      el.primary.textContent = 'Lanjutkan';
      el.secondary.textContent = 'Ulangi dari awal';
    } else {
      el.kicker.textContent = game.score > 0 && game.score >= game.best ? 'Rekor baru!' : 'Tumpukan penuh';
      el.title.textContent = 'Kotak penuh!';
      el.text.textContent = 'Coba lagi dan susun lebih rapi. Gunakan potongan simpanan saat ruang mulai sempit.';
      el.result.innerHTML = `<strong>${game.score}</strong>Skor tertinggi kamu: ${game.best}`;
      el.primary.textContent = 'Main lagi';
      el.secondary.textContent = 'Menu utama';
    }

    el.overlay.classList.remove('is-hidden');
    window.requestAnimationFrame(() => el.primary.focus({ preventScroll: true }));
  }

  function hideOverlay() {
    el.overlay.classList.add('is-hidden');
  }

  function updatePauseButton() {
    const paused = game.state === 'paused';
    el.pause.setAttribute('aria-label', paused ? 'Lanjutkan permainan' : 'Jeda permainan');
    el.pause.title = paused ? 'Lanjutkan (P)' : 'Jeda (P)';
    el.pause.innerHTML = paused
      ? '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M8 5.2v13.6a1 1 0 0 0 1.5.86l11-6.8a1 1 0 0 0 0-1.72l-11-6.8A1 1 0 0 0 8 5.2Z"/></svg>'
      : '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><rect x="6" y="5" width="4" height="14" rx="1.2"/><rect x="14" y="5" width="4" height="14" rx="1.2"/></svg>';
  }

  function showMenu() {
    game.state = 'menu';
    game.board = emptyBoard();
    game.active = null;
    game.bag = [];
    game.nextQueue = [];
    fillQueue();
    game.holdType = null;
    game.canHold = true;
    game.score = 0;
    game.lines = 0;
    game.level = 1;
    el.pause.disabled = true;
    updatePauseButton();
    updateHud();
    setOverlay('menu');
  }

  function startGame() {
    game.board = emptyBoard();
    game.active = null;
    game.bag = [];
    game.nextQueue = [];
    fillQueue();
    game.holdType = null;
    game.canHold = true;
    game.score = 0;
    game.lines = 0;
    game.level = 1;
    game.dropCounter = 0;
    game.dropInterval = 820;
    game.lastTime = performance.now();
    game.state = 'playing';
    el.pause.disabled = false;
    updatePauseButton();
    updateHud();
    spawnNext();
    hideOverlay();
    boardCanvas.focus({ preventScroll: true });
  }

  function finishGame() {
    game.state = 'over';
    if (game.score > game.best) {
      game.best = game.score;
      saveBest(game.best);
    }
    el.pause.disabled = true;
    updatePauseButton();
    updateHud();
    setOverlay('over');
  }

  function pauseGame() {
    if (game.state !== 'playing') return;
    game.state = 'paused';
    updatePauseButton();
    setOverlay('pause');
  }

  function resumeGame() {
    if (game.state !== 'paused') return;
    game.state = 'playing';
    game.lastTime = performance.now();
    updatePauseButton();
    hideOverlay();
    boardCanvas.focus({ preventScroll: true });
  }

  // ---------- Main loop ----------
  function frame(now) {
    const dt = Math.min(now - game.lastTime, 120) || 16;
    game.lastTime = now;

    if (game.state === 'playing' && game.active) {
      game.dropCounter += dt;
      if (game.dropCounter >= game.dropInterval) {
        game.dropCounter = 0;
        softDrop(false);
      }
    }

    draw();
    window.requestAnimationFrame(frame);
  }

  // ---------- Input ----------
  const KEY_ACTIONS = {
    arrowleft: () => move(-1),
    a: () => move(-1),
    arrowright: () => move(1),
    d: () => move(1),
    arrowdown: () => softDrop(true),
    s: () => softDrop(true),
    arrowup: () => rotate(1),
    w: () => rotate(1),
    x: () => rotate(1),
    z: () => rotate(-1),
    ' ': () => hardDrop(),
    c: () => holdPiece(),
    shift: () => holdPiece()
  };

  document.addEventListener('keydown', event => {
    const target = event.target;
    const typing = target instanceof HTMLElement && (target.matches('input, textarea, select') || target.isContentEditable);
    const key = event.key.toLowerCase();
    if (typing) return;

    if (key === 'p' || key === 'escape') {
      if (game.state === 'paused') resumeGame();
      else if (game.state === 'playing') pauseGame();
      return;
    }

    if (game.state === 'playing' && KEY_ACTIONS[key]) {
      event.preventDefault();
      if (event.repeat && (key === ' ' || key === 'c' || key === 'shift' || key === 'arrowup' || key === 'w' || key === 'x' || key === 'z')) return;
      KEY_ACTIONS[key]();
      return;
    }

    if (key === 'r' && (game.state === 'over' || game.state === 'paused')) {
      startGame();
      return;
    }

    if ((key === ' ' || key === 'enter') && game.state === 'menu') {
      if (!(target instanceof HTMLElement && target.closest('button'))) {
        event.preventDefault();
        startGame();
      }
    }
  });

  function bindTouch(button, action, repeat) {
    let delay = null;
    let interval = null;
    const stop = () => {
      clearTimeout(delay);
      clearInterval(interval);
      delay = null;
      interval = null;
      button.classList.remove('is-held');
    };
    button.addEventListener('pointerdown', event => {
      event.preventDefault();
      if (game.state !== 'playing') return;
      button.classList.add('is-held');
      try { button.setPointerCapture(event.pointerId); } catch (e) {}
      action();
      if (repeat) {
        delay = setTimeout(() => {
          interval = setInterval(() => {
            if (game.state === 'playing') action();
            else stop();
          }, 70);
        }, 160);
      }
    });
    button.addEventListener('pointerup', stop);
    button.addEventListener('pointercancel', stop);
    button.addEventListener('lostpointercapture', stop);
    button.addEventListener('click', event => {
      if (event.detail === 0 && game.state === 'playing') action();
    });
  }

  bindTouch(document.getElementById('btnLeft'), () => move(-1), true);
  bindTouch(document.getElementById('btnRight'), () => move(1), true);
  bindTouch(document.getElementById('btnDown'), () => softDrop(true), true);
  bindTouch(document.getElementById('btnRotL'), () => rotate(-1), false);
  bindTouch(document.getElementById('btnRotR'), () => rotate(1), false);
  bindTouch(document.getElementById('btnHard'), hardDrop, false);
  bindTouch(document.getElementById('btnHold'), holdPiece, false);

  el.primary.addEventListener('click', () => {
    if (game.overlayMode === 'pause') resumeGame();
    else startGame();
  });

  el.secondary.addEventListener('click', () => {
    if (game.overlayMode === 'pause') startGame();
    else showMenu();
  });

  el.pause.addEventListener('click', () => {
    if (game.state === 'paused') resumeGame();
    else pauseGame();
  });

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) pauseGame();
  });
  window.addEventListener('blur', pauseGame);
  window.addEventListener('resize', setupAllCanvases);

  // ---------- Boot ----------
  setupAllCanvases();
  showMenu();
  window.requestAnimationFrame(frame);
})();
