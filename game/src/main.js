// Ashen Banner — main loop and turn orchestration. Owns the screen state
// (title, battle, help, end), the activation flow in initiative order,
// animation timing, and turning combat events into sight and sound.

import { SoundBank } from './audio.js';
import { applyAbility, applyStrike, endOfRound, startOfActivation } from './combat.js';
import { BOARD_H, BOARD_W, CLASSES, keyOf, manhattan } from './config.js';
import { chooseEnemyAction } from './enemy-ai.js';
import { Effects } from './effects.js';
import { buttonAt, keyCommand, logicalPoint, tileFromPoint } from './input.js';
import { abilityTiles, areaCross, attackTiles, forecast, inWeaponRange, pathTo, reachableTiles } from './pathfinding.js';
import { drawBoard } from './render-board.js';
import { drawEndScreen, drawHelp, drawHud, drawTitle } from './render-ui.js';
import { stageShot } from './shots.js';
import {
  activeUnit, battleResult, createCampaign, initiativeOrder, livingUnits,
  pushLog, saveRoster, startMission, unitAt,
} from './state.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusLine = document.getElementById('status');

class Game {
  constructor() {
    this.campaign = createCampaign();
    this.battle = startMission(this.campaign, 0);
    this.screen = 'title';
    this.returnScreen = 'battle';
    this.effects = new Effects();
    this.sound = new SoundBank();
    this.time = 0;
    this.pending = [];
    this.moveAnim = null;
    this.moteTimer = 0;
    this.ui = {
      buttons: [],
      mouse: null,
      hover: null,
      cursor: { x: 1, y: 4 },
      mode: 'move',
      active: null,
      reachable: null,
      attackSet: null,
      abilitySet: null,
      areaPreview: null,
      path: null,
      forecast: null,
      hoverUnit: null,
      hoverTile: null,
      threatUids: new Set(),
      canUndo: false,
      busy: false,
    };
    this.refreshOverlays();
  }

  schedule(delay, fn) {
    this.pending.push({ at: this.time + delay, fn });
  }

  get busy() {
    return Boolean(this.moveAnim) || this.pending.length > 0;
  }

  banner(text, seconds = 1.4) {
    this.battle.banner = text;
    this.battle.bannerUntil = this.time + seconds;
  }

  announce(text) {
    if (statusLine) statusLine.textContent = text;
  }

  // ---- mission flow -----------------------------------------------------

  beginCampaign() {
    this.campaign = createCampaign();
    this.loadMission(0);
    this.sound.startMusic();
  }

  loadMission(index) {
    this.campaign.missionIndex = index;
    this.battle = startMission(this.campaign, index);
    this.screen = 'battle';
    this.pending = [];
    this.moveAnim = null;
    this.effects = new Effects();
    this.banner(this.battle.mission.name.split('·')[1]?.trim() || 'Battle!', 1.8);
    this.announce(this.battle.mission.name + '. ' + this.battle.mission.objective);
    this.beginActivation(true);
  }

  beginActivation(first = false) {
    const battle = this.battle;
    // Skip the fallen in the order.
    while (battle.orderIndex < battle.order.length) {
      const unit = activeUnit(battle);
      if (unit && unit.hp > 0) break;
      battle.orderIndex += 1;
    }
    if (battle.orderIndex >= battle.order.length) {
      this.newRound();
      return;
    }
    const unit = activeUnit(battle);
    unit.hasMoved = false;
    unit.movedTiles = 0;
    unit.prevPos = null;
    this.ui.mode = 'move';
    this.ui.cursor = { x: unit.x, y: unit.y };
    if (!first) {
      const events = startOfActivation(battle, unit);
      if (events.length) this.playEvents(events);
      if (this.checkBattleEnd()) return;
      if (unit.hp <= 0) {
        this.schedule(0.5, () => this.finishActivation());
        this.refreshOverlays();
        return;
      }
    }
    if (unit.side === 'player') {
      this.banner(unit.name + ' — your move', 1.1);
      this.sound.turn();
      this.announce(unit.name + ' to act. Blue tiles move, red tiles are attack range.');
    } else {
      this.banner(unit.name + ' advances…', 0.9);
      this.schedule(0.75, () => this.runEnemyTurn(unit));
    }
    this.refreshOverlays();
  }

