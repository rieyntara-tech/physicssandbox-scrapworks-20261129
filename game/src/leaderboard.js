// leaderboard.js — local high-score board for SCRAPWORKS wreckyard.
// Plain ES module. All persistence goes through an injectable storage
// object (defaults to window.localStorage) so tests can pass a fake.

const LEADERBOARD_KEY = 'scrapworks-leaderboard-v1';
const LEADERBOARD_MAX = 10;

// Score formula: mass dominates volume, chains reward big setups,
// impulse rewards a single hard hit. Rounded to whole points.
const computeScore = ({ toppledMass = 0, tntChains = 0, bestImpulse = 0 } = {}) => {
  const score = Math.round(toppledMass * 3 + tntChains * 250 + bestImpulse * 2);
  return { score, toppledMass, tntChains, bestImpulse };
};

// Read the raw board out of storage. Any trouble — missing storage,
// malformed JSON, wrong shapes, NaN scores — yields an empty array
// rather than throwing; the board is cosmetic, it must never crash.
const loadBoard = (storage = typeof window !== 'undefined' ? window.localStorage : null) => {
  try {
    if (!storage || typeof storage.getItem !== 'function') return [];
    const raw = storage.getItem(LEADERBOARD_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((e) => isValidEntry(e));
  } catch {
    return [];
  }
};

// An entry needs a finite numeric score, a finite numeric at (timestamp),
// and a name that is a string (or missing entirely — we tolerate that).
const isValidEntry = (e) => {
  if (!e || typeof e !== 'object') return false;
  if (typeof e.score !== 'number' || !Number.isFinite(e.score)) return false;
  if (typeof e.at !== 'number' || !Number.isFinite(e.at)) return false;
  if (e.name !== undefined && typeof e.name !== 'string') return false;
  return true;
};

// Insert a validated entry into the board. Order: score descending,
// then earlier submission first (stable tiebreak). Persist the capped
// board and report where the new entry landed (1-based rank, or null
// if it fell off the bottom).
const submitScore = (entry, storage = typeof window !== 'undefined' ? window.localStorage : null) => {
  const clean = {
    name: typeof entry?.name === 'string' && entry.name ? entry.name : 'ANON',
    score: Number(entry?.score) || 0,
    toppledMass: Number(entry?.toppledMass) || 0,
    tntChains: Number(entry?.tntChains) || 0,
    bestImpulse: Number(entry?.bestImpulse) || 0,
    at: Number.isFinite(entry?.at) ? entry.at : Date.now(),
  };

  if (!qualifies(clean, loadBoard(storage))) {
    return { board: loadBoard(storage), rank: null };
  }

  const board = [...loadBoard(storage), clean]
    .sort((a, b) => b.score - a.score || a.at - b.at)
    .slice(0, LEADERBOARD_MAX);

  try {
    if (storage && typeof storage.setItem === 'function') {
      storage.setItem(LEADERBOARD_KEY, JSON.stringify(board));
    }
  } catch {
    // Storage may be full or blocked (private mode). Board stays in memory.
  }

  const rank = board.indexOf(clean) + 1 || null;
  return { board, rank };
};

// A new entry earns a slot if the board isn't full yet or it beats the
// worst score currently stored.
const qualifies = (entry, board) => {
  if (!isValidEntry(entry)) return false;
  if (board.length < LEADERBOARD_MAX) return true;
  const worst = board[board.length - 1];
  return entry.score > worst.score;
};

// Left-pad a string to a fixed width with spaces (or zeros) so columns
// line up in the monospace overlay. Longer input is truncated.
const pad = (str, width, fill = ' ') => {
  const s = String(str);
  return s.length >= width ? s.slice(0, width) : fill.repeat(width - s.length) + s;
};

// Fixed-position monospace overlay in the top-right corner. Created on
// first call, reused (only the rows are rebuilt) on every later call.
const renderBoard = (board, container = document.body) => {
  let overlay = document.getElementById('scrapworks-leaderboard');
  if (!overlay) {
    overlay = document.createElement('div');
    overlay.id = 'scrapworks-leaderboard';
    overlay.style.cssText = [
      'position:fixed',
      'top:12px',
      'right:12px',
      'z-index:9999',
      'font-family:monospace',
      'font-size:12px',
      'line-height:1.4',
      'color:#e8d9a0',
      'background:rgba(20,16,10,0.85)',
      'border:1px solid #6b5a2e',
      'border-radius:4px',
      'padding:8px 10px',
      'pointer-events:none',
      'white-space:pre',
    ].join(';');
    container.appendChild(overlay);
  }

  const lines = [];
  lines.push('== SCRAPWORKS HALL OF WRECKS ==');
  if (!board.length) {
    lines.push('  no wrecks yet. topple something.');
  } else {
    board.forEach((e, i) => {
      const rank = pad(String(i + 1), 2, '0');
      const name = pad(e.name || 'ANON', 8);
      const score = pad(String(Math.round(e.score)), 7, ' ');
      lines.push(`${rank}. ${name}  ${score}`);
    });
  }

  // Rebuild only the text content; the div itself is reused.
  overlay.textContent = lines.join('\n');
  return overlay;
};

// Show/hide the overlay (created lazily so toggling works before any
// render). Returns the new visibility state.
const toggleVisible = (host = document.body) => {
  let overlay = document.getElementById('scrapworks-leaderboard');
  if (!overlay) overlay = renderBoard(loadBoard(), host);
  const hidden = overlay.style.display === 'none';
  overlay.style.display = hidden ? 'block' : 'none';
  return hidden;
};

// Attach the public surface to window for debug console access, but
// never let a restricted environment (strict CSP sandbox, exotic
// runtimes) blow up the module import.
try {
  if (typeof window !== 'undefined') {
    window.SCRAPWORKS_LEADERBOARD = {
      LEADERBOARD_KEY,
      LEADERBOARD_MAX,
      computeScore,
      loadBoard,
      isValidEntry,
      submitScore,
      qualifies,
      renderBoard,
      toggleVisible,
      pad,
    };
  }
} catch {
  // Silent: the ES module exports below are the real contract.
}

export {
  LEADERBOARD_KEY,
  LEADERBOARD_MAX,
  computeScore,
  loadBoard,
  isValidEntry,
  submitScore,
  qualifies,
  renderBoard,
  toggleVisible,
  pad,
};
