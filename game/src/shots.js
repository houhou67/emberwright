// Screenshot presets: ?shot=start|play|end&seed=N puts the game in a fixed, repeatable state so the
// three pictures are taken from a page that renders exactly the same way every time.

import { DEPLOYMENT, TILE } from './config.js';

const find = (game, type, index = 0) => game.units.filter((u) => u.type === type)[index] ?? null;

function stand(unit, x, y) {
  if (!unit) return;
  unit.x = x;
  unit.y = y;
}

function kill(unit) {
  if (!unit) return;
  unit.alive = false;
  unit.hp = 0;
}

export function applyShot(game, shot) {
  if (!shot) return { selectedId: null, showReach: false, frozen: false };

  if (shot === 'start') {
    game.rebuildOrder();
    game.turnIndex = Math.max(0, game.order.findIndex((u) => u.type === 'slinger'));
    const active = game.activeUnit;
    // the cover shows the opening board with the active unit's reach lit, so the grid and the ranges read at once
    return { selectedId: active?.id ?? null, showReach: true, frozen: true };
  }

  if (shot === 'play') {
    const warden = find(game, 'warden');
    const slinger = find(game, 'slinger');
    const kindler = find(game, 'kindler');
    stand(warden, 5, 2);
    stand(slinger, 3, 1);
    stand(kindler, 3, 4);
    if (warden) warden.hp = 8;
    if (slinger) slinger.hp = 5;
    if (kindler) kindler.hp = 6;
    stand(find(game, 'spitter', 0), 8, 1);
    stand(find(game, 'spitter', 1), 8, 5);
    stand(find(game, 'husk', 0), 5, 3);
    stand(find(game, 'husk', 1), 7, 2);
    stand(find(game, 'foreman'), 8, 3);
    kill(find(game, 'husk', 2));
    if (warden) warden.hp = 8;
    const hurt = find(game, 'husk', 0);
    if (hurt) hurt.hp = 4;
    game.round = 3;
    game.rebuildOrder();
    game.turnIndex = Math.max(0, game.order.findIndex((u) => u.id === warden?.id));
    game.lastWord = 'The line has the rust pinned against the rubble.';
    return {
      selectedId: warden?.id ?? null,
      showReach: true,
      frozen: true,
      // the wound the warden just dealt, caught mid-drift so the still picture reads as a fight
      floaters: [{ x: TILE * 5.5 + 36, y: TILE * 3.5 - 58, text: '-3', color: '#ffd9a8', life: 520, ttl: 900 }],
    };
  }

  if (shot === 'end') {
    stand(find(game, 'warden'), 6, 3);
    stand(find(game, 'slinger'), 5, 2);
    stand(find(game, 'kindler'), 5, 4);
    for (const unit of game.units) {
      if (!unit.isPlayer) kill(unit);
    }
    if (find(game, 'warden')) find(game, 'warden').hp = 5;
    if (find(game, 'slinger')) find(game, 'slinger').hp = 4;
    if (find(game, 'kindler')) find(game, 'kindler').hp = 3;
    game.round = 5;
    game.rebuildOrder();
    game.outcome = { result: 'win', round: 5 };
    game.lastWord = 'The last of the rust falls still.';
    return { selectedId: find(game, 'warden')?.id ?? null, showReach: false, frozen: true };
  }

  return { selectedId: null, showReach: false, frozen: false };
}

export const SHOT_NAMES = ['start', 'play', 'end'];

export function shotSeedOf(search) {
  const params = new URLSearchParams(search);
  return Number(params.get('seed')) || DEPLOYMENT.length;
}
