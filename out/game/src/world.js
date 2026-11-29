// The yard: Matter.js world, spawnable parts, wreck targets, blasts and scoring.
// One owner of physics state; nothing here touches the DOM.
import { CONFIG } from './config.js';
import { makeRng, rngRange, rngPick, rngInt } from './rng.js';

const M = () => window.Matter;

export class Yard {
  constructor(seed) {
    this.seed = seed >>> 0;
    this.listeners = { blast: [], break: [], thud: [] };
    this.reset(seed);
  }

  on(kind, fn) { if (this.listeners[kind]) this.listeners[kind].push(fn); return this; }
  emit(kind, payload) { for (const fn of this.listeners[kind] || []) fn(payload); }

  reset(seed) {
    const Matter = M();
    this.seed = seed >>> 0;
    this.rng = makeRng(this.seed);
    if (this.engine) Matter.Engine.clear(this.engine);
    this.engine = Matter.Engine.create({ gravity: { x: 0, y: CONFIG.gravityY } });
    this.engine.positionIterations = 8;
    this.engine.velocityIterations = 6;
    this.world = this.engine.world;
    this.parts = [];
    this.targets = [];
    this.destroyed = 0;
    this.wreckScore = 0;
    this.cleared = false;
    this.recentSpawns = 0;

    const W = CONFIG.canvasWidth, H = CONFIG.canvasHeight;
    const ground = Matter.Bodies.rectangle(W / 2, H - 26, W + 400, 56, {
      isStatic: true, friction: 0.9, label: 'ground',
      render: { fillStyle: '#2a2f36' },
    });
    const left = Matter.Bodies.rectangle(-40, H / 2, 80, H * 2, { isStatic: true, label: 'wall' });
    const right = Matter.Bodies.rectangle(W + 40, H / 2, 80, H * 2, { isStatic: true, label: 'wall' });
    Matter.Composite.add(this.world, [ground, left, right]);
    this.ground = ground;

    this.buildScenario();
    this.wireCollisions();
    this.referenceYard();
  }

  wireCollisions() {
    const Matter = M();
    Matter.Events.off(this.engine, 'collisionStart');
    Matter.Events.on(this.engine, 'collisionStart', (ev) => {
      for (const pair of ev.pairs) {
        const a = pair.bodyA, b = pair.bodyB;
        const speed = Math.max(
          Matter.Vector.magnitude(a.velocity || { x: 0, y: 0 }),
          Matter.Vector.magnitude(b.velocity || { x: 0, y: 0 }),
        );
        if (speed < 6) continue;
        this.emit('thud', { x: (a.position.x + b.position.x) / 2, y: (a.position.y + b.position.y) / 2, speed });
        if (speed > 11) this.damage(a, speed), this.damage(b, speed);
      }
    });
  }

