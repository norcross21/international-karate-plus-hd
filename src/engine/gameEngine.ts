import {
  ARENA_MAX_X,
  ARENA_MIN_X,
  BASE_TICK_HZ,
  BELT_RANKS,
  DEFAULT_HIGH_SCORES,
  getBeltForScore,
  isAttackMove,
  isLockedMove,
  MOVES,
  RIPPLE_PALETTES,
  ROUND_DURATION_TICKS,
  SECRET_MESSAGE_CODES,
  SFX_ID,
  SHADOW_COLORS,
  SPEED_MULTIPLIERS,
  WIN_HALF_POINTS,
} from './constants';
import type {
  AudioStyle,
  BonusBall,
  BonusBomb,
  FighterControl,
  FighterState,
  GameMode,
  GiColor,
  GraphicsMode,
  HarborEasterEgg,
  HighScoreEntry,
  IKGameState,
  InputState,
  MoveId,
  SpeedPreset,
} from './types';

const HIGH_SCORES_STORAGE_KEY = 'ikplus_2026_hd_high_scores_v1';

export function createEmptyInput(): InputState {
  return {
    left: false,
    right: false,
    up: false,
    down: false,
    fire: false,
    punch: false,
    kick: false,
    sweep: false,
    flip: false,
  };
}

let nextEntityId = 1;
function allocId(): number {
  return nextEntityId++;
}

export function loadHighScores(): HighScoreEntry[] {
  try {
    if (typeof window === 'undefined' || !window.localStorage) {
      return DEFAULT_HIGH_SCORES.map((h) => ({ ...h }));
    }
    const raw = window.localStorage.getItem(HIGH_SCORES_STORAGE_KEY);
    if (!raw) return DEFAULT_HIGH_SCORES.map((h) => ({ ...h }));
    const parsed = JSON.parse(raw) as HighScoreEntry[];
    if (!Array.isArray(parsed) || parsed.length === 0) {
      return DEFAULT_HIGH_SCORES.map((h) => ({ ...h }));
    }
    return parsed
      .filter((e) => e && typeof e.score === 'number' && typeof e.name === 'string')
      .sort((a, b) => b.score - a.score)
      .slice(0, 12);
  } catch {
    return DEFAULT_HIGH_SCORES.map((h) => ({ ...h }));
  }
}

export function saveHighScore(
  scores: HighScoreEntry[],
  name: string,
  score: number
): HighScoreEntry[] {
  if (score <= 0) return scores;
  const cleanName = (name.trim() || 'WARRIOR').toUpperCase().slice(0, 12);
  const belt = getBeltForScore(score).label;
  const today = new Date().toISOString().slice(0, 10);
  const next = [...scores, { name: cleanName, belt, score, date: today }]
    .sort((a, b) => b.score - a.score)
    .slice(0, 12);
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(HIGH_SCORES_STORAGE_KEY, JSON.stringify(next));
    }
  } catch {
    // Ignore storage quota errors
  }
  return next;
}

function createFighter(
  id: 0 | 1 | 2,
  gi: GiColor,
  name: string,
  control: FighterControl,
  x: number,
  facing: 1 | -1
): FighterState {
  return {
    id,
    gi,
    name,
    control,
    x,
    y: 0,
    facing,
    move: 'idle',
    moveTick: 0,
    hitAppliedTo: [false, false, false],
    halfPoints: 0,
    score: 0,
    beltIndex: 0,
    invulnTicks: 0,
    aiCooldown: 12 + id * 7,
    aiTarget: id === 0 ? 1 : id === 1 ? 0 : 1,
    aiPlan: 'approach',
    idleTicks: 0,
    amigaSprite: 0,
    trousersDown: false,
    eliminated: false,
    hitFlash: 0,
    comboCount: 0,
  };
}

export function createInitialGameState(): IKGameState {
  const fighters: [FighterState, FighterState, FighterState] = [
    createFighter(0, 'white', 'WHITE', 'ai', 76, 1),
    createFighter(1, 'red', 'RED', 'ai', 160, -1),
    createFighter(2, 'blue', 'BLUE', 'ai', 244, -1),
  ];

  return {
    phase: 'title',
    mode: 'demo',
    graphicsMode: 'hd',
    audioStyle: 'hd',
    speedPreset: 'normal',
    language: 'en',
    crtScanlines: false,
    musicEnabled: true,
    sfxEnabled: true,
    paused: false,
    frozen: false,
    filterEnabled: false,
    shadowColorIdx: 0,
    rippleColorIdx: 0,
    shieldStyle: 'wood',
    tick: 0,
    roundNumber: 1,
    roundTimerTicks: ROUND_DURATION_TICKS,
    phaseTimerTicks: 0,
    hitStopTicks: 0,
    screenShake: 0,
    roundWinner: -1,
    suddenDeath: false,
    lazyTicks: 0,
    bonusBalls: [],
    bonusBallStreak: 0,
    bonusBallLives: 3,
    bonusBallScore: 0,
    bonusShieldDir: 'center',
    bonusSpawnTimer: 45,
    bonusBombs: [],
    bonusBombScore: 0,
    bonusBombLives: 3,
    bonusBombWave: 1,
    bonusFighterIdx: 0,
    fighters,
    sensei: {
      pose: 'neutral',
      timer: 0,
      bannerText: '',
      bannerSubtext: '',
    },
    popups: [],
    sparks: [],
    harborEggs: [],
    secretToast: '',
    secretToastTicks: 0,
    naughtyCount: 0,
    audioQueue: [],
    highScores: loadHighScores(),
    nextBonusKind: 'balls',
  };
}

export function queueSfx(
  state: IKGameState,
  id: number,
  pitchScale = 1.0,
  pan = 0,
  volume = 1.0
): void {
  if (!state.sfxEnabled) return;
  state.audioQueue.push({ type: 'sfx', id, pitchScale, pan, volume });
}

function panFromX(x: number): number {
  return Math.max(-0.85, Math.min(0.85, ((x - 160) / 140) * 0.75));
}

export function spawnToast(state: IKGameState, text: string, duration = 180): void {
  state.secretToast = text;
  state.secretToastTicks = duration;
}

export function startNewMatch(state: IKGameState, mode: GameMode): void {
  state.mode = mode;
  state.roundNumber = 1;
  state.paused = false;
  state.frozen = false;
  state.nextBonusKind = 'balls';
  state.popups = [];
  state.sparks = [];
  state.bonusBalls = [];
  state.bonusBombs = [];
  state.naughtyCount = 0;

  const controls: [FighterControl, FighterControl, FighterControl] =
    mode === '1p'
      ? ['p1', 'ai', 'ai']
      : mode === '2p'
        ? ['p1', 'p2', 'ai']
        : ['ai', 'ai', 'ai'];

  const names: [string, string, string] =
    mode === '1p'
      ? ['P1 WHITE', 'RED AI', 'BLUE AI']
      : mode === '2p'
        ? ['P1 WHITE', 'P2 RED', 'BLUE AI']
        : ['WHITE AI', 'RED AI', 'BLUE AI'];

  const startXs = [74, 160, 246];
  const facings: [1 | -1, 1 | -1, 1 | -1] = [1, -1, -1];

  for (let i = 0; i < 3; i++) {
    const f = state.fighters[i];
    f.control = controls[i];
    f.name = names[i];
    f.score = 0;
    f.beltIndex = 0;
    f.eliminated = false;
    f.x = startXs[i];
    f.y = 0;
    f.facing = facings[i];
    f.halfPoints = 0;
    f.comboCount = 0;
    f.trousersDown = false;
  }

  startRound(state);
}

