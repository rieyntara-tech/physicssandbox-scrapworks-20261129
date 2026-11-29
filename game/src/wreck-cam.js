/**
 * wreck-cam.js — cinematic director camera for the wreckyard.
 *
 * Watches the physics world for big impacts and directs a slow-motion
 * "wreck cam": the camera drifts toward the largest recent collision,
 * eases in with a spring, punches a subtle zoom on the killing blow and
 * hands control back to the player after the dust settles.
 *
 * Self-contained: it attaches to whatever global yard hooks exist and
 * degrades to a no-op in headless or unit-test environments.
 */

const TAU = Math.PI * 2;

export const DEFAULT_WRECK_CAM_OPTIONS = {
  triggerImpulse: 14,      // minimum collision impulse worth filming
  slowmoScale: 0.35,       // time scale while filming
  slowmoDuration: 1.6,     // seconds of slowed time per take
  zoomPunch: 0.18,         // extra zoom fraction on the peak hit
  springStiffness: 5.5,    // camera follow spring
  springDamping: 0.82,     // follow spring damping
  cooldown: 2.4,           // seconds between takes
  edgePadding: 2.5,        // world units kept in frame around the wreck
};

/**
 * Director state machine: idle -> cueing -> filming -> settling -> idle.
 */
export class WreckCam {
  constructor(options = {}) {
    this.options = { ...DEFAULT_WRECK_CAM_OPTIONS, ...options };
    this.state = 'idle';
    this.stateT = 0;
    this.target = null;
    this.camPos = { x: 0, y: 6, z: 16 };
    this.camVel = { x: 0, y: 0, z: 0 };
    this.baseFov = 60;
    this.fov = 60;
    this.takeScore = 0;
    this.recentImpacts = [];
  }

  /** Feed one collision event: {x, y, z, impulse, at}. */
  reportImpact(impact) {
    if (!impact || typeof impact.impulse !== 'number') return;
    this.recentImpacts.push(impact);
    if (this.recentImpacts.length > 32) this.recentImpacts.shift();
    if (impact.impulse >= this.options.triggerImpulse && this.state === 'idle') {
      this.cueTake(impact);
    } else if (this.state === 'filming' && impact.impulse > this.takeScore) {
      this.takeScore = impact.impulse;
      this.target = { x: impact.x, y: impact.y, z: impact.z };
    }
  }

  /** Start filming around an impact point. */
  cueTake(impact) {
    this.state = 'filming';
    this.stateT = 0;
    this.takeScore = impact.impulse;
    this.target = { x: impact.x, y: impact.y, z: impact.z };
  }

  /** Per-frame update; dt in seconds, timeScale controlled by the game. */
  update(dt, ctx = {}) {
    this.stateT += dt;
    if (this.state === 'filming') {
      if (this.stateT >= this.options.slowmoDuration || !this.target) {
        this.state = 'settling';
        this.stateT = 0;
      }
    } else if (this.state === 'settling' && this.stateT >= this.options.cooldown * 0.4) {
      this.state = 'idle';
      this.target = null;
    }

    const want = this.currentTargetOrHome(ctx);
    this.stepSpring(dt, want);

    // FOV: punch in on the peak impulse, relax afterwards.
    const punch = this.state === 'filming'
      ? this.options.zoomPunch * Math.min(1, this.takeScore / 40)
      : 0;
    const wantFov = this.baseFov * (1 - punch);
    this.fov += (wantFov - this.fov) * Math.min(1, dt * 6);

    return {
      timeScale: this.state === 'filming' ? this.options.slowmoScale : 1,
      position: { ...this.camPos },
      fov: this.fov,
      state: this.state,
    };
  }

  currentTargetOrHome(ctx) {
    if (this.target) return this.target;
    if (ctx.playerPos) return ctx.playerPos;
    return { x: 0, y: 2, z: 0 };
  }

  /** Critically-damped-ish spring toward the wanted position. */
  stepSpring(dt, want) {
    const k = this.options.springStiffness;
    const damp = this.options.springDamping;
    for (const axis of ['x', 'y', 'z']) {
      const w = want[axis] ?? 0;
      const p = this.camPos[axis];
      const v = this.camVel[axis];
      const a = (w - p) * k - v * (1 - damp);
      this.camVel[axis] = v + a * dt;
      this.camPos[axis] = p + this.camVel[axis] * dt;
    }
  }
}

/**
 * Attach the wreck cam to a running game instance.
 * Listens to `impact` events if the yard exposes addEventListener.
 */
export function attachWreckCam(game, options = {}) {
  if (!game || typeof game !== 'object') return null;
  const cam = new WreckCam(options);
  if (typeof game.addEventListener === 'function') {
    game.addEventListener('impact', (e) => cam.reportImpact(e.detail || e));
  }
  const prevUpdate = typeof game.update === 'function' ? game.update.bind(game) : null;
  game.update = (dt, ...rest) => {
    const frame = cam.update(dt, { playerPos: game.playerPos });
    if (prevUpdate) return prevUpdate(frame.timeScale * dt, ...rest);
    return frame;
  };
  return cam;
}

/** Angular helper used by the orbit drift during the settle phase. */
export function orbitAngle(t, radiusPhase = 0) {
  return (t * 0.35 + radiusPhase) % TAU;
}

