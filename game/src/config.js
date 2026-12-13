// Ashen Banner — static design data: terrain rules and every unit class.
// Combat, movement and the interface all read these tables, so a balance
// change is made in exactly one place.

export const BOARD_W = 12;
export const BOARD_H = 9;
export const TILE = 62;
export const BOARD_X = 24;
export const BOARD_Y = 92;

export const TERRAIN = {
  '.': { name: 'Meadow', cost: 1, defense: 0, evade: 0, passable: true, blurb: 'Open ground. No bonus.' },
  R: { name: 'Old Road', cost: 1, defense: 0, evade: 0, passable: true, blurb: 'Fast, exposed stone.' },
  F: { name: 'Pine Forest', cost: 2, defense: 2, evade: 18, passable: true, blurb: '+2 DEF, +18 evade. Slow.' },
  H: { name: 'High Hill', cost: 2, defense: 1, evade: 8, passable: true, blurb: '+1 DEF. Ranged +1 ATK and range.' },
  T: { name: 'Banner Fort', cost: 1, defense: 3, evade: 10, passable: true, blurb: '+3 DEF. Heals 4 HP each round.' },
  S: { name: 'Ash Sand', cost: 2, defense: 0, evade: 5, passable: true, blurb: 'Loose ash. Slow, slight evade.' },
  '=': { name: 'Bridge', cost: 1, defense: 0, evade: 0, passable: true, blurb: 'A narrow crossing. Hold it.' },
  W: { name: 'River', cost: 99, defense: 0, evade: 0, passable: false, blurb: 'Deep water. Impassable.' },
  M: { name: 'Crag', cost: 99, defense: 0, evade: 0, passable: false, blurb: 'Sheer rock. Impassable.' },
  L: { name: 'Ember Vent', cost: 1, defense: 0, evade: 0, passable: true, blurb: 'Burns for 3 HP each round.' },
};