  newRound() {
    const battle = this.battle;
    const events = endOfRound(battle);
    if (events.length) this.playEvents(events);
    if (this.checkBattleEnd()) return;
    battle.round += 1;
    for (const unit of battle.units) unit.acted = false;
    battle.order = initiativeOrder(battle);
    battle.orderIndex = 0;
    pushLog(battle, '— Round ' + battle.round + ' —');
    this.banner('ROUND ' + battle.round, 1.3);
    this.sound.turn();
    this.schedule(0.55, () => this.beginActivation());
    this.refreshOverlays();
  }

  finishActivation() {
    const unit = activeUnit(this.battle);
    if (unit) unit.acted = true;
    this.ui.mode = 'move';
    this.ui.areaPreview = null;
    this.ui.forecast = null;
    if (this.checkBattleEnd()) return;
    this.battle.orderIndex += 1;
    this.refreshOverlays();
    this.schedule(0.45, () => this.beginActivation());
  }

  checkBattleEnd() {
    const result = battleResult(this.battle);
    if (!result || this.screen === 'end') return Boolean(result);
    this.battle.result = result;
    if (result === 'victory' && !this.battle.scored) {
      this.battle.scored = true;
      const parBonus = Math.max(0, (this.battle.mission.par + 2 - this.battle.round) * 60);
      const survivorBonus = livingUnits(this.battle, 'player').length * 40;
      this.campaign.score += 400 + parBonus + survivorBonus;
      saveRoster(this.campaign, this.battle);
      this.sound.victory();
      this.effects.burst(6, 4, ['#ffd166', '#fff3cf', '#62c95e'], 60, 220);
    }
    if (result === 'defeat') this.sound.defeat();
    this.schedule(1.0, () => { this.screen = 'end'; });
    this.announce(result === 'victory' ? 'Victory!' : 'Defeat.');
    return true;
  }

  // ---- overlays the player reads ---------------------------------------

  refreshOverlays() {
    const ui = this.ui;
    const unit = activeUnit(this.battle);
    ui.active = unit;
    ui.busy = this.busy;
    ui.canUndo = Boolean(unit && unit.prevPos && ui.mode === 'action');
    ui.attackSet = null;
    ui.reachable = null;
    ui.abilitySet = null;
    ui.threatUids = new Set();
    if (!unit || unit.hp <= 0 || this.screen !== 'battle') return;
    if (unit.side === 'player') {
      ui.attackSet = attackTiles(this.battle, unit);
      if (ui.mode === 'move' && !unit.hasMoved) ui.reachable = reachableTiles(this.battle, unit);
      if (ui.mode === 'ability') ui.abilitySet = abilityTiles(this.battle, unit);
      // Warn about foes close enough to strike this hero next activation.
      for (const foe of livingUnits(this.battle, 'enemy')) {
        const reach = CLASSES[foe.cls].move + CLASSES[foe.cls].maxRange;
        if (manhattan(foe.x, foe.y, unit.x, unit.y) <= reach) ui.threatUids.add(foe.uid);
      }
    }
    this.updateHover(ui.hover);
  }

