// Typing Game — ketik kata sebelum waktu habis. Skor, kombo, akurasi, dan rekor per level tersimpan di perangkat.
(function () {
  'use strict';

  // ===== DATA KATA =====
  const WORDS = {
    easy: [
      'rumah', 'meja', 'kursi', 'makan', 'minum', 'tidur', 'buku', 'pena',
      'kaki', 'tangan', 'kucing', 'anjing', 'air', 'api', 'emas', 'pasar',
      'besar', 'kecil', 'cepat', 'lambat', 'hijau', 'merah', 'biru', 'pohon',
      'bunga', 'sungai', 'gunung', 'langit', 'tanah', 'buah', 'daun', 'batu',
      'jalan', 'pintu', 'malam', 'pagi', 'siang', 'sore', 'gelap', 'terang'
    ],
    medium: [
      'sekolah', 'belajar', 'komputer', 'kamera', 'telepon', 'gambar',
      'musik', 'politik', 'budaya', 'internet', 'layar', 'proses',
      'kertas', 'pensil', 'barang', 'ruangan', 'kepala', 'jendela',
      'halaman', 'pelajaran', 'makanan', 'minuman', 'kendaraan', 'pekerjaan',
      'perjalanan', 'perasaan', 'keluarga', 'teman', 'sahabat', 'negara'
    ],
    hard: [
      'universitas', 'lingkungan', 'pendidikan', 'pengalaman', 'pertahanan',
      'keberhasilan', 'keselamatan', 'kebersihan', 'persahabatan', 'kepadatan',
      'perindustrian', 'pertanian', 'keuangan', 'kesejahteraan', 'kemiskinan',
      'kependudukan', 'pembangunan', 'pengetahuan', 'kewarganegaraan',
      'perekonomian', 'penghargaan', 'ketidakpastian', 'pemimpin', 'kebijakan'
    ]
  };

  const LEVELS = {
    easy:   { label: 'Mudah',  seconds: 60, base: 10, perChar: 1 },
    medium: { label: 'Sedang', seconds: 75, base: 14, perChar: 1 },
    hard:   { label: 'Sulit',  seconds: 90, base: 18, perChar: 1 }
  };

  const BEST_KEY = 'arcade:typing:best';
  const SKIP_PENALTY_MS = 3000;
  const TICK_MS = 100;
  const PRACTICE_SECONDS = 15;

  // Tautan latihan: typing.html?level=sulit langsung membuka level itu,
  // typing.html?kata=persahabatan menjalankan putaran kilat untuk satu kata pilihan.
  const params = new URLSearchParams(window.location.search);
  const practiceWord = (params.get('kata') || '').toLowerCase().replace(/[^a-z ]/g, '').replace(/\s+/g, ' ').trim().slice(0, 28);
  const LEVEL_ALIAS = { mudah: 'easy', sedang: 'medium', sulit: 'hard' };
  const levelParam = params.get('level') || '';
  const urlLevel = LEVELS[levelParam] ? levelParam : (LEVEL_ALIAS[levelParam] || null);

  // ===== ELEMEN =====
  const els = {
    screens: {
      menu: document.getElementById('menu'),
      game: document.getElementById('game'),
      over: document.getElementById('game-over')
    },
    topBest: document.getElementById('topBest'),
    time: document.getElementById('time'),
    score: document.getElementById('score'),
    streak: document.getElementById('streak'),
    streakStat: document.getElementById('streak').parentElement,
    timerWrap: document.querySelector('.ty-timer'),
    timerBar: document.getElementById('timer-bar'),
    stage: document.querySelector('.ty-stage'),
    stageLevel: document.getElementById('stageLevel'),
    word: document.getElementById('current-word'),
    wordMeta: document.getElementById('wordMeta'),
    input: document.getElementById('word-input'),
    skip: document.getElementById('skipBtn'),
    message: document.getElementById('message'),
    quit: document.getElementById('quitBtn'),
    finalScore: document.getElementById('final-score'),
    finalWords: document.getElementById('final-words'),
    finalAccuracy: document.getElementById('final-accuracy'),
    finalStreak: document.getElementById('final-streak'),
    finalRating: document.getElementById('final-rating'),
    finalBest: document.getElementById('final-best'),
    overKicker: document.getElementById('overKicker'),
    overTitle: document.getElementById('overTitle'),
    again: document.getElementById('againBtn'),
    menuBtn: document.getElementById('menuBtn')
  };

  // ===== PENYIMPANAN REKOR =====
  function loadBests() {
    try {
      const raw = JSON.parse(localStorage.getItem(BEST_KEY) || '{}');
      return {
        easy: Number(raw.easy) || 0,
        medium: Number(raw.medium) || 0,
        hard: Number(raw.hard) || 0
      };
    } catch (e) {
      return { easy: 0, medium: 0, hard: 0 };
    }
  }
  function saveBests() {
    try { localStorage.setItem(BEST_KEY, JSON.stringify(bests)); } catch (e) {}
  }

  const bests = loadBests();

  // ===== STATE =====
  const state = {
    level: 'easy',
    practice: false,
    running: false,
    paused: false,
    word: '',
    wordsDone: 0,
    wordIndex: 0,
    score: 0,
    streak: 0,
    bestStreak: 0,
    errors: 0,
    errorFlag: false,
    lastWord: '',
    remainingMs: 0,
    lastTick: 0,
    timerId: null
  };

  // ===== TAMPILAN =====
  function showScreen(name) {
    Object.keys(els.screens).forEach(key => {
      els.screens[key].classList.toggle('is-active', key === name);
    });
  }

  function refreshBestLabels() {
    document.querySelectorAll('[data-best]').forEach(node => {
      node.textContent = String(bests[node.dataset.best] || 0);
    });
    els.topBest.textContent = String(Math.max(bests.easy, bests.medium, bests.hard, 0));
  }

  function setMessage(text, tone) {
    els.message.textContent = text || '';
    els.message.classList.remove('is-good', 'is-bad', 'is-warn');
    if (tone) els.message.classList.add('is-' + tone);
  }

  function setInputState(cls) {
    els.input.classList.remove('correct', 'wrong');
    if (cls) els.input.classList.add(cls);
  }

  // ===== KATA =====
  function pickWord() {
    if (state.practice && practiceWord) {
      state.word = practiceWord;
      state.lastWord = practiceWord;
    } else {
      const list = WORDS[state.level];
      let word = list[Math.floor(Math.random() * list.length)];
      let guard = 0;
      while (word === state.lastWord && guard < 8) {
        word = list[Math.floor(Math.random() * list.length)];
        guard++;
      }
      state.lastWord = word;
      state.word = word;
    }
    state.wordIndex++;
    renderWord('');
    els.wordMeta.textContent = `Kata ke-${state.wordIndex} · ${state.word.length} huruf`;
    els.input.value = '';
    setInputState('');
  }

  function renderWord(typed) {
    // Colour every letter: correct prefix = done, first wrong letter = bad.
    const word = state.word;
    const frag = document.createDocumentFragment();
    let mismatch = false;
    for (let i = 0; i < word.length; i++) {
      const span = document.createElement('span');
      span.className = 'ch';
      span.textContent = word[i] === ' ' ? '\u00A0' : word[i];
      if (typed.length > i) {
        if (typed[i] === word[i] && !mismatch) span.classList.add('done');
        else { mismatch = true; span.classList.add('bad'); }
      }
      frag.appendChild(span);
    }
    els.word.textContent = '';
    els.word.appendChild(frag);
    return !mismatch;
  }

  function flashStage(cls) {
    els.stage.classList.remove('is-correct', 'is-wrong');
    // restart the animation
    void els.stage.offsetWidth;
    els.stage.classList.add(cls);
    setTimeout(() => els.stage.classList.remove(cls), 340);
  }

  // ===== HUD =====
  function roundSeconds() {
    return state.practice ? PRACTICE_SECONDS : LEVELS[state.level].seconds;
  }

  function renderHud() {
    els.score.textContent = String(state.score);
    els.streak.textContent = String(state.streak);
    els.streakStat.classList.toggle('ty-flame', state.streak >= 5);
    els.time.textContent = String(Math.ceil(state.remainingMs / 1000));
    const total = roundSeconds() * 1000;
    const pct = Math.max(0, Math.min(1, state.remainingMs / total));
    els.timerBar.style.width = `${pct * 100}%`;
    els.timerWrap.classList.toggle('is-warn', pct <= 0.5 && pct > 0.25);
    els.timerWrap.classList.toggle('is-low', pct <= 0.25);
  }

  // ===== ALUR PERMAINAN =====
  function startGame(level, withPractice) {
    const key = LEVELS[level] ? level : 'easy';
    state.level = key;
    state.practice = !!(withPractice && practiceWord);
    state.running = true;
    state.paused = false;
    state.wordsDone = 0;
    state.wordIndex = 0;
    state.score = 0;
    state.streak = 0;
    state.bestStreak = 0;
    state.errors = 0;
    state.errorFlag = false;
    state.wordLocked = false;
    state.lastWord = '';
    state.remainingMs = roundSeconds() * 1000;

    els.stageLevel.textContent = state.practice
      ? `Latihan kilat · ${PRACTICE_SECONDS} detik`
      : `${LEVELS[key].label} · ${LEVELS[key].seconds} detik`;
    setMessage(state.practice
      ? `Latihan kata “${practiceWord}”. Ketik sampai lancar!`
      : 'Ketik kata yang muncul, lalu lanjut ke kata berikutnya.', '');
    renderHud();
    showScreen('game');
    pickWord();

    clearInterval(state.timerId);
    state.lastTick = Date.now();
    state.timerId = setInterval(tick, TICK_MS);

    setTimeout(() => els.input.focus({ preventScroll: true }), 120);
  }

  function tick() {
    if (!state.running || state.paused) { state.lastTick = Date.now(); return; }
    const now = Date.now();
    state.remainingMs -= Math.max(0, now - state.lastTick);
    state.lastTick = now;

    if (state.remainingMs <= 0) {
      state.remainingMs = 0;
      renderHud();
      endGame();
      return;
    }
    renderHud();
  }

  function endGame() {
    state.running = false;
    clearInterval(state.timerId);

    const totalKeystrokes = state.wordsDone + state.errors;
    const accuracy = totalKeystrokes > 0 ? Math.round((state.wordsDone / totalKeystrokes) * 100) : 100;
    // Putaran latihan kilat tidak dicatat sebagai rekor karena katanya selalu sama.
    const isRecord = !state.practice && state.score > (bests[state.level] || 0);
    if (isRecord) {
      bests[state.level] = state.score;
      saveBests();
    }
    refreshBestLabels();

    const seconds = roundSeconds();
    const perMinute = state.wordsDone / (seconds / 60);
    let rating;
    if (state.score >= 600) rating = 'Jari kilat! Kamu siap ikut lomba ketik.';
    else if (state.score >= 350) rating = 'Luar biasa, ketikanmu makin rapi.';
    else if (state.score >= 150) rating = 'Bagus! Terus jaga ritmenya.';
    else rating = 'Latihan sedikit lagi, kamu pasti makin cepat.';

    els.overKicker.textContent = isRecord ? 'Rekor baru!' : (state.practice ? 'Latihan kilat selesai' : 'Waktu habis');
    els.overTitle.textContent = isRecord ? 'Kamu memecahkan rekor!' : 'Hasil latihanmu';
    els.finalScore.textContent = String(state.score);
    els.finalWords.textContent = String(state.wordsDone);
    els.finalAccuracy.textContent = `${accuracy}%`;
    els.finalStreak.textContent = String(state.bestStreak);
    els.finalRating.textContent = rating;
    els.finalBest.textContent = state.practice
      ? `Latihan kata “${practiceWord}”: ${state.wordsDone} kali dalam ${seconds} detik. Putaran latihan tidak dicatat sebagai rekor.`
      : `${LEVELS[state.level].label}: ${state.wordsDone} kata dalam ${seconds} detik (${perMinute.toFixed(1)} kata/menit). Rekor level ini ${bests[state.level]}.`;
    els.again.textContent = state.practice ? 'Ulangi latihan kilat' : `Main lagi — ${LEVELS[state.level].label}`;

    showScreen('over');
    window.requestAnimationFrame(() => els.again.focus({ preventScroll: true }));
  }

  function quitToMenu() {
    state.running = false;
    state.paused = false;
    clearInterval(state.timerId);
    setMessage('', '');
    showScreen('menu');
  }

  function skipWord() {
    if (!state.running || state.wordLocked) return;
    if (state.remainingMs <= SKIP_PENALTY_MS) { setMessage('Waktu hampir habis, tidak bisa melewati.', 'warn'); return; }
    state.remainingMs -= SKIP_PENALTY_MS;
    state.streak = 0;
    state.errorFlag = false;
    setMessage('Kata dilewati. Waktu berkurang 3 detik.', 'warn');
    pickWord();
    renderHud();
    els.input.focus({ preventScroll: true });
  }

  // ===== INPUT =====
  els.input.addEventListener('input', () => {
    if (!state.running) return;
    if (state.wordLocked) {
      // Huruf yang diketik saat jeda antar-kata dibuang supaya tidak dihitung salah.
      els.input.value = '';
      return;
    }
    const typed = els.input.value.toLowerCase();
    if (typed !== els.input.value) els.input.value = typed;
    const target = state.word;

    if (typed === target) {
      // Kata selesai
      const cfg = LEVELS[state.level];
      const comboBonus = Math.min(10, state.streak * 2);
      const points = cfg.base + target.length * cfg.perChar + comboBonus;
      state.score += points;
      state.wordsDone++;
      state.streak++;
      state.bestStreak = Math.max(state.bestStreak, state.streak);
      state.errorFlag = false;

      renderWord(typed);
      flashStage('is-correct');
      setInputState('correct');
      const praise = state.streak >= 10 ? `Kombo ${state.streak}!` : state.streak >= 5 ? 'Kencang!' : 'Benar!';
      setMessage(`${praise} +${points} poin`, 'good');
      renderHud();

      // Kata baru setelah jeda singkat supaya pemain sempat melihat kata terakhir selesai.
      state.wordLocked = true;
      els.input.value = '';
      setTimeout(() => {
        if (!state.running) return;
        state.wordLocked = false;
        setInputState('');
        pickWord();
        els.input.focus({ preventScroll: true });
      }, 160);
      return;
    }

    if (target.startsWith(typed)) {
      // Awalan masih benar
      state.errorFlag = false;
      renderWord(typed);
      setInputState('');
      if (state.streak >= 5) setMessage(`Kombo ${state.streak} — lanjut!`, '');
      else setMessage('', '');
      return;
    }

    // Salah ketik: catat sekali per rangkaian kesalahan
    renderWord(typed);
    setInputState('wrong');
    if (!state.errorFlag) {
      state.errorFlag = true;
      state.errors++;
      state.streak = 0;
      renderHud();
    }
    setMessage('Salah ketik — hapus huruf terakhir dengan Backspace.', 'bad');
  });

  els.input.addEventListener('keydown', event => {
    if (event.key === 'Enter') {
      event.preventDefault();
      skipWord();
    }
  });

  els.skip.addEventListener('click', skipWord);
  els.quit.addEventListener('click', quitToMenu);
  els.again.addEventListener('click', () => startGame(state.level, state.practice));
  els.menuBtn.addEventListener('click', quitToMenu);

  document.querySelectorAll('.ty-level').forEach(button => {
    button.addEventListener('click', () => startGame(button.dataset.level));
  });

  // Pause the countdown while the tab is in the background.
  document.addEventListener('visibilitychange', () => {
    if (!state.running) return;
    if (document.hidden) {
      state.paused = true;
    } else {
      state.paused = false;
      state.lastTick = Date.now();
      els.input.focus({ preventScroll: true });
    }
  });

  // ===== BOOT =====
  refreshBestLabels();
  if (practiceWord) {
    startGame(urlLevel || 'easy', true);
  } else if (urlLevel) {
    startGame(urlLevel, false);
  } else {
    showScreen('menu');
  }
})();
