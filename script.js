/**
 * OTPokemon: Nova Jornada — script.js
 * Lógica: Roleta, Tier List, localStorage, drag-and-drop
 */

/* ══════════════════════════════════════════════════════
   DADOS
══════════════════════════════════════════════════════ */
const POKEMON_DATA = {
  fogo:   ['charmander','cyndaquil','torchic','chimchar','tepig'],
  agua:   ['squirtle','totodile','mudkip','piplup','oshawott'],
  planta: ['bulbasaur','chikorita','treecko','turtwig','snivy'],
};

// IDs do PokéAPI para sprite URL direta (evita fetch extra na roleta)
const POKEMON_IDS = {
  charmander:4, cyndaquil:155, torchic:255, chimchar:390, tepig:498,
  squirtle:7,   totodile:158, mudkip:258,  piplup:393,   oshawott:501,
  bulbasaur:1,  chikorita:152, treecko:252, turtwig:387,  snivy:495,
};

const ALL_POKEMON = [
  ...POKEMON_DATA.fogo, ...POKEMON_DATA.agua, ...POKEMON_DATA.planta,
];

const TIERS = ['S','A','B','C','D'];

const TYPE_LABELS = { fogo:'Fogo 🔥', agua:'Água 💧', planta:'Planta 🌿' };

/* ══════════════════════════════════════════════════════
   UTILITÁRIOS
══════════════════════════════════════════════════════ */
/** Sprite URL via PokéAPI raw sprites */
const spriteUrl = (name) =>
  `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/${POKEMON_IDS[name]}.png`;

/** Pega um elemento aleatório de um array */
const randomFrom = (arr) => arr[Math.floor(Math.random() * arr.length)];

/** Toast notifications */
function showToast(msg, type = 'info', duration = 3000) {
  const c = document.getElementById('toastContainer');
  const t = document.createElement('div');
  t.className = `toast ${type}`;
  t.textContent = msg;
  c.appendChild(t);
  setTimeout(() => {
    t.style.animation = 'toastOut 0.3s ease forwards';
    setTimeout(() => t.remove(), 300);
  }, duration);
}

/* ══════════════════════════════════════════════════════
   ESTRELAS DO HERO
══════════════════════════════════════════════════════ */
function createStars() {
  const container = document.getElementById('stars');
  for (let i = 0; i < 80; i++) {
    const s = document.createElement('div');
    s.className = 'star';
    s.style.left = `${Math.random() * 100}%`;
    s.style.top  = `${Math.random() * 100}%`;
    s.style.setProperty('--dur', `${2 + Math.random() * 4}s`);
    s.style.setProperty('--del', `${Math.random() * 5}s`);
    container.appendChild(s);
  }
}

/* ══════════════════════════════════════════════════════
   ROLETA — 3 passos:
   1) Usuário seleciona exatamente 1 de cada tipo
   2) Os 3 candidatos aparecem + botão Sortear
   3) 1 é sorteado aleatoriamente como inicial
══════════════════════════════════════════════════════ */
let isSpinning = false;

// Guarda qual está selecionado por tipo (máx. 1)
const selection = { fogo: null, agua: null, planta: null };

function initRoleta() {
  buildSelectionPools();
  loadSelectionState();

  document.getElementById('btnSpin').addEventListener('click', startSpin);
  document.getElementById('btnReroll').addEventListener('click', reroll);

  // Carrega inicial já escolhido (se houver)
  const saved = localStorage.getItem('ot_chosen');
  if (saved) showChosenPokemon(JSON.parse(saved).name);
}

/** Monta os cards clicáveis para cada tipo */
function buildSelectionPools() {
  const poolMap = { fogo: 'poolFogo', agua: 'poolAgua', planta: 'poolPlanta' };
  const cssType = { fogo: 'fire', agua: 'water', planta: 'grass' };

  Object.entries(POKEMON_DATA).forEach(([type, list]) => {
    const pool = document.getElementById(poolMap[type]);
    pool.innerHTML = '';
    list.forEach(name => {
      const card = document.createElement('div');
      card.className = `sel-card ${cssType[type]}`;
      card.dataset.pokemon = name;
      card.dataset.type    = type;
      card.innerHTML = `
        <div class="sel-check"><i class="fas fa-check"></i></div>
        <img src="${spriteUrl(name)}" alt="${name}" loading="lazy" />
        <span>${name}</span>`;

      card.addEventListener('click', () => toggleSelection(card, type, name));
      pool.appendChild(card);
    });
  });
}