  // ---- scenario construction -------------------------------------------
  buildScenario() {
    const Matter = M();
    const variants = ['TWIN SILOS', 'CRATE PYRAMID', 'DOMINO ALLEY'];
    const variant = variants[this.seed % variants.length];
    this.scenarioName = variant;
    const H = CONFIG.canvasHeight;
    const rng = this.rng;

    if (variant === 'TWIN SILOS') {
      for (const baseX of [330, 880]) {
        for (let row = 0; row < 6; row++) {
          for (let col = 0; col < 2; col++) {
            const b = this.makePart('crate', baseX + col * 46 + rngRange(rng, -1.5, 1.5), H - 80 - row * 45, 0);
            if (row >= 4) this.markTarget(b);
          }
        }
        this.makePart('plank', baseX + 23, H - 80 - 6 * 45 + 6, 0);
      }
      this.makePart('barrel', 610, H - 96, 0);
      this.makePart('barrel', 646, H - 96, 0);
    } else if (variant === 'CRATE PYRAMID') {
      const baseY = H - 78;
      for (let row = 0; row < 7; row++) {
        const count = 7 - row;
        for (let i = 0; i < count; i++) {
          const b = this.makePart('crate', 640 + (i - (count - 1) / 2) * 46, baseY - row * 45, 0);
          if (row >= 4) this.markTarget(b);
        }
      }
      this.makePart('ball', 640, H - 380, 0);
      this.makePart('barrel', 470, H - 100, 0);
      this.makePart('barrel', 810, H - 100, 0);
    } else {
      for (let i = 0; i < 12; i++) {
        const b = this.makePart('domino', 300 + i * 56, H - 92, 0);
        if (i >= 9) this.markTarget(b);
      }
      for (let i = 0; i < 3; i++) this.makePart('crate', 1010 + (i % 3) * 44, H - 90 - i * 44, 0);
      this.makePart('plank', 1010, H - 92 - 3 * 44, 0.08);
      this.makePart('anvil', 250, H - 130, 0);
    }
    // Loose yard dressing: a couple of spare planks leaning on nothing in
    // particular, so the first frame already has parts in motion.
    this.makePart('plank', 140, H - 110, 0.6);
    this.makePart('ball', 120, H - 230, 0);
    this.makePart('ragdoll', 1120, H - 220, 0);
  }

  markTarget(body) {
    body.plugin.target = true;
    body.plugin.stripe = true;
    this.targets.push(body);
  }

  // Every part records where it first stood, so the wreck metre can measure
  // how far the player has shifted the yard from its built state.
  referenceYard() {
    for (const b of this.parts) {
      b.plugin.origin = { x: b.position.x, y: b.position.y };
      b.plugin.scored = false;
    }
  }

  // ---- part factory -----------------------------------------------------
  makePart(id, x, y, angle = 0, opts = {}) {
    const Matter = M();
    const cfg = CONFIG.parts[id] || CONFIG.parts.crate;
    const rng = this.rng;
    let body;
    if (id === 'ragdoll') return this.makeRagdoll(x, y, angle);
    if (cfg.r) {
      body = Matter.Bodies.circle(x, y, cfg.r, {
        density: cfg.density, friction: cfg.friction, restitution: cfg.restitution, angle,
      });
    } else {
      body = Matter.Bodies.rectangle(x, y, cfg.w, cfg.h, {
        density: cfg.density, friction: cfg.friction, restitution: cfg.restitution, angle,
        chamfer: { radius: id === 'plank' ? 3 : 2 },
      });
    }
    body.plugin = {
      kind: id, cfg, hp: opts.hp ?? (id === 'crate' ? 100 : id === 'barrel' ? 55 : 220),
      fuse: -1, born: performance.now(), tint: 0.85 + rng() * 0.3,
      origin: { x, y }, scored: false, debris: !!opts.debris, hits: 0,
    };
    Matter.Composite.add(this.world, body);
    if (!opts.debris) {
      this.parts.push(body);
      if (this.parts.length > CONFIG.maxBodies) this.recycleOldest();
    }
    return body;
  }

