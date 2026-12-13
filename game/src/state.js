// Battle and campaign state: who exists, where they stand, whose activation
// comes next. Pure data plus small queries — rendering and rules live elsewhere.

import { CLASSES, HEROES } from './config.js';
import { MISSIONS } from './maps.js';

let nextUid = 1;

export function makeUnit(template, side, x, y, saved) {
  const cls = CLASSES[template.cls];
  const level = saved ? saved.level : 1;
  const bonus = level - 1;
  const maxHp = cls.hp + bonus * 3;
  return {
    uid: nextUid++,
    id: template.id || template.name,
    name: template.name,
    cls: template.cls,
    side,
    x, y,
    drawX: x, drawY: y,
    level,
    xp: saved ? saved.xp : 0,
    maxHp,
    hp: saved && saved.hp != null ? Math.min(maxHp, saved.hp) : maxHp,
    atk: cls.atk + bonus,
    def: cls.def + Math.floor(bonus / 2),
    cooldown: 0,
    poison: 0,
    shield: 0,
    acted: false,
    movedTiles: 0,
    kills: 0,
    flash: 0,
    lungeX: 0,
    lungeY: 0,
  };
}

export function createCampaign() {
  return {
    missionIndex: 0,
    score: 0,
    totalRounds: 0,
    roster: HEROES.map((h) => ({ id: h.id, name: h.name, cls: h.cls, level: 1, xp: 0, hp: null })),
    finished: false,
  };
}

// Enemy strength grows with the mission so a levelled party still has a fight.
function enemyTemplate(enemy, missionIndex) {
  return { name: enemy.name, cls: enemy.cls };
}

export function startMission(campaign, missionIndex) {
  const mission = MISSIONS[missionIndex];
  const units = [];
  mission.heroes.forEach(([x, y], i) => {
    const saved = campaign.roster[i];
    const unit = makeUnit(HEROES[i], 'player', x, y, saved);
    // Between missions the party catches its breath: at least 75% health.
    unit.hp = Math.max(unit.hp, Math.ceil(unit.maxHp * 0.75));
    units.push(unit);
  });
  mission.enemies.forEach((enemy) => {
    const unit = makeUnit(enemyTemplate(enemy, missionIndex), 'enemy', enemy.x, enemy.y, null);
    const scale = missionIndex;
    unit.level = 1 + missionIndex;
    unit.maxHp += scale * 4;
    unit.hp = unit.maxHp;
    unit.atk += scale;
    unit.def += Math.floor(scale / 2);
    units.push(unit);
  });
  const battle = {
    mission,
    missionIndex,
    grid: mission.grid,
    units,
    round: 1,
    order: [],
    orderIndex: 0,
    log: [
      mission.name,
      mission.objective,
      'Blue tiles: move. Red tiles: attack range.',
    ],
    result: null,
    banner: '',
    bannerUntil: 0,
  };
  battle.order = initiativeOrder(battle);
  return battle;
}

// Turn order: fastest first; ties go to the player, then by name so the
// order is stable and readable in the initiative bar.
export function initiativeOrder(battle) {
  return battle.units
    .filter((u) => u.hp > 0)
    .sort((a, b) => {
      const speedDiff = CLASSES[b.cls].speed - CLASSES[a.cls].speed;
      if (speedDiff !== 0) return speedDiff;
      if (a.side !== b.side) return a.side === 'player' ? -1 : 1;
      return a.name.localeCompare(b.name);
    })
    .map((u) => u.uid);
}

export function unitByUid(battle, uid) {
  return battle.units.find((u) => u.uid === uid) || null;
}

export function activeUnit(battle) {
  if (!battle || battle.orderIndex >= battle.order.length) return null;
  return unitByUid(battle, battle.order[battle.orderIndex]);
}

export function unitAt(battle, x, y) {
  return battle.units.find((u) => u.hp > 0 && u.x === x && u.y === y) || null;
}

export function livingUnits(battle, side) {
  return battle.units.filter((u) => u.hp > 0 && (!side || u.side === side));
}

export function pushLog(battle, line) {
  battle.log.push(line);
  if (battle.log.length > 40) battle.log.splice(0, battle.log.length - 40);
}

// Persist hero growth back into the campaign roster after a mission.
export function saveRoster(campaign, battle) {
  for (const saved of campaign.roster) {
    const unit = battle.units.find((u) => u.id === saved.id);
    if (!unit) continue;
    saved.level = unit.level;
    saved.xp = unit.xp;
    saved.hp = unit.hp > 0 ? unit.hp : Math.ceil(unit.maxHp * 0.5);
  }
}

export function battleResult(battle) {
  if (livingUnits(battle, 'enemy').length === 0) return 'victory';
  if (livingUnits(battle, 'player').length === 0) return 'defeat';
  return null;
}
