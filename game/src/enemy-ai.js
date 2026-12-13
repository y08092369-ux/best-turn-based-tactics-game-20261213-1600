// Enemy decision-making. For every tile it can reach, the AI scores every
// strike and ability available from there — expected damage, kills, target
// value (healers and mages first), counterattack risk and terrain safety —
// then takes the best. With nothing in reach it advances on the softest
// hero it can see, preferring forests, hills and forts on the way.

import { CLASSES, manhattan, terrainAt } from './config.js';
import { abilityTiles, areaCross, forecast, inWeaponRange, pathTo, reachableTiles } from './pathfinding.js';
import { livingUnits, unitAt } from './state.js';

const TARGET_VALUE = { cleric: 26, mage: 22, archer: 16, rogue: 12, lancer: 10, knight: 4 };

function terrainSafety(battle, x, y) {
  const terrain = terrainAt(battle, x, y);
  return terrain.defense * 3 + terrain.evade * 0.25;
}

function strikeScore(battle, unit, dest, hero, powerBonus) {
  const savedX = unit.x;
  const savedY = unit.y;
  unit.x = dest.x;
  unit.y = dest.y;
  const view = forecast(battle, unit, hero, powerBonus);
  unit.x = savedX;
  unit.y = savedY;
  let score = view.damage * (view.hit / 100) * 4;
  if (view.damage >= hero.hp) score += 90; // a kill is worth almost anything
  score += (TARGET_VALUE[hero.cls] || 8);
  score += (1 - hero.hp / hero.maxHp) * 22; // finish the wounded
  if (view.counter) score -= view.counterDamage * 2.2;
  if (view.flank) score += 8;
  return score;
}

export function chooseEnemyAction(battle, unit) {
  const heroes = livingUnits(battle, 'player');
  const reachable = reachableTiles(battle, unit);
  const ability = CLASSES[unit.cls].ability;
  let best = null;

  const consider = (candidate) => {
    if (!best || candidate.score > best.score) best = candidate;
  };

  for (const dest of reachable.values()) {
    const path = pathTo(reachable, dest.x, dest.y);
    const safety = terrainSafety(battle, dest.x, dest.y);
    // Plain weapon strikes from this tile.
    for (const hero of heroes) {
      if (!inWeaponRange(battle, unit, hero, dest.x, dest.y)) continue;
      consider({
        kind: 'attack', dest, path, tile: { x: hero.x, y: hero.y },
        score: strikeScore(battle, unit, dest, hero, 0) + safety,
      });
    }
    if (unit.cooldown > 0) continue;
    // Abilities, judged by kind.
    if (ability.kind === 'nova' || ability.kind === 'volley') {
      const savedX = unit.x; const savedY = unit.y;
      unit.x = dest.x; unit.y = dest.y;
      for (const tile of abilityTiles(battle, unit)) {
        let caught = 0;
        let score = safety;
        for (const cell of areaCross(tile.x, tile.y)) {
          const victim = unitAt(battle, cell.x, cell.y);
          if (victim && victim.side === 'player') {
            caught += 1;
            score += 34 + (TARGET_VALUE[victim.cls] || 8);
            if (victim.hp <= ability.power) score += 50;
          }
        }
        if (caught >= 2 || (caught === 1 && score > 70)) {
          consider({ kind: 'ability', dest, path, tile, score });
        }
      }
      unit.x = savedX; unit.y = savedY;
    } else if (ability.kind === 'heal') {
      for (const ally of livingUnits(battle, 'enemy')) {
        if (manhattan(dest.x, dest.y, ally.x, ally.y) <= ability.range && ally.hp < ally.maxHp - 6) {
          consider({ kind: 'ability', dest, path, tile: { x: ally.x, y: ally.y }, score: 55 + safety });
        }
      }
    } else if (ability.kind === 'shield') {
      const neighbours = livingUnits(battle, 'enemy').filter((a) => manhattan(dest.x, dest.y, a.x, a.y) <= 1).length;
      if (neighbours >= 3) consider({ kind: 'ability', dest, path, tile: { x: dest.x, y: dest.y }, score: 48 + safety });
    } else {
      for (const hero of heroes) {
        if (manhattan(dest.x, dest.y, hero.x, hero.y) > ability.range) continue;
        if (ability.kind !== 'drain' && manhattan(dest.x, dest.y, hero.x, hero.y) < 1) continue;
        const bonus = ability.kind === 'poison' ? 14 : ability.power * 3;
        consider({
          kind: 'ability', dest, path, tile: { x: hero.x, y: hero.y },
          score: strikeScore(battle, unit, dest, hero, ability.power) + bonus + safety,
        });
      }
    }
  }

  if (best && best.score > 18) return best;

  // Nothing worth hitting: advance on the most valuable reachable hero,
  // ending on the safest tile that closes the distance.
  let advance = null;
  for (const dest of reachable.values()) {
    let nearest = Infinity;
    let value = 0;
    for (const hero of heroes) {
      const dist = manhattan(dest.x, dest.y, hero.x, hero.y);
      if (dist < nearest) { nearest = dist; value = TARGET_VALUE[hero.cls] || 8; }
    }
    const score = -nearest * 6 + terrainSafety(battle, dest.x, dest.y) + value * 0.2;
    if (!advance || score > advance.score) {
      advance = { kind: 'wait', dest, path: pathTo(reachable, dest.x, dest.y), tile: null, score };
    }
  }
  return advance || { kind: 'wait', dest: { x: unit.x, y: unit.y }, path: [{ x: unit.x, y: unit.y }], tile: null, score: 0 };
}
