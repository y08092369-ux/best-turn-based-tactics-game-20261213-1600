// Combat resolution. Every action returns a list of events (hit, miss,
// crit, heal, poison, level-up...) that the main loop turns into animation,
// particles, floating numbers and sound. Rules never draw; drawing never
// decides rules.

import { CLASSES, manhattan } from './config.js';
import { areaCross, forecast, inWeaponRange } from './pathfinding.js';
import { livingUnits, pushLog, unitAt } from './state.js';

export function gainXp(battle, unit, amount, events) {
  if (unit.side !== 'player' || unit.hp <= 0) return;
  unit.xp += amount;
  while (unit.xp >= 100) {
    unit.xp -= 100;
    unit.level += 1;
    unit.maxHp += 3;
    unit.hp = Math.min(unit.maxHp, unit.hp + 8);
    unit.atk += 1;
    if (unit.level % 2 === 0) unit.def += 1;
    events.push({ type: 'levelup', unit, text: 'LEVEL ' + unit.level + '!' });
    pushLog(battle, unit.name + ' reached level ' + unit.level + '!');
  }
}

function dealDamage(battle, source, target, amount, events, label) {
  target.hp = Math.max(0, target.hp - amount);
  target.flash = 1;
  events.push({ type: 'damage', unit: source, target, amount, text: '-' + amount, label });
  if (target.hp <= 0) {
    events.push({ type: 'death', unit: source, target, text: 'FALLEN' });
    pushLog(battle, target.name + ' has fallen!');
    if (source && source.side === 'player') {
      source.kills += 1;
      gainXp(battle, source, 45, events);
    }
  }
}

// One weapon strike, with hit roll, crit roll and a possible counterattack.
// The forecast the player saw is exactly the maths rolled here.
export function applyStrike(battle, attacker, defender, options = {}) {
  const events = [];
  const view = forecast(battle, attacker, defender, options.powerBonus || 0);
  const roll = Math.random() * 100;
  events.push({ type: 'swing', unit: attacker, target: defender, ranged: CLASSES[attacker.cls].maxRange >= 2 });
  if (roll > view.hit) {
    events.push({ type: 'miss', unit: attacker, target: defender, text: 'MISS' });
    pushLog(battle, attacker.name + ' missed ' + defender.name + ' (' + view.hit + '% to hit).');
    gainXp(battle, attacker, 6, events);
    return events;
  }
  const crit = Math.random() * 100 < view.crit;
  const damage = crit ? Math.round(view.damage * 1.6) : view.damage;
  if (crit) events.push({ type: 'crit', unit: attacker, target: defender, text: 'CRIT!' });
  pushLog(battle, attacker.name + ' hits ' + defender.name + ' for ' + damage + (crit ? ' (crit!)' : '') + (view.flank ? ' — flanked!' : '') + '.');
  dealDamage(battle, attacker, defender, damage, events, options.label);
  gainXp(battle, attacker, 18, events);
  if (options.poison && defender.hp > 0) {
    defender.poison = Math.max(defender.poison, 2);
    events.push({ type: 'poison', unit: attacker, target: defender, text: 'POISONED' });
    pushLog(battle, defender.name + ' is poisoned.');
  }
  if (options.drain && damage > 0 && attacker.hp > 0) {
    const healed = Math.min(damage, attacker.maxHp - attacker.hp);
    if (healed > 0) {
      attacker.hp += healed;
      events.push({ type: 'heal', unit: attacker, target: attacker, amount: healed, text: '+' + healed });
    }
  }
  // Counterattack: the defender answers if it survived and can reach.
  if (!options.noCounter && defender.hp > 0 && inWeaponRange(battle, defender, attacker)) {
    const back = forecast(battle, defender, attacker);
    events.push({ type: 'swing', unit: defender, target: attacker, ranged: CLASSES[defender.cls].maxRange >= 2, counter: true });
    if (Math.random() * 100 <= back.hit) {
      pushLog(battle, defender.name + ' counters ' + attacker.name + ' for ' + back.damage + '.');
      dealDamage(battle, defender, attacker, back.damage, events, 'counter');
    } else {
      events.push({ type: 'miss', unit: defender, target: attacker, text: 'MISS' });
      pushLog(battle, defender.name + "'s counter missed.");
    }
  }
  return events;
}