  updateHover(tile) {
    const ui = this.ui;
    ui.hover = tile;
    ui.hoverTile = tile;
    ui.hoverUnit = tile ? unitAt(this.battle, tile.x, tile.y) : null;
    ui.forecast = null;
    ui.areaPreview = null;
    ui.path = null;
    const unit = ui.active;
    if (!tile || !unit || unit.side !== 'player' || this.screen !== 'battle') return;
    if (ui.mode === 'move' && ui.reachable && ui.reachable.has(keyOf(tile.x, tile.y))) {
      ui.path = pathTo(ui.reachable, tile.x, tile.y);
    }
    const ability = CLASSES[unit.cls].ability;
    if (ui.mode === 'ability') {
      if (ability.kind === 'nova' || ability.kind === 'volley') {
        if (manhattan(unit.x, unit.y, tile.x, tile.y) <= ability.range) ui.areaPreview = areaCross(tile.x, tile.y);
      } else if (ui.hoverUnit && ui.hoverUnit.side === 'enemy'
        && manhattan(unit.x, unit.y, tile.x, tile.y) <= ability.range) {
        ui.forecast = {
          attacker: unit, defender: ui.hoverUnit, abilityName: ability.name,
          view: forecast(this.battle, unit, ui.hoverUnit, ability.power),
        };
      }
      return;
    }
    if (ui.hoverUnit && ui.hoverUnit.side === 'enemy' && inWeaponRange(this.battle, unit, ui.hoverUnit)) {
      ui.forecast = {
        attacker: unit, defender: ui.hoverUnit, abilityName: null,
        view: forecast(this.battle, unit, ui.hoverUnit),
      };
    }
  }

  // ---- actions ----------------------------------------------------------

  animateMove(unit, path, done) {
    if (!path || path.length <= 1) {
      unit.x = path ? path[0].x : unit.x;
      unit.y = path ? path[0].y : unit.y;
      unit.drawX = unit.x;
      unit.drawY = unit.y;
      done();
      return;
    }
    this.moveAnim = { unit, path, segment: 0, t: 0, done };
    this.sound.move();
  }

  playerMoveTo(tile) {
    const unit = this.ui.active;
    const path = pathTo(this.ui.reachable, tile.x, tile.y);
    if (!path) return;
    unit.prevPos = { x: unit.x, y: unit.y };
    this.ui.path = null;
    this.animateMove(unit, path, () => {
      unit.hasMoved = true;
      unit.movedTiles = path.length - 1;
      this.ui.mode = 'action';
      pushLog(this.battle, unit.name + ' moves to ' + tile.x + ',' + tile.y + '.');
      this.refreshOverlays();
    });
    this.refreshOverlays();
  }

  undoMove() {
    const unit = this.ui.active;
    if (!unit || !unit.prevPos || this.busy) return;
    unit.x = unit.prevPos.x;
    unit.y = unit.prevPos.y;
    unit.drawX = unit.x;
    unit.drawY = unit.y;
    unit.hasMoved = false;
    unit.movedTiles = 0;
    unit.prevPos = null;
    this.ui.mode = 'move';
    this.sound.select();
    this.refreshOverlays();
  }

  playerAttack(defender) {
    const unit = this.ui.active;
    const events = applyStrike(this.battle, unit, defender);
    this.playEvents(events);
    this.schedule(0.85, () => this.finishActivation());
    this.refreshOverlays();
  }

  playerAbility(tile) {
    const unit = this.ui.active;
    const ability = CLASSES[unit.cls].ability;
    const target = unitAt(this.battle, tile.x, tile.y);
    if (manhattan(unit.x, unit.y, tile.x, tile.y) > ability.range && ability.kind !== 'shield') return;
    if ((ability.kind === 'charge' || ability.kind === 'poison' || ability.kind === 'drain' || ability.kind === 'slam')
      && (!target || target.side !== 'enemy')) return;
    if (ability.kind === 'heal' && target && target.side !== 'player') return;
    const events = applyAbility(this.battle, unit, tile);
    this.ui.mode = 'action';
    this.playEvents(events);
    this.schedule(0.95, () => this.finishActivation());
    this.refreshOverlays();
  }

  runEnemyTurn(unit) {
    if (unit.hp <= 0 || this.screen !== 'battle') {
      this.finishActivation();
      return;
    }
    const action = chooseEnemyAction(this.battle, unit);
    this.animateMove(unit, action.path, () => {
      unit.hasMoved = true;
      unit.movedTiles = action.path ? action.path.length - 1 : 0;
      this.refreshOverlays();
      if (action.kind === 'attack') {
        const target = unitAt(this.battle, action.tile.x, action.tile.y);
        if (target) this.playEvents(applyStrike(this.battle, unit, target));
        this.schedule(0.9, () => this.finishActivation());
      } else if (action.kind === 'ability') {
        this.playEvents(applyAbility(this.battle, unit, action.tile));
        this.schedule(0.95, () => this.finishActivation());
      } else {
        pushLog(this.battle, unit.name + ' repositions and waits.');
        this.schedule(0.4, () => this.finishActivation());
      }
      this.refreshOverlays();
    });
    this.refreshOverlays();
  }

