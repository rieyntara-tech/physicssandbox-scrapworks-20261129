// wreck-cam.js — cinematic director camera for SCRAPWORKS wreckyard
//
// Watches impact events and, when a hit is violent enough, cuts to a
// scripted "take": a slow-motion orbit push-in around the wreckage that
// eases back to the normal follow camera once the dust settles.

export const DEFAULT_WRECK_CAM_OPTIONS = {
  triggerImpulse: 14,   // minimum impulse that earns a take
  slowmoScale: 0.35,    // time scale while filming
  slowmoDuration: 1.6,  // seconds of real time spent filming
  zoomPunch: 0.18,      // fraction of fov stolen at the moment of the cut
  springStiffness: 5.5, // follow-spring responsiveness
  springDamping: 0.82,  // follow-spring damping ratio-ish factor
  cooldown: 2.4,        // seconds before another take may start
  edgePadding: 2.5,     // world units kept between subject and frame edge
};

const TAU = Math.PI * 2;

// Wrap an angular difference into [-PI, PI] so interpolation takes the
// short way around the circle.
export function shortestAngle(d) {
  return ((d + Math.PI) % TAU + TAU) % TAU - Math.PI;
}

// Where the camera sits on its lazy orbit at time t. Phase offsets it so
// consecutive takes do not all start from the same bearing.
export function orbitAngle(t, phase = 0) {
  return phase + t * 0.7 + Math.sin(t * 0.9) * 0.35;
}

// Blend two frames by matching body ids. Bodies present in only one
// frame are copied through from the frame that has them; bodies in both
// get position lerp + shortest-arc angle lerp.
export function blendFrames(a, b, u) {
  const k = u <= 0 ? 0 : u >= 1 ? 1 : u;
  const map = new Map();
  for (const body of a.bodies) map.set(body.id, { a: body });
  for (const body of b.bodies) {
    const entry = map.get(body.id);
    if (entry) entry.b = body;
    else map.set(body.id, { b: body });
  }
  const bodies = [];
  for (const { a: pa, b: pb } of map.values()) {
    if (pa && pb) {
      const dAngle = shortestAngle(pb.angle - pa.angle);
      bodies.push({
        id: pa.id,
        x: pa.x + (pb.x - pa.x) * k,
        y: pa.y + (pb.y - pa.y) * k,
        angle: pa.angle + dAngle * k,
      });
    } else {
      bodies.push({ ...(pa || pb) });
    }
  }
  return { t: a.t + (b.t - a.t) * k, bodies };
}

// Fixed-capacity ring of world snapshots for replays. Frames must be
// pushed in time order; nearest() and sample() binary-search the buffer.
export class ReplayBuffer {
  constructor(capacity = 240) {
    this.capacity = capacity;
    this.frames = [];
  }

  push(frame) {
    this.frames.push(frame);
    if (this.frames.length > this.capacity) this.frames.shift();
  }

  clear() {
    this.frames.length = 0;
  }

  // Index of the last frame with t <= given t (clamped to range).
  nearest(t) {
    const frames = this.frames;
    if (frames.length === 0) return -1;
    let lo = 0;
    let hi = frames.length - 1;
    while (lo < hi) {
      const mid = (lo + hi + 1) >> 1;
      if (frames[mid].t <= t) lo = mid;
      else hi = mid - 1;
    }
    return lo;
  }

  // Interpolated frame at time t. Falls back to end frames outside range.
  sample(t) {
    const frames = this.frames;
    if (frames.length === 0) return null;
    const idx = this.nearest(t);
    const a = frames[idx];
    if (idx >= frames.length - 1 || t <= a.t) return { ...a };
    return blendFrames(a, frames[idx + 1], (t - a.t) / (frames[idx + 1].t - a.t));
  }
}

// The director. Life cycle: idle until reportImpact/cueTake sees a hit
// worth filming -> filming (slow-mo orbit) -> settling (spring eases
// back to the player) -> idle. A cooldown keeps takes from chaining.
export class WreckCam {
  constructor(options = {}) {
    this.opts = { ...DEFAULT_WRECK_CAM_OPTIONS, ...options };
    this.state = 'idle';
    this.time = 0;          // seconds elapsed in current state
    this.lastTakeAt = -Infinity;
    this.target = { x: 0, y: 0, z: 0 };
    this.camera = { x: 0, y: 0, z: 0 }; // spring-driven position
    this.velocity = { x: 0, y: 0, z: 0 };
    this.orbitPhase = 0;
    this.baseFov = 60;
    this.recentImpacts = []; // tiny ring of {x, y, z, impulse, t}
    this.recentImpactsLimit = 8;
  }

  // Feed impact events here; loud hits inside the cooldown window still
  // get recorded for the ring but do not trigger a new take.
  reportImpact({ x = 0, y = 0, z = 0, impulse = 0 } = {}) {
    this.recentImpacts.push({ x, y, z, impulse, t: this.now() });
    if (this.recentImpacts.length > this.recentImpactsLimit) this.recentImpacts.shift();
    if (impulse >= this.opts.triggerImpulse) this.cueTake({ x, y, z });
  }

