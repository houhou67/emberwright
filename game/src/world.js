// The rules: a grid, units with a move and a range, a turn order, and a map that ends when one side is gone.

import { MAP, COLS, ROWS, BLUEPRINTS, DEPLOYMENT } from './config.js';

const asKey = (x, y) => `${x},${y}`;
const NEIGHBOURS = [
  [1, 0], [-1, 0], [0, 1], [0, -1],
];

export class Unit {
  constructor(id, type, x, y) {
    const bp = BLUEPRINTS[type];
    this.id = id;
    this.type = type;
    this.x = x;
    this.y = y;
    this.maxHp = bp.hp;
    this.hp = bp.hp;
    this.move = bp.move;
    this.range = bp.range;
    this.damage = bp.damage;
    this.initiative = bp.initiative;
    this.side = bp.side;
    this.name = bp.name;
    this.glyph = bp.glyph;
    this.color = bp.color;
    this.blurb = bp.blurb;
    this.mend = bp.mend ?? 0;
    this.alive = true;
    this.flashUntil = 0;
  }

  get isPlayer() {
    return this.side === 'player';
  }

  wound(amount) {
    this.hp = Math.max(0, this.hp - amount);
    if (this.hp === 0) this.alive = false;
    return this.hp;
  }

  heal(amount) {
    this.hp = Math.min(this.maxHp, this.hp + amount);
  }
}

export class Game {
  constructor({ map = MAP, deployment = DEPLOYMENT } = {}) {
    this.map = map;
    this.width = COLS;
    this.height = ROWS;
    this.round = 1;
    this.turnIndex = 0;
    this.units = deployment.map((spot, index) => new Unit(`${spot.type}-${index}`, spot.type, spot.x, spot.y));
    this.order = [];
    this.outcome = null;
    this.selectedId = null;
    this.lastWord = 'The line holds its ground.';
    this.rebuildOrder();
  }

  rebuildOrder() {
    const alive = this.units.filter((u) => u.alive);
    const current = this.activeUnit;
    this.order = alive.slice().sort((a, b) => {
      if (b.initiative !== a.initiative) return b.initiative - a.initiative;
      return a.id < b.id ? -1 : 1;
    });
    const keep = current ? this.order.findIndex((u) => u.id === current.id) : -1;
    this.turnIndex = keep >= 0 ? keep : Math.min(this.turnIndex, Math.max(0, this.order.length - 1));
  }

  get activeUnit() {
    return this.order[this.turnIndex] ?? null;
  }

  get finished() {
    return this.outcome !== null;
  }

  blocked(x, y) {
    if (x < 0 || y < 0 || x >= this.width || y >= this.height) return true;
    return this.map[y][x] === '#';
  }

  unitAt(x, y) {
    return this.units.find((u) => u.alive && u.x === x && u.y === y) ?? null;
  }

  playerUnits() {
    return this.units.filter((u) => u.alive && u.isPlayer);
  }

  enemyUnits() {
    return this.units.filter((u) => u.alive && !u.isPlayer);
  }

  // Breadth-first walk over walkable tiles, one tile per step, nothing stepping through a body.
  reachable(unit) {
    const seen = new Map();
    const queue = [{ x: unit.x, y: unit.y, steps: 0, from: null }];
    seen.set(asKey(unit.x, unit.y), { x: unit.x, y: unit.y, steps: 0, from: null });
    while (queue.length > 0) {
      const node = queue.shift();
      if (node.steps >= unit.move) continue;
      for (const [dx, dy] of NEIGHBOURS) {
        const x = node.x + dx;
        const y = node.y + dy;
        const id = asKey(x, y);
        if (seen.has(id)) continue;
        if (this.blocked(x, y)) continue;
        if (this.unitAt(x, y)) continue;
        seen.set(id, { x, y, steps: node.steps + 1, from: node });
        queue.push({ x, y, steps: node.steps + 1, from: node });
      }
    }
    return seen;
  }