export function startRound(state: IKGameState): void {
  state.phase = 'intro_bow';
  state.phaseTimerTicks = 64;
  state.roundTimerTicks = ROUND_DURATION_TICKS;
  state.roundWinner = -1;
  state.suddenDeath = false;
  state.lazyTicks = 0;
  state.hitStopTicks = 0;
  state.screenShake = 0;
  state.popups = [];

  const startXs = [74, 160, 246];
  const facings: [1 | -1, 1 | -1, 1 | -1] = [1, -1, -1];
  for (let i = 0; i < 3; i++) {
    const f = state.fighters[i];
    f.x = startXs[i];
    f.y = 0;
    f.facing = facings[i];
    f.move = 'bow';
    f.moveTick = 0;
    f.hitAppliedTo = [false, false, false];
    f.halfPoints = 0;
    f.invulnTicks = 0;
    f.idleTicks = 0;
    f.trousersDown = false;
    f.hitFlash = 0;
    f.comboCount = 0;
    f.amigaSprite = 48;
  }

  const de = state.language === 'de';
  state.sensei = {
    pose: 'bow',
    timer: 64,
    bannerText: de ? `RUNDE ${state.roundNumber}` : `ROUND ${state.roundNumber}`,
    bannerSubtext: de ? 'VERBEUGEN — BEREIT!' : 'BOW — GET READY!',
  };
  queueSfx(state, SFX_ID.ROUND_START_GONG, 1.0, 0, 0.95);
}

export function startBonusBalls(state: IKGameState, fighterIdx: 0 | 1 = 0): void {
  state.phase = 'bonus_balls';
  state.bonusFighterIdx = fighterIdx;
  state.bonusBalls = [];
  state.bonusBallStreak = 0;
  state.bonusBallLives = 3;
  state.bonusBallScore = 0;
  state.bonusShieldDir = 'center';
  state.bonusSpawnTimer = 36;
  state.roundTimerTicks = 28 * BASE_TICK_HZ;
  state.phaseTimerTicks = 0;
  state.paused = false;
  state.frozen = false;
  state.popups = [];

  const f = state.fighters[fighterIdx];
  f.x = 160;
  f.y = 0;
  f.facing = 1;
  f.move = 'idle';
  f.moveTick = 0;
  f.trousersDown = false;
  if (state.mode === 'demo') {
    state.mode = '1p';
    state.fighters[0].control = 'p1';
  }

  const de = state.language === 'de';
  state.sensei = {
    pose: 'neutral',
    timer: 95,
    bannerText: de ? 'BONUSRUNDE: BÄLLE ABWEHREN!' : 'BONUS ROUND: DEFLECT BALLS!',
    bannerSubtext: de ? 'LINKS / RECHTS / OBEN / UNTEN MIT SCHILD' : 'AIM SHIELD LEFT / RIGHT / HIGH / LOW',
  };
  queueSfx(state, SFX_ID.ROUND_START_GONG, 1.08, 0, 0.9);
}

export function startBonusBombs(state: IKGameState, fighterIdx: 0 | 1 = 0): void {
  state.phase = 'bonus_bombs';
  state.bonusFighterIdx = fighterIdx;
  state.bonusBombs = [];
  state.bonusBombScore = 0;
  state.bonusBombLives = 3;
  state.bonusBombWave = 1;
  state.bonusSpawnTimer = 32;
  state.roundTimerTicks = 28 * BASE_TICK_HZ;
  state.phaseTimerTicks = 0;
  state.paused = false;
  state.frozen = false;
  state.popups = [];

  const f = state.fighters[fighterIdx];
  f.x = 160;
  f.y = 0;
  f.facing = 1;
  f.move = 'idle';
  f.moveTick = 0;
  f.trousersDown = false;
  if (state.mode === 'demo') {
    state.mode = '1p';
    state.fighters[0].control = 'p1';
  }

  const de = state.language === 'de';
  state.sensei = {
    pose: 'neutral',
    timer: 95,
    bannerText: de ? 'BONUSRUNDE: BOMBEN WEGKICKEN!' : 'BONUS ROUND: KICK THE BOMBS!',
    bannerSubtext: de ? 'KICK SIE VON DER TERRASSE BEVOR SIE EXPLODIEREN!' : 'KICK BOMBS OFF THE STAGE BEFORE DETONATION!',
  };
  queueSfx(state, SFX_ID.ROUND_START_GONG, 0.92, 0, 0.9);
}

export function triggerTrousersEasterEgg(state: IKGameState): boolean {
  let dropped = false;
  for (const f of state.fighters) {
    if (
      f.move !== 'knockdown_back' &&
      f.move !== 'knockdown_front' &&
      f.move !== 'get_up' &&
      f.move !== 'bow'
    ) {
      f.move = 'trousers_drop';
      f.moveTick = 0;
      f.y = 0;
      f.trousersDown = true;
      dropped = true;
    }
  }
  if (dropped) {
    queueSfx(state, SFX_ID.FALL_SLIDE_THUD, 1.0, 0, 0.95);
    spawnToast(state, 'OOPS! TROUSERS DROPPED! (T KEY EASTER EGG)', 130);
  }
  return dropped;
}

export function spawnHarborEasterEgg(
  state: IKGameState,
  kind: HarborEasterEgg['kind']
): void {
  if (kind === 'fish') {
    const startX = 72 + Math.random() * 176;
    state.harborEggs.push({
      kind: 'fish',
      x: startX,
      y: 97,
      vx: (Math.random() > 0.5 ? 1 : -1) * 0.42,
      vy: -1.42,
      tick: 0,
      maxTicks: 68,
      golden: Math.random() > 0.45,
    });
    spawnWaterSplash(state, startX, 98);
    queueSfx(state, SFX_ID.BALL_FLOOR_BOUNCE, 1.15, panFromX(startX), 0.55);
  } else if (kind === 'bird') {
    const fromLeft = Math.random() > 0.5;
    state.harborEggs.push({
      kind: 'bird',
      x: fromLeft ? -14 : 334,
      y: 34 + Math.random() * 24,
      vx: fromLeft ? 1.15 : -1.15,
      vy: 0,
      tick: 0,
      maxTicks: 320,
    });
  } else if (kind === 'periscope') {
    const startX = 75 + Math.random() * 170;
    state.harborEggs.push({
      kind: 'periscope',
      x: startX,
      y: 97,
      vx: (Math.random() > 0.5 ? 1 : -1) * 0.25,
      vy: 0,
      tick: 0,
      maxTicks: 220,
    });
    spawnWaterSplash(state, startX, 97);
  } else if (kind === 'pacman') {
    state.harborEggs.push({
      kind: 'pacman',
      x: -16,
      y: 93,
      vx: 1.05,
      vy: 0,
      tick: 0,
      maxTicks: 340,
    });
    queueSfx(state, SFX_ID.SHIELD_DEFLECT_B, 1.2, -0.5, 0.55);
  }
}

export function applySecretCode(state: IKGameState, codeUpper: string): boolean {
  const code = codeUpper.toUpperCase();
  // Check 3-letter PAC code
  if (code.endsWith('PAC')) {
    spawnHarborEasterEgg(state, 'pacman');
    spawnToast(state, 'PAC-MAN CROSSES THE HARBOR!', 150);
    return true;
  }
  const c4 = code.slice(-4);
  if (c4 === 'FISH') {
    spawnHarborEasterEgg(state, 'fish');
    spawnToast(state, 'LEAPING HARBOR FISH! (ARCHER MACLEAN EASTER EGG)', 150);
    return true;
  }
  if (c4 === 'BIRD') {
    spawnHarborEasterEgg(state, 'bird');
    spawnToast(state, 'SUNSET SEAGULL OVER THE TORII!', 150);
    return true;
  }
  if (c4 === 'PERI') {
    spawnHarborEasterEgg(state, 'periscope');
    spawnToast(state, 'SUBMARINE PERISCOPE SIGHTED IN THE BAY!', 150);
    return true;
  }
  if (c4 === 'FREZ') {
    state.frozen = !state.frozen;
    spawnToast(state, state.frozen ? 'PHOTO FREEZE ON (TYPE FREZ OR SPACE TO RESUME)' : 'PHOTO FREEZE OFF', 140);
    return true;
  }
  if (c4 === 'FAST') {
    state.speedPreset = 'turbo';
    spawnToast(state, 'SPEED = TURBO! (FAST CODE)', 140);
    return true;
  }
  if (c4 === 'FILT') {
    state.filterEnabled = !state.filterEnabled;
    spawnToast(state, `AMIGA A500 AUDIO FILTER: ${state.filterEnabled ? 'ON' : 'OFF'}`, 140);
    return true;
  }
  if (c4 === 'GERM') {
    state.language = state.language === 'de' ? 'en' : 'de';
    spawnToast(state, state.language === 'de' ? 'SPRACHE: DEUTSCH' : 'LANGUAGE: ENGLISH', 140);
    return true;
  }
  if (c4 === 'TITL') {
    state.phase = 'title';
    state.mode = 'demo';
    spawnToast(state, 'RETURNING TO TITLE SCREEN', 110);
    return true;
  }
  if (c4 === 'FUCK' || c4 === 'CUNT' || c4 === 'WANK' || c4 === 'DICK') {
    state.naughtyCount += 1;
    if (state.naughtyCount >= 2) {
      state.naughtyCount = 0;
      startNewMatch(state, state.mode);
      spawnToast(state, 'TUT TUT! ARCHER MACLEAN RESET THE MATCH!', 180);
    } else {
      spawnToast(state, 'TUT TUT — ANY MORE OF THAT AND THE GAME WILL BE RESET!', 180);
    }
    return true;
  }
  if (SECRET_MESSAGE_CODES[c4]) {
    spawnToast(state, SECRET_MESSAGE_CODES[c4], 200);
    if (c4 === 'SLAN') {
      state.shadowColorIdx = (state.shadowColorIdx + 1) % SHADOW_COLORS.length;
    }
    return true;
  }
  return false;
}