  now() {
    return this._worldTime || 0;
  }

  cueTake(impact = {}) {
    if (this.state !== 'idle') return false;
    if (this.now() - this.lastTakeAt < this.opts.cooldown) return false;
    this.state = 'filming';
    this.time = 0;
    this.target.x = impact.x ?? 0;
    this.target.y = impact.y ?? 0;
    this.target.z = impact.z ?? 0;
    // Alternate the starting bearing so takes feel varied.
    this.orbitPhase += 2.4;
    this.lastTakeAt = this.now();
    return true;
  }

  // Critically damped spring step toward (tx, ty, tz).
  springToward(tx, ty, tz, dt) {
    const k = this.opts.springStiffness;
    const c = this.opts.springDamping;
    const step = (pos, vel, target) => {
      const accel = (target - pos) * k - vel * c;
      vel += accel * dt;
      return [pos + vel * dt, vel];
    };
    [this.camera.x, this.velocity.x] = step(this.camera.x, this.velocity.x, tx);
    [this.camera.y, this.velocity.y] = step(this.camera.y, this.velocity.y, ty);
    [this.camera.z, this.velocity.z] = step(this.camera.z, this.velocity.z, tz);
  }

  update(dt, ctx = {}) {
    if (typeof ctx.time === 'number') this._worldTime = ctx.time;
    this.time += dt;
    const opts = this.opts;
    const follow = ctx.playerPos || this.target;

    let timeScale = ctx.timeScale ?? 1;
    let fov = this.baseFov;

    if (this.state === 'filming') {
      timeScale = opts.slowmoScale;
      // Punch the fov in at the cut, then relax it while orbiting.
      const punch = Math.max(0, 1 - this.time / (opts.slowmoDuration * 0.6));
      fov = this.baseFov * (1 - opts.zoomPunch * punch);
      const ang = orbitAngle(this.time, this.orbitPhase);
      const radius = opts.edgePadding + 3;
      const orbitPos = {
        x: this.target.x + Math.cos(ang) * radius,
        y: this.target.y + Math.sin(ang) * radius * 0.6,
        z: this.target.z + 4 + Math.sin(this.time * 0.5) * 0.5,
      };
      this.springToward(orbitPos.x, orbitPos.y, orbitPos.z, dt);
      if (this.time >= opts.slowmoDuration) {
        this.state = 'settling';
        this.time = 0;
      }
    } else if (this.state === 'settling') {
      // Ease time scale and fov back to normal, keep springing to player.
      const relax = Math.min(1, this.time / 0.9);
      timeScale = opts.slowmoScale + (1 - opts.slowmoScale) * relax;
      fov = this.baseFov * (1 - opts.zoomPunch * (1 - relax));
      this.springToward(follow.x, follow.y, follow.z, dt);
      if (relax >= 1) {
        this.state = 'idle';
        this.time = 0;
      }
    } else {
      // idle: plain spring follow of the player.
      this.springToward(follow.x, follow.y, follow.z, dt);
    }

    return {
      timeScale,
      position: { x: this.camera.x, y: this.camera.y, z: this.camera.z },
      fov,
      state: this.state,
    };
  }
}

// Wire the camera to a game instance: listen for impact events, wrap
// game.update to drive the camera and apply its time scale, and expose
// the sampled replay buffer.
export function attachWreckCam(game, options = {}) {
  const cam = new WreckCam(options);
  const buffer = new ReplayBuffer(240);

  const emit = game.emit || game.on;
  if (typeof game.on === 'function') {
    game.on('impact', (e) => cam.reportImpact(e));
  }

  const originalUpdate = game.update.bind(game);
  game.update = function wreckCamUpdate(dt, ...rest) {
    const result = originalUpdate(dt, ...rest);
    const ctx = {
      playerPos: game.playerPos || (result && result.playerPos) || cam.target,
      time: game.time,
      timeScale: result && result.timeScale,
    };
    const camResult = cam.update(dt, ctx);
    if (result && camResult.timeScale !== 1) result.timeScale = camResult.timeScale;
    if (typeof game.setCamera === 'function') {
      game.setCamera(camResult.position, camResult.fov);
    }
    if (typeof game.getBodies === 'function') {
      buffer.push({
        t: game.time || 0,
        bodies: game.getBodies().map((b) => ({ id: b.id, x: b.x, y: b.y, angle: b.angle })),
      });
    }
    return camResult.timeScale;
  };

  game.wreckCam = cam;
  game.replayBuffer = buffer;
  return cam;
}

// Optional browser global for the demo page / console tinkering.
try {
  if (typeof window !== 'undefined') {
    window.SCRAPWORKS_WRECK_CAM = { WreckCam, ReplayBuffer, DEFAULT_WRECK_CAM_OPTIONS, blendFrames, shortestAngle, orbitAngle, attachWreckCam };
  }
} catch {
  // Non-browser environment: nothing to expose.
}
