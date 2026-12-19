// ==================== ui.js ====================
// Home hub: catalog rendering, search, categories, favorites, and recents.
// =================================================

(function () {
  'use strict';

  const GAMES = [
    { id: '2048', title: '2048', file: '2048.html', cover: '2048', cat: 'puzzle', desc: 'Geser dan gabungkan angka sampai menyentuh 2048.', keys: 'angka logika otak klasik' },
    { id: 'breakout', title: 'Breakout', file: 'breakout.html', cover: 'breakout', cat: 'arcade', desc: 'Pantulkan bola, hancurkan semua bata, dan naik level.', keys: 'bata pantul refleks klasik' },
    { id: 'chess', title: 'Catur', file: 'chess.html', cover: 'chess', cat: 'papan', desc: 'Asah strategi melawan teman atau komputer.', keys: 'chess papan strategi otak 2 pemain' },
    { id: 'maze', title: 'Labirin', file: 'maze.html', cover: 'maze', cat: 'puzzle', desc: 'Cari jalan keluar labirin dengan langkah paling efisien.', keys: 'maze maze logika otak' },
    { id: 'snake', title: 'Snake', file: 'snake.html', cover: 'snake', cat: 'arcade', desc: 'Kendalikan ular, makan buah, dan jangan menabrak ekor sendiri.', keys: 'ular klasik refleks' },
    { id: 'space', title: 'Space Shooter', file: 'menu.html', cover: 'space', cat: 'aksi', desc: 'Pertahankan galaksi dari gelombang invasi alien.', keys: 'galaxy defenders tembak pesawat luar angkasa' },
    { id: 'tank', title: 'Tank Battle', file: 'Tank.html', cover: 'tank', cat: 'aksi', desc: 'Manuver dan tembak tank musuh untuk bertahan hidup.', keys: 'perang tembak refleks' },
    { id: 'tetris', title: 'Tetris', file: 'tetris.html', cover: 'tetris', cat: 'puzzle', desc: 'Susun balok jatuh serapi mungkin sebelum menumpuk.', keys: 'balok klasik logika otak' },
    { id: 'typing', title: 'Typing', file: 'typing.html', cover: 'typing', cat: 'santai', desc: 'Latih kecepatan dan ketepatan mengetik dalam 60 detik.', keys: 'ketik kata mengetik belajar' },
    { id: 'whack', title: 'Whack-a-Mole', file: 'whack.html', cover: 'whack', cat: 'arcade', desc: 'Pukul tikus yang muncul secepat mungkin.', keys: 'tikus pukul refleks klasik' },
    { id: 'sepakbola', title: 'Sepak Bola', file: 'Sepak-bola.html', cover: 'sepak-bola', cat: 'aksi', desc: 'Cetak gol sebanyak mungkin dan menangkan pertandingan.', keys: 'bola football olahraga 2 pemain' },
    { id: 'pacman', title: 'Pac-Man', file: 'pacman.html', cover: 'pacman', cat: 'arcade', desc: 'Makan semua titik sambil menghindari hantu.', keys: 'labirin klasik hantu refleks' },
    { id: 'bt', title: 'Balance Tower', file: 'bt.html', cover: 'bt', cat: 'arcade', desc: 'Bangun menara setinggi mungkin tanpa membuatnya roboh.', keys: 'menara susun keseimbangan' },
    { id: 't3', title: 'Tic Tac Toe', file: 't3.html', cover: 't3', cat: 'papan', desc: 'Permainan tiga sejajar yang cepat melawan teman atau bot.', keys: 'xo papan 2 pemain strategi' },
    { id: 'car', title: 'Car Racing', file: 'car.html', cover: 'car', cat: 'aksi', desc: 'Pilih mobil, salip lawan, dan jadilah yang pertama finis.', keys: 'balap mobil balapan' },
    { id: 'cocktail', title: 'Cocktail', file: 'hana.html', cover: 'cocktail', cat: 'santai', desc: 'Racik minuman sesuai pesanan dan jaga pelanggan senang.', keys: 'minuman masak restoran santai' },
    { id: 'dino', title: 'Dinosaurus', file: 'dino.html', cover: 'dino', cat: 'arcade', desc: 'Lompati rintangan dan bertahan selama mungkin.', keys: 'dino lari lompat klasik' },
    { id: 'monopoly', title: 'Monopoly', file: 'monopoly.html', cover: 'monopoly', cat: 'papan', desc: 'Beli properti, atur uang, dan kalahkan pemain lain.', keys: 'papan properti dadu 2 pemain strategi' },
    { id: 'paint', title: 'Melukis', file: 'paint.html', cover: 'paint', cat: 'santai', desc: 'Tuangkan imajinasi di kanvas digital warna-warni.', keys: 'menggambar kanvas seni' },
    { id: 'rhy', title: 'Ritme', file: 'rhy.html', cover: 'rhy', cat: 'aksi', desc: 'Ikuti irama dan tekan nada tepat waktu.', keys: 'musik ketuk refleks' },
    { id: 'ludo', title: 'Ludo', file: 'ludo.html', cover: 'ludo', cat: 'papan', desc: 'Adu keberuntungan dadu dan strategi bersama teman atau AI.', keys: 'papan dadu 2 pemain strategi' },
    { id: 'ut', title: 'Ular Tangga', file: 'ut.html', cover: 'ut', cat: 'papan', desc: 'Naik lewat tangga, hindari ular, dan jadilah yang pertama finish.', keys: 'papan dadu 2 pemain keluarga' },
    { id: 'halma', title: 'Halma', file: 'halma.html', cover: 'halma', cat: 'papan', desc: 'Pindahkan semua bidak ke seberang dengan lompatan cerdik.', keys: 'papan strategi otak 2 pemain' },
    { id: 'suit', title: 'Suit', file: 'suit.html', cover: 'suit', cat: 'santai', desc: 'Batu, gunting, kertas melawan bot dengan tampilan segar.', keys: 'batu gunting kertas klasik cepat' },
    { id: 'bb', title: 'Block Blast', file: 'bb.html', cover: 'bb', cat: 'puzzle', desc: 'Susun blok warna di papan dan pecahkan rekor skor.', keys: 'balok puzzle logika otak' }
  ];

  const CATEGORY_LABELS = {
    puzzle: 'Puzzle', arcade: 'Arcade', papan: 'Papan', aksi: 'Aksi', santai: 'Santai', all: 'Semua game', favorites: 'Favorit'
  };

  const STORAGE = { favorites: 'arcade:favorites', recent: 'arcade:recent', theme: 'theme' };
  const $ = (id) => document.getElementById(id);

  const els = {
    grid: $('game-grid'),
    search: $('game-search'),
    form: $('search-form'),
    clearSearch: $('clear-search'),
    chips: $('category-chips'),
    favoritesChip: $('favorites-chip'),
    favCount: $('fav-count'),
    summary: $('result-summary'),
    title: $('catalog-title'),
    note: $('catalog-note'),
    empty: $('empty-state'),
    emptyTitle: $('empty-title'),
    emptyText: $('empty-text'),
    reset: $('reset-filters'),
    recentSection: $('continue-section'),
    recentRow: $('continue-row'),
    clearRecent: $('clear-recent'),
    toast: $('toast'),
    themeToggle: $('theme-toggle'),
    themeColor: document.querySelector('meta[name="theme-color"]')
  };

  const state = {
    category: 'all',
    query: '',
    favorites: new Set(readList(STORAGE.favorites)),
    recent: readList(STORAGE.recent).filter(id => GAMES.some(g => g.id === id))
  };

  let toastTimer = null;

  function readList(key) {
    try {
      const value = JSON.parse(localStorage.getItem(key) || '[]');
      return Array.isArray(value) ? value.filter(v => typeof v === 'string') : [];
    } catch (e) {
      return [];
    }
  }

  function saveList(key, value) {
    try { localStorage.setItem(key, JSON.stringify(value)); } catch (e) {}
  }

  function normalize(value) {
    return String(value).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  }

  function byId(id) {
    return GAMES.find(game => game.id === id);
  }

  function gameByIdFromEvent(event) {
    const holder = event.target.closest('[data-game-id]');
    return holder ? byId(holder.dataset.gameId) : null;
  }

  function escapeHTML(value) {
    return String(value).replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
  }

  function getFilteredGames() {
    const tokens = normalize(state.query).split(/\s+/).filter(Boolean);
    return GAMES.filter(game => {
      if (state.category === 'favorites' && !state.favorites.has(game.id)) return false;
      if (state.category !== 'all' && state.category !== 'favorites' && game.cat !== state.category) return false;
      if (!tokens.length) return true;
      const haystack = normalize([game.title, game.desc, game.keys, CATEGORY_LABELS[game.cat]].join(' '));
      return tokens.every(token => haystack.includes(token));
    });
  }

  function cardHTML(game, index) {
    const favorite = state.favorites.has(game.id);
    const title = escapeHTML(game.title);
    const cover = `assets/covers/${game.cover}`;
    const eager = index < 4;
    return `
      <article class="game-card" data-cat="${game.cat}" data-game-id="${game.id}" style="--i:${Math.min(index, 11)}">
        <a class="card-link" href="${game.file}" data-game-id="${game.id}" aria-label="Main ${title}, kategori ${CATEGORY_LABELS[game.cat]}">
          <div class="card-media">
            <img src="${cover}-360.webp" srcset="${cover}-360.webp 360w, ${cover}-720.webp 720w"
                 sizes="(max-width: 600px) 48vw, (max-width: 900px) 31vw, (max-width: 1200px) 23vw, 270px"
                 width="360" height="203" alt="" loading="${eager ? 'eager' : 'lazy'}" decoding="async"${eager ? ' fetchpriority="high"' : ''}>
            <span class="card-tag">${CATEGORY_LABELS[game.cat]}</span>
          </div>
          <div class="card-body">
            <h3>${title}</h3>
            <p>${escapeHTML(game.desc)}</p>
            <span class="card-play">Main sekarang
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg>
            </span>
          </div>
        </a>
        <button class="fav-btn" type="button" data-fav="${game.id}" aria-pressed="${favorite}" aria-label="${favorite ? 'Hapus' : 'Tambahkan'} ${title} ${favorite ? 'dari' : 'ke'} favorit" title="${favorite ? 'Hapus dari favorit' : 'Simpan ke favorit'}">
          <svg viewBox="0 0 24 24" stroke="currentColor" stroke-width="2" stroke-linejoin="round" aria-hidden="true"><path d="M12 20.5 4.2 13a5 5 0 0 1 7.1-7l.7.7.7-.7a5 5 0 0 1 7.1 7Z"/></svg>
        </button>
      </article>`;
  }

  function updateSummary(count) {
    els.summary.textContent = `${count} game`;
    els.favCount.textContent = String(state.favorites.size);
    els.clearSearch.hidden = state.query.length === 0;

    if (state.category === 'favorites') {
      els.title.textContent = 'Favorit';
      els.note.textContent = state.favorites.size ? 'Game yang kamu simpan di perangkat ini.' : 'Belum ada game favorit.';
    } else if (state.category !== 'all') {
      els.title.textContent = CATEGORY_LABELS[state.category];
      els.note.textContent = `${count} pilihan dalam kategori ini.`;
    } else {
      els.title.textContent = 'Semua game';
      els.note.textContent = state.query ? `Hasil pencarian untuk “${state.query.trim()}”.` : 'Pilih kartu untuk langsung mulai.';
    }

    els.chips.querySelectorAll('[data-filter]').forEach(chip => {
      const active = chip.dataset.filter === state.category;
      chip.classList.toggle('is-active', active);
      chip.setAttribute('aria-pressed', String(active));
    });
  }

  function renderCatalog() {
    const list = getFilteredGames();
    els.grid.innerHTML = list.map(cardHTML).join('');
    els.empty.hidden = list.length > 0;
    updateSummary(list.length);

    if (!list.length) {
      if (state.category === 'favorites' && !state.favorites.size) {
        els.emptyTitle.textContent = 'Favorit masih kosong';
        els.emptyText.textContent = 'Tekan ikon hati di kartu game untuk menyimpannya di sini.';
      } else {
        els.emptyTitle.textContent = 'Belum ada yang cocok';
        els.emptyText.textContent = 'Coba kata lain atau pilih kategori yang berbeda.';
      }
    }
  }

  function renderContinue() {
    const games = state.recent.map(byId).filter(Boolean).slice(0, 4);
    els.recentSection.hidden = games.length === 0;
    els.recentRow.innerHTML = games.map(game => `
      <a class="continue-card" href="${game.file}" data-recent-game="${game.id}">
        <img src="assets/covers/${game.cover}-360.webp" width="82" height="52" alt="" loading="lazy" decoding="async">
        <span>
          <strong>${escapeHTML(game.title)}</strong>
          <small>${CATEGORY_LABELS[game.cat]} · lanjut main</small>
        </span>
      </a>`).join('');
  }

  function rememberGame(id) {
    if (!byId(id)) return;
    state.recent = [id, ...state.recent.filter(gameId => gameId !== id)].slice(0, 4);
    saveList(STORAGE.recent, state.recent);
  }

  function showToast(message) {
    els.toast.textContent = message;
    els.toast.classList.add('is-visible');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => els.toast.classList.remove('is-visible'), 2100);
  }

  function toggleFavorite(id, button) {
    const game = byId(id);
    if (!game) return;
    const added = !state.favorites.has(id);
    if (added) state.favorites.add(id);
    else state.favorites.delete(id);
    saveList(STORAGE.favorites, [...state.favorites]);
    showToast(added ? `${game.title} masuk favorit` : `${game.title} dihapus dari favorit`);

    if (state.category === 'favorites') {
      renderCatalog();
      const next = els.grid.querySelector(`[data-fav="${id}"]`) || els.search;
      if (next) next.focus({ preventScroll: true });
      return;
    }

    button.setAttribute('aria-pressed', String(added));
    button.setAttribute('aria-label', `${added ? 'Hapus' : 'Tambahkan'} ${game.title} ${added ? 'dari' : 'ke'} favorit`);
    button.title = added ? 'Hapus dari favorit' : 'Simpan ke favorit';
    els.favCount.textContent = String(state.favorites.size);
  }

  function resetFilters() {
    state.category = 'all';
    state.query = '';
    els.search.value = '';
    renderCatalog();
    els.search.focus({ preventScroll: true });
  }

  function setCategory(category) {
    state.category = category;
    renderCatalog();
    const catalog = $('games');
    if (catalog && window.scrollY > catalog.offsetTop + 120) {
      catalog.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }

  function setQuery(value, focus) {
    state.query = value;
    els.search.value = value;
    renderCatalog();
    if (focus) els.search.focus();
  }

  function syncChipCounts() {
    els.chips.querySelectorAll('[data-filter]').forEach(chip => {
      const filter = chip.dataset.filter;
      const count = filter === 'all' ? GAMES.length : filter === 'favorites' ? 0 : GAMES.filter(game => game.cat === filter).length;
      const badge = chip.querySelector('span');
      if (badge && filter !== 'favorites') badge.textContent = String(count);
    });
  }

  // ----- Catalog events -----
  els.grid.addEventListener('click', event => {
    const favButton = event.target.closest('[data-fav]');
    if (favButton) {
      event.preventDefault();
      event.stopPropagation();
      toggleFavorite(favButton.dataset.fav, favButton);
      return;
    }
    const game = gameByIdFromEvent(event);
    if (game) rememberGame(game.id);
  });

  els.chips.addEventListener('click', event => {
    const chip = event.target.closest('[data-filter]');
    if (chip) setCategory(chip.dataset.filter);
  });

  els.search.addEventListener('input', () => setQuery(els.search.value, false));
  els.clearSearch.addEventListener('click', () => {
    setQuery('', true);
  });

  els.form.addEventListener('submit', event => {
    event.preventDefault();
    const firstLink = els.grid.querySelector('.card-link');
    if (state.query.trim() && firstLink) firstLink.focus();
  });

  document.querySelectorAll('[data-suggest]').forEach(button => {
    button.addEventListener('click', () => {
      state.category = 'all';
      setQuery(button.dataset.suggest, false);
      const catalog = $('games');
      if (catalog) catalog.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  });

  els.reset.addEventListener('click', resetFilters);

  els.recentRow.addEventListener('click', event => {
    const link = event.target.closest('[data-recent-game]');
    if (link) rememberGame(link.dataset.recentGame);
  });

  els.clearRecent.addEventListener('click', () => {
    state.recent = [];
    saveList(STORAGE.recent, []);
    renderContinue();
    showToast('Riwayat bermain dibersihkan');
  });

  document.addEventListener('keydown', event => {
    const target = event.target;
    const typing = target instanceof HTMLElement && (target.matches('input, textarea, select') || target.isContentEditable);

    if (event.key === '/' && !typing && !event.metaKey && !event.ctrlKey && !event.altKey) {
      event.preventDefault();
      els.search.focus();
      els.search.select();
    }

    if (event.key === 'Escape' && target === els.search) {
      if (els.search.value) setQuery('', true);
      else els.search.blur();
    }
  });

  // ----- Theme -----
  function syncThemeUI() {
    const dark = document.documentElement.dataset.theme === 'dark';
    document.body.classList.toggle('dark-mode', dark);
    if (els.themeColor) els.themeColor.content = dark ? '#0e0d20' : '#24365f';
    if (window.bgUpdate) window.bgUpdate();
  }

  function setTheme(theme) {
    if (theme === 'dark') document.documentElement.dataset.theme = 'dark';
    else delete document.documentElement.dataset.theme;
    try { localStorage.setItem(STORAGE.theme, theme); } catch (e) {}
    syncThemeUI();
  }

  if (els.themeToggle) {
    els.themeToggle.addEventListener('click', () => {
      const next = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
      setTheme(next);
      showToast(next === 'dark' ? 'Tema gelap aktif' : 'Tema terang aktif');
    });
  }

  // ----- Start -----
  syncChipCounts();
  syncThemeUI();
  renderContinue();
  renderCatalog();
})();