export function cycleShadowColor(state: IKGameState): void {
  state.shadowColorIdx = (state.shadowColorIdx + 1) % SHADOW_COLORS.length;
  spawnToast(state, `SHADOW TINT #${state.shadowColorIdx + 1} (S KEY)`, 100);
}

export function cycleRipplePalette(state: IKGameState): void {
  state.rippleColorIdx = (state.rippleColorIdx + 1) % RIPPLE_PALETTES.length;
  const p = RIPPLE_PALETTES[state.rippleColorIdx];
  spawnToast(state, `HARBOR RIPPLES: ${p.name} (* KEY)`, 110);
}

export function toggleShieldStyle(state: IKGameState): void {
  state.shieldStyle = state.shieldStyle === 'wood' ? 'fist' : 'wood';
  spawnToast(state, `BONUS SHIELD: ${state.shieldStyle === 'wood' ? 'WOODEN BOARD' : 'IRON FIST'} (B KEY)`, 110);
}

export function setSpeedPreset(state: IKGameState, preset: SpeedPreset): void {
  state.speedPreset = preset;
  spawnToast(state, `SPEED = ${SPEED_MULTIPLIERS[preset].label}`, 100);
}

export function toggleGraphicsMode(state: IKGameState): GraphicsMode {
  state.graphicsMode = state.graphicsMode === 'hd' ? 'amiga' : 'hd';
  spawnToast(
    state,
    state.graphicsMode === 'hd' ? '2026 HD DOJO REMASTER' : '1988 AMIGA CLASSIC BITPLANES',
    110
  );
  return state.graphicsMode;
}

export function toggleAudioStyle(state: IKGameState): AudioStyle {
  state.audioStyle = state.audioStyle === 'hd' ? 'amiga' : 'hd';
  spawnToast(
    state,
    state.audioStyle === 'hd' ? 'AUDIO: 2026 HD STEREO MASTER' : 'AUDIO: 1988 AMIGA PAULA LRRL',
    110
  );
  return state.audioStyle;
}

function spawnHitSparks(
  state: IKGameState,
  x: number,
  y: number,
  heavy: boolean,
  gi: GiColor
): void {
  const accent =
    gi === 'white' ? '#fef08a' : gi === 'red' ? '#fb7185' : '#60a5fa';
  // Expanding shockwave ring
  state.sparks.push({
    x,
    y,
    vx: 0,
    vy: 0,
    color: heavy ? '#fde047' : '#ffffff',
    size: heavy ? 5 : 3,
    age: 0,
    maxAge: heavy ? 16 : 11,
    kind: 'ring',
  });
  const count = heavy ? 16 : 9;
  for (let i = 0; i < count; i++) {
    const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.35;
    const speed = (heavy ? 1.8 : 1.2) + Math.random() * (heavy ? 2.4 : 1.4);
    state.sparks.push({
      x,
      y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed - 0.5,
      color: i % 2 === 0 ? '#ffffff' : accent,
      size: heavy ? 2.6 : 1.9,
      age: 0,
      maxAge: (heavy ? 18 : 12) + Math.floor(Math.random() * 8),
      kind: 'spark',
    });
  }
}

function spawnFootDust(state: IKGameState, x: number, count = 4): void {
  for (let i = 0; i < count; i++) {
    state.sparks.push({
      x: x + (Math.random() - 0.5) * 14,
      y: 177 + (Math.random() - 0.5) * 3,
      vx: (Math.random() - 0.5) * 0.8,
      vy: -0.25 - Math.random() * 0.45,
      color: '#d6d3d1',
      size: 2.5 + Math.random() * 2.5,
      age: 0,
      maxAge: 18 + Math.floor(Math.random() * 10),
      kind: 'dust',
    });
  }
}

function spawnWaterSplash(state: IKGameState, x: number, y: number): void {
  for (let i = 0; i < 8; i++) {
    state.sparks.push({
      x: x + (Math.random() - 0.5) * 6,
      y,
      vx: (Math.random() - 0.5) * 1.4,
      vy: -0.8 - Math.random() * 1.3,
      color: '#e0f2fe',
      size: 1.6 + Math.random() * 1.2,
      age: 0,
      maxAge: 20 + Math.floor(Math.random() * 10),
      kind: 'splash',
    });
  }
}

function beginMove(state: IKGameState, f: FighterState, move: MoveId): void {
  if (f.move === move && !isLockedMove(move)) return;
  f.move = move;
  f.moveTick = 0;
  f.hitAppliedTo = [false, false, false];
  f.trousersDown = move === 'trousers_drop';
  const spec = MOVES[move];
  f.amigaSprite = spec.amigaSprites[0] ?? 0;

  if (spec.launchSfx >= 0) {
    // Exact 1988 Amiga Paula combat pitch randomization ($016B4: period $13A + rand(0..63) + rand(0..15) around $166 = 358!)
    const paulaPeriod = 0x13a + Math.floor(Math.random() * 64) + Math.floor(Math.random() * 16);
    const randPitch = 0x166 / paulaPeriod;
    queueSfx(state, spec.launchSfx, randPitch, panFromX(f.x), 0.82);
  }
  if (spec.jumpHeight > 0 || move === 'foot_sweep') {
    spawnFootDust(state, f.x, 5);
  }
}

/**
 * Decode Player Input -> Authentic IK+ 16-Move Selector!
 * Supports BOTH:
 *  - Authentic 1988 IK+ 8-way joystick + single Fire button!
 *  - Modern 2026 dedicated quick buttons (punch / kick / sweep / flip) so keyboard & mobile players
 *    can pull off every move effortlessly without fighting tricky diagonal chords!
 */
export function selectMoveFromInput(
  f: FighterState,
  input: InputState,
  nearestEnemyDist: number
): MoveId {
  const fwd = f.facing === 1 ? input.right : input.left;
  const back = f.facing === 1 ? input.left : input.right;

  // 1. Modern Dedicated Buttons (super responsive!)
  if (input.kick) {
    if (input.up && fwd) return 'flying_kick';
    if (input.up && !fwd && !back) return 'splits_kick';
    if (input.down) return 'foot_sweep';
    if (back) return 'spinning_kick';
    if (fwd) return 'flying_kick';
    return nearestEnemyDist < 36 ? 'roundhouse' : 'high_kick';
  }
  if (input.sweep) {
    return input.up ? 'low_kick' : 'foot_sweep';
  }
  if (input.punch) {
    if (input.down) return 'low_punch';
    if (input.up || nearestEnemyDist < 24) return 'headbutt';
    return 'high_punch';
  }
  if (input.flip) {
    if (fwd) return 'somersault';
    if (input.down) return 'block_low';
    if (back) return 'backflip';
    return 'backflip';
  }

  // 2. Classic Authentic 1988 IK+ 8-Direction + Single FIRE Button Mapping!
  if (input.fire) {
    if (input.up && fwd) return 'flying_kick';
    if (input.up && back) return 'spinning_kick';
    if (input.up) return nearestEnemyDist < 28 ? 'headbutt' : 'splits_kick';
    if (input.down && fwd) return 'foot_sweep';
    if (input.down && back) return 'low_kick';
    if (input.down) return 'low_punch';
    if (fwd) return nearestEnemyDist < 36 ? 'roundhouse' : 'high_kick';
    if (back) return 'spinning_kick';
    return 'high_punch';
  }

  // 3. Movement, Jumps, Acrobatic Flips & Guards (No Fire pressed)
  if (input.up && fwd) return 'somersault';
  if (input.up && back) return 'backflip';
  if (input.up) return 'jump';
  if (input.down && back) return 'block_low';
  if (input.down) return 'crouch';
  if (fwd) return 'walk_fwd';
  if (back) return nearestEnemyDist < 42 ? 'block_high' : 'walk_back';
  return 'idle';
}

