import { IKAudioEngine } from './audio/ikAudioEngine';
import {
  BASE_TICK_HZ,
  BELT_RANKS,
  SPEED_MULTIPLIERS,
} from './engine/constants';
import {
  applySecretCode,
  createEmptyInput,
  createInitialGameState,
  cycleRipplePalette,
  cycleShadowColor,
  saveHighScore,
  setSpeedPreset,
  spawnToast,
  startBonusBalls,
  startBonusBombs,
  startNewMatch,
  stepGameTick,
  toggleAudioStyle,
  toggleGraphicsMode,
  toggleShieldStyle,
  triggerTrousersEasterEgg,
} from './engine/gameEngine';
import type { InputState } from './engine/types';
import { IKRenderer } from './render/ikRenderer';

const state = createInitialGameState();
const audio = new IKAudioEngine();
const renderer = new IKRenderer();
renderer.loadAmigaAssets();

// Expose state cleanly for QA inspection & debugging
(window as unknown as { __IK_STATE__: typeof state }).__IK_STATE__ = state;

// DOM Elements
const canvas = document.getElementById('game-canvas') as HTMLCanvasElement;
const ctx = canvas.getContext('2d')!;

const titleOverlay = document.getElementById('title-overlay')!;
const pauseOverlay = document.getElementById('pause-overlay')!;
const pauseTitle = document.getElementById('pause-title')!;
const gameoverOverlay = document.getElementById('gameover-overlay')!;
const gameoverStats = document.getElementById('gameover-stats')!;
const hofForm = document.getElementById('hof-form') as HTMLFormElement;
const hofNameInput = document.getElementById('hof-name-input') as HTMLInputElement;
const movesModal = document.getElementById('moves-modal')!;
const hofModal = document.getElementById('hof-modal')!;
const hofTableBody = document.getElementById('hof-table-body')!;

const hudRound = document.getElementById('hud-round')!;
const hudClock = document.getElementById('hud-clock')!;
const hudSpeed = document.getElementById('hud-speed')!;

const btnGfxToggle = document.getElementById('btn-gfx-toggle')!;
const btnCrtToggle = document.getElementById('btn-crt-toggle')!;
const btnMusicToggle = document.getElementById('btn-music-toggle')!;
const btnSfxToggle = document.getElementById('btn-sfx-toggle')!;
const titleToggleGfx = document.getElementById('title-toggle-gfx')!;
const touchGfxBtn = document.getElementById('touch-gfx-btn')!;

const fighterEls = [0, 1, 2].map((i) => ({
  name: document.getElementById(`f${i}-name`)!,
  belt: document.getElementById(`f${i}-belt`)!,
  score: document.getElementById(`f${i}-score`)!,
  orbs: document.getElementById(`f${i}-orbs`)!,
}));

// Initialize 6 round point orbs per fighter (authentic IK+ 6 full points = 12 half points!)
for (const fe of fighterEls) {
  fe.orbs.innerHTML = '';
  for (let k = 0; k < 6; k++) {
    const orb = document.createElement('span');
    orb.className = 'point-orb';
    fe.orbs.appendChild(orb);
  }
}

// ==================== INPUT STATE (KEYBOARD + GAMEPAD + TOUCH) ====================
const keysDown = new Set<string>();
const touchInput: InputState = createEmptyInput();
let secretCodeBuffer = '';

// 4-tick modern fighting game input buffer so attacks pressed right before recovery fire crisp!
const attackBuffer = {
  p1: { fire: 0, punch: 0, kick: 0, sweep: 0, flip: 0 },
  p2: { fire: 0, punch: 0, kick: 0, sweep: 0, flip: 0 },
};

function applyAttackBuffer(
  raw: InputState,
  buf: { fire: number; punch: number; kick: number; sweep: number; flip: number }
): InputState {
  const out = { ...raw };
  const keys = ['fire', 'punch', 'kick', 'sweep', 'flip'] as const;
  for (const k of keys) {
    if (raw[k]) {
      buf[k] = 4;
    } else if (buf[k] > 0) {
      buf[k]--;
      out[k] = true;
    }
  }
  return out;
}

