// The interface around the board: title and initiative (turn order) bar on
// top, the active unit's card with stats, ability and damage forecast on
// the right, battle log, terrain legend, and the title / help / victory /
// defeat overlays. Buttons are registered while drawing so input.js can
// hit-test exactly what the player sees.

import { CLASSES, TERRAIN } from './config.js';
import { drawUnitFigure, roundRect, shade } from './render-board.js';
import { activeUnit, livingUnits, unitByUid } from './state.js';

export const PANEL_X = 792;
export const PANEL_W = 464;

function panel(ctx, x, y, w, h, fill = 'rgba(34,28,24,0.92)') {
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.45)';
  ctx.shadowBlur = 10;
  ctx.shadowOffsetY = 3;
  ctx.fillStyle = fill;
  roundRect(ctx, x, y, w, h, 12);
  ctx.fill();
  ctx.restore();
  ctx.strokeStyle = 'rgba(216,169,59,0.55)';
  ctx.lineWidth = 1.6;
  roundRect(ctx, x, y, w, h, 12);
  ctx.stroke();
}

function text(ctx, value, x, y, font, color = '#f3ead8', align = 'left') {
  ctx.font = font;
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(value, x, y);
}

export function wrapText(ctx, value, x, y, maxWidth, lineHeight, font, color = '#e8dcc4', align = 'left') {
  ctx.font = font;
  const drawX = align === 'center' ? x + maxWidth / 2 : x;
  const words = String(value).split(/\s+/);
  let line = '';
  let cy = y;
  for (const word of words) {
    const trial = line ? line + ' ' + word : word;
    if (ctx.measureText(trial).width > maxWidth && line) {
      text(ctx, line, drawX, cy, font, color, align);
      line = word;
      cy += lineHeight;
    } else line = trial;
  }
  if (line) text(ctx, line, drawX, cy, font, color, align);
  return cy + lineHeight;
}

function button(ctx, game, id, x, y, w, h, label, options = {}) {
  const hovered = game.ui.mouse && game.ui.mouse.px >= x && game.ui.mouse.px <= x + w
    && game.ui.mouse.py >= y && game.ui.mouse.py <= y + h;
  const disabled = Boolean(options.disabled);
  ctx.save();
  if (disabled) ctx.globalAlpha = 0.45;
  const grad = ctx.createLinearGradient(0, y, 0, y + h);
  grad.addColorStop(0, hovered && !disabled ? '#8a5a33' : '#6d4525');
  grad.addColorStop(1, hovered && !disabled ? '#6d4525' : '#4e3018');
  ctx.fillStyle = options.primary ? '#a33327' : grad;
  if (options.primary) {
    const red = ctx.createLinearGradient(0, y, 0, y + h);
    red.addColorStop(0, hovered ? '#c24334' : '#a33327');
    red.addColorStop(1, '#7c241a');
    ctx.fillStyle = red;
  }
  roundRect(ctx, x, y, w, h, 9);
  ctx.fill();
  ctx.strokeStyle = '#d8a93b';
  ctx.lineWidth = 1.6;
  ctx.stroke();
  text(ctx, label, x + w / 2, y + h / 2 + 6, '800 ' + (options.fontSize || 16) + 'px Georgia, serif', '#fff6df', 'center');
  ctx.restore();
  if (!disabled) game.ui.buttons.push({ id, x, y, w, h });
}

function hpBar(ctx, x, y, w, unit, h = 15) {
  ctx.fillStyle = 'rgba(10,10,8,0.8)';
  roundRect(ctx, x, y, w, h, 5);
  ctx.fill();
  const frac = Math.max(0, unit.hp / unit.maxHp);
  ctx.fillStyle = frac > 0.5 ? '#62c95e' : frac > 0.28 ? '#e8b93e' : '#e0524a';
  if (frac > 0) {
    roundRect(ctx, x + 1.5, y + 1.5, Math.max(5, (w - 3) * frac), h - 3, 4);
    ctx.fill();
  }
  text(ctx, 'HP ' + unit.hp + ' / ' + unit.maxHp, x + w / 2, y + h - 3.5, '800 11px Verdana, sans-serif', '#ffffff', 'center');
}

