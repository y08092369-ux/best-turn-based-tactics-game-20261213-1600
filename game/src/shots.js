// Screenshot scenes (?shot=1..4): real battle states posed mid-campaign so
// the dossier shows the game at its most complete — movement and attack
// overlays, ability targeting, a boss forecast, and the victory report.
// Everything here is ordinary game state; no special rendering path.

import { createCampaign, startMission } from './state.js';

function place(battle, name, x, y, hp) {
  const unit = battle.units.find((u) => u.name === name);
  if (!unit) return null;
  unit.x = x;
  unit.y = y;
  unit.drawX = x;
  unit.drawY = y;
  if (hp != null) unit.hp = hp;
  return unit;
}

function setActive(game, name) {
  const battle = game.battle;
  const unit = battle.units.find((u) => u.name === name);
  const index = battle.order.indexOf(unit.uid);
  battle.orderIndex = index;
  battle.units.forEach((u) => { u.acted = battle.order.indexOf(u.uid) < index; });
  unit.acted = false;
  unit.hasMoved = false;
  unit.prevPos = null;
  game.ui.mode = 'move';
  game.ui.cursor = { x: unit.x, y: unit.y };
  return unit;
}

function setup(game, missionIndex, round, score, heroLevel) {
  game.campaign = createCampaign();
  game.campaign.score = score;
  game.campaign.roster.forEach((hero, i) => {
    hero.level = heroLevel + (i % 2);
    hero.xp = 35 + i * 9;
  });
  game.battle = startMission(game.campaign, missionIndex);
  game.battle.round = round;
  game.screen = 'battle';
  game.pending = [];
  game.moveAnim = null;
  return game.battle;
}

function frozenFloater(game, x, y, text, color, big = false) {
  game.effects.floater(x, y, text, color, big);
  const floater = game.effects.floaters[game.effects.floaters.length - 1];
  floater.life = 9999;
  floater.age = 0.18;
}

function frozenBurst(game, x, y, colors) {
  game.effects.burst(x, y, colors, 22, 110);
  for (const p of game.effects.particles) {
    p.life = 9999;
    p.age = 0.22;
    p.vx *= 0.25;
    p.vy *= 0.25;
    p.gravity = 0;
  }
}

// Shot 1 (cover): Wren the archer, mid-battle in the pinewood — blue move
// tiles, red bow range, a wolf in her sights and the forecast to prove it.
function shotCover(game) {
  const battle = setup(game, 1, 3, 1250, 2);
  place(battle, 'Ser Brann', 6, 4, 27);
  place(battle, 'Tova', 5, 3, 21);
  place(battle, 'Wren', 4, 5, 24);
  place(battle, 'Ilsa', 3, 6, 15);
  place(battle, 'Mother Sef', 4, 4, 22);
  place(battle, 'Pell', 8, 5, 18);
  place(battle, 'Veil Wolf', 7, 5, 13);
  place(battle, 'Veil Wraith', 9, 3, 17);
  place(battle, 'Pine Wraith', 10, 5, 24);
  place(battle, 'Sister Hex', 11, 4, 19);
  place(battle, 'Veil Brute', 9, 1, 30);
  place(battle, 'Pine Sniper', 10, 7, 24);
  place(battle, 'Grey Wolf', 8, 2, 9);
  battle.units.find((u) => u.name === 'Ser Brann').shield = 1;
  battle.units.find((u) => u.name === 'Grey Wolf').poison = 1;
  battle.log = [
    'Pell poisons Grey Wolf from the pines.',
    'Mother Sef mends Ilsa for 14 HP.',
    'Ser Brann holds the fort — Shield Wall!',
    'Wren draws on the Veil Wolf…',
  ];
  setActive(game, 'Wren');
  game.refreshOverlays();
  game.updateHover({ x: 7, y: 5 });
  frozenFloater(game, 8, 2, 'POISON -4', '#b7e26b');
  frozenFloater(game, 3, 6, '+14', '#8fe388');
}

