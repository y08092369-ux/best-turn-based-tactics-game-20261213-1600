// Drawing the battlefield: terrain with character, movement and attack
// overlays that never hide the board, and units whose class reads from
// their silhouette — shield, bow, staff, spear, dagger, horns, bulk.

import { BOARD_H, BOARD_W, BOARD_X, BOARD_Y, CLASSES, TILE } from './config.js';
import { tileCenter } from './effects.js';

export function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

// Stable per-tile pseudo-randomness so grass and stones never flicker.
function hash(x, y, salt) {
  let n = (x * 374761393 + y * 668265263 + salt * 1274126177) | 0;
  n = (n ^ (n >> 13)) | 0;
  n = Math.imul(n, 1274126177);
  return ((n ^ (n >> 16)) >>> 0) / 4294967295;
}

const BASE = {
  '.': ['#5d8a4a', '#557f44'],
  R: ['#9a8a70', '#8f7f66'],
  F: ['#3f6b3c', '#396335'],
  H: ['#8a9a58', '#7f8f50'],
  T: ['#7d7466', '#726a5c'],
  S: ['#b09a72', '#a48e68'],
  '=': ['#6d87a0', '#637d96'],
  W: ['#2e6d9e', '#2a648f'],
  M: ['#6b6f78', '#61656e'],
  L: ['#4c4038', '#443931'],
};