// Class abilities: area fire and volleys, healing, shield wall, charges,
// venom, drains and slams. Cooldowns are set here, ticked in state flow.
export function applyAbility(battle, unit, tile) {
  const ability = CLASSES[unit.cls].ability;
  const events = [{ type: 'ability', unit, tile, text: ability.name.toUpperCase() }];
  unit.cooldown = ability.cooldown;
  pushLog(battle, unit.name + ' uses ' + ability.name + '!');
  const target = unitAt(battle, tile.x, tile.y);

  if (ability.kind === 'nova' || ability.kind === 'volley') {
    for (const cell of areaCross(tile.x, tile.y)) {
      const victim = unitAt(battle, cell.x, cell.y);
      events.push({ type: 'burst', unit, tile: cell, kind: ability.kind });
      if (victim && victim.side !== unit.side) {
        const view = forecast(battle, unit, victim);
        const damage = Math.max(2, ability.power + Math.floor(unit.atk / 3) - Math.floor(view.damage / 4));
        dealDamage(battle, unit, victim, damage, events, ability.name);
      }
    }
    gainXp(battle, unit, 22, events);
    return events;
  }
  if (ability.kind === 'heal') {
    const ally = target && target.side === unit.side ? target : unit;
    const healed = Math.min(ability.power + unit.level, ally.maxHp - ally.hp);
    ally.hp += healed;
    ally.poison = 0;
    events.push({ type: 'heal', unit, target: ally, amount: healed, text: '+' + healed });
    pushLog(battle, ally.name + ' recovers ' + healed + ' HP and shakes off poison.');
    gainXp(battle, unit, 24, events);
    return events;
  }
  if (ability.kind === 'shield') {
    for (const ally of livingUnits(battle, unit.side)) {
      if (manhattan(unit.x, unit.y, ally.x, ally.y) <= 1) {
        ally.shield = 1;
        events.push({ type: 'shield', unit, target: ally, text: 'GUARDED' });
      }
    }
    gainXp(battle, unit, 16, events);
    return events;
  }
  if (!target || target.side === unit.side) return events;
  if (ability.kind === 'charge') {
    const longMove = unit.movedTiles >= 4 ? 3 : 0;
    return events.concat(applyStrike(battle, unit, target, { powerBonus: ability.power + longMove, label: ability.name }));
  }
  if (ability.kind === 'poison') {
    return events.concat(applyStrike(battle, unit, target, { powerBonus: 1, poison: true, label: ability.name }));
  }
  if (ability.kind === 'drain') {
    return events.concat(applyStrike(battle, unit, target, { powerBonus: ability.power, drain: true, noCounter: true, label: ability.name }));
  }
  // slam and anything else: one heavy, uncounterable blow.
  return events.concat(applyStrike(battle, unit, target, { powerBonus: ability.power, noCounter: true, label: ability.name }));
}

// Start-of-activation upkeep: poison bites, cooldowns and shields tick.
export function startOfActivation(battle, unit) {
  const events = [];
  if (unit.cooldown > 0) unit.cooldown -= 1;
  if (unit.shield > 0) unit.shield -= 1;
  if (unit.poison > 0 && unit.hp > 0) {
    unit.poison -= 1;
    events.push({ type: 'poisonTick', unit, target: unit, text: 'POISON -4' });
    pushLog(battle, 'Poison bites ' + unit.name + ' for 4.');
    dealDamage(battle, null, unit, 4, events, 'poison');
  }
  return events;
}

// End-of-round terrain: forts mend, ember vents burn.
export function endOfRound(battle) {
  const events = [];
  for (const unit of livingUnits(battle)) {
    const tile = battle.grid[unit.y][unit.x];
    if (tile === 'T' && unit.hp < unit.maxHp) {
      const healed = Math.min(4, unit.maxHp - unit.hp);
      unit.hp += healed;
      events.push({ type: 'heal', unit, target: unit, amount: healed, text: 'FORT +' + healed });
    }
    if (tile === 'L') {
      events.push({ type: 'poisonTick', unit, target: unit, text: 'VENT -3' });
      dealDamage(battle, null, unit, 3, events, 'vent');
    }
  }
  return events;
}