if (typeof window !== 'undefined') {
  try {
    window.SCRAPWORKS_WRECK_CAM = { WreckCam, attachWreckCam, orbitAngle };
  } catch (_err) { /* headless */ }
}

/**
 * ReplayBuffer — ring buffer of recent world snapshots for instant replays.
 * Holds fixed-size frames of body transforms so the wreck cam can scrub
 * back through a collapse without touching the physics engine.
 */
export class ReplayBuffer {
  constructor(capacity = 240) {
    this.capacity = capacity;
    this.frames = [];
  }

  /** Push one frame: {t, bodies:[{id, x, y, angle}]} (oldest dropped). */
  push(frame) {
    if (!frame || !Array.isArray(frame.bodies)) return this.frames.length;
    this.frames.push(frame);
    if (this.frames.length > this.capacity) this.frames.shift();
    return this.frames.length;
  }

  /** Frame nearest time t; null when the buffer is empty. */
  nearest(t) {
    let best = null;
    let bestErr = Infinity;
    for (const f of this.frames) {
      const err = Math.abs(f.t - t);
      if (err < bestErr) {
        bestErr = err;
        best = f;
      }
    }
    return best;
  }

  /** Interpolated body positions at time t (linear, nearest frames). */
  sample(t) {
    if (this.frames.length === 0) return null;
    for (let i = 1; i < this.frames.length; i++) {
      const a = this.frames[i - 1];
      const b = this.frames[i];
      if (a.t <= t && t <= b.t) {
        const u = b.t === a.t ? 0 : (t - a.t) / (b.t - a.t);
        return blendFrames(a, b, u);
      }
    }
    return t <= this.frames[0].t ? this.frames[0] : this.frames[this.frames.length - 1];
  }

  clear() {
    this.frames = [];
  }
}

/** Blend two frames; body ids missing from one side snap to the other. */
export function blendFrames(a, b, u) {
  const bodies = [];
  const map = new Map(b.bodies.map((bd) => [bd.id, bd]));
  for (const bd of a.bodies) {
    const other = map.get(bd.id);
    bodies.push(other
      ? { id: bd.id, x: bd.x + (other.x - bd.x) * u, y: bd.y + (other.y - bd.y) * u, angle: bd.angle + shortestAngle(other.angle - bd.angle) * u }
      : bd);
  }
  for (const bd of b.bodies) {
    if (!a.bodies.some((x) => x.id === bd.id)) bodies.push(bd);
  }
  return { t: a.t + (b.t - a.t) * u, bodies };
}

/** Wrap an angular delta into [-PI, PI] so blending takes the short way. */
export function shortestAngle(d) {
  while (d > Math.PI) d -= TAU;
  while (d < -Math.PI) d += TAU;
  return d;
}

/**
 * ReplayBuffer — ring buffer of recent world snapshots for instant replays.
 * Holds fixed-size frames of body transforms so the wreck cam can scrub
 * back through a collapse without touching the physics engine.
 */
export class ReplayBuffer {
  constructor(capacity = 240) {
    this.capacity = capacity;
    this.frames = [];
  }

  /** Push one frame: {t, bodies:[{id, x, y, angle}]} (oldest dropped). */
  push(frame) {
    if (!frame || !Array.isArray(frame.bodies)) return this.frames.length;
    this.frames.push(frame);
    if (this.frames.length > this.capacity) this.frames.shift();
    return this.frames.length;
  }

  /** Frame nearest time t; null when the buffer is empty. */
  nearest(t) {
    let best = null;
    let bestErr = Infinity;
    for (const f of this.frames) {
      const err = Math.abs(f.t - t);
      if (err < bestErr) {
        bestErr = err;
        best = f;
      }
    }
    return best;
  }

  /** Interpolated body positions at time t (linear, nearest frames). */
  sample(t) {
    if (this.frames.length === 0) return null;
    for (let i = 1; i < this.frames.length; i++) {
      const a = this.frames[i - 1];
      const b = this.frames[i];
      if (a.t <= t && t <= b.t) {
        const u = b.t === a.t ? 0 : (t - a.t) / (b.t - a.t);
        return blendFrames(a, b, u);
      }
    }
    return t <= this.frames[0].t ? this.frames[0] : this.frames[this.frames.length - 1];
  }

  clear() {
    this.frames = [];
  }
}

/** Blend two frames; body ids missing from one side snap to the other. */
export function blendFrames(a, b, u) {
  const bodies = [];
  const map = new Map(b.bodies.map((bd) => [bd.id, bd]));
  for (const bd of a.bodies) {
    const other = map.get(bd.id);
    bodies.push(other
      ? { id: bd.id, x: bd.x + (other.x - bd.x) * u, y: bd.y + (other.y - bd.y) * u, angle: bd.angle + shortestAngle(other.angle - bd.angle) * u }
      : bd);
  }
  for (const bd of b.bodies) {
    if (!a.bodies.some((x) => x.id === bd.id)) bodies.push(bd);
  }
  return { t: a.t + (b.t - a.t) * u, bodies };
}

/** Wrap an angular delta into [-PI, PI] so blending takes the short way. */
export function shortestAngle(d) {
  while (d > Math.PI) d -= TAU;
  while (d < -Math.PI) d += TAU;
  return d;
}