function drawTopBar(ctx, game, time) {
  const { battle, campaign } = game;
  const grad = ctx.createLinearGradient(0, 0, 0, 82);
  grad.addColorStop(0, '#2c2118');
  grad.addColorStop(1, '#1d1610');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 1280, 82);
  ctx.fillStyle = '#d8a93b';
  ctx.fillRect(0, 82, 1280, 2.5);

  text(ctx, '⚔ ASHEN BANNER', 24, 36, '800 27px Georgia, serif', '#f2d06b');
  text(ctx, battle.mission.name, 25, 60, '700 14.5px Verdana, sans-serif', '#e8dcc4');
  text(ctx, 'Round ' + battle.round + '  ·  Score ' + campaign.score, 25, 77, '700 12px Verdana, sans-serif', '#b8a888');

  // Initiative bar: the whole turn order, active unit lit, acted dimmed.
  text(ctx, 'TURN ORDER →', 318, 22, '800 12px Verdana, sans-serif', '#d8a93b');
  const order = battle.order;
  const chipW = Math.min(56, 690 / Math.max(1, order.length));
  order.forEach((uid, i) => {
    const unit = unitByUid(battle, uid);
    if (!unit) return;
    const x = 318 + i * (chipW + 3);
    const y = 28;
    const isActive = i === battle.orderIndex;
    const done = i < battle.orderIndex || unit.hp <= 0;
    ctx.save();
    if (done) ctx.globalAlpha = 0.38;
    ctx.fillStyle = isActive ? '#f2d06b' : unit.side === 'player' ? '#274b6d' : '#6d2a24';
    roundRect(ctx, x, y, chipW, 46, 8);
    ctx.fill();
    ctx.strokeStyle = isActive ? '#fff3cf' : 'rgba(255,255,255,0.35)';
    ctx.lineWidth = isActive ? 2.6 : 1.2;
    ctx.stroke();
    const figure = { ...unit, acted: false, flash: 0, poison: 0, shield: 0 };
    drawUnitFigure(ctx, figure, x + chipW / 2, y + 24, 0.52, time, { noBars: true, still: true });
    text(ctx, String(i + 1), x + 4, y + 13, '800 10px Verdana, sans-serif', isActive ? '#4e3018' : '#ffffff');
    if (unit.hp <= 0) {
      ctx.strokeStyle = '#ff5340';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(x + 5, y + 5); ctx.lineTo(x + chipW - 5, y + 41);
      ctx.moveTo(x + chipW - 5, y + 5); ctx.lineTo(x + 5, y + 41);
      ctx.stroke();
    }
    ctx.restore();
  });

  const heroes = livingUnits(battle, 'player').length;
  const foes = livingUnits(battle, 'enemy').length;
  text(ctx, 'Heroes ' + heroes + '  vs  Foes ' + foes, 1256, 34, '800 16px Georgia, serif', '#f3ead8', 'right');
  button(ctx, game, 'help', 1132, 44, 56, 30, '? Help', { fontSize: 13 });
  button(ctx, game, 'mute', 1196, 44, 60, 30, game.sound.muted ? '🔇 Off' : '🔊 On', { fontSize: 13 });
}

function statChip(ctx, x, y, label, value) {
  ctx.fillStyle = 'rgba(255,246,223,0.09)';
  roundRect(ctx, x, y, 66, 38, 7);
  ctx.fill();
  ctx.strokeStyle = 'rgba(216,169,59,0.35)';
  ctx.lineWidth = 1;
  ctx.stroke();
  text(ctx, label, x + 33, y + 15, '800 10px Verdana, sans-serif', '#b8a888', 'center');
  text(ctx, String(value), x + 33, y + 32, '800 16px Georgia, serif', '#fff6df', 'center');
}