function findNearestOpponent(
  state: IKGameState,
  me: FighterState
): { target: FighterState; dist: number; signedDx: number } {
  let best = state.fighters[(me.id + 1) % 3];
  let bestDist = Infinity;
  for (const other of state.fighters) {
    if (other.id === me.id) continue;
    const d = Math.abs(other.x - me.x);
    if (d < bestDist) {
      bestDist = d;
      best = other;
    }
  }
  return { target: best, dist: bestDist, signedDx: best.x - me.x };
}

/**
 * Multi-tier IK+ Martial Arts AI Controller.
 * Scales smoothly with round number & leader belt tier so early rounds feel crisp & fair,
 * while Black Belt / MEGAHERO rounds demand true martial arts timing and footwork!
 */
function decideAIMove(state: IKGameState, f: FighterState): MoveId {
  const { target, dist, signedDx } = findNearestOpponent(state, f);
  const desiredFacing: 1 | -1 = signedDx >= 0 ? 1 : -1;

  // Check if flanked by BOTH opponents closely -> iconic IK+ Jumping Double Splits!
  const others = state.fighters.filter((o) => o.id !== f.id);
  const leftThreat = others.some((o) => o.x < f.x && f.x - o.x < 44);
  const rightThreat = others.some((o) => o.x > f.x && o.x - f.x < 44);

  // Difficulty scales smoothly from approachable White Belt Round 1 (0.18) -> fierce Black Belt / MEGAHERO (0.92)!
  const humanMaxBelt = Math.max(
    state.fighters[0].beltIndex,
    state.mode === '2p' ? state.fighters[1].beltIndex : 0
  );
  const diff = Math.min(
    0.92,
    0.18 + (state.roundNumber - 1) * 0.09 + humanMaxBelt * 0.032
  );

  // Face threat when not locked
  if (f.facing !== desiredFacing && Math.abs(signedDx) > 8) {
    f.facing = desiredFacing;
  }

  // Reactive defense if opponent is mid-strike within danger range!
  const targetSpec = MOVES[target.move];
  const threatAttacking =
    isAttackMove(target.move) &&
    dist < targetSpec.reach + 14 &&
    ((target.x < f.x && target.facing === 1) ||
      (target.x > f.x && target.facing === -1) ||
      targetSpec.hitsBothSides);

  if (threatAttacking && Math.random() < 0.2 + diff * 0.48) {
    f.aiCooldown = Math.round(14 + (1 - diff) * 16);
    if (targetSpec.height === 'low') {
      return Math.random() < 0.55 ? 'block_low' : 'backflip';
    }
    if (targetSpec.height === 'high') {
      return Math.random() < 0.5 ? 'crouch' : Math.random() < 0.5 ? 'block_high' : 'backflip';
    }
    return Math.random() < 0.5 ? 'backflip' : 'block_high';
  }

  // Flanked! Unleash the iconic double splits (scaled by belt difficulty so Round 1 stays fair!)
  if (leftThreat && rightThreat && f.aiCooldown <= 0 && Math.random() < 0.14 + diff * 0.45) {
    f.aiCooldown = Math.round(28 - diff * 10);
    return 'splits_kick';
  }

  // Wait between discrete decisions for natural martial-arts cadence
  if (f.aiCooldown > 0) {
    f.aiCooldown--;
    if (f.aiPlan === 'approach' && dist > 38) return 'walk_fwd';
    if (f.aiPlan === 'retreat' && dist < 58) return 'walk_back';
    return 'idle';
  }

  // Pick a new tactical beat
  const reactionTicks = Math.max(8, Math.round(30 - diff * 20));
  f.aiCooldown = reactionTicks + Math.floor(Math.random() * 12);

  // Far range: approach or launch signature flying kick!
  if (dist > 64) {
    const r = Math.random();
    if (r < 0.16 + diff * 0.14 && dist < 96) {
      f.aiPlan = 'attack';
      return 'flying_kick';
    }
    if (r < 0.26) {
      f.aiPlan = 'approach';
      return 'somersault';
    }
    f.aiPlan = 'approach';
    return 'walk_fwd';
  }

  // Mid striking range (32..64px): rich IK+ martial arts variety!
  if (dist >= 28 && dist <= 64) {
    const r = Math.random();
    if (r < 0.42 + diff * 0.36) {
      f.aiPlan = 'attack';
      const roll = Math.random();
      if (dist > 46) return roll < 0.6 ? 'flying_kick' : 'high_kick';
      if (roll < 0.22) return 'high_kick';
      if (roll < 0.42) return 'roundhouse';
      if (roll < 0.62) return 'foot_sweep';
      if (roll < 0.78) return 'spinning_kick';
      if (roll < 0.9) return 'low_kick';
      return 'low_punch';
    }
    if (r < 0.78) {
      f.aiPlan = 'approach';
      return 'walk_fwd';
    }
    f.aiPlan = 'retreat';
    return 'walk_back';
  }

  // Point-blank range (<28px): headbutt, quick punch, sweep, or backflip out!
  const r = Math.random();
  if (r < 0.46 + diff * 0.3) {
    f.aiPlan = 'attack';
    const roll = Math.random();
    if (roll < 0.28) return 'headbutt';
    if (roll < 0.54) return 'high_punch';
    if (roll < 0.76) return 'low_punch';
    return 'foot_sweep';
  }
  if (r < 0.78) {
    f.aiPlan = 'retreat';
    return 'backflip';
  }
  f.aiPlan = 'retreat';
  return 'walk_back';
}

function updateFighterMoveAnimation(f: FighterState): void {
  const spec = MOVES[f.move];
  const progress = Math.min(0.999, f.moveTick / Math.max(1, spec.duration));
  const spriteIdx = Math.floor(progress * spec.amigaSprites.length);
  f.amigaSprite = spec.amigaSprites[spriteIdx] ?? 0;

  // Parabolic vertical arc for jumps, flips, flying kicks, splits, knockdowns
  if (spec.jumpHeight > 0) {
    const arc = Math.sin(progress * Math.PI);
    f.y = Math.max(0, arc * spec.jumpHeight);
  } else {
    f.y = 0;
  }

  // Horizontal translation
  let vx = spec.moveVx * f.facing;
  if (f.move === 'knockdown_back' || f.move === 'hit_stun') {
    // Decay knockback smoothly
    vx = spec.moveVx * f.facing * Math.max(0, 1 - progress * 1.15);
  } else if (f.move === 'knockdown_front') {
    vx = spec.moveVx * f.facing * Math.max(0, 1 - progress * 1.15);
  } else if (isAttackMove(f.move) && (f.moveTick < spec.hitStart - 2 || f.moveTick > spec.hitEnd + 2)) {
    vx *= 0.25;
  }

  f.x = Math.max(ARENA_MIN_X, Math.min(ARENA_MAX_X, f.x + vx));
}

function separateOverlappingFighters(state: IKGameState): void {
  const MIN_SEP = 19;
  for (let i = 0; i < 3; i++) {
    for (let j = i + 1; j < 3; j++) {
      const a = state.fighters[i];
      const b = state.fighters[j];
      // Allow jumping / somersaulting / flying-kicking fighters to vault clean over grounded ones!
      if (Math.abs(a.y - b.y) > 14) continue;
      const dx = b.x - a.x;
      const absDx = Math.abs(dx);
      if (absDx < MIN_SEP) {
        const push = (MIN_SEP - absDx) * 0.52;
        const dir = dx >= 0 ? 1 : -1;
        a.x = Math.max(ARENA_MIN_X, Math.min(ARENA_MAX_X, a.x - dir * push));
        b.x = Math.max(ARENA_MIN_X, Math.min(ARENA_MAX_X, b.x + dir * push));
      }
    }
  }
}

