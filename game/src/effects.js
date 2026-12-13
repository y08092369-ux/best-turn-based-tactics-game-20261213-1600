// Particles, projectiles and floating combat text. The main loop spawns
// these from combat events; this module only moves and draws them.

import { BOARD_X, BOARD_Y, TILE } from './config.js';

export function tileCenter(x, y) {
  return { px: BOARD_X + x * TILE + TILE / 2, py: BOARD_Y + y * TILE + TILE / 2 };
}

export class Effects {
  constructor() {
    this.particles = [];
    this.floaters = [];
    this.projectiles = [];
    this.shake = 0;
    this.vignette = 0;
  }

  burst(x, y, colors, count = 18, speed = 130) {
    const { px, py } = tileCenter(x, y);
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const velocity = speed * (0.3 + Math.random() * 0.9);
      this.particles.push({
        px, py,
        vx: Math.cos(angle) * velocity,
        vy: Math.sin(angle) * velocity - 40,
        life: 0.45 + Math.random() * 0.5,
        age: 0,
        size: 2 + Math.random() * 4,
        color: colors[Math.floor(Math.random() * colors.length)],
        gravity: 220,
      });
    }
  }

  rising(x, y, color, count = 14) {
    const { px, py } = tileCenter(x, y);
    for (let i = 0; i < count; i++) {
      this.particles.push({
        px: px + (Math.random() - 0.5) * 38,
        py: py + 18,
        vx: (Math.random() - 0.5) * 24,
        vy: -55 - Math.random() * 65,
        life: 0.7 + Math.random() * 0.5,
        age: 0,
        size: 2.5 + Math.random() * 3.5,
        color,
        gravity: -30,
      });
    }
  }

  ring(x, y, color) {
    const { px, py } = tileCenter(x, y);
    for (let i = 0; i < 26; i++) {
      const angle = (i / 26) * Math.PI * 2;
      this.particles.push({
        px: px + Math.cos(angle) * 8,
        py: py + Math.sin(angle) * 8,
        vx: Math.cos(angle) * 95,
        vy: Math.sin(angle) * 95,
        life: 0.4,
        age: 0,
        size: 3,
        color,
        gravity: 0,
      });
    }
  }

  floater(x, y, text, color = '#ffffff', big = false) {
    const { px, py } = tileCenter(x, y);
    this.floaters.push({ px, py: py - 26, text, color, big, age: 0, life: big ? 1.5 : 1.1 });
  }

  projectile(from, to, kind) {
    const a = tileCenter(from.x, from.y);
    const b = tileCenter(to.x, to.y);
    this.projectiles.push({
      x0: a.px, y0: a.py - 12, x1: b.px, y1: b.py - 10,
      age: 0, life: kind === 'arrow' ? 0.32 : 0.42, kind,
    });
  }

  update(dt) {
    for (const list of [this.particles, this.floaters, this.projectiles]) {
      for (let i = list.length - 1; i >= 0; i--) {
        list[i].age += dt;
        if (list[i].age >= list[i].life) list.splice(i, 1);
      }
    }
    for (const p of this.particles) {
      p.vy += p.gravity * dt;
      p.px += p.vx * dt;
      p.py += p.vy * dt;
    }
    this.shake = Math.max(0, this.shake - dt * 26);
    this.vignette = Math.max(0, this.vignette - dt * 1.4);
  }

  draw(ctx) {
    for (const p of this.projectiles) {
      const t = p.age / p.life;
      const px = p.x0 + (p.x1 - p.x0) * t;
      const py = p.y0 + (p.y1 - p.y0) * t - Math.sin(t * Math.PI) * 34;
      ctx.save();
      if (p.kind === 'arrow') {
        const angle = Math.atan2(p.y1 - p.y0, p.x1 - p.x0);
        ctx.translate(px, py);
        ctx.rotate(angle);
        ctx.strokeStyle = '#f5e6c4';
        ctx.lineWidth = 2.5;
        ctx.beginPath(); ctx.moveTo(-11, 0); ctx.lineTo(9, 0); ctx.stroke();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath(); ctx.moveTo(13, 0); ctx.lineTo(6, -3.5); ctx.lineTo(6, 3.5); ctx.closePath(); ctx.fill();
      } else {
        const glow = ctx.createRadialGradient(px, py, 1, px, py, 16);
        glow.addColorStop(0, 'rgba(255,240,190,0.95)');
        glow.addColorStop(0.45, 'rgba(255,140,50,0.8)');
        glow.addColorStop(1, 'rgba(255,80,30,0)');
        ctx.fillStyle = glow;
        ctx.beginPath(); ctx.arc(px, py, 16, 0, Math.PI * 2); ctx.fill();
      }
      ctx.restore();
    }
    for (const p of this.particles) {
      const alpha = 1 - p.age / p.life;
      ctx.globalAlpha = Math.max(0, alpha);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.px, p.py, p.size * (0.5 + alpha * 0.5), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    ctx.textAlign = 'center';
    for (const f of this.floaters) {
      const t = f.age / f.life;
      const py = f.py - t * 42;
      ctx.globalAlpha = t < 0.75 ? 1 : 1 - (t - 0.75) / 0.25;
      ctx.font = (f.big ? '800 27px' : '800 19px') + ' Georgia, serif';
      ctx.lineWidth = 4;
      ctx.strokeStyle = 'rgba(20,12,8,0.85)';
      ctx.strokeText(f.text, f.px, py);
      ctx.fillStyle = f.color;
      ctx.fillText(f.text, f.px, py);
    }
    ctx.globalAlpha = 1;
  }
}