function drawSidePanel(ctx, game, time) {
  const { battle, ui } = game;
  const x = PANEL_X;
  const y = 92;
  panel(ctx, x, y, PANEL_W, 558);
  const inner = x + 18;
  const width = PANEL_W - 36;

  text(ctx, '🎯 OBJECTIVE', inner, y + 28, '800 13px Verdana, sans-serif', '#d8a93b');
  wrapText(ctx, battle.mission.objective, inner, y + 49, width, 18, '700 15px Verdana, sans-serif', '#fff6df');

  const unit = ui.active || activeUnit(battle);
  const cardY = y + 82;
  if (unit) {
    const cls = CLASSES[unit.cls];
    ctx.fillStyle = unit.side === 'player' ? 'rgba(39,75,109,0.55)' : 'rgba(109,42,36,0.55)';
    roundRect(ctx, inner, cardY, width, 150, 10);
    ctx.fill();
    ctx.strokeStyle = cls.color;
    ctx.lineWidth = 2;
    ctx.stroke();
    drawUnitFigure(ctx, { ...unit, acted: false, flash: 0 }, inner + 48, cardY + 58, 1.25, time, { noBars: true, still: true });
    text(ctx, unit.name, inner + 96, cardY + 30, '800 22px Georgia, serif', '#ffffff');
    text(ctx, cls.title + '  ·  Level ' + unit.level + (unit.side === 'player' ? '  ·  XP ' + unit.xp + '/100' : '  ·  ENEMY'),
      inner + 96, cardY + 51, '700 13px Verdana, sans-serif', cls.trim);
    hpBar(ctx, inner + 96, cardY + 60, width - 112, unit);
    const rangeLabel = cls.minRange === cls.maxRange ? String(cls.maxRange) : cls.minRange + '–' + cls.maxRange;
    const stats = [
      ['ATK', unit.atk], ['DEF', unit.def], ['MOVE', cls.move],
      ['RANGE', rangeLabel], ['SPEED', cls.speed], ['CRIT', cls.crit + '%'],
    ];
    stats.forEach(([label, value], i) => {
      statChip(ctx, inner + 12 + i * 70, cardY + 98, label, value);
    });
    const status = [];
    if (unit.poison > 0) status.push('☠ poisoned');
    if (unit.shield > 0) status.push('🛡 guarded');
    if (unit.cooldown > 0) status.push('ability in ' + unit.cooldown);
    if (status.length) text(ctx, status.join('   '), inner + 96, cardY + 92, '700 11.5px Verdana, sans-serif', '#ffd166');
  }

  // Action buttons for the active hero.
  const btnY = cardY + 162;
  const isPlayerTurn = unit && unit.side === 'player' && game.screen === 'battle' && !ui.busy;
  if (unit) {
    const ability = CLASSES[unit.cls].ability;
    const abilityLabel = unit.cooldown > 0
      ? '✦ ' + ability.name + ' (' + unit.cooldown + ')'
      : '✦ ' + ability.name;
    button(ctx, game, 'ability', inner, btnY, 196, 42, abilityLabel, { disabled: !isPlayerTurn || unit.cooldown > 0, fontSize: 15 });
    button(ctx, game, 'wait', inner + 206, btnY, 104, 42, '⏳ Wait', { disabled: !isPlayerTurn, fontSize: 15 });
    button(ctx, game, 'undo', inner + 320, btnY, 108, 42, '↩ Undo', { disabled: !isPlayerTurn || !ui.canUndo, fontSize: 15 });
    wrapText(ctx, ability.blurb, inner, btnY + 60, width, 16, 'italic 12.5px Verdana, sans-serif', '#cbbd9d');
  }

  // Forecast / inspection box: the decision the player is about to make.
  const boxY = btnY + 88;
  ctx.fillStyle = 'rgba(16,13,10,0.72)';
  roundRect(ctx, inner, boxY, width, 104, 10);
  ctx.fill();
  ctx.strokeStyle = 'rgba(216,169,59,0.4)';
  ctx.lineWidth = 1.2;
  ctx.stroke();
  if (ui.forecast) {
    const { attacker, defender, view, abilityName } = ui.forecast;
    text(ctx, '⚔ DAMAGE FORECAST' + (abilityName ? ' · ' + abilityName : ''), inner + 14, boxY + 24, '800 13px Verdana, sans-serif', '#ffd166');
    text(ctx, attacker.name + '  →  ' + defender.name, inner + 14, boxY + 47, '800 16px Georgia, serif', '#ffffff');
    const kill = view.damage >= defender.hp ? '  ☠ LETHAL!' : '';
    text(ctx, 'Damage ' + view.damage + '   Hit ' + view.hit + '%   Crit ' + view.crit + '%' + kill,
      inner + 14, boxY + 70, '700 14.5px Verdana, sans-serif', kill ? '#ff8a75' : '#e8dcc4');
    const notes = [];
    if (view.flank) notes.push('flanked +2');
    if (view.hill) notes.push('high ground +1');
    notes.push(view.counter ? 'counter for ' + view.counterDamage : 'no counterattack');
    text(ctx, notes.join('  ·  '), inner + 14, boxY + 91, '700 12.5px Verdana, sans-serif', '#b8a888');
  } else if (ui.hoverUnit) {
    const hover = ui.hoverUnit;
    const cls = CLASSES[hover.cls];
    text(ctx, (hover.side === 'player' ? '🛡 ' : '☠ ') + hover.name + ' — ' + cls.title, inner + 14, boxY + 26, '800 16px Georgia, serif', '#ffffff');
    text(ctx, 'HP ' + hover.hp + '/' + hover.maxHp + '   ATK ' + hover.atk + '   DEF ' + hover.def
      + '   MOVE ' + cls.move + '   RANGE ' + cls.minRange + '–' + cls.maxRange,
      inner + 14, boxY + 50, '700 13.5px Verdana, sans-serif', '#e8dcc4');
    wrapText(ctx, cls.role, inner + 14, boxY + 72, width - 28, 16, 'italic 12.5px Verdana, sans-serif', '#cbbd9d');
  } else if (ui.hoverTile) {
    const terrain = TERRAIN[battle.grid[ui.hoverTile.y][ui.hoverTile.x]];
    text(ctx, '🗺 ' + terrain.name, inner + 14, boxY + 26, '800 16px Georgia, serif', '#ffffff');
    wrapText(ctx, terrain.blurb, inner + 14, boxY + 50, width - 28, 17, '700 13.5px Verdana, sans-serif', '#e8dcc4');
    text(ctx, ui.mode === 'move' ? 'Blue = move   Red = attack range' : 'Click a highlighted target, Esc to cancel',
      inner + 14, boxY + 90, '700 12.5px Verdana, sans-serif', '#8fc7ff');
  } else {
    text(ctx, 'Blue tiles: move.  Red tiles: attack range.', inner + 14, boxY + 30, '700 14px Verdana, sans-serif', '#e8dcc4');
    wrapText(ctx, 'Hover a foe for the damage forecast. Flank from opposite sides for +2 damage.',
      inner + 14, boxY + 54, width - 28, 17, '12.5px Verdana, sans-serif', '#cbbd9d');
  }

  // Battle log, newest last.
  const logY = boxY + 118;
  text(ctx, '📜 BATTLE LOG', inner, logY, '800 12px Verdana, sans-serif', '#d8a93b');
  const lines = battle.log.slice(-4);
  lines.forEach((line, i) => {
    const alpha = 0.55 + (i / Math.max(1, lines.length - 1)) * 0.45;
    ctx.save();
    ctx.globalAlpha = alpha;
    text(ctx, '· ' + line, inner, logY + 20 + i * 18, '12.5px Verdana, sans-serif', '#e8dcc4');
    ctx.restore();
  });
}