/**
 * Authentic 6-Pair Simultaneous Combat Hit Resolver (modeled directly on $07684 / $078D2!).
 * Checks all 6 attacker -> defender pairs with facing, reach, height/crouch/block rules,
 * invulnerability, half-point vs full-point scoring, and instant 6-point round victory!
 */
function resolveCombatHits(state: IKGameState): void {
  // Exact 6 directed pairs from $078C0 / $078C6
  const pairs: [0 | 1 | 2, 0 | 1 | 2][] = [
    [0, 2],
    [0, 1],
    [1, 2],
    [1, 0],
    [2, 1],
    [2, 0],
  ];

  for (const [atkId, defId] of pairs) {
    const atk = state.fighters[atkId];
    const def = state.fighters[defId];
    const spec = MOVES[atk.move];

    if (spec.hitStart < 0) continue;
    if (atk.moveTick < spec.hitStart || atk.moveTick > spec.hitEnd) continue;
    if (atk.hitAppliedTo[defId]) continue;

    // Cannot hit downed, recovering, bowing, or invulnerable defender
    if (
      def.invulnTicks > 0 ||
      def.move === 'knockdown_back' ||
      def.move === 'knockdown_front' ||
      def.move === 'get_up' ||
      def.move === 'bow'
    ) {
      continue;
    }

    const dx = def.x - atk.x;
    const absDx = Math.abs(dx);

    // Facing check (unless Jumping Double Splits which strikes both left & right!)
    if (!spec.hitsBothSides) {
      if (atk.facing === 1 && dx < -4) continue;
      if (atk.facing === -1 && dx > 4) continue;
    }

    // Horizontal reach check
    if (absDx > spec.reach) continue;

    // Vertical clearance check (can jump over low sweeps & low kicks!)
    if (spec.height === 'low' && def.y > 11) continue;

    // Crouching ducks cleanly beneath High Roundhouse & Flying Side Kick!
    if (
      (atk.move === 'roundhouse' || atk.move === 'flying_kick' || atk.move === 'high_punch') &&
      (def.move === 'crouch' || def.move === 'block_low' || def.move === 'foot_sweep')
    ) {
      continue;
    }

    // Check active defensive block (only blocks attacks from the front!)
    const defFacingAttacker =
      (def.facing === 1 && atk.x >= def.x) || (def.facing === -1 && atk.x <= def.x);

    const blocked =
      defFacingAttacker &&
      atk.move !== 'headbutt' && // Close headbutt cracks standing guard!
      ((def.move === 'block_high' && (spec.height === 'high' || spec.height === 'mid')) ||
        (def.move === 'block_low' && spec.height === 'low'));

    atk.hitAppliedTo[defId] = true;

    const hitX = (atk.x + def.x) * 0.5 + atk.facing * 4;
    const hitY =
      spec.height === 'high' ? 132 - atk.y * 0.5 : spec.height === 'low' ? 166 : 148 - atk.y * 0.4;

    if (blocked) {
      // Crisp block clash! Push slightly back, white spark, no points awarded
      def.x = Math.max(ARENA_MIN_X, Math.min(ARENA_MAX_X, def.x + atk.facing * 5));
      spawnHitSparks(state, hitX, hitY, false, def.gi);
      queueSfx(state, SFX_ID.SHIELD_DEFLECT_A, 1.05, panFromX(hitX), 0.72);
      state.popups.push({
        id: allocId(),
        x: def.x,
        y: 122,
        points: 0,
        halfPoints: 1,
        gi: def.gi,
        age: 0,
        maxAge: 28,
        label: state.language === 'de' ? 'BLOCK!' : 'BLOCK!',
      });
      continue;
    }

    // CLEAN HIT SCORED!
    const points = spec.points;
    const hp = spec.halfPoints as 1 | 2;
    atk.score += points;
    atk.halfPoints = Math.min(WIN_HALF_POINTS, atk.halfPoints + hp);
    atk.comboCount += 1;
    def.comboCount = 0;

    // Check Belt Promotion immediately!
    const newBelt = getBeltForScore(atk.score);
    if (newBelt.index > atk.beltIndex) {
      atk.beltIndex = newBelt.index;
      spawnToast(
        state,
        `${atk.name} PROMOTED TO ${newBelt.label} BELT!`,
        170
      );
      queueSfx(state, SFX_ID.ROUND_START_GONG, 1.05, 0, 0.85);
    }

    // Apply Defender Reaction (knockdown or stagger)
    const hitFromBehind =
      (def.facing === 1 && atk.x < def.x) || (def.facing === -1 && atk.x > def.x);
    def.hitFlash = 10;
    if (spec.knocksDown) {
      def.facing = hitFromBehind ? def.facing : (atk.x >= def.x ? 1 : -1);
      beginMove(state, def, hitFromBehind ? 'knockdown_front' : 'knockdown_back');
    } else {
      beginMove(state, def, 'hit_stun');
    }

    // Visual & Audio Juice (2026 HD Impact Polish!)
    const isHeavy = hp === 2;
    state.hitStopTicks = Math.max(state.hitStopTicks, isHeavy ? 4 : 2);
    state.screenShake = Math.max(state.screenShake, isHeavy ? 6 : 2.5);
    spawnHitSparks(state, hitX, hitY, isHeavy, atk.gi);
    spawnFootDust(state, def.x, isHeavy ? 7 : 3);

    if (spec.hitSfx >= 0) {
      // Exact 1988 Amiga Paula period randomization ($13A..$188 around $166!)
      const paulaPeriod = 0x13a + Math.floor(Math.random() * 64) + Math.floor(Math.random() * 16);
      queueSfx(state, spec.hitSfx, 0x166 / paulaPeriod, panFromX(hitX), isHeavy ? 1.0 : 0.9);
    }

    state.popups.push({
      id: allocId(),
      x: hitX,
      y: hitY - 12,
      points,
      halfPoints: hp,
      gi: atk.gi,
      age: 0,
      maxAge: 46,
      label: isHeavy ? 'FULL PT' : 'HALF PT',
    });

    // Sensei Judge signals the point!
    state.sensei.pose =
      atk.x < 120 ? 'point_left' : atk.x > 200 ? 'point_right' : 'point_center';
    state.sensei.timer = 38;
    state.lazyTicks = 0;

    // Check Instant Round Victory (6 Full Points = 12 Half Points OR Sudden Death!)
    if (atk.halfPoints >= WIN_HALF_POINTS || state.suddenDeath) {
      concludeRound(state, atk.id);
      return;
    }
  }
}

function concludeRound(state: IKGameState, winnerId: 0 | 1 | 2): void {
  state.phase = 'round_over';
  state.roundWinner = winnerId;
  state.phaseTimerTicks = 135;

  const winner = state.fighters[winnerId];
  // Round win bonus: 1,000 pts + time remaining bonus (authentic IK+!)
  const timeBonus = Math.floor(state.roundTimerTicks / BASE_TICK_HZ) * 100;
  winner.score += 1000 + timeBonus;
  winner.beltIndex = getBeltForScore(winner.score).index;
  beginMove(state, winner, 'celebrate');

  // Identify 3rd-place fighter for classic IK+ elimination notice
  const sorted = [...state.fighters].sort((a, b) =>
    b.halfPoints !== a.halfPoints ? b.halfPoints - a.halfPoints : b.score - a.score
  );
  const third = sorted[2];
  const de = state.language === 'de';
  state.sensei = {
    pose: winnerId === 0 ? 'point_left' : winnerId === 2 ? 'point_right' : 'point_center',
    timer: 135,
    bannerText: de ? `${winner.name} GEWINNT RUNDE ${state.roundNumber}!` : `${winner.name} WINS ROUND ${state.roundNumber}!`,
    bannerSubtext: de
      ? `+${1000 + timeBonus} PKT • ${third.name} SCHEIDET AUS`
      : `+${1000 + timeBonus} PTS • ${third.name} ELIMINATED`,
  };
  queueSfx(state, SFX_ID.ROUND_START_GONG, 1.0, 0, 0.9);
}

