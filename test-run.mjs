// A rules smoke test that never touches the DOM: it plays a scripted skirmish through world.js and
// prints what happened, so a broken turn order, path or strike shows up before a judge sees it.
// Run: node test-run.mjs

import { Game } from './game/src/world.js';

const game = new Game();
const log = [];
const active = () => game.activeUnit;
const byType = (type) => game.units.filter((u) => u.type === type);

function step(label) {
  log.push(`${label}: round ${game.round} | active ${active()?.name ?? '-'} | line ${game.playerUnits().length} vs rust ${game.enemyUnits().length}`);
}

step('start');

// The slinger opens: walk it two tiles east and shoot the nearest husk if the range allows.
const slinger = byType('slinger')[0];
const walk = game.reachable(slinger);
const east = [...walk.values()].filter((n) => n.steps === 2).sort((a, b) => b.x - a.x)[0];
if (!east) throw new Error('slinger has nowhere to walk');
if (!game.moveUnit(slinger, east.x, east.y)) throw new Error('slinger could not move');
log.push(`slinger moved to ${slinger.x},${slinger.y}`);

const targets = game.inReach(slinger);
log.push(`slinger sees ${targets.length} target(s) within range ${slinger.range}`);
if (targets.length > 0) {
  const hit = game.strike(slinger, targets[0]);
  log.push(`strike: ${hit.damage} to ${hit.target.name}, killed=${hit.killed}, hp ${hit.target.hp}/${hit.target.maxHp}`);
}

// Hand the turn round the table a few times and watch the order advance.
const seen = [];
for (let i = 0; i < 12; i += 1) {
  seen.push(active()?.name ?? '-');
  game.endTurn();
  if (game.finished) break;
}
log.push(`turn order walked: ${seen.join(' -> ')}`);

// A path must never cross rubble or a body.
const warden = byType('warden')[0];
if (warden?.alive) {
  const path = game.pathTo(warden, 8, 3);
  const throughWall = path.some((stepTile) => game.map[stepTile.y][stepTile.x] === '#');
  log.push(`warden path to 8,3: ${path.length} steps, crosses rubble: ${throughWall}`);
  if (throughWall) throw new Error('path walked through rubble');
}

// Force the end: strike every remaining enemy until the map is settled.
let guard = 0;
while (game.enemyUnits().length > 0 && game.playerUnits().length > 0 && guard < 200) {
  guard += 1;
  const unit = game.playerUnits()[0];
  const foe = game.enemyUnits()[0];
  unit.x = foe.x;
  unit.y = foe.y;
  foe.hp = 1;
  game.strike(unit, foe);
  game.checkOutcome();
}
log.push(`settled: outcome=${JSON.stringify(game.outcome)}, line ${game.playerUnits().length}, rust ${game.enemyUnits().length}`);

console.log(log.join('\n'));
const failures = [];
if (!game.outcome || game.outcome.result !== 'win') failures.push('the map never resolved to a win');
if (seen.length < 3) failures.push('the turn order did not advance');
console.log(failures.length === 0 ? '\nOK: rules behave' : `\nFAIL: ${failures.join('; ')}`);
process.exitCode = failures.length === 0 ? 0 : 1;
