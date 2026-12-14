// Boot, input and the turn loop: the only file that knows about the DOM.

import { TILE, COLS, ROWS, ENEMY_TURN_DELAY_MS } from './config.js';
import { Game } from './world.js';
import { draw, spawnBurst, stepParticles, pushFloater, stepFloaters } from './render.js';
import { mulberry32, seedFromQuery } from './random.js';
import { applyShot } from './shots.js';
import { sfx } from './audio.js';

const canvas = document.getElementById('board');
const ctx = canvas.getContext('2d');
const el = {
  round: document.getElementById('round'),
  queue: document.getElementById('queue'),
  name: document.getElementById('card-name'),
  side: document.getElementById('card-side'),
  hp: document.getElementById('st-hp'),
  move: document.getElementById('st-move'),
  range: document.getElementById('st-range'),
  damage: document.getElementById('st-damage'),
  alive: document.getElementById('st-alive'),
  foes: document.getElementById('st-foes'),
  banner: document.getElementById('banner'),
  endTurn: document.getElementById('end-turn'),
  turn: document.getElementById('turn-banner'),
  trait: document.getElementById('card-trait'),
};

const seed = seedFromQuery(location.search, 7);
const rng = mulberry32(seed);
const shot = new URLSearchParams(location.search).get('shot');

let game;
let selectedId = null;
let showReach = false;
let hover = null;
let particles = [];
let floaters = [];
let frozen = false;
let turn = { moved: false, acted: false };
let pending = null;
let startedAt = 0;
let shake = 0;

function selected() {
  return game.units.find((u) => u.id === selectedId && u.alive) ?? null;
}

function syncHud() {
  const state = game.state();
  el.round.textContent = `Round ${state.round}`;
  const acting = game.activeUnit;
  if (el.turn) {
    if (game.finished) {
      el.turn.textContent = game.outcome.result === 'win' ? 'The field is yours' : 'The line is broken';
      el.turn.className = game.outcome.result === 'win' ? '' : 'rust';
    } else if (acting) {
      el.turn.textContent = `${acting.isPlayer ? 'Your turn' : 'Rust turn'} — ${acting.name}`;
      el.turn.className = acting.isPlayer ? '' : 'rust';
    }
  }
  el.queue.replaceChildren(
    ...state.order.map((entry) => {
      const li = document.createElement('li');
      li.textContent = entry.glyph;
      li.style.background = entry.color;
      if (entry.id === state.activeId) li.className = 'now';
      if (!entry.alive) li.className = 'dead';
      return li;
    }),
  );
  const unit = selected() ?? game.activeUnit;
  if (unit) {
    el.name.textContent = unit.name;
    el.side.textContent = unit.isPlayer ? 'Your line' : 'The rust';
    el.hp.textContent = `${unit.hp} / ${unit.maxHp}`;
    el.move.textContent = String(unit.move);
    el.range.textContent = String(unit.range);
    el.damage.textContent = unit.mend ? `${unit.damage} (mends ${unit.mend})` : String(unit.damage);
    if (el.trait) el.trait.textContent = unit.blurb ?? '';
  }
  el.alive.textContent = `${state.line} / ${game.units.filter((u) => u.isPlayer).length}`;
  el.foes.textContent = `${state.foes} / ${game.units.filter((u) => !u.isPlayer).length}`;
  if (game.outcome) {
    el.banner.hidden = false;
    el.banner.className = game.outcome.result;
    el.banner.innerHTML =
      game.outcome.result === 'win'
        ? `<strong>The field is yours</strong> — the last of the rust falls in round ${game.outcome.round}. <kbd>R</kbd> marches again.`
        : `<strong>The line breaks</strong> — the rust holds the field in round ${game.outcome.round}. <kbd>R</kbd> to try again.`;
  } else {
    el.banner.hidden = true;
  }
}

function highlights() {
  const unit = game.activeUnit;
  if (!unit || game.finished) return { reach: null, targets: null };
  const mine = selected();
  const activeAndMine = mine && mine.id === unit.id;
  return {
    reach: showReach && !turn.moved && activeAndMine ? game.reachable(unit) : null,
    targets: showReach && activeAndMine && !turn.acted ? game.inReach(unit) : null,
  };
}

function drawFrame(now) {
  const time = frozen ? 0 : now - startedAt;
  const { reach, targets } = highlights();
  const jitter = frozen || shake < 0.25 ? null : { x: (rng() - 0.5) * shake, y: (rng() - 0.5) * shake };
  draw(ctx, game, { time, hover, reach, targets, particles, floaters, selected: selected(), shake: jitter });
}

function loop(now) {
  if (frozen) return;
  const dt = Math.min(48, now - (loop.last ?? now));
  loop.last = now;
  stepParticles(particles, dt);
  stepFloaters(floaters, dt);
  shake *= 0.86;
  drawFrame(now);
  requestAnimationFrame(loop);
}

function enemiesAct() {
  const unit = game.activeUnit;
  if (!unit || unit.isPlayer || game.finished) return;
  const plan = game.planEnemy(unit);
  if (plan.move && (plan.move.x !== unit.x || plan.move.y !== unit.y)) {
    game.moveUnit(unit, plan.move.x, plan.move.y);
    sfx.step();
  }
  const target = plan.target ?? null;
  if (target) {
    const hit = game.strike(unit, target, performance.now() - startedAt);
    if (hit) {
      sfx.hit();
      spawnBurst(particles, target.x * TILE + TILE / 2, target.y * TILE + TILE / 2, target.color, rng, 10);
      shake = 6;
      pushFloater(floaters, target.x * TILE + TILE / 2, target.y * TILE + TILE / 2 - 12, `-${hit.damage}`, '#ff9d90');
      if (hit.killed) sfx.fall();
    }
  }
  finishTurn();
}

