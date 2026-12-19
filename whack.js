// Whack-a-Mole — 3x3 holes, combo, golden moles, saved best, runs on a single timer loop.
(function () {
  'use strict';

  const ROUND_SECONDS = 30;
  const BEST_KEY = 'arcade:whack:best';
  const GOLD_CHANCE = 0.16;

  const board = document.getElementById('game-board');
  const el = {
    score: document.getElementById('score'),
    timer: document.getElementById('timer'),
    combo: document.getElementById('combo'),
    best: document.getElementById('best'),
    timeFill: document.getElementById('timeFill'),
    timebar: document.querySelector('.wk-timebar'),
    start: document.getElementById('startBtn'),
    startLabel: document.getElementById('startLabel'),
    status: document.getElementById('status'),
    result: document.getElementById('resultPanel'),
    kicker: document.getElementById('resultKicker'),
    title: document.getElementById('resultTitle'),
    resultScore: document.getElementById('resultScore'),
    detail: document.getElementById('resultDetail'),
    again: document.getElementById('againBtn')
  };

  function loadBest() {
    try { return Number(localStorage.getItem(BEST_KEY)) || 0; } catch (e) { return 0; }
  }
  function saveBest(value) {
    try { localStorage.setItem(BEST_KEY, String(value)); } catch (e) {}
  }

  const state = {
    running: false,
    score: 0,
    combo: 0,
    bestCombo: 0,
    hits: 0,
    misses: 0,
    speed: 800,
    best: loadBest(),
    endAt: 0,
    nextSpawnAt: 0,
    remainingMs: ROUND_SECONDS * 1000,
    active: null // { index, type, hideAt, el }
  };

  // ---------- Board ----------
  const holes = [];
  for (let i = 0; i < 9; i++) {
    const hole = document.createElement('button');
    hole.type = 'button';
    hole.className = 'hole';
    hole.setAttribute('aria-label', `Lubang ${i + 1}`);
    hole.addEventListener('pointerdown', event => {
      event.preventDefault();
      whack(i);
    });
    hole.addEventListener('click', event => {
      if (event.detail === 0) whack(i); // keyboard activation
    });
    board.appendChild(hole);
    holes.push(hole);
  }

  // ---------- HUD ----------
  function renderHud() {
    el.score.textContent = String(state.score);
    el.combo.textContent = `×${state.combo}`;
    el.best.textContent = String(state.best);
    el.timer.innerHTML = `${Math.max(0, Math.ceil(state.remainingMs / 1000))}<small>s</small>`;
    const pct = Math.max(0, Math.min(1, state.remainingMs / (ROUND_SECONDS * 1000)));
    el.timeFill.style.width = `${pct * 100}%`;
    el.timebar.classList.toggle('is-low', pct <= 0.25);
  }

  function setStatus(text) {
    el.status.textContent = text;
  }

  function showPop(hole, text, isGold) {
    const pop = document.createElement('span');
    pop.className = 'pop-score' + (isGold ? ' is-gold' : '');
    pop.textContent = text;
    hole.appendChild(pop);
    setTimeout(() => pop.remove(), 620);
  }

  // ---------- Spawning ----------
  function spawnMole() {
    if (state.active) return; // only one mole at a time, like the original
    const free = [];
    for (let i = 0; i < holes.length; i++) {
      if (!holes[i].querySelector('.mole')) free.push(i);
    }
    if (!free.length) return;
    const index = free[Math.floor(Math.random() * free.length)];
    const hole = holes[index];
    const isGold = Math.random() < GOLD_CHANCE;
    const mole = document.createElement('span');
    mole.className = 'mole' + (isGold ? ' gold' : '');
    mole.innerHTML = '<span class="face"><i></i><i></i></span><span class="nose"></span>';
    hole.appendChild(mole);

    const life = Math.max(380, Math.round(state.speed * 0.68));
    state.active = { index, type: isGold ? 'gold' : 'normal', hideAt: performance.now() + life, el: mole };
  }

  function clearMole(hit) {
    const active = state.active;
    if (!active) return null;
    state.active = null;
    const hole = holes[active.index];
    if (hit) {
      active.el.classList.add('hit');
      hole.classList.add('is-hit');
      setTimeout(() => {
        active.el.remove();
        hole.classList.remove('is-hit');
      }, 190);
      return active;
    }
    active.el.remove();
    return null;
  }

  function whack(index) {
    if (!state.running || !state.active || state.active.index !== index) return;
    const hit = clearMole(true);
    if (!hit) return;

    const isGold = hit.type === 'gold';
    state.hits++;
    state.combo++;
    state.bestCombo = Math.max(state.bestCombo, state.combo);
    const bonus = Math.min(5, Math.floor(state.combo / 5)); // small combo bonus, capped
    const points = (isGold ? 3 : 1) + (isGold ? bonus : 0);
    state.score += points;
    showPop(holes[index], `+${points}`, isGold);
    if (isGold) setStatus('Tikus emas kena! +3 poin.');
    renderHud();
  }

  // ---------- Main loop ----------
  let rafId = 0;
  function loop(now) {
    if (!state.running) return;

    state.remainingMs = Math.max(0, state.endAt - now);

    // Mole escaped without being hit
    if (state.active && now >= state.active.hideAt) {
      clearMole(false);
      if (state.combo > 0) {
        state.combo = 0;
      }
      state.misses++;
    }

    if (now >= state.nextSpawnAt) {
      if (!state.active) spawnMole();
      const jitter = 0.85 + Math.random() * 0.3;
      state.nextSpawnAt = now + state.speed * jitter;
    }

    renderHud();

    if (state.remainingMs <= 0) {
      endGame();
      return;
    }
    rafId = requestAnimationFrame(loop);
  }

  // ---------- Flow ----------
  function startGame() {
    // Clear any leftover moles
    state.active = null;
    holes.forEach(hole => {
      hole.querySelectorAll('.mole, .pop-score').forEach(node => node.remove());
    });

    state.running = true;
    state.score = 0;
    state.combo = 0;
    state.bestCombo = 0;
    state.hits = 0;
    state.misses = 0;
    state.remainingMs = ROUND_SECONDS * 1000;

    const now = performance.now();
    state.endAt = now + state.remainingMs;
    state.nextSpawnAt = now + 350;

    el.result.hidden = true;
    el.start.classList.add('is-running');
    el.startLabel.textContent = 'Ulangi';
    setStatus('Sikat cepat! Tikus emas bernilai lebih besar.');
    renderHud();

    cancelAnimationFrame(rafId);
    rafId = requestAnimationFrame(loop);
  }

  function endGame() {
    state.running = false;
    cancelAnimationFrame(rafId);
    clearMole(false);
    state.remainingMs = 0;
    state.combo = 0;
    renderHud();

    const isRecord = state.score > state.best;
    if (isRecord) {
      state.best = state.score;
      saveBest(state.best);
    }
    el.best.textContent = String(state.best);

    const accuracy = state.hits + state.misses > 0
      ? Math.round((state.hits / (state.hits + state.misses)) * 100)
      : 0;
    el.kicker.textContent = isRecord ? 'Rekor baru!' : 'Waktu habis';
    el.title.textContent = state.score >= 25 ? 'Tangan kilat!' : state.score >= 12 ? 'Kerja bagus!' : 'Main lagi, yuk!';
    el.resultScore.textContent = String(state.score);
    el.detail.textContent = `${state.hits} kena, ${state.misses} lolos, kombo terpanjang ×${state.bestCombo}. Akurasi ${accuracy}%. Rekor kamu ${state.best}.`;
    el.result.hidden = false;
    el.start.classList.remove('is-running');
    el.startLabel.textContent = 'Mulai';
    setStatus('Putaran selesai. Tekan Main lagi untuk mencoba skor lebih tinggi.');
    window.requestAnimationFrame(() => el.again.focus({ preventScroll: true }));
  }

  // Pause the round while the tab is hidden so time isn't lost unfairly.
  let hiddenAt = 0;
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      if (state.running) {
        hiddenAt = performance.now();
        cancelAnimationFrame(rafId);
      }
    } else if (state.running && hiddenAt) {
      const pausedFor = performance.now() - hiddenAt;
      hiddenAt = 0;
      state.endAt += pausedFor;
      state.nextSpawnAt += pausedFor;
      if (state.active) state.active.hideAt += pausedFor;
      rafId = requestAnimationFrame(loop);
    }
  });

  // ---------- Controls ----------
  document.querySelectorAll('.wk-chip').forEach(chip => {
    chip.addEventListener('click', () => {
      document.querySelectorAll('.wk-chip').forEach(other => {
        other.classList.remove('is-active');
        other.setAttribute('aria-checked', 'false');
      });
      chip.classList.add('is-active');
      chip.setAttribute('aria-checked', 'true');
      state.speed = Number(chip.dataset.speed) || 800;
      if (!state.running) setStatus(`Kesulitan ${chip.textContent} dipilih. Tekan Mulai.`);
    });
  });

  el.start.addEventListener('click', startGame);
  el.again.addEventListener('click', startGame);

  // Initial state
  renderHud();
})();