function advanceAfterRoundOver(state: IKGameState): void {
  // Check if human player(s) finished 3rd (eliminated -> Game Over in 1P, or if both humans finished 3rd -> impossible since 3 fighters!)
  const sorted = [...state.fighters].sort((a, b) =>
    b.halfPoints !== a.halfPoints ? b.halfPoints - a.halfPoints : b.score - a.score
  );
  const third = sorted[2];

  if (state.mode === '1p' && third.control === 'p1') {
    // Human finished 3rd! Check if they earned a Hall of Fame spot & enter Game Over
    state.phase = 'game_over';
    state.phaseTimerTicks = 0;
    state.sensei = {
      pose: 'shake',
      timer: 180,
      bannerText: state.language === 'de' ? 'SPIEL VORBEI' : 'TOURNAMENT COMPLETE',
      bannerSubtext: `${state.fighters[0].name}: ${state.fighters[0].score.toLocaleString()} PTS (${BELT_RANKS[state.fighters[0].beltIndex].label})`,
    };
    queueSfx(state, SFX_ID.ROUND_START_GONG, 0.78, 0, 0.95);
    return;
  }

  // Every 2 rounds in 1P/2P mode, launch the iconic IK+ Bonus Round (alternating Balls & Bombs)!
  if (state.mode !== 'demo' && state.roundNumber % 2 === 0) {
    const bonusPlayer: 0 | 1 =
      state.mode === '2p' && state.fighters[1].score > state.fighters[0].score ? 1 : 0;
    const kind = state.nextBonusKind;
    state.nextBonusKind = kind === 'balls' ? 'bombs' : 'balls';
    state.roundNumber += 1;
    if (kind === 'balls') {
      startBonusBalls(state, bonusPlayer);
    } else {
      startBonusBombs(state, bonusPlayer);
    }
    return;
  }

  // Advance to next round!
  state.roundNumber += 1;
  startRound(state);
}

/**
 * Bonus Round 1 — Deflecting Bouncing Balls ($0B706)
 */
function stepBonusBalls(state: IKGameState, input: InputState): void {
  const f = state.fighters[state.bonusFighterIdx];
  f.x = 160;
  f.y = 0;

  // Map 8-way input to authentic 4-quadrant shield block!
  if (input.left) {
    f.facing = -1;
    state.bonusShieldDir = input.down ? 'left_low' : 'left_high';
    f.move = input.down ? 'block_low' : 'block_high';
  } else if (input.right) {
    f.facing = 1;
    state.bonusShieldDir = input.down ? 'right_low' : 'right_high';
    f.move = input.down ? 'block_low' : 'block_high';
  } else if (input.down) {
    state.bonusShieldDir = f.facing === 1 ? 'right_low' : 'left_low';
    f.move = 'block_low';
  } else if (input.up || input.fire || input.punch || input.kick) {
    state.bonusShieldDir = f.facing === 1 ? 'right_high' : 'left_high';
    f.move = 'block_high';
  } else {
    state.bonusShieldDir = 'center';
    f.move = 'idle';
  }
  f.amigaSprite = f.move === 'block_low' ? 33 : f.move === 'block_high' ? 19 : 0;

  // Spawn bouncing balls at escalating pace!
  state.bonusSpawnTimer--;
  if (state.bonusSpawnTimer <= 0) {
    const fromLeft = Math.random() > 0.5;
    const isHigh = Math.random() > 0.45;
    const speedBoost = Math.min(1.6, state.bonusBallStreak * 0.055);
    const vx = (fromLeft ? 1 : -1) * (1.85 + speedBoost + Math.random() * 0.45);
    const startY = isHigh ? 116 : 152;
    const vy = isHigh ? -0.9 : -1.9;
    state.bonusBalls.push({
      id: allocId(),
      x: fromLeft ? 10 : 310,
      y: startY,
      vx,
      vy,
      radius: 7.5,
      colorIdx: Math.floor(Math.random() * 7),
      spin: 0,
      deflected: false,
      fromSide: fromLeft ? -1 : 1,
    });
    state.bonusSpawnTimer = Math.max(24, Math.round(54 - state.bonusBallStreak * 1.4));
  }

  // Update balls physics & shield collision
  for (let i = state.bonusBalls.length - 1; i >= 0; i--) {
    const b = state.bonusBalls[i];
    b.x += b.vx;
    b.vy += 0.095; // crisp bouncy gravity
    b.y += b.vy;
    b.spin += b.vx * 0.14;

    if (b.y >= 173) {
      b.y = 173;
      b.vy = -Math.abs(b.vy) * 0.86;
      if (Math.abs(b.vy) < 1.9) b.vy = -2.4;
      spawnFootDust(state, b.x, 2);
      // Exact 1988 Amiga ball floor bounce SFX #03 ($0BB7C / $0BD88)!
      const bouncePeriod = Math.max(0x110, 0x1a4 - state.bonusBallStreak * 2 + (state.tick & 7));
      queueSfx(state, SFX_ID.BALL_FLOOR_BOUNCE, 0x166 / bouncePeriod, panFromX(b.x), 0.52);
    }

    // Check deflection against shield zone (x around 142..178)
    if (!b.deflected && Math.abs(b.x - 160) < 22) {
      const ballFromLeft = b.fromSide === -1;
      const ballIsLow = b.y > 144;
      const sideMatches =
        (ballFromLeft && (state.bonusShieldDir === 'left_high' || state.bonusShieldDir === 'left_low')) ||
        (!ballFromLeft && (state.bonusShieldDir === 'right_high' || state.bonusShieldDir === 'right_low'));
      const heightMatches =
        (ballIsLow && (state.bonusShieldDir === 'left_low' || state.bonusShieldDir === 'right_low')) ||
        (!ballIsLow && (state.bonusShieldDir === 'left_high' || state.bonusShieldDir === 'right_high'));

      if (sideMatches && heightMatches) {
        b.deflected = true;
        b.vx = -b.vx * 1.38;
        b.vy = -2.8 - Math.random() * 1.2;
        state.bonusBallStreak += 1;
        state.bonusBallScore += 100;
        f.score += 100;
        f.beltIndex = getBeltForScore(f.score).index;

        // Exact 1988 Amiga rising ball deflect Paula period: $1A4 - 2*streak + (tick & 7) ($01698..$016B0)!
        const deflectPeriod = Math.max(0x100, 0x1a4 - state.bonusBallStreak * 2 + (state.tick & 7));
        const pitch = 0x166 / deflectPeriod;
        queueSfx(
          state,
          state.shieldStyle === 'wood' ? SFX_ID.SHIELD_DEFLECT_A : SFX_ID.SHIELD_DEFLECT_B,
          pitch,
          panFromX(b.x),
          0.95
        );
        spawnHitSparks(state, b.x, b.y, false, f.gi);
        state.popups.push({
          id: allocId(),
          x: b.x,
          y: b.y - 10,
          points: 100,
          halfPoints: 1,
          gi: f.gi,
          age: 0,
          maxAge: 34,
          label: state.bonusBallStreak >= 3 ? `${state.bonusBallStreak}x!` : undefined,
        });
      } else if (Math.abs(b.x - 160) < 10) {
        // Missed! Hit fighter!
        b.deflected = true;
        b.vx = -b.vx * 0.5;
        b.vy = -2.0;
        state.bonusBallLives -= 1;
        state.bonusBallStreak = 0;
        f.hitFlash = 14;
        state.screenShake = 5;
        queueSfx(state, SFX_ID.BOMB_KICK_POP, 1.0, 0, 0.95);
        spawnHitSparks(state, 160, b.y, true, 'red');
      }
    }

    if (b.x < -25 || b.x > 345) {
      state.bonusBalls.splice(i, 1);
    }
  }

  state.roundTimerTicks--;
  if (state.bonusBallLives <= 0 || state.roundTimerTicks <= 0) {
    const surviveBonus = state.bonusBallLives > 0 ? 1000 : 0;
    f.score += surviveBonus;
    f.beltIndex = getBeltForScore(f.score).index;
    spawnToast(
      state,
      `BALL BONUS COMPLETE! +${state.bonusBallScore + surviveBonus} PTS`,
      160
    );
    queueSfx(state, SFX_ID.ROUND_START_GONG, 1.0, 0, 0.9);
    startRound(state);
  }
}