/** Clique em um card: seleciona ele (e deseleciona o anterior do mesmo tipo) */
function toggleSelection(card, type, name) {
  // Se já estava selecionado, deseleciona
  if (selection[type] === name) {
    selection[type] = null;
    card.classList.remove('selected');
  } else {
    // Deseleciona o anterior do mesmo tipo
    if (selection[type]) {
      const prev = document.querySelector(`.sel-card[data-type="${type}"][data-pokemon="${selection[type]}"]`);
      if (prev) prev.classList.remove('selected');
    }
    selection[type] = name;
    card.classList.add('selected');
  }

  saveSelectionState();
  checkReadyToSpin();
}

/** Mostra/oculta a área de candidatos conforme seleção completa */
function checkReadyToSpin() {
  const candidatesArea = document.getElementById('candidatesArea');
  const allSelected = selection.fogo && selection.agua && selection.planta;

  if (allSelected) {
    renderCandidates();
    candidatesArea.classList.remove('hidden');
    // Scroll suave até os candidatos
    setTimeout(() => candidatesArea.scrollIntoView({ behavior: 'smooth', block: 'nearest' }), 100);
  } else {
    candidatesArea.classList.add('hidden');
  }
}

/** Renderiza os 3 cards de candidatos (só visual, sem clique) */
function renderCandidates() {
  const row = document.getElementById('candidatesRow');
  row.innerHTML = '';

  const entries = [
    { name: selection.fogo,   css: 'fire',  label: '🔥 Fogo' },
    { name: selection.agua,   css: 'water', label: '💧 Água' },
    { name: selection.planta, css: 'grass', label: '🌿 Planta' },
  ];

  entries.forEach(({ name, css, label }) => {
    const card = document.createElement('div');
    card.className = `candidate-card ${css}`;
    card.dataset.pokemon = name;
    card.innerHTML = `
      <img src="${spriteUrl(name)}" alt="${name}" />
      <p class="cc-name">${name}</p>
      <span class="cc-type">${label}</span>`;
    row.appendChild(card);
  });
}

/** Sorteia 1 dos 3 candidatos com animação de suspense */
async function startSpin() {
  if (isSpinning) return;
  isSpinning = true;

  const btn = document.getElementById('btnSpin');
  btn.disabled = true;

  document.getElementById('chosenDisplay').classList.add('hidden');

  const candidates = [selection.fogo, selection.agua, selection.planta];
  const cards = [...document.querySelectorAll('.candidate-card')];

  // Animação: piscar os 3 em sequência (como uma roleta passando)
  await spinAnimation(cards, 1800);

  // Sorteia o vencedor
  const winner = randomFrom(candidates);

  // Destaca vencedor, esmaece os outros
  cards.forEach(card => {
    if (card.dataset.pokemon === winner) {
      card.classList.add('winner');
    } else {
      card.classList.add('loser');
    }
  });

  await delay(900);

  // Salva e exibe
  localStorage.setItem('ot_chosen', JSON.stringify({ name: winner }));
  showChosenPokemon(winner);
  showToast(`🎉 ${winner} foi sorteado como seu inicial!`, 'success');

  btn.disabled = false;
  isSpinning = false;
}

/** Animação de roleta passando pelos 3 cards em loop */
function spinAnimation(cards, duration) {
  return new Promise(resolve => {
    let idx = 0;
    const interval = setInterval(() => {
      cards.forEach(c => c.classList.remove('winner'));
      cards[idx % cards.length].classList.add('winner');
      idx++;
    }, 120);

    // Vai desacelerando nos últimos 600ms
    setTimeout(() => {
      clearInterval(interval);
      cards.forEach(c => c.classList.remove('winner'));
      resolve();
    }, duration);
  });
}

function showChosenPokemon(name) {
  const display = document.getElementById('chosenDisplay');
  document.getElementById('chosenImg').src = spriteUrl(name);
  document.getElementById('chosenImg').alt = name;
  document.getElementById('chosenName').textContent = name;
  display.classList.remove('hidden');
}

