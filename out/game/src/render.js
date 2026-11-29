// Renderer: draws the yard, its parts, the wreck targets and the effects
// layer onto one 2D canvas. Read-only over world state; never mutates it.
import { CONFIG } from './config.js';

const SKY_TOP = '#1b2530';
const SKY_BOT = '#3c4c5c';
const YARD_FLOOR = '#20262e';
const CRANE_X = 1080;

export function drawScene(ctx, yard, fx, ui) {
  const W = CONFIG.canvasWidth, H = CONFIG.canvasHeight;
  const shake = fx.shake;
  ctx.save();
  if (shake > 0.5) ctx.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake);

  const sky = ctx.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, SKY_TOP); sky.addColorStop(1, SKY_BOT);
  ctx.fillStyle = sky;
  ctx.fillRect(-60, -60, W + 120, H + 120);

  drawBackdrop(ctx);
  drawFloor(ctx, W, H, yard);
  drawCrane(ctx, ui.time);

  for (const b of yard.parts) drawBody(ctx, b, ui.time);
  if (yard.debris) for (const d of yard.debris) drawBody(ctx, d, ui.time);
  drawParticles(ctx, fx);
  drawFuseGlow(ctx, yard.parts, ui.time);

  if (ui.toolPreview) drawToolPreview(ctx, ui.toolPreview, ui.tool);
  if (ui.grabbing && ui.grabBody) drawGrabTether(ctx, ui);
  if (ui.hoverBody) outlineBody(ctx, ui.hoverBody, '#ffd76b');

  if (fx.flash > 0.03) {
    ctx.fillStyle = `rgba(255,190,120,${Math.min(0.5, fx.flash * 0.5)})`;
    ctx.fillRect(-60, -60, W + 120, H + 120);
  }
  ctx.restore();
}

function drawBackdrop(ctx) {
  const W = CONFIG.canvasWidth;
  // Distant skyline silhouettes give the wreckyard a sense of place.
  ctx.fillStyle = '#151c25';
  for (let i = 0; i < 9; i++) {
    const bx = 60 + i * 150, bh = 90 + ((i * 37) % 130), bw = 90 + ((i * 53) % 60);
    ctx.fillRect(bx, 610 - bh, bw, bh + 40);
  }
  ctx.fillStyle = '#1d2733';
  ctx.fillRect(0, 600, W, 60);
  // Chain-link fence hint
  ctx.strokeStyle = 'rgba(255,255,255,0.07)';
  ctx.lineWidth = 1;
  for (let x = 0; x < W; x += 26) {
    ctx.beginPath(); ctx.moveTo(x, 600); ctx.lineTo(x + 13, 660); ctx.lineTo(x, 720); ctx.stroke();
  }
}

function drawFloor(ctx, W, H, yard) {
  const fy = H - 54;
  ctx.fillStyle = YARD_FLOOR;
  ctx.fillRect(0, fy, W, 54);
  ctx.fillStyle = '#2e3640';
  ctx.fillRect(0, fy, W, 8);
  ctx.fillStyle = 'rgba(255,255,255,0.05)';
  for (let x = 20; x < W; x += 64) ctx.fillRect(x, fy + 14, 44, 5);
  ctx.fillStyle = '#ffcf5c';
  ctx.font = 'bold 20px monospace';
  ctx.fillText('SCRAPWORKS WRECKYARD', 24, H - 12);
}

function drawCrane(ctx, time) {
  const swing = Math.sin(time / 1400) * 8;
  ctx.strokeStyle = '#4a5563';
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.moveTo(CRANE_X, 800); ctx.lineTo(CRANE_X, 120);
  ctx.stroke();
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(CRANE_X, 130); ctx.lineTo(CRANE_X - 320 + swing, 175);
  ctx.moveTo(CRANE_X, 130); ctx.lineTo(CRANE_X + 40, 200);
  ctx.stroke();
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(CRANE_X - 320 + swing, 175); ctx.lineTo(CRANE_X - 320 + swing, 260 + swing / 2);
  ctx.stroke();
  ctx.fillStyle = '#c8892f';
  ctx.fillRect(CRANE_X - 336 + swing, 260 + swing / 2, 32, 26);
}