/**
 * Bonus Round 2 — Kick Bombs Off the Stage ($0C5AC)
 */
function stepBonusBombs(state: IKGameState, input: InputState): void {
  const f = state.fighters[state.bonusFighterIdx];

  // Full movement + kicking controls!
  if (isLockedMove(f.move)) {
    f.moveTick++;
    updateFighterMoveAnimation(f);
    if (f.moveTick >= MOVES[f.move].duration) {
      f.move = 'idle';
      f.moveTick = 0;
      f.y = 0;
    }
  } else {
    if (input.left) f.facing = -1;
    else if (input.right) f.facing = 1;

    if (input.fire || input.kick || input.sweep || input.punch) {
      beginMove(state, f, input.down || input.sweep ? 'foot_sweep' : 'low_kick');
    } else if (input.left || input.right) {
      f.move = 'walk_fwd';
      f.moveTick = (f.moveTick + 1) % MOVES.walk_fwd.duration;
      updateFighterMoveAnimation(f);
      f.x = Math.max(ARENA_MIN_X, Math.min(ARENA_MAX_X, f.x + f.facing * 2.1));
    } else {
      f.move = 'idle';
      f.moveTick = (f.moveTick + 1) % 24;
      f.amigaSprite = 0;
    }
  }

  // Spawn rolling sparking bombs!
  state.bonusSpawnTimer--;
  if (state.bonusSpawnTimer <= 0 && state.bonusBombs.filter((b) => !b.exploded && !b.kicked).length < 4) {
    const fromLeft = Math.random() > 0.5;
    const targetStop = 65 + Math.random() * 190;
    const vx = (fromLeft ? 1 : -1) * (1.2 + Math.random() * 0.9);
    state.bonusBombs.push({
      id: allocId(),
      x: fromLeft ? 12 : 308,
      y: 152,
      vx,
      vy: -2.2,
      fuseTicks: 155 - Math.min(55, state.bonusBombWave * 8),
      maxFuseTicks: 155 - Math.min(55, state.bonusBombWave * 8),
      kicked: false,
      exploded: false,
      explosionTick: 0,
    });
    void targetStop;
    state.bonusSpawnTimer = Math.max(32, 68 - state.bonusBombWave * 4);
  }

  const kickingNow =
    isAttackMove(f.move) &&
    f.moveTick >= MOVES[f.move].hitStart - 1 &&
    f.moveTick <= MOVES[f.move].hitEnd + 2;

  for (let i = state.bonusBombs.length - 1; i >= 0; i--) {
    const b = state.bonusBombs[i];
    if (b.exploded) {
      b.explosionTick++;
      if (b.explosionTick > 26) state.bonusBombs.splice(i, 1);
      continue;
    }

    b.x += b.vx;
    b.vy += 0.14;
    b.y += b.vy;
    if (b.y >= 172) {
      b.y = 172;
      b.vy = -Math.abs(b.vy) * 0.55;
      if (!b.kicked) b.vx *= 0.94;
    }

    // Fuse sparks!
    if (state.tick % 2 === 0 && !b.kicked) {
      state.sparks.push({
        x: b.x + 3,
        y: b.y - 10,
        vx: (Math.random() - 0.5) * 1.4,
        vy: -1.2 - Math.random() * 1.2,
        color: Math.random() > 0.4 ? '#fde047' : '#fb923c',
        size: 1.8,
        age: 0,
        maxAge: 10,
        kind: 'ember',
      });
    }

    // Check fighter kick hitting bomb!
    if (!b.kicked && kickingNow) {
      const dx = b.x - f.x;
      if (Math.abs(dx) < 36 && ((f.facing === 1 && dx > -8) || (f.facing === -1 && dx < 8))) {
        b.kicked = true;
        b.vx = f.facing * 5.2;
        b.vy = -3.4;
        state.bonusBombScore += 100;
        state.bonusBombWave = 1 + Math.floor(state.bonusBombScore / 500);
        f.score += 100;
        f.beltIndex = getBeltForScore(f.score).index;
        // Exact 1988 Amiga Bonus Bomb kick SFX #17 at fixed Paula period $166 ($0CEBE & $01680)!
        queueSfx(state, SFX_ID.BOMB_KICK_POP, 1.0, panFromX(b.x), 0.96);
        spawnHitSparks(state, b.x, b.y, false, f.gi);
        state.popups.push({
          id: allocId(),
          x: b.x,
          y: b.y - 14,
          points: 100,
          halfPoints: 1,
          gi: f.gi,
          age: 0,
          maxAge: 34,
          label: 'KICKED!',
        });
      }
    }

    if (b.kicked) {
      if (b.x < -20 || b.x > 340) {
        state.bonusBombs.splice(i, 1);
      }
      continue;
    }

    // Burn fuse!
    b.fuseTicks--;
    if (b.fuseTicks <= 0) {
      b.exploded = true;
      b.explosionTick = 0;
      state.bonusBombLives -= 1;
      state.screenShake = 9;
      f.hitFlash = 14;
      queueSfx(state, SFX_ID.BOMB_EXPLODE, 1.0, panFromX(b.x), 1.0);
      spawnHitSparks(state, b.x, b.y - 4, true, 'red');
      if (Math.abs(b.x - f.x) < 55) {
        beginMove(state, f, 'knockdown_back');
      }
    }
  }

  state.roundTimerTicks--;
  if (state.bonusBombLives <= 0 || state.roundTimerTicks <= 0) {
    const surviveBonus = state.bonusBombLives > 0 ? 1000 : 0;
    f.score += surviveBonus;
    f.beltIndex = getBeltForScore(f.score).index;
    spawnToast(
      state,
      `BOMB BONUS COMPLETE! +${state.bonusBombScore + surviveBonus} PTS`,
      160
    );
    queueSfx(state, SFX_ID.ROUND_START_GONG, 1.0, 0, 0.9);
    startRound(state);
  }
}

/**
 * Advance simulation by ONE authentic 50 Hz PAL tick!
 */