function drawBottomStrip(ctx, game) {
  const y = 662;
  panel(ctx, 16, y, 752, 48, 'rgba(29,22,16,0.92)');
  const legend = [
    ['F', 'Forest +2DEF'], ['H', 'Hill +range'], ['T', 'Fort heals'],
    ['W', 'River blocks'], ['L', 'Vent burns'], ['=', 'Bridge'],
  ];
  let x = 30;
  text(ctx, 'TERRAIN', x, y + 30, '800 11px Verdana, sans-serif', '#d8a93b');
  x += 62;
  for (const [ch, label] of legend) {
    ctx.fillStyle = { F: '#2c5731', H: '#8a9a58', T: '#7d7466', W: '#2e6d9e', L: '#4c4038', '=': '#8a6844' }[ch];
    roundRect(ctx, x, y + 12, 24, 24, 5);
    ctx.fill();
    text(ctx, ch === '=' ? '═' : ch, x + 12, y + 29, '800 13px Verdana, sans-serif', '#ffffff', 'center');
    text(ctx, label, x + 29, y + 29, '700 11.5px Verdana, sans-serif', '#e8dcc4');
    x += 29 + ctx.measureText(label).width + 14;
  }
  panel(ctx, PANEL_X, y, PANEL_W, 48, 'rgba(29,22,16,0.92)');
  text(ctx, 'Mouse: move & attack · Arrows/WASD + Enter · 1 ability · E wait · H help',
    PANEL_X + PANEL_W / 2, y + 30, '700 12.5px Verdana, sans-serif', '#cbbd9d', 'center');
  void game;
}