function unlockAudioOnGesture(): void {
  audio.unlockAndLoad().catch(() => {});
}

function syncAudioSettings(): void {
  audio.setMusicEnabled(state.musicEnabled);
  audio.setSfxEnabled(state.sfxEnabled);
  audio.setAudioStyle(state.audioStyle);
  audio.setFilterEnabled(state.filterEnabled);
}

function renderHofTable(): void {
  hofTableBody.innerHTML = state.highScores
    .map(
      (entry, idx) =>
        `<tr><td>${idx + 1}</td><td>${entry.name}</td><td>${entry.belt}</td><td>${entry.score.toLocaleString()}</td></tr>`
    )
    .join('');
}

function refreshToolbarLabels(): void {
  btnGfxToggle.textContent = state.graphicsMode === 'hd' ? 'HD' : '1988';
  btnGfxToggle.classList.toggle('active', state.graphicsMode === 'amiga');
  titleToggleGfx.textContent =
    state.graphicsMode === 'hd' ? 'Mode: 2026 HD' : 'Mode: 1988 Amiga';
  touchGfxBtn.textContent = state.graphicsMode === 'hd' ? '1988' : 'HD';

  btnCrtToggle.classList.toggle('active', state.crtScanlines);
  btnMusicToggle.classList.toggle('active', state.musicEnabled);
  btnSfxToggle.classList.toggle('active', state.sfxEnabled);
}

// ==================== BUTTON HANDLERS ====================
function resetTransientInputs(): void {
  macroTimer = 0;
  macroState = null;
  for (const p of [attackBuffer.p1, attackBuffer.p2]) {
    p.fire = 0;
    p.punch = 0;
    p.kick = 0;
    p.sweep = 0;
    p.flip = 0;
  }
}

document.getElementById('start-1p-btn')!.addEventListener('click', () => {
  unlockAudioOnGesture();
  resetTransientInputs();
  startNewMatch(state, '1p');
});
document.getElementById('start-2p-btn')!.addEventListener('click', () => {
  unlockAudioOnGesture();
  resetTransientInputs();
  startNewMatch(state, '2p');
});
document.getElementById('btn-mode-1p')!.addEventListener('click', () => {
  unlockAudioOnGesture();
  resetTransientInputs();
  startNewMatch(state, '1p');
});
document.getElementById('btn-mode-2p')!.addEventListener('click', () => {
  unlockAudioOnGesture();
  resetTransientInputs();
  startNewMatch(state, '2p');
});
document.getElementById('btn-bonus-balls')!.addEventListener('click', () => {
  unlockAudioOnGesture();
  resetTransientInputs();
  startBonusBalls(state, 0);
});
document.getElementById('btn-bonus-bombs')!.addEventListener('click', () => {
  unlockAudioOnGesture();
  resetTransientInputs();
  startBonusBombs(state, 0);
});
document.getElementById('title-bonus-balls')!.addEventListener('click', () => {
  unlockAudioOnGesture();
  resetTransientInputs();
  startBonusBalls(state, 0);
});
document.getElementById('title-bonus-bombs')!.addEventListener('click', () => {
  unlockAudioOnGesture();
  resetTransientInputs();
  startBonusBombs(state, 0);
});

const doToggleGfx = () => {
  unlockAudioOnGesture();
  toggleGraphicsMode(state);
  refreshToolbarLabels();
};
btnGfxToggle.addEventListener('click', doToggleGfx);
titleToggleGfx.addEventListener('click', doToggleGfx);
touchGfxBtn.addEventListener('click', doToggleGfx);

btnCrtToggle.addEventListener('click', () => {
  state.crtScanlines = !state.crtScanlines;
  spawnToast(state, state.crtScanlines ? 'CRT SCANLINES: ON' : 'CRT SCANLINES: OFF', 90);
  refreshToolbarLabels();
});

btnMusicToggle.addEventListener('click', () => {
  unlockAudioOnGesture();
  state.musicEnabled = !state.musicEnabled;
  syncAudioSettings();
  spawnToast(state, state.musicEnabled ? 'MUSIC: ON (DAVE LOWE 1988)' : 'MUSIC: OFF', 100);
  refreshToolbarLabels();
});