  makeRagdoll(x, y, angle = 0) {
    const Matter = M();
    const group = Matter.Body.nextGroup(true);
    const opts = { collisionFilter: { group }, friction: 0.5, density: 0.0011, chamfer: { radius: 5 } };
    const torso = Matter.Bodies.rectangle(x, y, 26, 40, { ...opts, angle });
    const head = Matter.Bodies.circle(x, y - 32, 11, { ...opts, angle });
    const armL = Matter.Bodies.rectangle(x - 19, y - 8, 12, 30, { ...opts, angle: angle + 0.4 });
    const armR = Matter.Bodies.rectangle(x + 19, y - 8, 12, 30, { ...opts, angle: angle - 0.4 });
    const legL = Matter.Bodies.rectangle(x - 8, y + 34, 12, 34, { ...opts, angle: angle - 0.1 });
    const legR = Matter.Bodies.rectangle(x + 8, y + 34, 12, 34, { ...opts, angle: angle + 0.1 });
    const pieces = [torso, head, armL, armR, legL, legR];
    for (const p of pieces) {
      p.plugin = {
        kind: 'ragdoll', cfg: CONFIG.parts.crate, hp: 90, fuse: -1, born: performance.now(),
        tint: 1, origin: { x, y }, scored: false, debris: false, hits: 0, isRagdollPiece: true,
      };
    }
    const joints = [
      [torso, head, { x: 0, y: -20 }, { x: 0, y: 11 }],
      [torso, armL, { x: -13, y: -14 }, { x: 0, y: -15 }],
      [torso, armR, { x: 13, y: -14 }, { x: 0, y: -15 }],
      [torso, legL, { x: -7, y: 20 }, { x: 0, y: -17 }],
      [torso, legR, { x: 7, y: 20 }, { x: 0, y: -17 }],
    ].map(([a, b, pa, pb]) => Matter.Constraint.create({
      bodyA: a, bodyB: b, pointA: pa, pointB: pb, stiffness: 0.7, length: 0, render: { visible: false },
    }));
    const composite = Matter.Composite.create({ bodies: pieces, constraints: joints });
    composite.plugin = { isRagdoll: true };
    Matter.Composite.add(this.world, composite);
    this.ragdolls = this.ragdolls || [];
    this.ragdolls.push(composite);
    this.parts.push(...pieces);
    return torso;
  }

  recycleOldest() {
    const Matter = M();
    const victim = this.parts.shift();
    if (victim && victim.plugin && !victim.plugin.target) Matter.Composite.remove(this.world, victim);
  }

  // ---- damage, blasts, fuses -------------------------------------------
  damage(body, speed) {
    if (!body.plugin || body.isStatic) return;
    const p = body.plugin;
    p.hits += 1;
    p.hp -= (speed - 8) * 4;
    if (p.hp <= 0 && p.kind !== 'ragdoll') this.shatter(body);
  }

  shatter(body) {
    const Matter = M();
    if (!body.plugin || body.plugin.dead) return;
    body.plugin.dead = true;
    const { x, y } = body.position;
    const color = body.plugin.cfg.color;
    Matter.Composite.remove(this.world, body);
    this.parts = this.parts.filter((b) => b !== body);
    this.destroyed += 1;
    this.wreckScore += 8;
    const shards = 3 + Math.floor(this.rng() * 3);
    for (let i = 0; i < shards; i++) {
      const size = 7 + this.rng() * 9;
      const shard = Matter.Bodies.rectangle(
        x + (this.rng() - 0.5) * 30, y + (this.rng() - 0.5) * 30, size, size,
        { density: 0.0009, friction: 0.6, restitution: 0.2, angle: this.rng() * 6 },
      );
      shard.plugin = { kind: 'debris', cfg: { color, color2: color }, debris: true, hp: 1, born: performance.now(), tint: 1 };
      Matter.Composite.add(this.world, shard);
      this.debris = this.debris || [];
      this.debris.push(shard);
      if (this.debris.length > 90) {
        const old = this.debris.shift();
        Matter.Composite.remove(this.world, old);
      }
    }
    this.emit('break', { x, y, color });
  }

  ignite(body) {
    if (!body || !body.plugin || body.plugin.kind !== 'barrel' || body.plugin.fuse >= 0) return false;
    body.plugin.fuse = CONFIG.explosion.fuseMs;
    body.plugin.fuseTotal = CONFIG.explosion.fuseMs;
    return true;
  }

  igniteAll() {
    let n = 0;
    for (const b of this.parts) if (b.plugin && b.plugin.kind === 'barrel') n += this.ignite(b) ? 1 : 0;
    return n;
  }

