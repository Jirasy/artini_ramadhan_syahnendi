// Maze Escape — labirin 21x21, render inkremental, swipe + D-pad + keyboard, rekor tersimpan.
(function () {
  'use strict';

  const SIZE = 21;
  const FINISH = { x: SIZE - 2, y: SIZE - 2 };
  const BEST_KEY = 'arcade:maze:best';
  const DIRS = {
    up: [0, -1],
    down: [0, 1],
    left: [-1, 0],
    right: [1, 0]
  };

  const board = document.getElementById('game-board');
  const el = {
    steps: document.getElementById('steps'),
    time: document.getElementById('time'),
    score: document.getElementById('score'),
    best: document.getElementById('best'),
    status: document.getElementById('status'),
    win: document.getElementById('winPanel'),
    winKicker: document.getElementById('winKicker'),
    winScore: document.getElementById('winScore'),
    winDetail: document.getElementById('winDetail'),
    restart: document.getElementById('restartBtn'),
    winAgain: document.getElementById('winAgainBtn')
  };

  function loadBest() {
    try { return Number(localStorage.getItem(BEST_KEY)) || 0; } catch (e) { return 0; }
  }
  function saveBest(value) {
    try { localStorage.setItem(BEST_KEY, String(value)); } catch (e) {}
  }

  const state = {
    maze: [],
    cells: [],      // flat list of 441 cell elements (row-major)
    player: { x: 1, y: 1 },
    steps: 0,
    startTime: 0,
    elapsed: 0,
    finished: false,
    best: loadBest(),
    trail: []
  };

  // ---------- Maze generation ----------
  function generateMaze() {
    const maze = Array.from({ length: SIZE }, () => Array(SIZE).fill(1));
    const stack = [[1, 1]];
    maze[1][1] = 0;

    while (stack.length) {
      const [x, y] = stack[stack.length - 1];
      const options = [];
      for (const [dx, dy] of [[0, -2], [0, 2], [-2, 0], [2, 0]]) {
        const nx = x + dx;
        const ny = y + dy;
        if (nx > 0 && nx < SIZE - 1 && ny > 0 && ny < SIZE - 1 && maze[ny][nx] === 1) {
          options.push([nx, ny, x + dx / 2, y + dy / 2]);
        }
      }
      if (!options.length) {
        stack.pop();
        continue;
      }
      const [nx, ny, wx, wy] = options[Math.floor(Math.random() * options.length)];
      maze[wy][wx] = 0;
      maze[ny][nx] = 0;
      stack.push([nx, ny]);
    }
    return maze;
  }

  // ---------- Rendering (built once, then class updates only) ----------
  function buildBoard() {
    const frag = document.createDocumentFragment();
    state.cells = [];
    for (let y = 0; y < SIZE; y++) {
      for (let x = 0; x < SIZE; x++) {
        const cell = document.createElement('div');
        cell.className = state.maze[y][x] === 1 ? 'cell wall' : 'cell path';
        if (x === FINISH.x && y === FINISH.y) cell.classList.add('finish');
        frag.appendChild(cell);
        state.cells.push(cell);
      }
    }
    board.innerHTML = '';
    board.appendChild(frag);
  }

  function cellAt(x, y) {
    return state.cells[y * SIZE + x];
  }

  function paintPlayer(prevX, prevY) {
    if (prevX !== undefined) {
      const prev = cellAt(prevX, prevY);
      prev.classList.remove('player');
      if (prevX !== FINISH.x || prevY !== FINISH.y) {
        prev.classList.add('visited');
        state.trail.push(prev);
      }
    }
    cellAt(state.player.x, state.player.y).classList.add('player');
  }

  // ---------- Stats ----------
  function currentScore() {
    return Math.max(0, 1000 - (state.steps + state.elapsed));
  }

  function renderStats() {
    el.steps.textContent = String(state.steps);
    el.time.innerHTML = state.elapsed + '<small>s</small>';
    el.score.textContent = String(currentScore());
    el.best.textContent = String(state.best);
  }

  function tick() {
    if (state.finished) return;
    state.elapsed = Math.floor((Date.now() - state.startTime) / 1000);
    renderStats();
  }

  let timerId = null;

  // ---------- Game flow ----------
  function startGame() {
    clearInterval(timerId);
    state.maze = generateMaze();
    state.player = { x: 1, y: 1 };
    state.steps = 0;
    state.elapsed = 0;
    state.finished = false;
    state.startTime = Date.now();
    state.trail = [];
    buildBoard();
    paintPlayer();
    el.win.hidden = true;
    el.status.textContent = 'Geser di labirin, tekan tombol arah, atau pakai WASD.';
    renderStats();
    timerId = setInterval(tick, 250);
  }

  function move(dx, dy) {
    if (state.finished) return;
    const nx = state.player.x + dx;
    const ny = state.player.y + dy;
    if (nx < 0 || ny < 0 || nx >= SIZE || ny >= SIZE) return;
    if (state.maze[ny][nx] !== 0) return;

    const prevX = state.player.x;
    const prevY = state.player.y;
    state.player = { x: nx, y: ny };
    state.steps++;
    tick();
    paintPlayer(prevX, prevY);

    if (nx === FINISH.x && ny === FINISH.y) winGame();
  }

  function winGame() {
    state.finished = true;
    clearInterval(timerId);
    tick();
    const score = currentScore();
    const isRecord = score > state.best;
    if (isRecord) {
      state.best = score;
      saveBest(score);
    }
    renderStats();
    el.status.textContent = 'Kamu berhasil keluar dari labirin!';
    el.winKicker.textContent = isRecord ? 'Rekor baru!' : 'Keluar!';
    el.winScore.textContent = String(score);
    el.winDetail.textContent = `${state.steps} langkah dalam ${state.elapsed} detik. Rekor kamu sekarang ${state.best}.`;
    el.win.hidden = false;
    window.requestAnimationFrame(() => el.winAgain.focus({ preventScroll: true }));
  }

  // ---------- Input ----------
  const KEY_MAP = {
    arrowup: 'up', w: 'up',
    arrowdown: 'down', s: 'down',
    arrowleft: 'left', a: 'left',
    arrowright: 'right', d: 'right'
  };

  document.addEventListener('keydown', event => {
    const key = event.key.toLowerCase();
    const dir = KEY_MAP[key];
    if (!dir) return;
    const tag = event.target instanceof HTMLElement ? event.target.tagName : '';
    if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA') return;
    event.preventDefault();
    const [dx, dy] = DIRS[dir];
    move(dx, dy);
  });

  document.querySelectorAll('.mz-key').forEach(button => {
    const dir = button.dataset.dir;
    const go = () => {
      const [dx, dy] = DIRS[dir];
      move(dx, dy);
    };
    button.addEventListener('pointerdown', event => {
      event.preventDefault();
      button.classList.add('is-down');
      go();
    });
    ['pointerup', 'pointerleave', 'pointercancel'].forEach(type => {
      button.addEventListener(type, () => button.classList.remove('is-down'));
    });
    button.addEventListener('click', event => {
      if (event.detail === 0) go(); // keyboard activation
    });
  });

  // Swipe on the board
  let swipeStart = null;
  board.addEventListener('pointerdown', event => {
    swipeStart = { x: event.clientX, y: event.clientY, id: event.pointerId };
    try { board.setPointerCapture(event.pointerId); } catch (e) {}
  });
  board.addEventListener('pointerup', event => {
    if (!swipeStart || swipeStart.id !== event.pointerId) return;
    const dx = event.clientX - swipeStart.x;
    const dy = event.clientY - swipeStart.y;
    swipeStart = null;
    if (Math.max(Math.abs(dx), Math.abs(dy)) < 24) return;
    if (Math.abs(dx) > Math.abs(dy)) move(Math.sign(dx), 0);
    else move(0, Math.sign(dy));
  });
  board.addEventListener('pointercancel', () => { swipeStart = null; });

  el.restart.addEventListener('click', startGame);
  el.winAgain.addEventListener('click', startGame);

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      clearInterval(timerId);
    } else if (!state.finished && state.startTime) {
      // Shift the start time so time spent outside the tab is not counted.
      state.startTime = Date.now() - state.elapsed * 1000;
      clearInterval(timerId);
      timerId = setInterval(tick, 250);
    }
  });

  startGame();
})();