  pathTo(unit, x, y) {
    const walk = this.reachable(unit);
    const goal = walk.get(asKey(x, y));
    if (!goal) return [];
    const steps = [];
    for (let node = goal; node && node.from; node = node.from) steps.unshift({ x: node.x, y: node.y });
    return steps;
  }

  distance(a, b) {
    return Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
  }

  inReach(unit) {
    return this.units.filter(
      (other) => other.alive && other.side !== unit.side && this.distance(unit, other) <= unit.range,
    );
  }

  alliesInReach(unit) {
    return this.units.filter(
      (other) => other.alive && other.side === unit.side && other.id !== unit.id && this.distance(unit, other) <= unit.range,
    );
  }

  moveUnit(unit, x, y) {
    const steps = this.pathTo(unit, x, y);
    if (steps.length === 0) return false;
    const last = steps[steps.length - 1];
    unit.x = last.x;
    unit.y = last.y;
    return true;
  }

  strike(attacker, target, now = 0) {
    if (!attacker.alive || !target.alive) return null;
    if (this.distance(attacker, target) > attacker.range) return null;
    if (attacker.side === target.side) return null;
    const damage = attacker.damage;
    target.wound(damage);
    target.flashUntil = now + 260;
    this.lastWord = `${attacker.name} hits ${target.name} for ${damage}.`;
    return { damage, killed: !target.alive, target, attacker };
  }

  mend(healer, ally) {
    if (!ally.alive || ally.side !== healer.side) return null;
    if (this.distance(healer, ally) > healer.range) return null;
    const before = ally.hp;
    ally.heal(healer.mend);
    this.lastWord = `${healer.name} mends ${ally.name} for ${ally.hp - before}.`;
    return { healed: ally.hp - before, target: ally };
  }

  endTurn() {
    if (this.finished) return;
    this.turnIndex += 1;
    if (this.turnIndex >= this.order.length) {
      this.turnIndex = 0;
      this.round += 1;
    }
    this.skipFallen();
    this.checkOutcome();
  }

  skipFallen() {
    let guard = 0;
    while (this.activeUnit && !this.activeUnit.alive && guard < 32) {
      this.turnIndex += 1;
      if (this.turnIndex >= this.order.length) {
        this.turnIndex = 0;
        this.round += 1;
      }
      guard += 1;
    }
  }

  checkOutcome() {
    if (this.finished) return this.outcome;
    const foes = this.enemyUnits().length;
    const line = this.playerUnits().length;
    if (foes === 0) this.outcome = { result: 'win', round: this.round };
    else if (line === 0) this.outcome = { result: 'lose', round: this.round };
    return this.outcome;
  }

  // What the rust does on its turn: close on the nearest of yours, then strike if it can.
  planEnemy(unit) {
    const foes = this.playerUnits();
    if (foes.length === 0) return { move: null, target: null };
    const nearest = foes.reduce((best, foe) => (this.distance(unit, foe) < this.distance(unit, best) ? foe : best), foes[0]);
    const walk = this.reachable(unit);
    let bestTile = { x: unit.x, y: unit.y };
    let bestScore = Number.POSITIVE_INFINITY;
    for (const node of walk.values()) {
      const spot = { x: node.x, y: node.y };
      const gap = Math.abs(spot.x - nearest.x) + Math.abs(spot.y - nearest.y);
      const score = gap - (gap <= unit.range ? 0.5 : 0);
      if (score < bestScore) {
        bestScore = score;
        bestTile = spot;
      }
    }
    const from = bestTile;
    const target = this.units.find(
      (other) => other.alive && other.isPlayer && Math.abs(from.x - other.x) + Math.abs(from.y - other.y) <= unit.range,
    ) ?? null;
    return { move: bestTile, target };
  }

  state() {
    return {
      round: this.round,
      outcome: this.outcome,
      activeId: this.activeUnit?.id ?? null,
      order: this.order.map((u) => ({ id: u.id, glyph: u.glyph, color: u.color, alive: u.alive, isPlayer: u.isPlayer })),
      line: this.playerUnits().length,
      foes: this.enemyUnits().length,
    };
  }
}