  // Turn combat events into animation, particles, text and sound.
  playEvents(events) {
    for (const event of events) {
      const target = event.target || event.unit;
      if (event.type === 'swing') {
        this.sound.swing(event.ranged);
        if (event.unit && event.target) {
          const dx = Math.sign(event.target.x - event.unit.x);
          const dy = Math.sign(event.target.y - event.unit.y);
          event.unit.lungeX = dx * 13;
          event.unit.lungeY = dy * 9;
          if (event.ranged) {
            this.effects.projectile(event.unit, event.target,
              CLASSES[event.unit.cls].weapon === 'bow' || CLASSES[event.unit.cls].weapon === 'crossbow' ? 'arrow' : 'fire');
          }
        }
      } else if (event.type === 'damage' && target) {
        this.sound.hit(false);
        this.effects.burst(target.x, target.y, ['#ff8a75', '#e0524a', '#ffd166'], 16, 120);
        this.effects.floater(target.x, target.y, event.text, '#ff9a85');
        this.effects.shake = Math.min(7, this.effects.shake + 3.5);
      } else if (event.type === 'crit' && target) {
        this.sound.hit(true);
        this.effects.floater(target.x, target.y, 'CRIT!', '#ffd166', true);
        this.effects.shake = 8;
      } else if (event.type === 'miss' && target) {
        this.sound.miss();
        this.effects.floater(target.x, target.y, 'MISS', '#cfe8ff');
      } else if (event.type === 'heal' && target) {
        this.sound.heal();
        this.effects.rising(target.x, target.y, '#8fe388');
        this.effects.floater(target.x, target.y, event.text, '#8fe388');
      } else if (event.type === 'shield' && target) {
        this.sound.shield();
        this.effects.ring(target.x, target.y, '#8fc7ff');
        this.effects.floater(target.x, target.y, 'GUARDED', '#8fc7ff');
      } else if (event.type === 'poison' && target) {
        this.sound.poison();
        this.effects.rising(target.x, target.y, '#b7e26b');
        this.effects.floater(target.x, target.y, 'POISONED', '#b7e26b');
      } else if (event.type === 'poisonTick' && target) {
        this.sound.poison();
        this.effects.floater(target.x, target.y, event.text, '#b7e26b');
      } else if (event.type === 'burst' && event.tile) {
        this.sound.fire();
        this.effects.burst(event.tile.x, event.tile.y, ['#ffb347', '#ff7a3c', '#ffe08a'], 20, 150);
      } else if (event.type === 'ability' && event.unit) {
        this.effects.floater(event.unit.x, event.unit.y, event.text, '#ffd166', true);
        this.effects.ring(event.unit.x, event.unit.y, '#ffd166');
      } else if (event.type === 'levelup' && event.unit) {
        this.sound.levelup();
        this.effects.rising(event.unit.x, event.unit.y, '#ffd166', 26);
        this.effects.floater(event.unit.x, event.unit.y, event.text, '#ffd166', true);
      } else if (event.type === 'death' && target) {
        this.sound.death();
        this.effects.burst(target.x, target.y, ['#e8dcc4', '#8a7a66', target.side === 'enemy' ? '#ff8a75' : '#8fc7ff'], 30, 160);
        this.effects.floater(target.x, target.y, 'FALLEN', '#ffffff', true);
        if (event.unit && event.unit.side === 'player') this.campaign.score += 100;
        if (target.side === 'player') this.effects.vignette = 0.55;
      }
    }
  }

  // ---- input ------------------------------------------------------------

