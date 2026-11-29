// HUD: score, wreck metre, scenario name, mission banner and key legend,
// drawn straight onto the canvas so every screenshot carries it.
import { CONFIG } from './config.js';

export function drawHud(ctx, stats, ui, yard, fx) {
  const H = CONFIG.canvasHeight;

  // Top-left score panel
  panel(ctx, 16, 16, 250, 92);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffd76b';
  ctx.font = 'bold 22px monospace';
  ctx.fillText(`WRECK SCORE ${stats.score}`, 30, 44);
  ctx.fillStyle = '#9fb3c8';
  ctx.font = '12px monospace';
  ctx.fillText(`YARD: ${yard.scenarioName}   SEED: ${yard.seed}`, 30, 64);
  ctx.fillText(`TARGETS DOWN: ${stats.targetsDown}/${stats.targetTotal}   PARTS: ${yard.parts.length}`, 30, 82);

  // Wreck metre
  const mx = 286, my = 20, mw = 300, mh = 26;
  panel(ctx, mx, my, mw + 16, mh + 16);
  ctx.fillStyle = '#10151b';
  ctx.fillRect(mx + 8, my + 8, mw, mh);
  const pct = stats.wreckPct / 100;
  const grad = ctx.createLinearGradient(mx + 8, 0, mx + 8 + mw, 0);
  grad.addColorStop(0, '#ff8a3d'); grad.addColorStop(1, '#ff4d3d');
  ctx.fillStyle = grad;
  ctx.fillRect(mx + 8, my + 8, mw * pct, mh);
  ctx.strokeStyle = '#ffd76b'; ctx.lineWidth = 2;
  ctx.strokeRect(mx + 8, my + 8, mw, mh);
  ctx.fillStyle = '#f4f7fa';
  ctx.font = 'bold 14px monospace'; ctx.textAlign = 'center';
  ctx.fillText(`WRECK METER ${stats.wreckPct}%`, mx + 8 + mw / 2, my + 25);

  // Slow-mo pill
  if (ui.slowmo) {
    pill(ctx, 620, 18, 'SLOW-MO x' + CONFIG.slowmoScale.toFixed(2), '#4dd3ff');
  }
  if (fx.muted) pill(ctx, 620, 52, 'MUTED (M)', '#ff7b6b');

  // Selected tool hint, bottom-left above floor line
  const tool = CONFIG.tools.find((t) => t.id === ui.tool);
  if (tool) {
    ctx.textAlign = 'left';
    ctx.font = 'bold 14px monospace';
    ctx.fillStyle = '#ffd76b';
    ctx.fillText(`TOOL [${tool.key}]: ${tool.label}`, 24, H - 118);
    ctx.font = '12px monospace';
    ctx.fillStyle = '#9fb3c8';
    ctx.fillText(tool.hint, 24, H - 100);
  }

  // Key legend, bottom-right
  ctx.textAlign = 'right';
  ctx.font = '12px monospace';
  ctx.fillStyle = 'rgba(200,215,230,0.8)';
  ctx.fillText('1-8 TOOLS   CLICK=USE/GRAB   X=BLAST   C=IGNITE TNT', CONFIG.canvasWidth - 24, H - 100);
  ctx.fillText('SPACE=SLOW-MO   R=NEW YARD   M=MUTE', CONFIG.canvasWidth - 24, H - 82);

  // Yard cleared banner
  if (yard.cleared) {
    const t = Math.min(1, ((performance.now() - yard.clearedAt) / 500));
    ctx.save();
    ctx.globalAlpha = t;
    ctx.translate(CONFIG.canvasWidth / 2, 150);
    ctx.fillStyle = 'rgba(20,26,32,0.9)';
    ctx.fillRect(-260, -40, 520, 80);
    ctx.strokeStyle = '#ffd76b'; ctx.lineWidth = 3;
    ctx.strokeRect(-260, -40, 520, 80);
    ctx.fillStyle = '#ffd76b';
    ctx.font = 'bold 34px monospace'; ctx.textAlign = 'center';
    ctx.fillText('YARD CLEARED!', 0, -2);
    ctx.fillStyle = '#9fb3c8';
    ctx.font = '14px monospace';
    ctx.fillText('PRESS R FOR A FRESH YARD', 0, 26);
    ctx.restore();
  }
}

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = 'rgba(12,17,23,0.82)';
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = 'rgba(255,215,107,0.5)';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(x, y, w, h);
}

function pill(ctx, x, y, text, color) {
  ctx.font = 'bold 14px monospace';
  const w = ctx.measureText(text).width + 24;
  ctx.fillStyle = 'rgba(12,17,23,0.85)';
  ctx.fillRect(x, y, w, 28);
  ctx.strokeStyle = color; ctx.lineWidth = 1.5;
  ctx.strokeRect(x, y, w, 28);
  ctx.fillStyle = color; ctx.textAlign = 'left';
  ctx.fillText(text, x + 12, y + 19);
}