btnSfxToggle.addEventListener('click', () => {
  unlockAudioOnGesture();
  state.sfxEnabled = !state.sfxEnabled;
  syncAudioSettings();
  spawnToast(state, state.sfxEnabled ? 'SOUND FX: ON (18 AMIGA SAMPLES)' : 'SOUND FX: OFF', 100);
  refreshToolbarLabels();
});

document.getElementById('btn-trousers')!.addEventListener('click', () => {
  unlockAudioOnGesture();
  triggerTrousersEasterEgg(state);
});
document.getElementById('touch-trousers-btn')!.addEventListener('click', () => {
  unlockAudioOnGesture();
  triggerTrousersEasterEgg(state);
});

const togglePause = () => {
  if (state.phase === 'title' || state.phase === 'game_over') return;
  if (state.frozen) {
    state.frozen = false;
    return;
  }
  state.paused = !state.paused;
};
document.getElementById('btn-pause')!.addEventListener('click', togglePause);
document.getElementById('touch-pause-btn')!.addEventListener('click', togglePause);
document.getElementById('resume-btn')!.addEventListener('click', () => {
  state.paused = false;
  state.frozen = false;
});
document.getElementById('pause-title-btn')!.addEventListener('click', () => {
  state.paused = false;
  state.frozen = false;
  state.phase = 'title';
  state.mode = 'demo';
});

document.getElementById('gameover-retry-btn')!.addEventListener('click', () => {
  unlockAudioOnGesture();
  startNewMatch(state, state.mode === '2p' ? '2p' : '1p');
});
document.getElementById('gameover-title-btn')!.addEventListener('click', () => {
  state.phase = 'title';
  state.mode = 'demo';
});

hofForm.addEventListener('submit', (e) => {
  e.preventDefault();
  const topScore = Math.max(
    state.fighters[0].score,
    state.mode === '2p' ? state.fighters[1].score : 0
  );
  state.highScores = saveHighScore(state.highScores, hofNameInput.value, topScore);
  hofNameInput.value = '';
  renderHofTable();
  hofModal.classList.remove('hidden');
  spawnToast(state, 'SCORE RECORDED IN THE DOJO HALL OF FAME!', 140);
});

// Modals
const openMovesModal = () => movesModal.classList.remove('hidden');
document.getElementById('btn-moves-modal')!.addEventListener('click', openMovesModal);
document.getElementById('title-moves-btn')!.addEventListener('click', openMovesModal);
document.getElementById('close-moves-modal')!.addEventListener('click', () => {
  movesModal.classList.add('hidden');
});
movesModal.addEventListener('click', (e) => {
  if (e.target === movesModal) movesModal.classList.add('hidden');
});

document.querySelectorAll<HTMLButtonElement>('[data-egg]').forEach((btn) => {
  btn.addEventListener('click', () => {
    unlockAudioOnGesture();
    const code = btn.dataset.egg || '';
    movesModal.classList.add('hidden');
    applySecretCode(state, code);
  });
});

document.getElementById('btn-hof-modal')!.addEventListener('click', () => {
  renderHofTable();
  hofModal.classList.remove('hidden');
});
document.getElementById('close-hof-modal')!.addEventListener('click', () => {
  hofModal.classList.add('hidden');
});
hofModal.addEventListener('click', (e) => {
  if (e.target === hofModal) hofModal.classList.add('hidden');
});