function finishTurn() {
  turn = { moved: false, acted: false };
  showReach = false;
  game.endTurn();
  game.checkOutcome();
  if (game.outcome) {
    sfx[game.outcome.result === 'win' ? 'win' : 'lose']();
    syncHud();
    return;
  }
  selectedId = game.activeUnit?.isPlayer ? game.activeUnit.id : null;
  showReach = Boolean(game.activeUnit?.isPlayer);
  syncHud();
  scheduleEnemy();
}

function scheduleEnemy() {
  if (pending) clearTimeout(pending);
  pending = null;
  const unit = game.activeUnit;
  if (!unit || unit.isPlayer || game.finished || frozen) return;
  pending = setTimeout(() => {
    pending = null;
    enemiesAct();
  }, ENEMY_TURN_DELAY_MS);
}

function tileAt(event) {
  const box = canvas.getBoundingClientRect();
  const x = Math.floor(((event.clientX - box.left) / box.width) * COLS);
  const y = Math.floor(((event.clientY - box.top) / box.height) * ROWS);
  if (x < 0 || y < 0 || x >= COLS || y >= ROWS) return null;
  return { x, y };
}

function selectUnit(unit) {
  selectedId = unit.id;
  showReach = unit.id === game.activeUnit?.id && unit.isPlayer;
  syncHud();
}

function onCanvasClick(event) {
  if (frozen || game.finished || game.outcome) return;
  const spot = tileAt(event);
  if (!spot) return;
  const active = game.activeUnit;
  if (!active || !active.isPlayer) return;
  const occupant = game.unitAt(spot.x, spot.y);

  if (occupant && occupant.isPlayer) {
    const canMend =
      selectedId === active.id &&
      active.mend > 0 &&
      occupant.id !== active.id &&
      game.distance(active, occupant) <= active.range &&
      occupant.hp < occupant.maxHp &&
      !turn.acted;
    if (canMend) {
      const healed = game.mend(active, occupant);
      if (healed) {
        turn.acted = true;
        sfx.mend();
        shake = 2;
        pushFloater(floaters, occupant.x * TILE + TILE / 2, occupant.y * TILE + TILE / 2 - 12, `+${healed.healed}`, '#a8f0b6');
        syncHud();
        finishTurn();
      }
      return;
    }
    selectUnit(occupant);
    return;
  }

  if (occupant && !occupant.isPlayer) {
    const canStrike = selectedId === active.id && game.distance(active, occupant) <= active.range && !turn.acted;
    if (canStrike) {
      const hit = game.strike(active, occupant, performance.now() - startedAt);
      if (hit) {
        turn.acted = true;
        sfx.hit();
        spawnBurst(particles, occupant.x * TILE + TILE / 2, occupant.y * TILE + TILE / 2, occupant.color, rng, 14);
        shake = 8;
        pushFloater(floaters, occupant.x * TILE + TILE / 2, occupant.y * TILE + TILE / 2 - 12, `-${hit.damage}`, '#ffd9a8');
        if (hit.killed) sfx.fall();
        syncHud();
        finishTurn();
      }
    }
    return;
  }

  if (selectedId === active.id && !turn.moved) {
    const walk = game.reachable(active);
    if (walk.has(`${spot.x},${spot.y}`) && game.moveUnit(active, spot.x, spot.y)) {
      turn.moved = true;
      showReach = true;
      sfx.step();
      syncHud();
    }
  }
}

function onCanvasMove(event) {
  hover = tileAt(event);
}

function onKey(event) {
  if (frozen) return;
  if (event.code === 'Space') {
    event.preventDefault();
    if (!game.finished && game.activeUnit?.isPlayer) finishTurn();
    return;
  }
  if (event.key === 'r' || event.key === 'R') {
    restart();
    return;
  }
  const index = Number(event.key);
  if (index >= 1 && index <= 3) {
    const mine = game.playerUnits()[index - 1];
    if (mine) selectUnit(mine);
  }
}

function restart() {
  if (pending) clearTimeout(pending);
  pending = null;
  game = new Game();
  selectedId = null;
  showReach = false;
  hover = null;
  particles = [];
  floaters = [];
  turn = { moved: false, acted: false };
  startedAt = performance.now();
  syncHud();
  selectedId = game.activeUnit?.id ?? null;
  showReach = Boolean(game.activeUnit?.isPlayer);
  scheduleEnemy();
}

function boot() {
  game = new Game();
  const preset = applyShot(game, shot);
  selectedId = preset.selectedId;
  showReach = preset.showReach;
  frozen = preset.frozen;
  floaters = (preset.floaters ?? []).map((f) => ({ ...f }));
  startedAt = performance.now();
  if (!selectedId) selectedId = game.activeUnit?.id ?? null;
  syncHud();
  canvas.addEventListener('click', onCanvasClick);
  canvas.addEventListener('mousemove', onCanvasMove);
  window.addEventListener('keydown', onKey);
  el.endTurn?.addEventListener('click', () => {
    if (!game.finished && game.activeUnit?.isPlayer) finishTurn();
  });
  if (new URLSearchParams(location.search).get('debug') === '1') {
    // a read-only window into the state, for tests and for anyone curious in the console
    globalThis.__emberwright = {
      state: () => game.state(),
      units: () => game.units.map((u) => ({ id: u.id, type: u.type, x: u.x, y: u.y, hp: u.hp, alive: u.alive })),
      outcome: () => game.outcome,
    };
  }
  if (frozen) {
    drawFrame(0);
    return;
  }
  requestAnimationFrame(loop);
  scheduleEnemy();
}

boot();