  clickTile(tile) {
    if (this.screen !== 'battle' || this.busy || !tile) return;
    const unit = this.ui.active;
    if (!unit || unit.side !== 'player') return;
    this.ui.cursor = tile;
    if (this.ui.mode === 'ability') {
      this.playerAbility(tile);
      return;
    }
    const occupant = unitAt(this.battle, tile.x, tile.y);
    if (occupant && occupant.side === 'enemy' && inWeaponRange(this.battle, unit, occupant)) {
      this.playerAttack(occupant);
      return;
    }
    if (this.ui.mode === 'move' && this.ui.reachable
      && this.ui.reachable.has(keyOf(tile.x, tile.y))
      && !(tile.x === unit.x && tile.y === unit.y)) {
      this.playerMoveTo(tile);
      return;
    }
    if (occupant) {
      this.sound.select();
      this.updateHover(tile);
    }
  }

  pressButton(id) {
    const battleButtons = ['ability', 'wait', 'undo', 'help', 'mute'];
    if (this.screen === 'battle' && !battleButtons.includes(id)) return;
    if (this.screen === 'title' && id !== 'start') return;
    if (this.screen === 'help' && id !== 'close-help') return;
    if (this.screen === 'end' && !['next-mission', 'retry', 'play-again'].includes(id)) return;
    this.sound.ensure();
    if (id === 'start') { this.sound.select(); this.beginCampaign(); }
    else if (id === 'help') { this.returnScreen = this.screen; this.screen = 'help'; }
    else if (id === 'close-help') { this.screen = this.returnScreen === 'help' ? 'battle' : this.returnScreen; }
    else if (id === 'mute') { this.sound.toggleMute(); }
    else if (id === 'next-mission') { this.loadMission(this.battle.missionIndex + 1); }
    else if (id === 'retry') { this.loadMission(this.battle.missionIndex); }
    else if (id === 'play-again') { this.beginCampaign(); }
    else if (id === 'wait' && !this.busy) {
      const unit = this.ui.active;
      if (unit && unit.side === 'player') {
        pushLog(this.battle, unit.name + ' waits.');
        this.finishActivation();
      }
    } else if (id === 'undo') this.undoMove();
    else if (id === 'ability' && !this.busy) {
      const unit = this.ui.active;
      if (unit && unit.side === 'player' && unit.cooldown <= 0) {
        this.ui.mode = this.ui.mode === 'ability' ? (unit.hasMoved ? 'action' : 'move') : 'ability';
        this.sound.select();
        this.refreshOverlays();
      }
    }
    this.refreshOverlays();
  }

  handleKey(command) {
    if (!command) return;
    this.sound.ensure();
    if (command.type === 'mute') { this.sound.toggleMute(); return; }
    if (command.type === 'help') {
      if (this.screen === 'help') this.screen = this.returnScreen;
      else { this.returnScreen = this.screen; this.screen = 'help'; }
      return;
    }
    if (this.screen === 'title' && command.type === 'confirm') { this.beginCampaign(); return; }
    if (this.screen === 'end' && command.type === 'confirm') {
      if (this.battle.result === 'victory' && this.battle.missionIndex < 3) this.loadMission(this.battle.missionIndex + 1);
      else if (this.battle.result === 'victory') this.beginCampaign();
      else this.loadMission(this.battle.missionIndex);
      return;
    }
    if (this.screen !== 'battle') return;
    if (command.type === 'cursor') {
      this.ui.cursor = {
        x: Math.max(0, Math.min(BOARD_W - 1, this.ui.cursor.x + command.dx)),
        y: Math.max(0, Math.min(BOARD_H - 1, this.ui.cursor.y + command.dy)),
      };
      this.updateHover(this.ui.cursor);
    } else if (command.type === 'confirm') this.clickTile(this.ui.cursor);
    else if (command.type === 'cancel') {
      if (this.ui.mode === 'ability') {
        this.ui.mode = this.ui.active?.hasMoved ? 'action' : 'move';
        this.refreshOverlays();
      }
    } else if (command.type === 'ability') this.pressButton('ability');
    else if (command.type === 'wait') this.pressButton('wait');
    else if (command.type === 'undo') this.undoMove();
    else if (command.type === 'restart' && !this.busy) this.loadMission(this.battle.missionIndex);
  }

  // ---- frame ------------------------------------------------------------