// ==================== KEYBOARD & SECRET CODES ====================
window.addEventListener('keydown', (e) => {
  // Ignore shortcuts when typing inside Hall of Fame input!
  if (document.activeElement === hofNameInput) return;

  unlockAudioOnGesture();

  const code = e.code;
  const preventKeys = new Set([
    'ArrowUp',
    'ArrowDown',
    'ArrowLeft',
    'ArrowRight',
    'Space',
    'Tab',
    'F1',
    'F2',
    'F3',
    'F4',
    'F6',
    'F7',
    'F8',
    'F9',
    'F10',
  ]);
  if (preventKeys.has(code)) {
    e.preventDefault();
  }

  keysDown.add(code);

  if (e.repeat) return;

  // Function Keys & Authentic 1988 Shortcuts
  if (code === 'F1') {
    startNewMatch(state, '1p');
    return;
  }
  if (code === 'F2') {
    startNewMatch(state, '2p');
    return;
  }
  if (code === 'F3') {
    state.musicEnabled = !state.musicEnabled;
    syncAudioSettings();
    refreshToolbarLabels();
    return;
  }
  if (code === 'F4') {
    state.sfxEnabled = !state.sfxEnabled;
    syncAudioSettings();
    refreshToolbarLabels();
    return;
  }
  if (code === 'F6') {
    setSpeedPreset(state, 'boring');
    return;
  }
  if (code === 'F7') {
    setSpeedPreset(state, 'yawn');
    return;
  }
  if (code === 'F8') {
    setSpeedPreset(state, 'normal');
    return;
  }
  if (code === 'F9') {
    setSpeedPreset(state, 'swift');
    return;
  }
  if (code === 'F10') {
    setSpeedPreset(state, 'turbo');
    return;
  }
  if (code === 'Tab') {
    toggleGraphicsMode(state);
    refreshToolbarLabels();
    return;
  }
  if (code === 'Escape') {
    movesModal.classList.add('hidden');
    hofModal.classList.add('hidden');
    if (state.phase !== 'title') togglePause();
    return;
  }

  // Allow Space to resume cleanly from Pause / Photo Freeze (matches Pause modal hint!)
  if (code === 'Space' && (state.paused || state.frozen) && state.phase !== 'title') {
    state.paused = false;
    state.frozen = false;
    return;
  }

  // On Title Screen, pressing Enter or Space starts 1P immediately!
  if (state.phase === 'title' && (code === 'Enter' || code === 'Space')) {
    startNewMatch(state, '1p');
    return;
  }

  // Volume Control (+ / -)
  if (e.key === '+' || e.key === '=') {
    const v = audio.adjustVolume(0.1);
    spawnToast(state, `VOLUME: ${Math.round(v * 100)}%`, 80);
    return;
  }
  if (e.key === '-' || e.key === '_') {
    const v = audio.adjustVolume(-0.1);
    spawnToast(state, `VOLUME: ${Math.round(v * 100)}%`, 80);
    return;
  }

  // Authentic single-key Easter eggs (`*`, `T`, `S`, `B`, `M`)
  if (e.key === '*') {
    cycleRipplePalette(state);
    return;
  }
  if (code === 'KeyT') {
    triggerTrousersEasterEgg(state);
  } else if (code === 'KeyB') {
    toggleShieldStyle(state);
  } else if (code === 'KeyM') {
    toggleAudioStyle(state);
    syncAudioSettings();
  } else if (code === 'KeyS' && state.phase === 'title') {
    cycleShadowColor(state);
  }

  // Rolling 4-character Archer Maclean secret code detector!
  if (/^[a-zA-Z]$/.test(e.key)) {
    secretCodeBuffer = (secretCodeBuffer + e.key.toUpperCase()).slice(-8);
    if (applySecretCode(state, secretCodeBuffer)) {
      syncAudioSettings();
      secretCodeBuffer = '';
    }
  }
});

window.addEventListener('keyup', (e) => {
  keysDown.delete(e.code);
});

window.addEventListener('blur', () => {
  keysDown.clear();
});

// ==================== UNIFIED MOBILE CONTINUOUS 8-WAY STICK, ADAPTIVE BONUS PAD & ONE-TAP MACROS ====================
const dpadEl = document.getElementById('touch-dpad')!;
const dpadThumb = document.getElementById('dpad-thumb')!;
const dpadArrows = Array.from(dpadEl.querySelectorAll<HTMLElement>('[data-dir]'));
const touchCombatGrid = document.getElementById('touch-combat-grid')!;
const touchShieldGrid = document.getElementById('touch-shield-grid')!;
const touchBtnKick = document.getElementById('touch-btn-kick')!;
const portraitComboBar = document.getElementById('portrait-combo-bar')!;
const portraitShieldBanner = document.getElementById('portrait-shield-banner')!;