export function drawHud(ctx, game, time) {
  game.ui.buttons = [];
  drawTopBar(ctx, game, time);
  drawSidePanel(ctx, game, time);
  drawBottomStrip(ctx, game);
  if (game.battle.banner && time < game.battle.bannerUntil) {
    const remain = game.battle.bannerUntil - time;
    ctx.save();
    ctx.globalAlpha = Math.min(1, remain * 2);
    ctx.fillStyle = 'rgba(20,14,10,0.82)';
    roundRect(ctx, 190, 300, 410, 62, 14);
    ctx.fill();
    ctx.strokeStyle = '#d8a93b';
    ctx.lineWidth = 2;
    ctx.stroke();
    text(ctx, game.battle.banner, 395, 340, '800 28px Georgia, serif', '#f2d06b', 'center');
    ctx.restore();
  }
}

function overlayBackdrop(ctx) {
  ctx.fillStyle = 'rgba(12,9,7,0.72)';
  ctx.fillRect(0, 0, 1280, 720);
}

export function drawTitle(ctx, game, time) {
  overlayBackdrop(ctx);
  panel(ctx, 300, 92, 680, 536, 'rgba(36,27,20,0.97)');
  text(ctx, '⚔', 640, 168, '44px Georgia, serif', '#d8a93b', 'center');
  text(ctx, 'ASHEN BANNER', 640, 228, '800 58px Georgia, serif', '#f2d06b', 'center');
  text(ctx, 'A TURN-BASED TACTICS CAMPAIGN', 640, 258, '800 15px Verdana, sans-serif', '#e8dcc4', 'center');
  wrapText(ctx, 'Lead six heroes through four battles — a broken ford, a haunted pinewood, burning vents, and the Ash Warlord’s keep. '
    + 'Every unit acts in initiative order: move on the blue tiles, strike inside the red range, flank for bonus damage, and level up between missions.',
    370, 292, 540, 21, '15px Verdana, sans-serif', '#e8dcc4', 'center');
  // The party, lined up.
  const heroes = game.battle.units.filter((u) => u.side === 'player');
  heroes.forEach((hero, i) => {
    const x = 408 + i * 93;
    drawUnitFigure(ctx, { ...hero, acted: false, flash: 0 }, x, 428, 1.15, time, { noBars: true });
    text(ctx, hero.name.split(' ').pop(), x, 472, '800 12.5px Verdana, sans-serif', '#ffffff', 'center');
    text(ctx, CLASSES[hero.cls].title, x, 489, '11px Verdana, sans-serif', '#b8a888', 'center');
  });
  button(ctx, game, 'start', 470, 512, 340, 56, '▶  BEGIN THE CAMPAIGN', { primary: true, fontSize: 19 });
  text(ctx, 'Mouse or keyboard · H for help · M to mute', 640, 598, '700 12.5px Verdana, sans-serif', '#b8a888', 'center');
}