export function stepGameTick(
  state: IKGameState,
  p1Input: InputState,
  p2Input: InputState
): void {
  if (state.paused || state.frozen) return;

  state.tick++;

  // Decay screen shake & toast timers
  if (state.screenShake > 0) state.screenShake = Math.max(0, state.screenShake * 0.84 - 0.1);
  if (state.secretToastTicks > 0) state.secretToastTicks--;
  if (state.sensei.timer > 0) {
    state.sensei.timer--;
    if (state.sensei.timer === 0) {
      state.sensei.pose = 'neutral';
      state.sensei.bannerText = '';
      state.sensei.bannerSubtext = '';
    }
  }

  // Update visual particles (sparks, dust, petals, splashes, embers)
  for (let i = state.sparks.length - 1; i >= 0; i--) {
    const s = state.sparks[i];
    s.age++;
    if (s.kind === 'ring') {
      s.size += 2.1;
    } else {
      s.x += s.vx;
      s.y += s.vy;
      if (s.kind === 'spark' || s.kind === 'splash') s.vy += 0.11;
      if (s.kind === 'petal') s.vx += Math.sin((state.tick + i) * 0.08) * 0.015;
    }
    if (s.age >= s.maxAge) state.sparks.splice(i, 1);
  }

  // Gentle ambient sakura/tree leaves drifting across the sunset courtyard in HD mode!
  if (state.graphicsMode === 'hd' && state.tick % 28 === 0 && state.sparks.length < 70) {
    state.sparks.push({
      x: 240 + Math.random() * 78,
      y: 26 + Math.random() * 44,
      vx: -0.25 - Math.random() * 0.25,
      vy: 0.22 + Math.random() * 0.2,
      color: Math.random() > 0.35 ? '#fecdd3' : '#fde68a',
      size: 2.1 + Math.random() * 1.4,
      age: 0,
      maxAge: 260,
      kind: 'petal',
    });
  }

  // Update popups
  for (let i = state.popups.length - 1; i >= 0; i--) {
    const p = state.popups[i];
    p.age++;
    p.y -= 0.38;
    if (p.age >= p.maxAge) state.popups.splice(i, 1);
  }

  // Update living Harbor Easter Eggs (FISH, BIRD, PERI, PAC) + rare ambient wildlife!
  if (state.tick % 460 === 210 && state.harborEggs.length < 2) {
    const roll = Math.random();
    if (roll < 0.45) spawnHarborEasterEgg(state, 'bird');
    else if (roll < 0.85) spawnHarborEasterEgg(state, 'fish');
    else spawnHarborEasterEgg(state, 'periscope');
  }
  for (let i = state.harborEggs.length - 1; i >= 0; i--) {
    const e = state.harborEggs[i];
    e.tick++;
    e.x += e.vx;
    if (e.kind === 'fish') {
      e.vy += 0.068;
      e.y += e.vy;
      if (e.y > 99 && e.vy > 0) {
        spawnWaterSplash(state, e.x, 98);
        state.harborEggs.splice(i, 1);
        continue;
      }
    } else if (e.kind === 'bird') {
      e.y += Math.sin(e.tick * 0.12) * 0.18;
    }
    if (e.tick >= e.maxTicks) state.harborEggs.splice(i, 1);
  }

  // Hit-stop micro-freeze for crisp modern 2026 fighting impact!
  if (state.hitStopTicks > 0) {
    state.hitStopTicks--;
    return;
  }

  // Decay fighter hit flashes
  for (const f of state.fighters) {
    if (f.hitFlash > 0) f.hitFlash--;
    if (f.invulnTicks > 0) f.invulnTicks--;
  }

  // Phase dispatch
  if (state.phase === 'title') {
    // Live attract-mode 3-AI martial arts exhibition behind the title screen!
    stepLiveCombat(state, createEmptyInput(), createEmptyInput(), true);
    return;
  }

  if (state.phase === 'intro_bow') {
    state.phaseTimerTicks--;
    for (const f of state.fighters) {
      f.moveTick = Math.min(MOVES.bow.duration - 1, f.moveTick + 1);
      updateFighterMoveAnimation(f);
    }
    if (state.phaseTimerTicks <= 0) {
      state.phase = 'fighting';
      for (const f of state.fighters) {
        f.move = 'idle';
        f.moveTick = 0;
        f.amigaSprite = 0;
      }
      state.sensei = {
        pose: 'neutral',
        timer: 42,
        bannerText: state.language === 'de' ? 'KÄMPFT!' : 'FIGHT!',
        bannerSubtext: '',
      };
      queueSfx(state, SFX_ID.ROUND_START_GONG, 1.06, 0, 0.85);
    }
    return;
  }

  if (state.phase === 'fighting') {
    stepLiveCombat(state, p1Input, p2Input, false);
    return;
  }

  if (state.phase === 'round_over') {
    state.phaseTimerTicks--;
    for (const f of state.fighters) {
      f.moveTick = (f.moveTick + 1) % Math.max(1, MOVES[f.move].duration);
      updateFighterMoveAnimation(f);
    }
    if (state.phaseTimerTicks <= 0) {
      advanceAfterRoundOver(state);
    }
    return;
  }

  if (state.phase === 'bonus_balls') {
    const activeInput = state.bonusFighterIdx === 0 ? p1Input : p2Input;
    stepBonusBalls(state, activeInput);
    return;
  }

  if (state.phase === 'bonus_bombs') {
    const activeInput = state.bonusFighterIdx === 0 ? p1Input : p2Input;
    stepBonusBombs(state, activeInput);
    return;
  }
}

function stepLiveCombat(
  state: IKGameState,
  p1Input: InputState,
  p2Input: InputState,
  isTitleAttract: boolean
): void {
  let anyHumanActive = false;

  for (const f of state.fighters) {
    const { dist, signedDx } = findNearestOpponent(state, f);

    if (isLockedMove(f.move)) {
      f.moveTick++;
      updateFighterMoveAnimation(f);
      if (f.moveTick >= MOVES[f.move].duration) {
        if (f.move === 'knockdown_back' || f.move === 'knockdown_front') {
          f.invulnTicks = 20;
          beginMove(state, f, 'get_up');
        } else {
          f.move = 'idle';
          f.moveTick = 0;
          f.y = 0;
          f.trousersDown = false;
          f.amigaSprite = 0;
        }
      }
      continue;
    }

    // Free state: choose next action!
    const effectiveControl: FighterControl = isTitleAttract ? 'ai' : f.control;
    let nextMove: MoveId = 'idle';

    if (effectiveControl === 'p1' || effectiveControl === 'p2') {
      const inp = effectiveControl === 'p1' ? p1Input : p2Input;
      const anyKey =
        inp.left ||
        inp.right ||
        inp.up ||
        inp.down ||
        inp.fire ||
        inp.punch ||
        inp.kick ||
        inp.sweep ||
        inp.flip;
      if (anyKey) anyHumanActive = true;

      // Smart auto-facing so human fighters ALWAYS strike toward the opponent they're aiming at!
      const enemyOnLeft = state.fighters.some((o) => o.id !== f.id && o.x < f.x - 4);
      const enemyOnRight = state.fighters.some((o) => o.id !== f.id && o.x > f.x + 4);
      const pressingAttack = inp.fire || inp.kick || inp.punch || inp.sweep;

      if (!inp.left && !inp.right && Math.abs(signedDx) > 8) {
        f.facing = signedDx >= 0 ? 1 : -1;
      } else if (inp.left && !inp.right) {
        // Face left if nearest opponent is left OR if walking left with enemy on left & no closer enemy right
        if (signedDx < -4 || (pressingAttack && enemyOnLeft && !enemyOnRight)) {
          f.facing = -1;
        }
      } else if (inp.right && !inp.left) {
        if (signedDx > 4 || (pressingAttack && enemyOnRight && !enemyOnLeft)) {
          f.facing = 1;
        }
      }

      nextMove = selectMoveFromInput(f, inp, dist);
    } else {
      nextMove = decideAIMove(state, f);
    }

    if (nextMove !== f.move) {
      beginMove(state, f, nextMove);
    } else {
      f.moveTick = (f.moveTick + 1) % Math.max(1, MOVES[f.move].duration);
      updateFighterMoveAnimation(f);
    }
  }

  separateOverlappingFighters(state);
  resolveCombatHits(state);

  if (isTitleAttract) {
    // Keep attract mode running smoothly forever
    for (const f of state.fighters) {
      if (f.halfPoints >= WIN_HALF_POINTS - 2) f.halfPoints = 0;
    }
    return;
  }

  if (state.phase !== 'fighting') return;

  // Authentic IK+ Anti-Lazy Check (if human hasn't touched controls for 14 seconds)
  if (state.mode !== 'demo') {
    if (anyHumanActive) {
      state.lazyTicks = 0;
    } else {
      state.lazyTicks++;
      if (state.lazyTicks === 10 * BASE_TICK_HZ) {
        state.sensei = {
          pose: 'shake',
          timer: 85,
          bannerText: state.language === 'de' ? 'KÄMPFEN! NICHT FAULENZEN!' : 'FIGHT! DO NOT BE LAZY!',
          bannerSubtext: '',
        };
      }
    }
  }

  // Round Clock countdown (30 seconds = 1500 ticks)
  if (state.roundTimerTicks > 0) {
    state.roundTimerTicks--;
  } else if (!state.suddenDeath) {
    // Time expired! Find highest half-points; if tied for 1st, enter thrilling Sudden Death!
    const sorted = [...state.fighters].sort((a, b) => b.halfPoints - a.halfPoints);
    if (sorted[0].halfPoints > sorted[1].halfPoints) {
      concludeRound(state, sorted[0].id);
    } else {
      state.suddenDeath = true;
      state.sensei = {
        pose: 'shake',
        timer: 110,
        bannerText: state.language === 'de' ? 'ENTSCHEIDUNGSPUNKT!' : 'SUDDEN DEATH!',
        bannerSubtext: state.language === 'de' ? 'NÄCHSTER TREFFER GEWINNT!' : 'NEXT CLEAN HIT WINS THE ROUND!',
      };
      queueSfx(state, SFX_ID.ROUND_START_GONG, 1.15, 0, 0.9);
    }
  }
}
