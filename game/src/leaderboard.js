/**
 * leaderboard.js — local high-score board for the wreckyard.
 *
 * Scores are computed from wreckage statistics (mass toppled, TNT chains,
 * biggest single impact) and persisted to localStorage. The board renders
 * as a small overlay; every entry is validated before display so a bad or
 * tampered local store can never break the game boot.
 */

export const LEADERBOARD_KEY = 'scrapworks-leaderboard-v1';
export const LEADERBOARD_MAX = 10;

export const EMPTY_SCORE = {
  name: 'ANON',
  score: 0,
  toppledMass: 0,
  tntChains: 0,
  bestImpulse: 0,
  at: 0,
};

/**
 * Score a run from raw wreckage stats.
 * Weights: mass is the bread and butter, chains reward setup play,
 * impulse rewards the single satisfying hit.
 */
export function computeScore({ toppledMass = 0, tntChains = 0, bestImpulse = 0 } = {}) {
  const mass = Math.max(0, Number(toppledMass) || 0);
  const chains = Math.max(0, Number(tntChains) || 0);
  const impulse = Math.max(0, Number(bestImpulse) || 0);
  const score = Math.round(mass * 3 + chains * 250 + impulse * 2);
  return { score, toppledMass: mass, tntChains: chains, bestImpulse: impulse };
}

/** Defensive read of the persisted board; anything malformed returns []. */
export function loadBoard(storage = safeLocalStorage()) {
  if (!storage) return [];
  let raw = null;
  try {
    raw = storage.getItem(LEADERBOARD_KEY);
  } catch (_err) {
    return [];
  }
  if (!raw) return [];
  let parsed;
  try {
    parsed = JSON.parse(raw);
  } catch (_err) {
    return [];
  }
  if (!Array.isArray(parsed)) return [];
  return parsed.filter(isValidEntry).slice(0, LEADERBOARD_MAX);
}

/** Validate one entry; rejects NaN scores, wrong types, absurd lengths. */
export function isValidEntry(e) {
  if (!e || typeof e !== 'object') return false;
  if (typeof e.score !== 'number' || !Number.isFinite(e.score) || e.score < 0) return false;
  if (typeof e.name !== 'string' || e.name.length === 0 || e.name.length > 24) return false;
  if (typeof e.at !== 'number' || !Number.isFinite(e.at)) return false;
  return true;
}

/** Insert a score, keep the board sorted and capped, persist it. */
export function submitScore(entry, storage = safeLocalStorage()) {
  if (!isValidEntry(entry)) return { board: loadBoard(storage), rank: -1 };
  const board = loadBoard(storage);
  const stamped = { ...EMPTY_SCORE, ...entry, at: entry.at || Date.now() };
  board.push(stamped);
  board.sort((a, b) => b.score - a.score || a.at - b.at);
  const trimmed = board.slice(0, LEADERBOARD_MAX);
  const rank = trimmed.indexOf(stamped) + 1;
  if (storage) {
    try {
      storage.setItem(LEADERBOARD_KEY, JSON.stringify(trimmed));
    } catch (_err) { /* quota or private mode: keep in-memory only */ }
  }
  return { board: trimmed, rank };
}

/** True when a score beats the current cutoff for the board. */
export function qualifies(entry, board) {
  if (!isValidEntry(entry)) return false;
  if (board.length < LEADERBOARD_MAX) return true;
  return entry.score > board[board.length - 1].score;
}

/** Render the board into an overlay element (or create one). */
export function renderBoard(board, container) {
  let host = container;
  if (!host && typeof document !== 'undefined') {
    host = document.createElement('div');
    host.id = 'leaderboard-overlay';
    host.style.cssText = 'position:absolute;top:12px;right:12px;min-width:180px;padding:8px 10px;'
      + 'background:rgba(12,14,18,0.82);color:#e8e4d8;font:12px monospace;border-radius:6px;pointer-events:none;';
    document.body.appendChild(host);
  }
  if (!host) return null;
  const rows = board.length
    ? board.map((e, i) => `${String(i + 1).padStart(2, ' ')}. ${pad(e.name, 10)} ${String(e.score).padStart(7, ' ')}`).join('
')
    : 'no scores yet — wreck something';
  host.textContent = 'WRECK BOARD
' + rows;
  return host;
}

/** Toggle overlay visibility; returns the new visible state. */
export function toggleVisible(host) {
  if (!host) return false;
  const show = host.style.display === 'none';
  host.style.display = show ? 'block' : 'none';
  return show;
}

function pad(s, n) {
  return (s.length >= n ? s.slice(0, n) : s + ' '.repeat(n - s.length));
}

function safeLocalStorage() {
  if (typeof localStorage === 'undefined') return null;
  try {
    return localStorage;
  } catch (_err) {
    return null;
  }
}

if (typeof window !== 'undefined') {
  try {
    window.SCRAPWORKS_LEADERBOARD = { computeScore, submitScore, loadBoard, renderBoard, toggleVisible };
  } catch (_err) { /* headless */ }
}