function drawBody(ctx, b, time) {
  const p = b.plugin || {};
  const cfg = p.cfg || CONFIG.parts.crate;
  const tint = p.tint ?? 1;
  const target = p.target && !p.scored;
  ctx.save();
  ctx.translate(b.position.x, b.position.y);
  ctx.rotate(b.angle);
  if (p.kind === 'ragdoll' && p.isRagdollPiece) {
    ctx.fillStyle = '#e8d9b0';
  } else if (p.kind === 'debris') {
    ctx.fillStyle = cfg.color;
  } else {
    ctx.fillStyle = cfg.color;
    ctx.globalAlpha = Math.min(1, tint);
  }
  if (b.circleRadius) {
    // Steel ball: shaded sphere with a specular highlight.
    const r = b.circleRadius;
    const g = ctx.createRadialGradient(-r / 3, -r / 3, r / 6, 0, 0, r);
    g.addColorStop(0, '#e8eef5'); g.addColorStop(0.5, cfg.color); g.addColorStop(1, cfg.color2);
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = cfg.color2; ctx.lineWidth = 2; ctx.stroke();
  } else {
    const w = b.bounds ? (b.bounds.max.x - b.bounds.min.x) : cfg.w;
    const h = b.bounds ? (b.bounds.max.y - b.bounds.min.y) : cfg.h;
    // bounds are axis-aligned; for rotated boxes fall back to cfg sizes
    const bw = Math.abs(Math.cos(b.angle)) > 0.7 ? w : cfg.w;
    const bh = Math.abs(Math.cos(b.angle)) > 0.7 ? h : cfg.h;
    ctx.fillRect(-cfg.w / 2, -cfg.h / 2, cfg.w, cfg.h);
    ctx.fillStyle = cfg.color2;
    ctx.globalAlpha *= 0.55;
    ctx.fillRect(-cfg.w / 2, cfg.h / 2 - 6, cfg.w, 6);
    ctx.globalAlpha = Math.min(1, tint);
    if (p.kind === 'crate') {
      ctx.strokeStyle = 'rgba(60,35,10,0.7)'; ctx.lineWidth = 2;
      ctx.strokeRect(-cfg.w / 2 + 3, -cfg.h / 2 + 3, cfg.w - 6, cfg.h - 6);
      ctx.beginPath();
      ctx.moveTo(-cfg.w / 2 + 4, -cfg.h / 2 + 4); ctx.lineTo(cfg.w / 2 - 4, cfg.h / 2 - 4);
      ctx.stroke();
    }
    if (p.kind === 'barrel') {
      ctx.fillStyle = '#2b2b2b';
      ctx.font = 'bold 13px monospace'; ctx.textAlign = 'center';
      ctx.fillText('TNT', 0, 5);
      ctx.fillStyle = 'rgba(0,0,0,0.35)';
      ctx.fillRect(-cfg.w / 2, -cfg.h / 2 + 10, cfg.w, 4);
      ctx.fillRect(-cfg.w / 2, cfg.h / 2 - 14, cfg.w, 4);
      if (p.fuse >= 0) {
        const flick = (Math.sin(time / 40) + 1) / 2;
        ctx.fillStyle = `rgba(255,${120 + flick * 100},60,${0.5 + flick * 0.5})`;
        ctx.fillRect(-cfg.w / 2, -cfg.h / 2 - 4, cfg.w, 4);
      }
    }
    if (p.kind === 'domino') {
      ctx.fillStyle = 'rgba(255,255,255,0.35)';
      ctx.fillRect(-cfg.w / 2 + 3, -cfg.h / 2 + 4, cfg.w - 6, 10);
    }
    if (target) {
      ctx.strokeStyle = '#ff5b4a';
      ctx.lineWidth = 3;
      ctx.strokeRect(-cfg.w / 2 - 2, -cfg.h / 2 - 2, cfg.w + 4, cfg.h + 4);
    }
  }
  ctx.restore();
  if (target) {
    ctx.save();
    ctx.translate(b.position.x, b.position.y - 0);
    ctx.fillStyle = 'rgba(255,91,74,0.85)';
    ctx.font = 'bold 10px monospace'; ctx.textAlign = 'center';
    ctx.fillText('TARGET', 0, -cfg.h / 2 - 6 - (b.circleRadius || 0));
    ctx.restore();
  }
}

function outlineBody(ctx, b, color) {
  const v = b.vertices;
  ctx.strokeStyle = color;
  ctx.lineWidth = 2;
  ctx.setLineDash([4, 3]);
  ctx.beginPath();
  ctx.moveTo(v[0].x, v[0].y);
  for (let i = 1; i < v.length; i++) ctx.lineTo(v[i].x, v[i].y);
  ctx.closePath();
  ctx.stroke();
  ctx.setLineDash([]);
}

function drawParticles(ctx, fx) {
  for (const p of fx.particles) {
    const alpha = Math.max(0, Math.min(1, p.life));
    ctx.globalAlpha = alpha;
    ctx.fillStyle = p.color;
    if (p.spark) {
      ctx.fillRect(p.x, p.y, p.size, p.size);
    } else {
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size * (0.4 + alpha * 0.6), 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.globalAlpha = 1;
}

function drawFuseGlow(ctx, parts, time) {
  for (const b of parts) {
    if (b.plugin && b.plugin.fuse >= 0) {
      const flick = (Math.sin(time / 30) + 1) / 2;
      const g = ctx.createRadialGradient(b.position.x, b.position.y, 4, b.position.x, b.position.y, 60 + flick * 20);
      g.addColorStop(0, 'rgba(255,200,90,0.5)');
      g.addColorStop(1, 'rgba(255,120,40,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(b.position.x, b.position.y, 70, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawToolPreview(ctx, pos, tool) {
  const cfg = CONFIG.parts[tool];
  if (!cfg) return;
  ctx.save();
  ctx.globalAlpha = 0.45;
  ctx.strokeStyle = '#ffd76b';
  ctx.lineWidth = 2;
  ctx.setLineDash([5, 4]);
  if (cfg.r) {
    ctx.beginPath(); ctx.arc(pos.x, pos.y, cfg.r, 0, Math.PI * 2); ctx.stroke();
  } else {
    ctx.strokeRect(pos.x - cfg.w / 2, pos.y - cfg.h / 2, cfg.w, cfg.h);
  }
  ctx.restore();
}

function drawGrabTether(ctx, ui) {
  ctx.strokeStyle = 'rgba(255,215,107,0.8)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(ui.grabPoint.x, ui.grabPoint.y);
  ctx.lineTo(ui.grabBody.position.x, ui.grabBody.position.y);
  ctx.stroke();
  ctx.fillStyle = '#ffd76b';
  ctx.beginPath();
  ctx.arc(ui.grabPoint.x, ui.grabPoint.y, 4, 0, Math.PI * 2);
  ctx.fill();
}