// Shot 2: Ilsa's Ember Nova targeting — purple ability range, orange blast
// cross catching four vent-wardens at once.
function shotNova(game) {
  const battle = setup(game, 2, 4, 2480, 3);
  place(battle, 'Ser Brann', 3, 5, 24);
  place(battle, 'Tova', 4, 7, 19);
  place(battle, 'Wren', 2, 5, 18);
  place(battle, 'Ilsa', 5, 5, 16);
  place(battle, 'Mother Sef', 3, 6, 25);
  place(battle, 'Pell', 8, 6, 14);
  place(battle, 'Vent Golem', 6, 3, 33);
  place(battle, 'Basalt Warden', 5, 2, 40);
  place(battle, 'Ember Hexer', 7, 4, 12);
  place(battle, 'Vent Sniper', 10, 5, 21);
  place(battle, 'Ash Brute', 6, 5, 22);
  place(battle, 'Vent Wraith', 5, 4, 15);
  place(battle, 'Ember Wolf', 9, 7, 17);
  place(battle, 'Cinder Sister', 2, 1, 21);
  battle.units.find((u) => u.name === 'Vent Golem').poison = 2;
  battle.units.find((u) => u.name === 'Ser Brann').shield = 1;
  battle.log = [
    'Vent Golem shrugs off steel — but not poison.',
    'Tova charges the Ash Brute for 13!',
    'The vents scorch the Vent Wraith.',
    'Ilsa gathers ember-fire…',
  ];
  setActive(game, 'Ilsa');
  game.ui.mode = 'ability';
  game.refreshOverlays();
  game.updateHover({ x: 6, y: 4 });
  frozenBurst(game, 6, 4, ['#ffb347', '#ff7a3c', '#ffe08a']);
  frozenFloater(game, 5, 5, 'EMBER NOVA', '#ffd166', true);
}

// Shot 3: the boss fight — Ser Brann face to face with the Ash Warlord,
// forecast open, the whole keep guard closing in.
function shotBoss(game) {
  const battle = setup(game, 3, 6, 3910, 4);
  place(battle, 'Ser Brann', 6, 3, 29);
  place(battle, 'Tova', 4, 4, 17);
  place(battle, 'Wren', 4, 5, 20);
  place(battle, 'Ilsa', 5, 6, 13);
  place(battle, 'Mother Sef', 4, 6, 24);
  place(battle, 'Pell', 8, 4, 11);
  place(battle, 'Ash Warlord', 6, 2, 38);
  place(battle, 'Keep Golem', 5, 3, 36);
  place(battle, 'Banner Brute', 7, 3, 25);
  place(battle, 'Keep Hexer', 8, 1, 15);
  place(battle, 'Wall Sniper', 3, 1, 18);
  place(battle, 'Keep Wraith', 9, 4, 16);
  place(battle, 'Keep Wolf', 2, 4, 12);
  place(battle, 'Gate Brute', 6, 5, 28);
  place(battle, 'East Sniper', 10, 6, 21);
  battle.units.find((u) => u.name === 'Ash Warlord').poison = 1;
  battle.units.find((u) => u.name === 'Ser Brann').shield = 1;
  battle.log = [
    'Pell slips behind the Warlord — poisoned!',
    'Wren crits the Keep Hexer for 15!',
    'Mother Sef: “Hold the ring, Brann!”',
    'Ser Brann faces the Ash Warlord…',
  ];
  setActive(game, 'Ser Brann');
  game.refreshOverlays();
  game.updateHover({ x: 6, y: 2 });
  frozenFloater(game, 8, 1, 'CRIT -15', '#ffd166', true);
  frozenBurst(game, 8, 1, ['#ffd166', '#ff8a75', '#ffffff']);
}

// Shot 4: the victory report between missions — levels, kills and health
// carried forward, next mission waiting.
function shotVictory(game) {
  const battle = setup(game, 1, 7, 2140, 3);
  place(battle, 'Ser Brann', 6, 4, 26);
  place(battle, 'Tova', 7, 5, 18);
  place(battle, 'Wren', 5, 5, 21);
  place(battle, 'Ilsa', 4, 4, 14);
  place(battle, 'Mother Sef', 5, 3, 24);
  place(battle, 'Pell', 8, 4, 16);
  for (const unit of battle.units) {
    if (unit.side === 'enemy') unit.hp = 0;
    else unit.kills = 1 + (unit.uid % 3);
  }
  battle.result = 'victory';
  battle.scored = true;
  battle.log = ['The Veil pack is broken!', 'Victory in 7 rounds.'];
  setActive(game, 'Wren');
  game.screen = 'end';
  game.refreshOverlays();
  frozenBurst(game, 6, 4, ['#ffd166', '#fff3cf', '#62c95e']);
}

export function stageShot(game, name) {
  if (name === '2') shotNova(game);
  else if (name === '3') shotBoss(game);
  else if (name === '4') shotVictory(game);
  else shotCover(game);
}