let dpadPointerId: number | null = null;
let prevDpadDirKey = '';

// One-tap signature move macro timers (for super-intuitive phone gameplay!)
let macroTimer = 0;
let macroState: Partial<InputState> | null = null;

function pulseHaptic(ms = 6): void {
  try {
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      navigator.vibrate(ms);
    }
  } catch {
    // ignore unsupported browsers
  }
}

function syncDpadIndicators(): void {
  const activeKey =
    (touchInput.up ? 'u' : touchInput.down ? 'd' : '') +
    (touchInput.left ? 'l' : touchInput.right ? 'r' : '');
  if (activeKey !== prevDpadDirKey) {
    if (activeKey) pulseHaptic(5);
    prevDpadDirKey = activeKey;
    for (const el of dpadArrows) {
      el.classList.toggle('lit', el.dataset.dir === activeKey);
    }
  }
}

function updateDpadFromPoint(clientX: number, clientY: number): void {
  const rect = dpadEl.getBoundingClientRect();
  const cx = rect.left + rect.width * 0.5;
  const cy = rect.top + rect.height * 0.5;
  const dx = clientX - cx;
  const dy = clientY - cy;
  const maxR = rect.width * 0.36;
  const dist = Math.hypot(dx, dy);
  const clamped = Math.min(dist, maxR);
  const angle = Math.atan2(dy, dx);

  dpadThumb.style.transform = `translate(${Math.cos(angle) * clamped}px, ${
    Math.sin(angle) * clamped
  }px)`;

  const deadzone = rect.width * 0.11;
  if (dist < deadzone) {
    touchInput.left = false;
    touchInput.right = false;
    touchInput.up = false;
    touchInput.down = false;
    syncDpadIndicators();
    return;
  }

  // Smooth 8-way sector detection so diagonals (Flying Kick, Sweep, Backflip) engage naturally!
  const nx = dx / dist;
  const ny = dy / dist;
  touchInput.right = nx > 0.35;
  touchInput.left = nx < -0.35;
  touchInput.down = ny > 0.35;
  touchInput.up = ny < -0.35;
  syncDpadIndicators();
}

function resetDpad(): void {
  dpadPointerId = null;
  dpadThumb.style.transform = 'translate(0px, 0px)';
  touchInput.left = false;
  touchInput.right = false;
  touchInput.up = false;
  touchInput.down = false;
  syncDpadIndicators();
}

dpadEl.addEventListener('pointerdown', (e) => {
  e.preventDefault();
  unlockAudioOnGesture();
  dpadPointerId = e.pointerId;
  dpadEl.setPointerCapture(e.pointerId);
  updateDpadFromPoint(e.clientX, e.clientY);
});

dpadEl.addEventListener('pointermove', (e) => {
  if (e.pointerId !== dpadPointerId) return;
  e.preventDefault();
  updateDpadFromPoint(e.clientX, e.clientY);
});

dpadEl.addEventListener('pointerup', (e) => {
  if (e.pointerId !== dpadPointerId) return;
  resetDpad();
});
dpadEl.addEventListener('pointercancel', (e) => {
  if (e.pointerId !== dpadPointerId) return;
  resetDpad();
});

// Combat 4-Button Fighting Arc (KICK, PUNCH, SWEEP, FLIP)
document.querySelectorAll<HTMLButtonElement>('[data-act]').forEach((btn) => {
  const act = btn.dataset.act as 'fire' | 'punch' | 'kick' | 'sweep' | 'flip';
  const setPressed = (val: boolean) => {
    touchInput[act] = val;
    btn.classList.toggle('pressed', val);
  };
  btn.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    unlockAudioOnGesture();
    pulseHaptic(8);
    btn.setPointerCapture(e.pointerId);
    setPressed(true);
  });
  btn.addEventListener('pointerup', () => setPressed(false));
  btn.addEventListener('pointercancel', () => setPressed(false));
});