// ability.kind: nova (area damage), volley (area arrows), heal, shield,
// charge (bonus damage + knockback flavour), poison, drain, slam, rally.
export const CLASSES = {
  knight: {
    title: 'Knight', glyph: 'K', weapon: 'sword', color: '#3f7fbf', trim: '#d9e8f5',
    hp: 34, atk: 11, def: 6, move: 4, minRange: 1, maxRange: 1, speed: 6, hit: 92, crit: 8,
    ability: { name: 'Shield Wall', kind: 'shield', range: 0, cooldown: 3, power: 5, blurb: '+5 DEF to self and adjacent allies for 1 round.' },
    role: 'Front-line wall. Holds bridges and forts.',
  },
  lancer: {
    title: 'Lancer', glyph: 'L', weapon: 'spear', color: '#2e9e8f', trim: '#d8f3ec',
    hp: 29, atk: 12, def: 4, move: 6, minRange: 1, maxRange: 1, speed: 9, hit: 90, crit: 12,
    ability: { name: 'Banner Charge', kind: 'charge', range: 1, cooldown: 3, power: 6, blurb: 'Strike for +6 damage. Best after a long move.' },
    role: 'Fast flanker. Punishes exposed casters.',
  },
  archer: {
    title: 'Archer', glyph: 'A', weapon: 'bow', color: '#58a34c', trim: '#e6f4d8',
    hp: 24, atk: 11, def: 3, move: 5, minRange: 2, maxRange: 3, speed: 8, hit: 94, crit: 15,
    ability: { name: 'Arrow Volley', kind: 'volley', range: 3, cooldown: 3, power: 7, blurb: 'Rain arrows on a tile and its neighbours.' },
    role: 'Long reach. Deadly from hills and forests.',
  },
  mage: {
    title: 'Ember Mage', glyph: 'M', weapon: 'staff', color: '#8b5cc7', trim: '#efe3ff',
    hp: 22, atk: 14, def: 2, move: 4, minRange: 1, maxRange: 2, speed: 7, hit: 88, crit: 10,
    ability: { name: 'Ember Nova', kind: 'nova', range: 2, cooldown: 3, power: 9, blurb: 'Fire bursts over a tile and its neighbours.' },
    role: 'Area damage. Fragile — screen her well.',
  },
  cleric: {
    title: 'Cleric', glyph: 'C', weapon: 'mace', color: '#d8a93b', trim: '#fff3cf',
    hp: 26, atk: 9, def: 4, move: 5, minRange: 1, maxRange: 2, speed: 7, hit: 90, crit: 5,
    ability: { name: 'Dawn Mend', kind: 'heal', range: 3, cooldown: 2, power: 14, blurb: 'Restore 14 HP to an ally within 3 tiles.' },
    role: 'Healer who can still smite at range 2.',
  },
  rogue: {
    title: 'Rogue', glyph: 'R', weapon: 'dagger', color: '#c75b7a', trim: '#ffe0ea',
    hp: 25, atk: 11, def: 3, move: 6, minRange: 1, maxRange: 1, speed: 11, hit: 95, crit: 24,
    ability: { name: 'Ashen Venom', kind: 'poison', range: 1, cooldown: 3, power: 4, blurb: 'Strike and poison: 4 HP at each activation, 2 rounds.' },
    role: 'Acts first. Crits and poison melt brutes.',
  },
  husk: {
    title: 'Husk Brute', glyph: 'B', weapon: 'club', color: '#a34a3a', trim: '#f2c4b4',
    hp: 36, atk: 12, def: 4, move: 4, minRange: 1, maxRange: 1, speed: 5, hit: 86, crit: 6,
    ability: { name: 'Crushing Slam', kind: 'slam', range: 1, cooldown: 3, power: 5, blurb: 'A heavy blow for +5 damage.' },
    role: 'Slow wall of meat.',
  },
  wolf: {
    title: 'Cinder Wolf', glyph: 'W', weapon: 'fang', color: '#9a5f6d', trim: '#e8ccd4',
    hp: 23, atk: 11, def: 2, move: 7, minRange: 1, maxRange: 1, speed: 12, hit: 92, crit: 16,
    ability: { name: 'Savage Bite', kind: 'poison', range: 1, cooldown: 3, power: 3, blurb: 'Bites that keep bleeding.' },
    role: 'Very fast. Hunts your back line.',
  },
  hexer: {
    title: 'Hexer', glyph: 'X', weapon: 'wand', color: '#6d3f8e', trim: '#e2ccff',
    hp: 21, atk: 13, def: 2, move: 4, minRange: 1, maxRange: 2, speed: 8, hit: 87, crit: 9,
    ability: { name: 'Soul Drain', kind: 'drain', range: 2, cooldown: 3, power: 5, blurb: 'Damage that heals the hexer.' },
    role: 'Ranged curse-slinger.',
  },
  crossbow: {
    title: 'Crossbow Raider', glyph: 'D', weapon: 'crossbow', color: '#9a6a35', trim: '#f0dcbb',
    hp: 24, atk: 12, def: 3, move: 5, minRange: 2, maxRange: 3, speed: 7, hit: 90, crit: 12,
    ability: { name: 'Pinning Bolt', kind: 'volley', range: 3, cooldown: 3, power: 6, blurb: 'A bolt that splinters over nearby tiles.' },
    role: 'Picks at you from across the river.',
  },
  golem: {
    title: 'Basalt Golem', glyph: 'G', weapon: 'fist', color: '#5d6672', trim: '#cfd8e2',
    hp: 48, atk: 14, def: 8, move: 3, minRange: 1, maxRange: 1, speed: 3, hit: 84, crit: 4,
    ability: { name: 'Quake Slam', kind: 'slam', range: 1, cooldown: 3, power: 7, blurb: 'The ground itself hits you.' },
    role: 'Nearly immovable. Use magic and poison.',
  },
  wraith: {
    title: 'Veil Wraith', glyph: 'V', weapon: 'scythe', color: '#3f6d7a', trim: '#c8ecf2',
    hp: 24, atk: 13, def: 3, move: 6, minRange: 1, maxRange: 1, speed: 10, hit: 93, crit: 18,
    ability: { name: 'Grave Chill', kind: 'drain', range: 1, cooldown: 3, power: 4, blurb: 'Cold that feeds the wraith.' },
    role: 'Fast, evasive, and hungry.',
  },
  warlord: {
    title: 'Ash Warlord', glyph: '★', weapon: 'greatsword', color: '#8e2f2f', trim: '#ffd9a8',
    hp: 58, atk: 16, def: 7, move: 5, minRange: 1, maxRange: 1, speed: 8, hit: 92, crit: 14,
    ability: { name: 'Ruinous Arc', kind: 'slam', range: 1, cooldown: 2, power: 8, blurb: 'A banner-breaking swing.' },
    role: 'The boss. Bring everyone, healed.',
  },
};

export const HEROES = [
  { id: 'hero-knight', name: 'Ser Brann', cls: 'knight' },
  { id: 'hero-lancer', name: 'Tova', cls: 'lancer' },
  { id: 'hero-archer', name: 'Wren', cls: 'archer' },
  { id: 'hero-mage', name: 'Ilsa', cls: 'mage' },
  { id: 'hero-cleric', name: 'Mother Sef', cls: 'cleric' },
  { id: 'hero-rogue', name: 'Pell', cls: 'rogue' },
];

export function terrainAt(battle, x, y) {
  if (x < 0 || y < 0 || x >= BOARD_W || y >= BOARD_H) return TERRAIN.M;
  return TERRAIN[battle.grid[y][x]] || TERRAIN['.'];
}

export function keyOf(x, y) {
  return x + ',' + y;
}

export function manhattan(ax, ay, bx, by) {
  return Math.abs(ax - bx) + Math.abs(ay - by);
}
