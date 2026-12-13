// Movement and range maths: Dijkstra over terrain costs (forest and hills
// are slow, rivers and crags block), attack rings, and the damage forecast
// the player reads before committing to a strike.

import { BOARD_H, BOARD_W, CLASSES, keyOf, manhattan, terrainAt } from './config.js';
import { unitAt } from './state.js';

const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];

// Every tile `unit` can end its move on, with the cheapest path to each.
// Enemies block passage; allies can be passed through but not stopped on.
export function reachableTiles(battle, unit) {
  const budget = CLASSES[unit.cls].move;
  const best = new Map();
  const start = { x: unit.x, y: unit.y, cost: 0, prev: null };
  best.set(keyOf(unit.x, unit.y), start);
  const queue = [start];
  while (queue.length > 0) {
    queue.sort((a, b) => a.cost - b.cost);
    const node = queue.shift();
    if (node.cost > best.get(keyOf(node.x, node.y)).cost) continue;
    for (const [dx, dy] of DIRS) {
      const x = node.x + dx;
      const y = node.y + dy;
      if (x < 0 || y < 0 || x >= BOARD_W || y >= BOARD_H) continue;
      const terrain = terrainAt(battle, x, y);
      if (!terrain.passable) continue;
      const occupant = unitAt(battle, x, y);
      if (occupant && occupant.side !== unit.side) continue;
      const cost = node.cost + terrain.cost;
      if (cost > budget) continue;
      const key = keyOf(x, y);
      if (!best.has(key) || cost < best.get(key).cost) {
        const next = { x, y, cost, prev: node };
        best.set(key, next);
        queue.push(next);
      }
    }
  }
  // Cannot stop on an ally.
  for (const [key, node] of [...best.entries()]) {
    const occupant = unitAt(battle, node.x, node.y);
    if (occupant && occupant.uid !== unit.uid) best.delete(key);
  }
  return best;
}

export function pathTo(reachable, x, y) {
  let node = reachable.get(keyOf(x, y));
  if (!node) return null;
  const path = [];
  while (node) {
    path.unshift({ x: node.x, y: node.y });
    node = node.prev;
  }
  return path;
}

// Effective weapon range: a hill stretches ranged weapons by one tile.
export function weaponRange(battle, unit, fromX = unit.x, fromY = unit.y) {
  const cls = CLASSES[unit.cls];
  const onHill = battle.grid[fromY] && battle.grid[fromY][fromX] === 'H';
  const bonus = onHill && cls.maxRange >= 2 ? 1 : 0;
  return { min: cls.minRange, max: cls.maxRange + bonus };
}

export function inWeaponRange(battle, unit, target, fromX = unit.x, fromY = unit.y) {
  const range = weaponRange(battle, unit, fromX, fromY);
  const dist = manhattan(fromX, fromY, target.x, target.y);
  return dist >= range.min && dist <= range.max;
}

// All tiles the unit could attack from where it stands (the red overlay).
export function attackTiles(battle, unit, fromX = unit.x, fromY = unit.y) {
  const range = weaponRange(battle, unit, fromX, fromY);
  const tiles = [];
  for (let y = 0; y < BOARD_H; y++) {
    for (let x = 0; x < BOARD_W; x++) {
      const dist = manhattan(fromX, fromY, x, y);
      if (dist >= range.min && dist <= range.max) tiles.push({ x, y });
    }
  }
  return tiles;
}

// Tiles an ability can be centred on. Area abilities paint the cross;
// heal and poison paint valid unit tiles; shield is self-only.
export function abilityTiles(battle, unit) {
  const ability = CLASSES[unit.cls].ability;
  const tiles = [];
  if (ability.kind === 'shield') return [{ x: unit.x, y: unit.y }];
  for (let y = 0; y < BOARD_H; y++) {
    for (let x = 0; x < BOARD_W; x++) {
      if (manhattan(unit.x, unit.y, x, y) <= ability.range) tiles.push({ x, y });
    }
  }
  return tiles;
}

export function areaCross(x, y) {
  return [
    { x, y }, { x: x + 1, y }, { x: x - 1, y }, { x, y: y + 1 }, { x, y: y - 1 },
  ].filter((t) => t.x >= 0 && t.y >= 0 && t.x < BOARD_W && t.y < BOARD_H);
}

// The honest preview: expected damage, hit and crit chances, and whether
// the defender can counter. Terrain, shields and hills are all included.
export function forecast(battle, attacker, defender, powerBonus = 0) {
  const atkCls = CLASSES[attacker.cls];
  const defTerrain = terrainAt(battle, defender.x, defender.y);
  const atkTerrain = battle.grid[attacker.y][attacker.x];
  const hillBonus = atkTerrain === 'H' && atkCls.maxRange >= 2 ? 1 : 0;
  const flankBonus = isFlanked(battle, defender, attacker) ? 2 : 0;
  const raw = attacker.atk + hillBonus + flankBonus + powerBonus;
  const guard = defender.def + defTerrain.defense + (defender.shield > 0 ? 5 : 0);
  const damage = Math.max(1, raw - guard);
  const hit = Math.max(35, Math.min(100, atkCls.hit - defTerrain.evade + (flankBonus ? 8 : 0)));
  const crit = atkCls.crit + (flankBonus ? 10 : 0);
  const counter = defender.hp > damage && inWeaponRange(battle, defender, attacker);
  let counterDamage = 0;
  if (counter) {
    const backTerrain = terrainAt(battle, attacker.x, attacker.y);
    counterDamage = Math.max(1, defender.atk - (attacker.def + backTerrain.defense + (attacker.shield > 0 ? 5 : 0)));
  }
  return { damage, hit, crit, counter, counterDamage, flank: flankBonus > 0, hill: hillBonus > 0 };
}

// Flanking: an ally of the attacker stands on the opposite side of the
// defender. Positioning literally pays +2 damage, +8 hit, +10 crit.
export function isFlanked(battle, defender, attacker) {
  const dx = Math.sign(defender.x - attacker.x);
  const dy = Math.sign(defender.y - attacker.y);
  if (dx === 0 && dy === 0) return false;
  const behind = unitAt(battle, defender.x + dx, defender.y + dy);
  return Boolean(behind && behind.side === attacker.side && behind.uid !== attacker.uid);
}