function drawTerrainTile(ctx, ch, x, y, time) {
  const px = BOARD_X + x * TILE;
  const py = BOARD_Y + y * TILE;
  const colors = BASE[ch] || BASE['.'];
  ctx.fillStyle = colors[(x + y) % 2];
  ctx.fillRect(px, py, TILE, TILE);
  ctx.save();
  ctx.beginPath();
  ctx.rect(px, py, TILE, TILE);
  ctx.clip();

  if (ch === '.' || ch === 'F' || ch === 'H') {
    ctx.strokeStyle = 'rgba(220,240,180,0.35)';
    ctx.lineWidth = 1.4;
    for (let i = 0; i < 7; i++) {
      const gx = px + 6 + hash(x, y, i) * 50;
      const gy = py + 10 + hash(x, y, i + 20) * 46;
      ctx.beginPath();
      ctx.moveTo(gx, gy);
      ctx.quadraticCurveTo(gx + 2, gy - 6, gx + 4 + hash(x, y, i + 40) * 3, gy - 9);
      ctx.stroke();
    }
    if (hash(x, y, 99) > 0.72 && ch === '.') {
      ctx.fillStyle = hash(x, y, 98) > 0.5 ? '#f2d06b' : '#e8a7c3';
      for (let i = 0; i < 4; i++) {
        ctx.beginPath();
        ctx.arc(px + 12 + hash(x, y, i + 60) * 38, py + 12 + hash(x, y, i + 70) * 38, 2.2, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
  if (ch === 'F') {
    for (const [ox, oy, s] of [[16, 34, 1], [38, 26, 1.25], [30, 46, 0.9]]) {
      ctx.fillStyle = '#5a3d26';
      ctx.fillRect(px + ox - 2.5, py + oy, 5, 12);
      for (let layer = 0; layer < 3; layer++) {
        const w = (22 - layer * 5) * s;
        const top = py + oy - 22 * s + layer * 8 * s;
        ctx.fillStyle = ['#24492a', '#2c5731', '#35683a'][layer];
        ctx.beginPath();
        ctx.moveTo(px + ox - w / 2, top + 14 * s);
        ctx.lineTo(px + ox, top);
        ctx.lineTo(px + ox + w / 2, top + 14 * s);
        ctx.closePath();
        ctx.fill();
      }
    }
  }
  if (ch === 'H') {
    ctx.strokeStyle = 'rgba(70,80,40,0.55)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.arc(px + TILE / 2, py + TILE + 6, 16 + i * 13, Math.PI * 1.15, Math.PI * 1.85);
      ctx.stroke();
    }
    ctx.fillStyle = '#c9cf9e';
    ctx.beginPath();
    ctx.moveTo(px + 18, py + 34); ctx.lineTo(px + 31, py + 14); ctx.lineTo(px + 45, py + 34); ctx.closePath();
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,240,0.8)';
    ctx.beginPath();
    ctx.moveTo(px + 26, py + 22); ctx.lineTo(px + 31, py + 14); ctx.lineTo(px + 36, py + 22); ctx.closePath();
    ctx.fill();
  }
  if (ch === 'W' || ch === '=') {
    ctx.strokeStyle = 'rgba(190,230,255,0.55)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 3; i++) {
      const wy = py + 14 + i * 18 + Math.sin(time * 1.6 + x + i) * 2;
      ctx.beginPath();
      for (let s = 0; s <= 4; s++) {
        const wx = px + 4 + s * 14;
        const yy = wy + Math.sin(time * 2 + s * 1.4 + y) * 2.4;
        if (s === 0) ctx.moveTo(wx, yy); else ctx.lineTo(wx, yy);
      }
      ctx.stroke();
    }
  }
  if (ch === '=') {
    ctx.fillStyle = '#8a6844';
    ctx.fillRect(px, py + 8, TILE, TILE - 16);
    ctx.fillStyle = '#9c7850';
    for (let i = 0; i < 5; i++) ctx.fillRect(px + 3 + i * 12, py + 10, 9, TILE - 20);
    ctx.fillStyle = '#6d4f30';
    ctx.fillRect(px, py + 6, TILE, 5);
    ctx.fillRect(px, py + TILE - 11, TILE, 5);
  }
  if (ch === 'R' || ch === 'T') {
    ctx.fillStyle = 'rgba(60,50,38,0.35)';
    for (let i = 0; i < 6; i++) {
      ctx.beginPath();
      ctx.ellipse(px + 8 + hash(x, y, i + 5) * 46, py + 8 + hash(x, y, i + 15) * 46, 5 + hash(x, y, i) * 5, 3.5, hash(x, y, i + 30), 0, Math.PI * 2);
      ctx.fill();
    }
  }
  if (ch === 'T') {
    ctx.fillStyle = '#8d8474';
    ctx.fillRect(px + 4, py + 4, TILE - 8, 12);
    ctx.fillRect(px + 4, py + TILE - 16, TILE - 8, 12);
    ctx.fillStyle = '#a39a86';
    for (let i = 0; i < 4; i++) {
      ctx.fillRect(px + 6 + i * 14, py + 1, 9, 8);
      ctx.fillRect(px + 6 + i * 14, py + TILE - 9, 9, 8);
    }
    // The banner itself: gold on deep red, gently waving.
    const wave = Math.sin(time * 3 + x) * 2;
    ctx.strokeStyle = '#4c3a26';
    ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.moveTo(px + TILE / 2, py + 8); ctx.lineTo(px + TILE / 2, py + 34); ctx.stroke();
    ctx.fillStyle = '#a33327';
    ctx.beginPath();
    ctx.moveTo(px + TILE / 2, py + 9);
    ctx.quadraticCurveTo(px + TILE / 2 + 12, py + 11 + wave, px + TILE / 2 + 19, py + 15 + wave);
    ctx.quadraticCurveTo(px + TILE / 2 + 10, py + 19, px + TILE / 2, py + 21);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#f2d06b';
    ctx.beginPath(); ctx.arc(px + TILE / 2 + 7, py + 15 + wave * 0.4, 2.6, 0, Math.PI * 2); ctx.fill();
  }
  if (ch === 'M') {
    ctx.fillStyle = '#565b64';
    ctx.beginPath();
    ctx.moveTo(px + 2, py + TILE); ctx.lineTo(px + 24, py + 12); ctx.lineTo(px + 42, py + TILE); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#767c88';
    ctx.beginPath();
    ctx.moveTo(px + 24, py + TILE); ctx.lineTo(px + 44, py + 20); ctx.lineTo(px + TILE - 2, py + TILE); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#eef2f5';
    ctx.beginPath();
    ctx.moveTo(px + 18, py + 24); ctx.lineTo(px + 24, py + 12); ctx.lineTo(px + 30, py + 24); ctx.lineTo(px + 24, py + 20); ctx.closePath(); ctx.fill();
  }
  if (ch === 'S') {
    ctx.strokeStyle = 'rgba(90,70,45,0.4)';
    ctx.lineWidth = 1.6;
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.arc(px + 14 + i * 17, py + 22 + i * 13, 11, Math.PI * 0.15, Math.PI * 0.85);
      ctx.stroke();
    }
  }
  if (ch === 'L') {
    const pulse = 0.65 + Math.sin(time * 3.2 + x * 2 + y) * 0.3;
    ctx.strokeStyle = 'rgba(30,20,16,0.8)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(px + 8, py + 44); ctx.lineTo(px + 24, py + 30); ctx.lineTo(px + 34, py + 40); ctx.lineTo(px + 52, py + 22);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,' + Math.round(110 + pulse * 70) + ',40,' + pulse + ')';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(px + 10, py + 43); ctx.lineTo(px + 24, py + 31); ctx.lineTo(px + 34, py + 39); ctx.lineTo(px + 50, py + 24);
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,170,60,' + pulse + ')';
    ctx.beginPath(); ctx.arc(px + 31, py + 35, 4.5, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
  ctx.strokeStyle = 'rgba(24,30,20,0.28)';
  ctx.lineWidth = 1;
  ctx.strokeRect(px + 0.5, py + 0.5, TILE - 1, TILE - 1);
}

function drawWeapon(ctx, weapon, color, trim) {
  ctx.save();
  ctx.lineCap = 'round';
  if (weapon === 'sword' || weapon === 'greatsword') {
    const len = weapon === 'greatsword' ? 30 : 23;
    ctx.strokeStyle = '#e8edf2'; ctx.lineWidth = 3.4;
    ctx.beginPath(); ctx.moveTo(11, 2); ctx.lineTo(11 + len * 0.55, -len * 0.8); ctx.stroke();
    ctx.strokeStyle = '#8a6844'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(6, 7); ctx.lineTo(15, -2); ctx.stroke();
  } else if (weapon === 'spear') {
    ctx.strokeStyle = '#8a6844'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(8, 14); ctx.lineTo(20, -24); ctx.stroke();
    ctx.fillStyle = '#e8edf2';
    ctx.beginPath(); ctx.moveTo(20, -31); ctx.lineTo(16, -20); ctx.lineTo(24, -20); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#2e9e8f';
    ctx.beginPath(); ctx.moveTo(18, -19); ctx.lineTo(27, -14); ctx.lineTo(18, -11); ctx.closePath(); ctx.fill();
  } else if (weapon === 'bow' || weapon === 'crossbow') {
    ctx.strokeStyle = '#6d4f30'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(15, -6, 15, -1.25, 1.25); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.lineWidth = 1.2;
    const topX = 15 + Math.cos(-1.25) * 15;
    const topY = -6 + Math.sin(-1.25) * 15;
    const botX = 15 + Math.cos(1.25) * 15;
    const botY = -6 + Math.sin(1.25) * 15;
    ctx.beginPath(); ctx.moveTo(topX, topY); ctx.lineTo(botX, botY); ctx.stroke();
    ctx.strokeStyle = '#f5e6c4'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(2, -6); ctx.lineTo(27, -6); ctx.stroke();
  } else if (weapon === 'staff' || weapon === 'wand') {
    ctx.strokeStyle = '#5a3d26'; ctx.lineWidth = 3.2;
    ctx.beginPath(); ctx.moveTo(12, 15); ctx.lineTo(17, -22); ctx.stroke();
    const glow = ctx.createRadialGradient(18, -26, 1, 18, -26, 11);
    glow.addColorStop(0, '#fff3cf');
    glow.addColorStop(0.5, weapon === 'staff' ? 'rgba(255,140,50,0.9)' : 'rgba(180,120,255,0.9)');
    glow.addColorStop(1, 'rgba(255,120,40,0)');
    ctx.fillStyle = glow;
    ctx.beginPath(); ctx.arc(18, -26, 11, 0, Math.PI * 2); ctx.fill();
  } else if (weapon === 'mace') {
    ctx.strokeStyle = '#8a6844'; ctx.lineWidth = 3.2;
    ctx.beginPath(); ctx.moveTo(10, 8); ctx.lineTo(19, -12); ctx.stroke();
    ctx.fillStyle = '#f2d06b';
    ctx.beginPath(); ctx.arc(20, -15, 6.5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fff3cf';
    ctx.beginPath(); ctx.arc(18, -17, 2.2, 0, Math.PI * 2); ctx.fill();
  } else if (weapon === 'dagger') {
    ctx.strokeStyle = '#e8edf2'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(11, 4); ctx.lineTo(22, -7); ctx.stroke();
    ctx.strokeStyle = '#4c3a26';
    ctx.beginPath(); ctx.moveTo(7, 8); ctx.lineTo(13, 1); ctx.stroke();
  } else if (weapon === 'scythe') {
    ctx.strokeStyle = '#3c3430'; ctx.lineWidth = 3.2;
    ctx.beginPath(); ctx.moveTo(10, 15); ctx.lineTo(17, -24); ctx.stroke();
    ctx.strokeStyle = '#cfe8ec'; ctx.lineWidth = 3.4;
    ctx.beginPath(); ctx.arc(8, -24, 13, -0.4, 1.5); ctx.stroke();
  } else if (weapon === 'club' || weapon === 'fist') {
    ctx.strokeStyle = '#6d4f30'; ctx.lineWidth = 6;
    ctx.beginPath(); ctx.moveTo(11, 6); ctx.lineTo(20, -13); ctx.stroke();
    ctx.fillStyle = color;
    ctx.beginPath(); ctx.arc(21, -15, 7, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
  void trim;
}

export function drawUnitFigure(ctx, unit, px, py, scale, time, options = {}) {
  const cls = CLASSES[unit.cls];
  const bob = options.still ? 0 : Math.sin(time * 2.4 + unit.uid * 1.7) * 1.4;
  ctx.save();
  ctx.translate(px, py + bob);
  ctx.scale(scale, scale);
  if (unit.acted && options.dimActed) ctx.globalAlpha = 0.62;

  // Ground shadow and side ring.
  ctx.fillStyle = 'rgba(15,20,14,0.35)';
  ctx.beginPath(); ctx.ellipse(0, 21, 17, 6, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = unit.side === 'player' ? '#57b6ff' : '#ff6a55';
  ctx.lineWidth = 2.6;
  ctx.beginPath(); ctx.ellipse(0, 20, 17, 6.5, 0, 0, Math.PI * 2); ctx.stroke();

  if (unit.cls === 'wolf') {
    // A four-legged silhouette: body, head, ears, tail, cinder mane.
    ctx.fillStyle = cls.color;
    ctx.beginPath(); ctx.ellipse(-2, 6, 19, 10, 0, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(16, -2, 9, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath();
    ctx.moveTo(11, -9); ctx.lineTo(13, -17); ctx.lineTo(17, -10);
    ctx.moveTo(18, -10); ctx.lineTo(22, -17); ctx.lineTo(24, -8);
    ctx.fill();
    ctx.strokeStyle = cls.color; ctx.lineWidth = 5; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-19, 2); ctx.quadraticCurveTo(-28, -6, -25, -14); ctx.stroke();
    ctx.lineWidth = 4.5;
    for (const lx of [-13, -5, 8, 15]) {
      ctx.beginPath(); ctx.moveTo(lx, 12); ctx.lineTo(lx, 21); ctx.stroke();
    }
    ctx.fillStyle = '#ff9a3c';
    for (let i = 0; i < 4; i++) {
      ctx.beginPath();
      ctx.moveTo(2 + i * 5, -4);
      ctx.lineTo(5 + i * 5, -13 - (i % 2) * 3);
      ctx.lineTo(8 + i * 5, -4);
      ctx.closePath(); ctx.fill();
    }
    ctx.fillStyle = '#ffe08a';
    ctx.beginPath(); ctx.arc(19, -4, 1.9, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#2b1c20';
    ctx.beginPath(); ctx.arc(24.5, 0, 2.2, 0, Math.PI * 2); ctx.fill();
  } else {
    const bulky = unit.cls === 'golem' || unit.cls === 'husk' || unit.cls === 'warlord';
    const halfW = bulky ? 16 : 12.5;
    // Cloak / armour body.
    const bodyGrad = ctx.createLinearGradient(0, -14, 0, 21);
    bodyGrad.addColorStop(0, cls.color);
    bodyGrad.addColorStop(1, shade(cls.color, -38));
    ctx.fillStyle = bodyGrad;
    ctx.beginPath();
    ctx.moveTo(-halfW, 20);
    ctx.quadraticCurveTo(-halfW - 2, -2, -7, -11);
    ctx.lineTo(7, -11);
    ctx.quadraticCurveTo(halfW + 2, -2, halfW, 20);
    ctx.quadraticCurveTo(0, 24, -halfW, 20);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(20,16,12,0.45)';
    ctx.lineWidth = 1.4;
    ctx.stroke();
    // Belt and trim.
    ctx.fillStyle = cls.trim;
    ctx.fillRect(-halfW + 2, 8, halfW * 2 - 4, 3.4);
    ctx.fillStyle = '#f2d06b';
    ctx.fillRect(-3, 7.4, 6, 4.6);
    // Shoulder pads.
    ctx.fillStyle = shade(cls.color, 26);
    ctx.beginPath(); ctx.arc(-10, -8, bulky ? 7.5 : 5.8, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(10, -8, bulky ? 7.5 : 5.8, 0, Math.PI * 2); ctx.fill();
    // Head: skin for heroes, ash-grey for the enemy host.
    ctx.fillStyle = unit.side === 'player' ? '#eec39a' : '#b8a89a';
    ctx.beginPath(); ctx.arc(0, -17, 8.6, 0, Math.PI * 2); ctx.fill();
    if (unit.side === 'enemy') {
      // Horns mark the foe at a glance.
      ctx.fillStyle = '#e8dcc8';
      ctx.beginPath();
      ctx.moveTo(-7, -22); ctx.quadraticCurveTo(-14, -28, -13, -34); ctx.quadraticCurveTo(-8, -29, -4, -25); ctx.closePath();
      ctx.moveTo(7, -22); ctx.quadraticCurveTo(14, -28, 13, -34); ctx.quadraticCurveTo(8, -29, 4, -25); ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#ff5340';
      ctx.beginPath(); ctx.arc(-3, -17, 1.7, 0, Math.PI * 2); ctx.arc(3, -17, 1.7, 0, Math.PI * 2); ctx.fill();
    } else {
      // Hood / helm arc in class colour, with a plume for the knight.
      ctx.fillStyle = cls.color;
      ctx.beginPath(); ctx.arc(0, -18.5, 9.2, Math.PI * 1.02, Math.PI * 1.98); ctx.fill();
      ctx.fillRect(-9.2, -19.5, 18.4, 3.4);
      if (unit.cls === 'knight' || unit.cls === 'lancer') {
        ctx.fillStyle = unit.cls === 'knight' ? '#d64545' : '#2e9e8f';
        ctx.beginPath();
        ctx.moveTo(0, -27); ctx.quadraticCurveTo(9, -30, 12, -22); ctx.quadraticCurveTo(5, -23, 0, -22); ctx.closePath(); ctx.fill();
      }
      ctx.fillStyle = '#33241a';
      ctx.beginPath(); ctx.arc(-3, -16.5, 1.4, 0, Math.PI * 2); ctx.arc(3, -16.5, 1.4, 0, Math.PI * 2); ctx.fill();
    }
    if (unit.cls === 'knight' || unit.cls === 'warlord') {
      // The big shield: this unit is the wall.
      ctx.fillStyle = unit.cls === 'knight' ? '#2f5d8f' : '#6d2222';
      ctx.beginPath();
      ctx.moveTo(-19, -8); ctx.lineTo(-7, -8); ctx.lineTo(-7, 6);
      ctx.quadraticCurveTo(-13, 15, -19, 6);
      ctx.closePath(); ctx.fill();
      ctx.strokeStyle = '#f2d06b'; ctx.lineWidth = 1.8; ctx.stroke();
      ctx.fillStyle = '#f2d06b';
      ctx.beginPath(); ctx.arc(-13, 0, 3, 0, Math.PI * 2); ctx.fill();
    }
    drawWeapon(ctx, cls.weapon, cls.color, cls.trim);
    // Class glyph badge on the chest.
    ctx.fillStyle = 'rgba(18,14,10,0.72)';
    ctx.beginPath(); ctx.arc(0, 1, 7.4, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = cls.trim; ctx.lineWidth = 1.3; ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.font = '800 10px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(cls.glyph, 0, 1.5);
  }

  if (unit.flash > 0) {
    ctx.globalAlpha = Math.min(0.75, unit.flash);
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(0, -4, 22, 0, Math.PI * 2); ctx.fill();
    ctx.globalAlpha = 1;
  }
  ctx.restore();

  if (!options.noBars) drawUnitBars(ctx, unit, px, py);
}

function drawUnitBars(ctx, unit, px, py) {
  const w = 46;
  const x = px - w / 2;
  const y = py + 25;
  ctx.fillStyle = 'rgba(12,12,10,0.78)';
  roundRect(ctx, x - 1, y - 1, w + 2, 10, 3);
  ctx.fill();
  const frac = Math.max(0, unit.hp / unit.maxHp);
  ctx.fillStyle = frac > 0.5 ? '#62c95e' : frac > 0.28 ? '#e8b93e' : '#e0524a';
  if (frac > 0) {
    roundRect(ctx, x, y, Math.max(4, w * frac), 8, 3);
    ctx.fill();
  }
  ctx.fillStyle = '#ffffff';
  ctx.font = '800 9px Verdana, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(unit.hp + '/' + unit.maxHp, px, y + 4.5);
  // Status pips: poison droplet, shield, level stars.
  let pipX = px - 20;
  ctx.font = '11px Verdana, sans-serif';
  ctx.textAlign = 'left';
  if (unit.poison > 0) { ctx.fillText('☠', pipX, py - 30); pipX += 13; }
  if (unit.shield > 0) { ctx.fillText('🛡', pipX, py - 30); pipX += 14; }
  if (unit.level > 1) {
    ctx.fillStyle = '#f2d06b';
    ctx.font = '800 9px Verdana, sans-serif';
    ctx.fillText('Lv' + unit.level, px + 12, py - 30);
  }
}

export function shade(hex, amount) {
  const n = parseInt(hex.slice(1), 16);
  const clamp = (v) => Math.max(0, Math.min(255, v));
  const r = clamp((n >> 16) + amount);
  const g = clamp(((n >> 8) & 255) + amount);
  const b = clamp((n & 255) + amount);
  return 'rgb(' + r + ',' + g + ',' + b + ')';
}

function overlayTile(ctx, x, y, fill, stroke) {
  const px = BOARD_X + x * TILE;
  const py = BOARD_Y + y * TILE;
  ctx.fillStyle = fill;
  ctx.fillRect(px + 1.5, py + 1.5, TILE - 3, TILE - 3);
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 1.6;
    ctx.strokeRect(px + 2, py + 2, TILE - 4, TILE - 4);
  }
}

export function drawBoard(ctx, game, time) {
  const { battle, ui } = game;
  // Board frame with a carved-wood feel.
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.55)';
  ctx.shadowBlur = 18;
  ctx.shadowOffsetY = 6;
  ctx.fillStyle = '#3a2c1e';
  roundRect(ctx, BOARD_X - 8, BOARD_Y - 8, BOARD_W * TILE + 16, BOARD_H * TILE + 16, 12);
  ctx.fill();
  ctx.restore();
  ctx.strokeStyle = '#8a6844';
  ctx.lineWidth = 2;
  roundRect(ctx, BOARD_X - 8, BOARD_Y - 8, BOARD_W * TILE + 16, BOARD_H * TILE + 16, 12);
  ctx.stroke();

  for (let y = 0; y < BOARD_H; y++) {
    for (let x = 0; x < BOARD_W; x++) drawTerrainTile(ctx, battle.grid[y][x], x, y, time);
  }

  // Attack range first (red), then movement (blue) on top of its own tiles,
  // so the two overlays read as one clear picture.
  if (ui.attackSet) {
    for (const tile of ui.attackSet) overlayTile(ctx, tile.x, tile.y, 'rgba(230,60,45,0.30)', 'rgba(255,110,90,0.55)');
  }
  if (ui.reachable && ui.mode === 'move') {
    for (const node of ui.reachable.values()) {
      if (node.x === ui.active?.x && node.y === ui.active?.y) continue;
      overlayTile(ctx, node.x, node.y, 'rgba(70,150,255,0.34)', 'rgba(140,200,255,0.6)');
    }
  }
  if (ui.abilitySet) {
    for (const tile of ui.abilitySet) overlayTile(ctx, tile.x, tile.y, 'rgba(190,110,255,0.30)', 'rgba(220,170,255,0.65)');
  }
  if (ui.areaPreview) {
    for (const tile of ui.areaPreview) overlayTile(ctx, tile.x, tile.y, 'rgba(255,170,40,0.48)', '#ffd166');
  }

  // Planned path: dotted gold line with a destination flag.
  if (ui.path && ui.path.length > 1) {
    ctx.save();
    ctx.strokeStyle = '#ffd166';
    ctx.lineWidth = 4;
    ctx.setLineDash([2, 9]);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ui.path.forEach((step, i) => {
      const { px, py } = tileCenter(step.x, step.y);
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    });
    ctx.stroke();
    ctx.setLineDash([]);
    const end = ui.path[ui.path.length - 1];
    const { px, py } = tileCenter(end.x, end.y);
    ctx.strokeStyle = '#fff3cf';
    ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.moveTo(px, py + 8); ctx.lineTo(px, py - 14); ctx.stroke();
    ctx.fillStyle = '#ffd166';
    ctx.beginPath(); ctx.moveTo(px, py - 14); ctx.lineTo(px + 13, py - 9); ctx.lineTo(px, py - 4); ctx.closePath(); ctx.fill();
    ctx.restore();
  }

  // Units, back rows first so fronts overlap naturally.
  const sorted = [...battle.units].filter((u) => u.hp > 0).sort((a, b) => a.drawY - b.drawY);
  for (const unit of sorted) {
    const { px, py } = tileCenter(unit.drawX, unit.drawY);
    const isActive = ui.active && unit.uid === ui.active.uid;
    if (isActive) {
      const pulse = 0.65 + Math.sin(time * 5) * 0.3;
      ctx.strokeStyle = 'rgba(255,209,102,' + pulse + ')';
      ctx.lineWidth = 3.4;
      roundRect(ctx, BOARD_X + unit.x * TILE + 2, BOARD_Y + unit.y * TILE + 2, TILE - 4, TILE - 4, 8);
      ctx.stroke();
      // Bouncing marker above the active unit.
      const bounce = Math.sin(time * 5) * 3;
      ctx.fillStyle = '#ffd166';
      ctx.beginPath();
      ctx.moveTo(px - 8, py - 52 + bounce);
      ctx.lineTo(px + 8, py - 52 + bounce);
      ctx.lineTo(px, py - 41 + bounce);
      ctx.closePath(); ctx.fill();
    }
    const scale = unit.cls === 'warlord' ? 1.22 : unit.cls === 'golem' ? 1.14 : 1;
    drawUnitFigure(ctx, unit, px + unit.lungeX, py + unit.lungeY, scale, time, { dimActed: true });
  }

  // Hover / keyboard cursor.
  const cursor = ui.hover || ui.cursor;
  if (cursor && game.screen === 'battle') {
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2.6;
    const px = BOARD_X + cursor.x * TILE;
    const py = BOARD_Y + cursor.y * TILE;
    const arm = 13;
    ctx.beginPath();
    for (const [cx, cy, dx, dy] of [[px, py, 1, 1], [px + TILE, py, -1, 1], [px, py + TILE, 1, -1], [px + TILE, py + TILE, -1, -1]]) {
      ctx.moveTo(cx + dx * 3, cy + dy * arm);
      ctx.lineTo(cx + dx * 3, cy + dy * 3);
      ctx.lineTo(cx + dx * arm, cy + dy * 3);
    }
    ctx.stroke();
  }

  // Enemy danger hint: skull over foes that can reach the active hero.
  if (ui.threatUids) {
    ctx.font = '15px Verdana, sans-serif';
    ctx.textAlign = 'center';
    for (const unit of battle.units) {
      if (unit.hp > 0 && ui.threatUids.has(unit.uid)) {
        const { px, py } = tileCenter(unit.x, unit.y);
        ctx.fillText('⚠', px + 21, py - 24);
      }
    }
  }
}