function reroll() {
  // Limpa seleção
  selection.fogo = selection.agua = selection.planta = null;
  document.querySelectorAll('.sel-card.selected').forEach(c => c.classList.remove('selected'));
  document.querySelectorAll('.candidate-card').forEach(c => c.classList.remove('winner','loser'));
  document.getElementById('candidatesArea').classList.add('hidden');
  document.getElementById('chosenDisplay').classList.add('hidden');
  localStorage.removeItem('ot_chosen');
  localStorage.removeItem('ot_selection');
  showToast('Seleção resetada! Escolha novamente.', 'info');
}

/** Persistência da seleção */
function saveSelectionState() {
  localStorage.setItem('ot_selection', JSON.stringify(selection));
}

function loadSelectionState() {
  const raw = localStorage.getItem('ot_selection');
  if (!raw) return;
  try {
    const saved = JSON.parse(raw);
    Object.entries(saved).forEach(([type, name]) => {
      if (!name) return;
      const card = document.querySelector(`.sel-card[data-type="${type}"][data-pokemon="${name}"]`);
      if (card) {
        selection[type] = name;
        card.classList.add('selected');
      }
    });
    checkReadyToSpin();
  } catch(e) { /* ignora */ }
}

const delay = (ms) => new Promise(r => setTimeout(r, ms));

/* ══════════════════════════════════════════════════════
   TIER LIST
══════════════════════════════════════════════════════ */
let draggedChip = null;
let dragSource  = null;

function initTierList() {
  buildTierRows();
  populateUnranked();
  loadTierState();

  document.getElementById('btnResetTier').addEventListener('click', resetTierList);
}

function buildTierRows() {
  const container = document.getElementById('tierContainer');
  container.innerHTML = '';

  TIERS.forEach(tier => {
    const row = document.createElement('div');
    row.className = 'tier-row';
    row.dataset.tier = tier;

    const label = document.createElement('div');
    label.className = `tier-label ${tier}`;
    label.textContent = tier;

    const slots = document.createElement('div');
    slots.className = 'tier-slots';
    slots.dataset.tier = tier;
    setupDropZone(slots);

    row.appendChild(label);
    row.appendChild(slots);
    container.appendChild(row);
  });
}

function populateUnranked() {
  const pool = document.getElementById('unrankedPool');
  pool.innerHTML = '';
  setupDropZone(pool);

  ALL_POKEMON.forEach(name => {
    pool.appendChild(createChip(name));
  });
}

function createChip(name) {
  const chip = document.createElement('div');
  chip.className = 'poke-chip';
  chip.draggable = true;
  chip.dataset.pokemon = name;

  chip.innerHTML = `
    <img src="${spriteUrl(name)}" alt="${name}" loading="lazy" />
    <span>${name}</span>`;

  // Desktop drag events
  chip.addEventListener('dragstart', onDragStart);
  chip.addEventListener('dragend', onDragEnd);

  // Touch events (mobile)
  chip.addEventListener('touchstart', onTouchStart, { passive: true });
  chip.addEventListener('touchmove', onTouchMove, { passive: false });
  chip.addEventListener('touchend', onTouchEnd);

  return chip;
}

/* ── Drag & Drop (desktop) ──────────────────────────── */
function onDragStart(e) {
  draggedChip = e.currentTarget;
  dragSource  = e.currentTarget.parentElement;
  e.currentTarget.classList.add('dragging');
  e.dataTransfer.effectAllowed = 'move';
}

function onDragEnd(e) {
  e.currentTarget.classList.remove('dragging');
  draggedChip = null;
  dragSource  = null;
  // Remove todos os highlights
  document.querySelectorAll('.drag-over-inner').forEach(el => el.classList.remove('drag-over-inner'));
}

function setupDropZone(el) {
  el.addEventListener('dragover', (e) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    el.classList.add('drag-over-inner');
  });
  el.addEventListener('dragleave', () => {
    el.classList.remove('drag-over-inner');
  });
  el.addEventListener('drop', (e) => {
    e.preventDefault();
    el.classList.remove('drag-over-inner');
    if (draggedChip && draggedChip.parentElement !== el) {
      el.appendChild(draggedChip);
      saveTierState();
    }
  });
}

/* ── Touch Drag (mobile) ────────────────────────────── */
let touchClone   = null;
let touchOffsetX = 0;
let touchOffsetY = 0;