// Adaptive Bonus Round 1 (Bouncing Balls) Direct 4-Quadrant Shield Aim Buttons!
document.querySelectorAll<HTMLButtonElement>('[data-shield]').forEach((btn) => {
  const q = btn.dataset.shield || '';
  const setShield = (val: boolean) => {
    btn.classList.toggle('pressed', val);
    if (val) {
      touchInput.left = q.includes('l');
      touchInput.right = q.includes('r');
      touchInput.up = q.includes('u');
      touchInput.down = q.includes('d');
      syncDpadIndicators();
    } else {
      touchInput.left = false;
      touchInput.right = false;
      touchInput.up = false;
      touchInput.down = false;
      syncDpadIndicators();
    }
  };
  btn.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    unlockAudioOnGesture();
    pulseHaptic(7);
    btn.setPointerCapture(e.pointerId);
    setShield(true);
  });
  btn.addEventListener('pointerup', () => setShield(false));
  btn.addEventListener('pointercancel', () => setShield(false));
});

// One-Tap Signature Kung Fu Move Chips on Mobile Portrait!
document.querySelectorAll<HTMLButtonElement>('[data-macro]').forEach((btn) => {
  const macro = btn.dataset.macro || '';
  btn.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    unlockAudioOnGesture();
    pulseHaptic(9);
    btn.classList.add('pressed');
    const facing = state.fighters[0].facing;
    if (macro === 'flying_kick') {
      macroState = { up: true, right: facing === 1, left: facing === -1, kick: true };
      macroTimer = 5;
    } else if (macro === 'splits_kick') {
      macroState = { up: true, kick: true };
      macroTimer = 5;
    } else if (macro === 'headbutt') {
      macroState = { up: true, punch: true };
      macroTimer = 5;
    } else if (macro === 'block_high') {
      macroState = { left: facing === 1, right: facing === -1 };
      macroTimer = 14;
    }
  });
  const release = () => btn.classList.remove('pressed');
  btn.addEventListener('pointerup', release);
  btn.addEventListener('pointercancel', release);
});

// ==================== COLLECT LIVE INPUTS (1P / 2P / GAMEPAD / TOUCH) ====================
function readInputs(): { p1: InputState; p2: InputState } {
  const p1 = createEmptyInput();
  const p2 = createEmptyInput();

  if (state.mode === '2p') {
    // P1: WASD + F (Fire) / G (Kick) / H (Sweep) / V (Flip) / Space (Fire)
    p1.left = keysDown.has('KeyA') || touchInput.left;
    p1.right = keysDown.has('KeyD') || touchInput.right;
    p1.up = keysDown.has('KeyW') || touchInput.up;
    p1.down = keysDown.has('KeyS') || touchInput.down;
    p1.fire = keysDown.has('KeyF') || keysDown.has('Space') || touchInput.fire;
    p1.punch = keysDown.has('KeyF') || touchInput.punch;
    p1.kick = keysDown.has('KeyG') || touchInput.kick;
    p1.sweep = keysDown.has('KeyH') || touchInput.sweep;
    p1.flip = keysDown.has('KeyV') || touchInput.flip;

    // P2: Arrow Keys + Enter/Numpad0 (Fire) / J/K/L or I/O/P
    p2.left = keysDown.has('ArrowLeft');
    p2.right = keysDown.has('ArrowRight');
    p2.up = keysDown.has('ArrowUp');
    p2.down = keysDown.has('ArrowDown');
    p2.fire = keysDown.has('Enter') || keysDown.has('Numpad0') || keysDown.has('Slash');
    p2.punch = keysDown.has('KeyJ') || keysDown.has('KeyI');
    p2.kick = keysDown.has('KeyK') || keysDown.has('KeyO');
    p2.sweep = keysDown.has('KeyL');
    p2.flip = keysDown.has('Semicolon') || keysDown.has('ShiftRight');
  } else {
    // 1P Mode: BOTH Arrow Keys AND WASD drive P1 seamlessly!
    p1.left = keysDown.has('ArrowLeft') || keysDown.has('KeyA') || touchInput.left;
    p1.right = keysDown.has('ArrowRight') || keysDown.has('KeyD') || touchInput.right;
    p1.up = keysDown.has('ArrowUp') || keysDown.has('KeyW') || touchInput.up;
    p1.down = keysDown.has('ArrowDown') || keysDown.has('KeyS') || touchInput.down;
    p1.fire =
      keysDown.has('Space') ||
      keysDown.has('Enter') ||
      keysDown.has('ShiftRight') ||
      touchInput.fire;
    p1.punch = keysDown.has('KeyJ') || keysDown.has('KeyZ') || touchInput.punch;
    p1.kick = keysDown.has('KeyK') || keysDown.has('KeyX') || touchInput.kick;
    p1.sweep = keysDown.has('KeyU') || touchInput.sweep;
    p1.flip = keysDown.has('KeyL') || keysDown.has('KeyC') || touchInput.flip;
  }

  // HTML5 Gamepad API support (up to 2 controllers!)
  const pads = navigator.getGamepads ? navigator.getGamepads() : [];
  const targets = [p1, p2];
  for (let idx = 0; idx < 2; idx++) {
    const gp = pads[idx];
    if (!gp) continue;
    const t = targets[idx];
    const axX = gp.axes[0] ?? 0;
    const axY = gp.axes[1] ?? 0;
    if (axX < -0.35 || gp.buttons[14]?.pressed) t.left = true;
    if (axX > 0.35 || gp.buttons[15]?.pressed) t.right = true;
    if (axY < -0.35 || gp.buttons[12]?.pressed) t.up = true;
    if (axY > 0.35 || gp.buttons[13]?.pressed) t.down = true;
    if (gp.buttons[0]?.pressed) t.fire = true;
    if (gp.buttons[1]?.pressed) t.kick = true;
    if (gp.buttons[2]?.pressed) t.punch = true;
    if (gp.buttons[3]?.pressed) t.flip = true;
  }

  // Apply active one-tap mobile signature macro if triggered!
  if (macroTimer > 0 && macroState) {
    if (macroState.left) p1.left = true;
    if (macroState.right) p1.right = true;
    if (macroState.up) p1.up = true;
    if (macroState.down) p1.down = true;
    if (macroState.fire) p1.fire = true;
    if (macroState.punch) p1.punch = true;
    if (macroState.kick) p1.kick = true;
    if (macroState.sweep) p1.sweep = true;
    if (macroState.flip) p1.flip = true;
  }

  return { p1, p2 };
}

