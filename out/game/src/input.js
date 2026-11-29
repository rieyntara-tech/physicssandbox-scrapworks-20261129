// Mouse + keyboard controls. Left-press grabs a body under the cursor with a
// spring constraint (drag to swing, flick to throw); a press on open ground
// uses the selected tool instead. Keys 1-8 pick tools, Space slows time.
import { CONFIG } from './config.js';

export function setupInput(canvas, yard, ui, callbacks) {
  const M = () => window.Matter;
  const rect = () => canvas.getBoundingClientRect();
  const toWorld = (e) => {
    const r = rect();
    return {
      x: (e.clientX - r.left) * (canvas.width / r.width),
      y: (e.clientY - r.top) * (canvas.height / r.height),
    };
  };

  let grabConstraint = null;

  function release() {
    if (grabConstraint) {
      M().Composite.remove(yard.world, grabConstraint);
      grabConstraint = null;
      ui.grabbing = false;
      ui.grabBody = null;
    }
  }

  canvas.addEventListener('mousedown', (e) => {
    callbacks.onGesture();
    if (e.button !== 0) return;
    const pos = toWorld(e);
    const body = yard.bodyAt(pos.x, pos.y);
    if (body) {
      ui.grabbing = true;
      ui.grabBody = body;
      ui.grabPoint = pos;
      grabConstraint = M().Constraint.create({
        pointA: { x: pos.x, y: pos.y },
        bodyB: body,
        pointB: { x: pos.x - body.position.x, y: pos.y - body.position.y },
        stiffness: 0.08, damping: 0.12, length: 0,
        render: { visible: false },
      });
      M().Composite.add(yard.world, grabConstraint);
    } else {
      ui.grabbing = false;
      ui.grabBody = null;
      ui.grabPoint = pos;
      callbacks.onToolUse(pos);
    }
    canvas.focus();
  });

  canvas.addEventListener('mousemove', (e) => {
    const pos = toWorld(e);
    ui.cursor = pos;
    ui.hoverBody = ui.grabbing ? null : yard.bodyAt(pos.x, pos.y);
    ui.toolPreview = pos;
    if (grabConstraint) {
      grabConstraint.pointA = pos;
      ui.grabPoint = pos;
    }
  });

  window.addEventListener('mouseup', () => release());
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  canvas.addEventListener('mouseleave', () => { ui.hoverBody = null; });

  window.addEventListener('keydown', (e) => {
    const k = e.key.toLowerCase();
    const tool = CONFIG.tools.find((t) => t.key === e.key);
    if (tool) { callbacks.onSelectTool(tool.id); return; }
    if (k === ' ') { e.preventDefault(); callbacks.onSlowmo(true); }
    else if (k === 'x') callbacks.onExplodeAt(ui.cursor);
    else if (k === 'c') callbacks.onIgniteAll();
    else if (k === 'r') callbacks.onNewYard();
    else if (k === 'm') callbacks.onToggleMute();
  });
  window.addEventListener('keyup', (e) => {
    if (e.key === ' ') callbacks.onSlowmo(false);
  });
  window.addEventListener('blur', () => { callbacks.onSlowmo(false); release(); });
}