  update(dt) {
    this.time += dt;
    const due = this.pending.filter((p) => p.at <= this.time);
    this.pending = this.pending.filter((p) => p.at > this.time);
    for (const item of due) item.fn();

    if (this.moveAnim) {
      const anim = this.moveAnim;
      anim.t += dt / 0.17;
      const from = anim.path[anim.segment];
      const to = anim.path[anim.segment + 1];
      if (to) {
        const t = Math.min(1, anim.t);
        anim.unit.drawX = from.x + (to.x - from.x) * t;
        anim.unit.drawY = from.y + (to.y - from.y) * t;
        if (anim.t >= 1) {
          anim.segment += 1;
          anim.t = 0;
          anim.unit.x = to.x;
          anim.unit.y = to.y;
          this.sound.move();
          if (anim.segment >= anim.path.length - 1) {
            anim.unit.drawX = anim.unit.x;
            anim.unit.drawY = anim.unit.y;
            const done = anim.done;
            this.moveAnim = null;
            done();
          }
        }
      }
    }

    for (const unit of this.battle.units) {
      unit.flash = Math.max(0, unit.flash - dt * 3.2);
      unit.lungeX *= Math.pow(0.0015, dt);
      unit.lungeY *= Math.pow(0.0015, dt);
      if (Math.abs(unit.lungeX) < 0.05) unit.lungeX = 0;
      if (Math.abs(unit.lungeY) < 0.05) unit.lungeY = 0;
    }

    // Drifting embers over the battlefield.
    this.moteTimer -= dt;
    if (this.moteTimer <= 0 && this.screen === 'battle') {
      this.moteTimer = 0.35;
      this.effects.rising(Math.floor(Math.random() * BOARD_W), BOARD_H - 1, 'rgba(255,190,110,0.8)', 1);
    }
    this.effects.update(dt);
    this.ui.busy = this.busy;
  }

  draw() {
    const bg = ctx.createLinearGradient(0, 0, 0, 720);
    bg.addColorStop(0, '#241a12');
    bg.addColorStop(0.55, '#1c2418');
    bg.addColorStop(1, '#141a12');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, 1280, 720);

    ctx.save();
    if (this.effects.shake > 0) {
      ctx.translate((Math.random() - 0.5) * this.effects.shake, (Math.random() - 0.5) * this.effects.shake);
    }
    drawBoard(ctx, this, this.time);
    this.effects.draw(ctx);
    ctx.restore();

    drawHud(ctx, this, this.time);
    if (this.screen === 'title') drawTitle(ctx, this, this.time);
    else if (this.screen === 'help') drawHelp(ctx, this);
    else if (this.screen === 'end') drawEndScreen(ctx, this, this.time);

    if (this.effects.vignette > 0) {
      const grad = ctx.createRadialGradient(640, 360, 260, 640, 360, 760);
      grad.addColorStop(0, 'rgba(160,30,20,0)');
      grad.addColorStop(1, 'rgba(160,30,20,' + this.effects.vignette + ')');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 1280, 720);
    }
  }
}

const game = new Game();

// Screenshot staging (?shot=1..4) poses real battle states for the dossier.
const params = new URLSearchParams(window.location.search);
if (params.has('shot')) stageShot(game, params.get('shot'));

canvas.addEventListener('mousemove', (event) => {
  const point = logicalPoint(canvas, event);
  game.ui.mouse = point;
  const tile = tileFromPoint(point.px, point.py);
  if (tile) {
    game.ui.cursor = tile;
    game.updateHover(tile);
  }
});
canvas.addEventListener('click', (event) => {
  game.sound.ensure();
  game.sound.startMusic();
  const point = logicalPoint(canvas, event);
  const id = buttonAt(game.ui.buttons, point.px, point.py);
  if (id) {
    game.pressButton(id);
    return;
  }
  game.clickTile(tileFromPoint(point.px, point.py));
});
window.addEventListener('keydown', (event) => {
  const command = keyCommand(event);
  if (command) {
    event.preventDefault();
    game.handleKey(command);
  }
});

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  game.update(dt);
  game.draw();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