  explode(x, y, opts = {}) {
    const Matter = M();
    const radius = opts.radius ?? CONFIG.explosion.radius;
    const power = opts.force ?? CONFIG.explosion.force;
    const all = Matter.Composite.allBodies(this.world);
    for (const b of all) {
      if (b.isStatic) continue;
      const dx = b.position.x - x, dy = b.position.y - y;
      const dist = Math.hypot(dx, dy);
      if (dist > radius) continue;
      const falloff = 1 - dist / radius;
      const mass = b.mass || 1;
      Matter.Body.applyForce(b, b.position, {
        x: (dx / (dist || 1)) * power * falloff * mass,
        y: (dy / (dist || 1)) * power * falloff * mass - 0.006 * falloff * mass,
      });
      if (b.plugin) {
        b.plugin.hp -= falloff * 40;
        if (b.plugin.hp <= 0 && b.plugin.kind !== 'ragdoll') this.shatter(b);
        else if (b.plugin.kind === 'barrel' && b.plugin.fuse < 0 && !opts.silentChain) {
          setTimeout(() => this.ignite(b), CONFIG.explosion.chainDelayMs + this.rng() * 160);
        }
      }
    }
    this.emit('blast', { x, y, radius });
  }

  detonateFuses(now) {
    let blown = 0;
    for (const b of [...this.parts]) {
      if (!b.plugin || b.plugin.fuse < 0) continue;
      b.plugin.fuse -= 16.6667;
      if (b.plugin.fuse <= 0) {
        b.plugin.fuse = -1;
        const { x, y } = b.position;
        M().Composite.remove(this.world, b);
        this.parts = this.parts.filter((p) => p !== b);
        this.destroyed += 1;
        this.wreckScore += 14;
        this.explode(x, y);
        blown += 1;
      }
    }
    return blown;
  }

  // ---- wreck metric -----------------------------------------------------
  updateWreck() {
    let moved = 0;
    for (const b of this.parts) {
      if (!b.plugin || b.plugin.scored || !b.plugin.origin) continue;
      const d = Math.hypot(b.position.x - b.plugin.origin.x, b.position.y - b.plugin.origin.y);
      if (d > 55) { b.plugin.scored = true; moved += 1; }
    }
    this.wreckScore += moved * 6;
    const targetTotal = Math.max(1, this.targets.length);
    const targetsDown = this.targets.filter((t) => t.plugin.scored || t.plugin.dead ||
      !this.parts.includes(t)).length;
    this.wreckPct = Math.min(100, Math.round(100 * targetsDown / targetTotal));
    if (this.wreckPct >= 100 && !this.cleared) {
      this.cleared = true;
      this.clearedAt = performance.now();
      this.wreckScore += 250;
    }
    return { targetsDown, targetTotal, wreckPct: this.wreckPct, score: this.wreckScore };
  }

  // ---- simulation step --------------------------------------------------
  step(dtMs = 16.6667) {
    const Matter = M();
    this.detonateFuses();
    Matter.Engine.update(this.engine, dtMs);
    this.pruneDebris();
    return this.updateWreck();
  }

  pruneDebris() {
    const Matter = M();
    if (!this.debris) return;
    const floor = CONFIG.canvasHeight + 220;
    this.debris = this.debris.filter((d) => {
      if (d.position.y > floor || Math.abs(d.position.x) > CONFIG.canvasWidth + 400) {
        Matter.Composite.remove(this.world, d);
        return false;
      }
      return true;
    });
  }

  bodyAt(x, y) {
    const Matter = M();
    const found = Matter.Query.point(Matter.Composite.allBodies(this.world), { x, y });
    return found.find((b) => !b.isStatic) || null;
  }

  // Snapshot of a serialisable state hash, for determinism checks.
  stateHash() {
    let h = 2166136261;
    for (const b of this.parts) {
      const s = `${b.plugin.kind}:${b.position.x.toFixed(2)}:${b.position.y.toFixed(2)}:${b.angle.toFixed(2)}`;
      for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
    }
    return (h >>> 0).toString(16);
  }
}