function onTouchStart(e) {
  const chip = e.currentTarget;
  draggedChip = chip;
  dragSource  = chip.parentElement;

  const rect = chip.getBoundingClientRect();
  touchOffsetX = e.touches[0].clientX - rect.left;
  touchOffsetY = e.touches[0].clientY - rect.top;

  // Cria clone visual
  touchClone = chip.cloneNode(true);
  touchClone.style.cssText = `
    position:fixed; z-index:9999; pointer-events:none; opacity:0.85;
    width:${rect.width}px; left:${rect.left}px; top:${rect.top}px;
    transition:none; transform:scale(1.1);`;
  document.body.appendChild(touchClone);
  chip.classList.add('dragging');
}

function onTouchMove(e) {
  e.preventDefault();
  if (!touchClone) return;
  const t = e.touches[0];
  touchClone.style.left = `${t.clientX - touchOffsetX}px`;
  touchClone.style.top  = `${t.clientY - touchOffsetY}px`;
}

function onTouchEnd(e) {
  if (!touchClone) return;
  touchClone.remove();
  touchClone = null;
  draggedChip.classList.remove('dragging');

  const t = e.changedTouches[0];
  const el = document.elementFromPoint(t.clientX, t.clientY);
  if (!el) return;

  const dropZone = el.closest('[data-tier]');
  if (dropZone && dropZone !== dragSource) {
    dropZone.appendChild(draggedChip);
    saveTierState();
    showToast(`${draggedChip.dataset.pokemon} movido!`, 'info', 1500);
  }

  draggedChip = null;
  dragSource  = null;
}

/* ── Persistência ───────────────────────────────────── */
function saveTierState() {
  const state = {};

  TIERS.forEach(tier => {
    const slots = document.querySelector(`.tier-slots[data-tier="${tier}"]`);
    state[tier] = [...slots.querySelectorAll('.poke-chip')].map(c => c.dataset.pokemon);
  });

  state.unranked = [...document.getElementById('unrankedPool').querySelectorAll('.poke-chip')]
    .map(c => c.dataset.pokemon);

  localStorage.setItem('ot_tierlist', JSON.stringify(state));
}

function loadTierState() {
  const raw = localStorage.getItem('ot_tierlist');
  if (!raw) return;

  try {
    const state = JSON.parse(raw);

    TIERS.forEach(tier => {
      if (!state[tier]) return;
      const slots = document.querySelector(`.tier-slots[data-tier="${tier}"]`);
      state[tier].forEach(name => {
        const existing = document.querySelector(`.poke-chip[data-pokemon="${name}"]`);
        if (existing) slots.appendChild(existing);
      });
    });
  } catch(e) {
    console.warn('Erro ao carregar tier list:', e);
  }
}

function resetTierList() {
  localStorage.removeItem('ot_tierlist');
  buildTierRows();
  populateUnranked();
  showToast('Tier List resetada!', 'info');
}

/* ══════════════════════════════════════════════════════
   RESET GERAL (JORNADA)
══════════════════════════════════════════════════════ */
function initResetAll() {
  document.getElementById('btnResetAll').addEventListener('click', () => {
    if (!confirm('Resetar toda a jornada? (Seleção + Sorteio + Tier List)')) return;
    reroll();
    resetTierList();
    showToast('Jornada resetada do zero! 🔄', 'success');
  });
}

/* ══════════════════════════════════════════════════════
   SCROLL REVEAL (Intersection Observer)
══════════════════════════════════════════════════════ */
function initScrollReveal() {
  const cards = document.querySelectorAll('.rule-card, .slot-reel, .tier-row');
  const obs = new IntersectionObserver((entries) => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        entry.target.style.animation = 'fadeInUp 0.5s ease both';
        obs.unobserve(entry.target);
      }
    });
  }, { threshold: 0.1 });

  cards.forEach((el, i) => {
    el.style.opacity = '0';
    el.style.animationDelay = `${i * 0.08}s`;
    obs.observe(el);
  });
}

/* ══════════════════════════════════════════════════════
   INIT
══════════════════════════════════════════════════════ */
document.addEventListener('DOMContentLoaded', () => {
  createStars();
  initRoleta();
  initTierList();
  initResetAll();

  // Pequeno delay para o scroll reveal não disparar antes de tudo carregar
  setTimeout(initScrollReveal, 100);

  console.log('%c OTPokemon: Nova Jornada! ', 'background:#7b2ff7;color:#fff;font-size:14px;padding:6px 12px;border-radius:6px;');
});
