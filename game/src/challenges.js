// SCRAPWORKS wreckyard — seeded daily challenge system.
// Plain ES module. No dependencies; safe to import in browser or tests.

// ---------------------------------------------------------------------------
// RNG: mulberry32 with an extra mix step ('c' variant) so nearby seeds diverge.
// ---------------------------------------------------------------------------
function mulberry32c(seed) {
  let a = seed >>> 0;
  return function () {
    a = (a + 0x6d2b79f5) | 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ---------------------------------------------------------------------------
// Challenge definitions. Goal types:
//   mass    - topple at least `target` kg of scrap in one run
//   chains  - trigger TNT chain reactions of length >= target in one run
//   impulse - land a single hit whose impulse >= target
//   time    - reach the goal inside `target` seconds
// ---------------------------------------------------------------------------
export const CHALLENGES = [
  {
    id: 'twilight-tumble',
    name: 'Twilight Tumble',
    description: 'Bring down the old crane stack before the light dies.',
    scenario: 'craneYard',
    goal: { type: 'mass', target: 4200 },
    reward: 250,
  },
  {
    id: 'fuse-runner',
    name: 'Fuse Runner',
    description: 'String together three TNT blasts without a dud.',
    scenario: 'depotRow',
    goal: { type: 'chains', target: 3 },
    reward: 400,
  },
  {
    id: 'wrecking-signature',
    name: 'Heavy Signature',
    description: 'Leave one hit the insurers will never forget.',
    scenario: 'overpass',
    goal: { type: 'impulse', target: 9500 },
    reward: 550,
  },
  {
    id: 'coffee-break',
    name: 'Coffee Break',
    description: 'Clear the loading dock in under ninety seconds.',
    scenario: 'loadingDock',
    goal: { type: 'time', target: 90 },
    reward: 300,
  },
  {
    id: 'scrap-avalanche',
    name: 'Scrap Avalanche',
    description: 'Bury the weighbridge under six tonnes of falling iron.',
    scenario: 'craneYard',
    goal: { type: 'mass', target: 6000 },
    reward: 700,
  },
  {
    id: 'double-tap',
    name: 'Double Tap',
    description: 'Two clean TNT chains, no loose charges wasted.',
    scenario: 'depotRow',
    goal: { type: 'chains', target: 2 },
    reward: 220,
  },
  {
    id: 'lightning-demo',
    name: 'Lightning Demo',
    description: 'Forty-five seconds. The fence line. Make it fall.',
    scenario: 'fenceLine',
    goal: { type: 'time', target: 45 },
    reward: 350,
  },
];

// ---------------------------------------------------------------------------
// Daily pick: deterministic for a given seed (e.g. YYYYMMDD integer).
// ---------------------------------------------------------------------------
export function makeDailyChallenge(dateSeed) {
  const rng = mulberry32c(dateSeed >>> 0);
  // Two draws so the stream is not trivially index == seed % n.
  rng();
  const index = Math.floor(rng() * CHALLENGES.length) % CHALLENGES.length;
  const challenge = CHALLENGES[index];
  // Daily runs pay 1.5x, rounded to a multiple of 5 for tidy ledger math.
  const bonus = Math.round((challenge.reward * 1.5) / 5) * 5;
  return { ...challenge, reward: bonus, daily: true };
}

// ---------------------------------------------------------------------------
// Evaluation. runStats: {toppledMass, tntChains, bestImpulse, elapsed}
// ---------------------------------------------------------------------------
export function evaluateChallenge(challenge, runStats) {
  const stats = runStats || {};
  const goal = challenge.goal;
  let current = 0;
  let passed = false;

  switch (goal.type) {
    case 'mass':
      current = stats.toppledMass || 0;
      passed = current >= goal.target;
      break;
    case 'chains':
      current = stats.tntChains || 0;
      passed = current >= goal.target;
      break;
    case 'impulse':
      current = stats.bestImpulse || 0;
      passed = current >= goal.target;
      break;
    case 'time':
      // Time goals read inverted: lower elapsed is better.
      current = typeof stats.elapsed === 'number' ? stats.elapsed : Infinity;
      passed = current <= goal.target;
      break;
    default:
      passed = false;
  }

  return { passed, progress: current };
}

// ---------------------------------------------------------------------------
// Human-readable progress line for the HUD.
// ---------------------------------------------------------------------------
export function formatProgress(challenge, runStats) {
  const { passed, progress } = evaluateChallenge(challenge, runStats);
  const goal = challenge.goal;
  const pct = Math.max(0, Math.min(100, Math.round(progress / goal.target * 100)));

  switch (goal.type) {
    case 'mass': {
      const t = (progress / 1000).toFixed(1);
      const g = (goal.target / 1000).toFixed(1);
      return `${passed ? 'CLEARED' : 'Toppled'} ${t}t / ${g}t (${pct}%)`;
    }
    case 'chains':
      return `${passed ? 'CLEARED' : 'Chains'} ${progress} / ${goal.target} (${pct}%)`;
    case 'impulse': {
      const t = (progress / 1000).toFixed(1);
      const g = (goal.target / 1000).toFixed(1);
      return `${passed ? 'CLEARED' : 'Best hit'} ${t}kN / ${g}kN (${pct}%)`;
    }
    case 'time': {
      const t = Number.isFinite(progress) ? progress.toFixed(1) : '--';
      return `${passed ? 'CLEARED' : 'Time'} ${t}s / ${goal.target}s`;
    }
    default:
      return passed ? 'CLEARED' : 'In progress';
  }
}

// ---------------------------------------------------------------------------
// Run start: reset the yard and arm per-goal tracking on it.
// ---------------------------------------------------------------------------
export function startChallenge(challenge, yard) {
  if (!yard) return null;

  if (typeof yard.reset === 'function') {
    yard.reset(challenge.scenario);
  }

  const tracking = {
    challengeId: challenge.id,
    startedAt: Date.now(),
    toppledMass: 0,
    tntChains: 0,
    bestImpulse: 0,
    elapsed: 0,
  };

  // Hand the tracking record to the yard if it can carry one.
  if (typeof yard.setTracker === 'function') {
    yard.setTracker(tracking);
  }
  return tracking;
}

// ---------------------------------------------------------------------------
// Persistence. localStorage failures (private mode, quota, corruption) are
// swallowed into the null / fallback path so the game never crashes on it.
// ---------------------------------------------------------------------------
export const CHALLENGE_KEY = 'scrapworks-challenge-v1';

export function saveChallengeState(state, key = CHALLENGE_KEY) {
  try {
    window.localStorage.setItem(key, JSON.stringify(state));
    return true;
  } catch (err) {
    return false;
  }
}

export function loadChallengeState(key = CHALLENGE_KEY) {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    // Only accept plain objects; a corrupted or tampered payload is ignored.
    if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
      return null;
    }
    return parsed;
  } catch (err) {
    return null;
  }
}

// ---------------------------------------------------------------------------
// Date comparison for daily rollover: same calendar day (local time).
// ---------------------------------------------------------------------------
export function isSameDay(a, b) {
  if (!(a instanceof Date) || !(b instanceof Date)) return false;
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

// ---------------------------------------------------------------------------
// Optional browser-side global for the legacy HUD bootstrap script.
// ---------------------------------------------------------------------------
try {
  if (typeof window !== 'undefined') {
    window.SCRAPWORKS_CHALLENGES = {
      CHALLENGES,
      makeDailyChallenge,
      evaluateChallenge,
      formatProgress,
      startChallenge,
      CHALLENGE_KEY,
      saveChallengeState,
      loadChallengeState,
      isSameDay,
    };
  }
} catch (err) {
  // Headless or locked-down environment: module imports still work fine.
}