// ==================== HUD DOM SYNC (ZERO THRASHING) ====================
let prevPhase = '';
let prevPaused = false;
let prevFrozen = false;
let prevRoundKey = '';
let prevClock = '';
let prevSpeed = '';
const prevFighterSnap = ['', '', ''];

function syncHudDom(): void {
  if (state.phase !== prevPhase || state.paused !== prevPaused || state.frozen !== prevFrozen) {
    titleOverlay.classList.toggle('hidden', state.phase !== 'title');
    // Smart adaptive mobile touch pad: direct 4-quadrant shield pad in Bonus Balls, KICK BOMB in Bonus Bombs!
    const isBalls = state.phase === 'bonus_balls';
    touchCombatGrid.classList.toggle('hidden', isBalls);
    touchShieldGrid.classList.toggle('hidden', !isBalls);
    portraitComboBar.classList.toggle('hidden', isBalls);
    portraitShieldBanner.classList.toggle('hidden', !isBalls);
    const kickLbl = touchBtnKick.querySelector('.act-lbl');
    const kickSub = touchBtnKick.querySelector('.act-sub');
    if (kickLbl && kickSub) {
      kickLbl.textContent = state.phase === 'bonus_bombs' ? 'KICK!' : 'KICK';
      kickSub.textContent = state.phase === 'bonus_bombs' ? 'BOMB' : 'HIGH/FLY';
    }
    const showPause =
      (state.paused || state.frozen) && state.phase !== 'title' && state.phase !== 'game_over';
    pauseOverlay.classList.toggle('hidden', !showPause);
    if (showPause) {
      pauseTitle.textContent = state.frozen ? 'PHOTO FREEZE (FREZ)' : 'DOJO PAUSED';
    }
    const showOver = state.phase === 'game_over';
    gameoverOverlay.classList.toggle('hidden', !showOver);
    if (showOver) {
      const f0 = state.fighters[0];
      const belt = BELT_RANKS[f0.beltIndex]?.label ?? 'WHITE 1';
      gameoverStats.textContent = `${f0.name} • ${f0.score.toLocaleString()} PTS • ${belt} BELT • ROUND ${state.roundNumber}`;
    }
    prevPhase = state.phase;
    prevPaused = state.paused;
    prevFrozen = state.frozen;
  }

  const roundKey = `${state.phase}|${state.roundNumber}|${state.bonusBallLives}|${state.bonusBombLives}|${state.suddenDeath}|${state.language}`;
  if (roundKey !== prevRoundKey) {
    hudRound.textContent =
      state.phase === 'bonus_balls'
        ? `BALLS ♥${state.bonusBallLives}`
        : state.phase === 'bonus_bombs'
          ? `BOMBS ♥${state.bonusBombLives}`
          : state.suddenDeath
            ? 'SUDDEN DEATH'
            : `${state.language === 'de' ? 'RUNDE' : 'ROUND'} ${state.roundNumber}`;
    prevRoundKey = roundKey;
  }

  const secs = Math.ceil(state.roundTimerTicks / BASE_TICK_HZ);
  const clockStr = state.suddenDeath ? 'SD' : String(secs).padStart(2, '0');
  if (clockStr !== prevClock) {
    hudClock.textContent = clockStr;
    hudClock.classList.toggle('urgent', secs <= 5 || state.suddenDeath);
    prevClock = clockStr;
  }

  const speedLabel = SPEED_MULTIPLIERS[state.speedPreset].label;
  if (speedLabel !== prevSpeed) {
    hudSpeed.textContent = speedLabel;
    prevSpeed = speedLabel;
  }

  for (let i = 0; i < 3; i++) {
    const f = state.fighters[i];
    const belt = BELT_RANKS[f.beltIndex] ?? BELT_RANKS[0];
    const snap = `${f.name}|${f.score}|${f.halfPoints}|${belt.label}`;
    if (snap === prevFighterSnap[i]) continue;
    prevFighterSnap[i] = snap;

    const fe = fighterEls[i];
    fe.name.textContent = f.name;
    fe.belt.textContent = belt.shortName;
    fe.belt.style.background = belt.color;
    fe.belt.style.color =
      belt.tier === 'black' || belt.tier === 'purple' || belt.tier === 'brown'
        ? '#fef08a'
        : '#0f172a';
    fe.score.textContent = String(f.score).padStart(6, '0');

    const children = fe.orbs.children;
    for (let k = 0; k < 6; k++) {
      const orbEl = children[k] as HTMLElement;
      const fullThreshold = (k + 1) * 2;
      const halfThreshold = fullThreshold - 1;
      if (f.halfPoints >= fullThreshold) {
        orbEl.className = 'point-orb full';
      } else if (f.halfPoints >= halfThreshold) {
        orbEl.className = 'point-orb half';
      } else {
        orbEl.className = 'point-orb';
      }
    }
  }
}

// ==================== FIXED-TIMESTEP 50 HZ PAL MAIN LOOP ====================
let lastTime = performance.now();
let accumulator = 0;

function gameLoop(now: number): void {
  const dt = Math.min(80, now - lastTime);
  lastTime = now;

  const mult = SPEED_MULTIPLIERS[state.speedPreset].mult;
  const tickMs = (1000 / BASE_TICK_HZ) / mult;
  accumulator += dt;

  const raw = readInputs();
  let steps = 0;
  while (accumulator >= tickMs && steps < 4) {
    const p1 = applyAttackBuffer(raw.p1, attackBuffer.p1);
    const p2 = applyAttackBuffer(raw.p2, attackBuffer.p2);
    stepGameTick(state, p1, p2);
    if (macroTimer > 0) {
      macroTimer--;
      if (macroTimer === 0) macroState = null;
    }
    accumulator -= tickMs;
    steps++;
  }

  audio.drainEvents(state.audioQueue);
  renderer.render(ctx, state);
  syncHudDom();

  requestAnimationFrame(gameLoop);
}

refreshToolbarLabels();
renderHofTable();
syncHudDom();
requestAnimationFrame(gameLoop);