export function drawHelp(ctx, game) {
  overlayBackdrop(ctx);
  panel(ctx, 270, 70, 740, 580, 'rgba(36,27,20,0.98)');
  text(ctx, 'HOW TO COMMAND', 640, 122, '800 34px Georgia, serif', '#f2d06b', 'center');
  const rows = [
    ['Turn order', 'Units act fastest-first (top bar). On your hero’s activation: move, then attack, use an ability, or Wait.'],
    ['Move & range', 'Blue tiles are reachable moves (terrain costs apply). Red tiles are weapon range. Hover a foe to preview damage, hit %, crit and counterattack before you commit.'],
    ['Terrain', 'Forest +2 DEF/+18 evade · Hill +1 DEF and +1 range for bows/magic · Fort +3 DEF and heals · River & crag block · Ember vents burn.'],
    ['Flanking', 'Attack with an ally on the foe’s opposite side: +2 damage, +8 hit, +10 crit.'],
    ['Abilities', 'Each class has one (button or key 1): Shield Wall, Banner Charge, Arrow Volley, Ember Nova, Dawn Mend, Ashen Venom. Cooldowns tick per activation.'],
    ['Growth', 'Hits, heals and kills earn XP. Level-ups raise HP/ATK/DEF and carry through all 4 missions. Win by defeating every foe; lose if all heroes fall.'],
    ['Keys', 'Arrows/WASD move cursor · Enter/Space confirm · 1 ability · E wait · U undo move · Esc cancel · H help · M mute · R restart mission.'],
  ];
  let y = 156;
  for (const [label, body] of rows) {
    text(ctx, label, 316, y, '800 15px Georgia, serif', '#ffd166');
    y = wrapText(ctx, body, 446, y, 520, 19, '13.5px Verdana, sans-serif', '#e8dcc4') + 10;
  }
  button(ctx, game, 'close-help', 530, 588, 220, 44, 'Back to battle', { primary: true });
}

export function drawEndScreen(ctx, game, time) {
  const { battle, campaign } = game;
  overlayBackdrop(ctx);
  const victory = battle.result === 'victory';
  const finalMission = battle.missionIndex >= 3;
  panel(ctx, 320, 110, 640, 500, 'rgba(36,27,20,0.97)');
  text(ctx, victory ? '🏆' : '💀', 640, 186, '46px Georgia, serif', '#f2d06b', 'center');
  text(ctx, victory ? (finalMission ? 'THE BANNER RISES!' : 'VICTORY!') : 'THE BANNER FALLS',
    640, 242, '800 44px Georgia, serif', victory ? '#f2d06b' : '#ff8a75', 'center');
  const sub = victory
    ? (finalMission
      ? 'The Ash Warlord is defeated and Bannerfall Keep is free. Campaign complete!'
      : battle.mission.name + ' is won in ' + battle.round + ' rounds (par ' + battle.mission.par + ').')
    : 'Your heroes have fallen on ' + battle.mission.name + '. Regroup and try the map again — terrain is your ally.';
  wrapText(ctx, sub, 390, 276, 500, 21, '15px Verdana, sans-serif', '#e8dcc4', 'center');
  text(ctx, 'Score ' + campaign.score + '   ·   Mission ' + (battle.missionIndex + 1) + ' of 4   ·   Rounds ' + battle.round,
    640, 336, '800 16px Verdana, sans-serif', '#ffffff', 'center');
  // Party report: levels and health carried forward.
  const heroes = battle.units.filter((u) => u.side === 'player');
  heroes.forEach((hero, i) => {
    const x = 416 + i * 90;
    ctx.save();
    if (hero.hp <= 0) ctx.globalAlpha = 0.4;
    drawUnitFigure(ctx, { ...hero, acted: false, flash: 0 }, x, 404, 1.05, time, { noBars: true, still: true });
    ctx.restore();
    text(ctx, hero.name.split(' ').pop(), x, 444, '800 12px Verdana, sans-serif', '#ffffff', 'center');
    text(ctx, 'Lv ' + hero.level + ' · ' + hero.kills + ' kills', x, 461, '11px Verdana, sans-serif', '#ffd166', 'center');
    hpBar(ctx, x - 34, 468, 68, hero, 12);
  });
  if (victory && !finalMission) {
    button(ctx, game, 'next-mission', 450, 506, 380, 54, '▶  NEXT MISSION', { primary: true, fontSize: 18 });
  } else if (victory) {
    button(ctx, game, 'play-again', 450, 506, 380, 54, '↻  PLAY CAMPAIGN AGAIN', { primary: true, fontSize: 18 });
  } else {
    button(ctx, game, 'retry', 450, 506, 380, 54, '↻  RETRY MISSION', { primary: true, fontSize: 18 });
  }
  text(ctx, 'Press Enter to continue', 640, 588, '700 12.5px Verdana, sans-serif', '#b8a888', 'center');
}

export { shade };
