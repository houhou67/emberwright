// Board shape, palette and the two rosters: everything a balance tweak touches lives here.

export const TILE = 96;
export const COLS = 9;
export const ROWS = 7;

// '.' is walkable ground, '#' is collapsed rubble that blocks movement and sight.
export const MAP = [
  '.........',
  '..#...#..',
  '.........',
  '....#....',
  '.........',
  '..#...#..',
  '.........',
];

export const PALETTE = {
  groundA: '#2b211c',
  groundB: '#352823',
  rubble: '#150f0d',
  rubbleRim: '#4c382c',
  gridLine: 'rgba(255, 226, 190, 0.07)',
  moveTile: 'rgba(122, 214, 255, 0.22)',
  moveRim: 'rgba(122, 214, 255, 0.60)',
  attackRim: 'rgba(255, 110, 96, 0.90)',
  pathDot: 'rgba(255, 236, 205, 0.75)',
  ink: '#f3ece2',
  dim: 'rgba(243, 236, 226, 0.55)',
  shadow: 'rgba(0, 0, 0, 0.45)',
  selectRing: 'rgba(255, 240, 214, 0.9)',
};

// initiative decides the turn order the queue shows; a higher number acts earlier.
export const BLUEPRINTS = {
  warden: {
    name: 'Cinder Warden', side: 'player', glyph: 'W', color: '#ffb066',
    hp: 11, move: 3, range: 1, damage: 3, initiative: 12, blurb: 'Holds the line.',
  },
  slinger: {
    name: 'Ember Slinger', side: 'player', glyph: 'S', color: '#7fd6ff',
    hp: 7, move: 2, range: 3, damage: 2, initiative: 16, blurb: 'Reaches over the rubble.',
  },
  kindler: {
    name: 'Ash Kindler', side: 'player', glyph: 'K', color: '#c4a3ff',
    hp: 8, move: 2, range: 2, damage: 2, initiative: 11, mend: 2, blurb: 'Mends a nearby ally.',
  },
  husk: {
    name: 'Rust Husk', side: 'enemy', glyph: 'H', color: '#e0645a',
    hp: 6, move: 2, range: 1, damage: 2, initiative: 8, blurb: 'Shuffles forward.',
  },
  spitter: {
    name: 'Spore Spitter', side: 'enemy', glyph: 'T', color: '#d98b3a',
    hp: 5, move: 2, range: 2, damage: 2, initiative: 10, blurb: 'Spits from two tiles out.',
  },
  foreman: {
    name: 'Foreman of Rust', side: 'enemy', glyph: 'F', color: '#c04a78',
    hp: 12, move: 1, range: 1, damage: 4, initiative: 6, blurb: 'Slow, and it hurts.',
  },
};

// The opening deployment: three of yours on the left, six of the rust on the right.
export const DEPLOYMENT = [
  { type: 'warden', x: 1, y: 3 },
  { type: 'slinger', x: 0, y: 1 },
  { type: 'kindler', x: 0, y: 5 },
  { type: 'spitter', x: 8, y: 1 },
  { type: 'spitter', x: 8, y: 5 },
  { type: 'husk', x: 7, y: 2 },
  { type: 'husk', x: 7, y: 4 },
  { type: 'husk', x: 6, y: 3 },
  { type: 'foreman', x: 8, y: 3 },
];

export const ENEMY_TURN_DELAY_MS = 620;
export const HIT_FLASH_MS = 260;
