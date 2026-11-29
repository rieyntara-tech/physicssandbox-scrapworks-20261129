// Build/spawn toolbar: a DOM strip of tool buttons above the canvas. Each
// button shows its shortcut key, its icon shape and its label; the selected
// tool is highlighted and its hint line is mirrored into the HUD.
import { CONFIG } from './config.js';

const ICONS = {
  grab: '<svg viewBox="0 0 32 32"><path d="M10 6c-2 0-3 1-3 3v8c0 5 3 9 8 9s8-3 8-8V9c0-2-1-3-3-3" fill="none" stroke="#ffd76b" stroke-width="2.5" stroke-linecap="round"/><path d="M10 12V7M14 11V6M18 11V6M22 12V7" stroke="#ffd76b" stroke-width="2.5" stroke-linecap="round"/></svg>',
  crate: '<svg viewBox="0 0 32 32"><rect x="5" y="5" width="22" height="22" fill="#b5773a" stroke="#6d4318" stroke-width="2"/><path d="M5 5l22 22M27 5L5 27" stroke="#6d4318"/></svg>',
  plank: '<svg viewBox="0 0 32 32"><rect x="2" y="13" width="28" height="6" rx="1.5" fill="#d2a15c" stroke="#8a5f2a"/></svg>',
  ball: '<svg viewBox="0 0 32 32"><circle cx="16" cy="16" r="11" fill="#9fb3c8" stroke="#5c7089" stroke-width="2"/><circle cx="12" cy="12" r="3" fill="#e8eef5"/></svg>',
  barrel: '<svg viewBox="0 0 32 32"><rect x="9" y="4" width="14" height="24" rx="2" fill="#d9483b" stroke="#8f2a22" stroke-width="2"/><text x="16" y="19" font-size="7" fill="#1a1a1a" text-anchor="middle" font-family="monospace" font-weight="bold">TNT</text></svg>',
  ragdoll: '<svg viewBox="0 0 32 32"><circle cx="16" cy="7" r="4" fill="#e8d9b0"/><rect x="12" y="12" width="8" height="10" rx="2" fill="#e8d9b0"/><path d="M12 22l-3 7M20 22l3 7M12 14l-5 6M20 14l5 6" stroke="#e8d9b0" stroke-width="2.5" stroke-linecap="round"/></svg>',
  anvil: '<svg viewBox="0 0 32 32"><path d="M4 10h16l-4 6h-6l2 8h8v4H8v-4h4l-2-8H6z" fill="#5a616e" stroke="#31363f"/></svg>',
  domino: '<svg viewBox="0 0 32 32"><rect x="11" y="4" width="10" height="24" rx="1.5" fill="#4d8fd3" stroke="#2c5c8f"/><rect x="13" y="7" width="6" height="3" fill="#fff" opacity="0.5"/></svg>',
};

export function buildToolbar(rootEl, onSelect, initialTool = 'grab') {
  rootEl.innerHTML = '';
  const buttons = new Map();
  for (const tool of CONFIG.tools) {
    const btn = document.createElement('button');
    btn.className = 'tool-btn';
    btn.dataset.tool = tool.id;
    btn.title = `${tool.label} — ${tool.hint} (key ${tool.key})`;
    btn.innerHTML = `${ICONS[tool.id] || ''}<span class="tool-label">${tool.label}</span><span class="tool-key">${tool.key}</span>`;
    btn.addEventListener('click', () => onSelect(tool.id));
    rootEl.appendChild(btn);
    buttons.set(tool.id, btn);
  }
  let current = initialTool;
  const apply = (id) => {
    current = id;
    for (const [tid, btn] of buttons) {
      btn.classList.toggle('active', tid === id);
    }
  };
  apply(initialTool);
  return {
    select(id) { if (buttons.has(id)) apply(id); },
    get selected() { return current; },
  };
}
