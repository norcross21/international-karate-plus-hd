export type GameMode = 'demo' | '1p' | '2p';
export type GamePhase =
  | 'title'
  | 'intro_bow'
  | 'fighting'
  | 'round_over'
  | 'bonus_balls'
  | 'bonus_bombs'
  | 'game_over';

export type GraphicsMode = 'hd' | 'amiga';
export type AudioStyle = 'hd' | 'amiga';
export type SpeedPreset = 'boring' | 'yawn' | 'normal' | 'swift' | 'turbo';
export type Language = 'en' | 'de';
export type GiColor = 'white' | 'red' | 'blue';
export type FighterControl = 'p1' | 'p2' | 'ai';

export type MoveId =
  | 'idle'
  | 'walk_fwd'
  | 'walk_back'
  | 'crouch'
  | 'block_high'
  | 'block_low'
  | 'jump'
  | 'somersault'
  | 'backflip'
  | 'high_punch'
  | 'low_punch'
  | 'high_kick'
  | 'roundhouse'
  | 'low_kick'
  | 'foot_sweep'
  | 'flying_kick'
  | 'spinning_kick'
  | 'headbutt'
  | 'splits_kick'
  | 'bow'
  | 'hit_stun'
  | 'knockdown_back'
  | 'knockdown_front'
  | 'get_up'
  | 'trousers_drop'
  | 'celebrate';

export type StrikeHeight = 'high' | 'mid' | 'low' | 'both';

export interface MoveSpec {
  id: MoveId;
  name: string;
  /** Total duration in 50 Hz PAL ticks */
  duration: number;
  /** First active hit tick (inclusive) */
  hitStart: number;
  /** Last active hit tick (inclusive) */
  hitEnd: number;
  /** Horizontal reach in logical Amiga pixels (320px wide arena) */
  reach: number;
  /** Score awarded on clean hit (authentic IK+: 200, 400, 600, 800, 1000) */
  points: number;
  /** Half points awarded (1 = half point / white ball, 2 = full point / red ball) */
  halfPoints: 0 | 1 | 2;
  /** Height for crouch/block interaction */
  height: StrikeHeight;
  /** Whether a clean hit knocks defender flat */
  knocksDown: boolean;
  /** Hits both left and right simultaneously (splits kick!) */
  hitsBothSides?: boolean;
  /** Horizontal lunge speed per tick during active phase (px/tick) */
  moveVx: number;
  /** Peak vertical lift in logical pixels */
  jumpHeight: number;
  /** Authentic 1988 Amiga sprite sequence (indices into $48220 96-sprite bank) */
  amigaSprites: number[];
  /** Authentic 1988 Amiga SFX ID triggered on launch (0..17, -1 = none) */
  launchSfx: number;
  /** Authentic 1988 Amiga SFX ID triggered on clean hit (0..17, -1 = none) */
  hitSfx: number;
}

export interface InputState {
  left: boolean;
  right: boolean;
  up: boolean;
  down: boolean;
  fire: boolean;
  /** Optional modern quick-strike buttons */
  punch: boolean;
  kick: boolean;
  sweep: boolean;
  flip: boolean;
}

export interface BeltRank {
  index: number;
  label: string;
  shortName: string;
  minScore: number;
  color: string;
  accentColor: string;
  tier: 'white' | 'yellow' | 'green' | 'purple' | 'brown' | 'black' | 'megahero';
}

export interface FighterState {
  id: 0 | 1 | 2;
  gi: GiColor;
  name: string;
  control: FighterControl;
  /** X position in logical arena coords [34..286] (320px wide Amiga stage) */
  x: number;
  /** Vertical offset above floor (0 = grounded, >0 = airborne) */
  y: number;
  /** Facing direction: 1 = right, -1 = left */
  facing: 1 | -1;
  move: MoveId;
  moveTick: number;
  /** Prevents one strike from hitting the same defender twice */
  hitAppliedTo: [boolean, boolean, boolean];
  /** Round half-points (0..12; 12 = 6 full points -> instant round win!) */
  halfPoints: number;
  /** Cumulative score across rounds */
  score: number;
  /** Current belt rank index (0..23) */
  beltIndex: number;
  /** Remaining invulnerability ticks after getting up */
  invulnTicks: number;
  /** Remaining ticks before AI chooses next decision */
  aiCooldown: number;
  /** Current AI target fighter ID */
  aiTarget: 0 | 1 | 2;
  /** Current AI tactical intention */
  aiPlan: 'approach' | 'retreat' | 'circle' | 'attack' | 'defend';
  /** Ticks since this fighter last moved or attacked (anti-lazy check) */
  idleTicks: number;
  /** Current 1988 Amiga sprite ID */
  amigaSprite: number;
  /** Trousers currently dropped (T key Easter egg!) */
  trousersDown: boolean;
  /** Eliminated from tournament (3rd place) */
  eliminated: boolean;
  /** Flash timer on hit */
  hitFlash: number;
  /** Consecutive clean hits combo counter (modern flair) */
  comboCount: number;
}

export interface HitPopup {
  id: number;
  x: number;
  y: number;
  points: number;
  halfPoints: 1 | 2;
  gi: GiColor;
  age: number;
  maxAge: number;
  label?: string;
}

export interface ImpactSpark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  color: string;
  size: number;
  age: number;
  maxAge: number;
  kind: 'spark' | 'dust' | 'petal' | 'ring' | 'splash' | 'ember';
}

export interface BonusBall {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  colorIdx: number;
  spin: number;
  deflected: boolean;
  /** Side it came from: -1 left, 1 right */
  fromSide: -1 | 1;
}

export interface BonusBomb {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  fuseTicks: number;
  maxFuseTicks: number;
  kicked: boolean;
  exploded: boolean;
  explosionTick: number;
}

export interface HarborEasterEgg {
  kind: 'fish' | 'bird' | 'periscope' | 'pacman';
  x: number;
  y: number;
  vx: number;
  vy: number;
  tick: number;
  maxTicks: number;
  golden?: boolean;
}

export interface HighScoreEntry {
  name: string;
  belt: string;
  score: number;
  date: string;
}

export interface SenseiState {
  pose: 'neutral' | 'point_left' | 'point_right' | 'point_center' | 'shake' | 'bow';
  timer: number;
  bannerText: string;
  bannerSubtext: string;
}

export interface AudioEvent {
  type: 'sfx';
  id: number;
  pitchScale?: number;
  pan?: number;
  volume?: number;
}

export interface IKGameState {
  phase: GamePhase;
  mode: GameMode;
  graphicsMode: GraphicsMode;
  audioStyle: AudioStyle;
  speedPreset: SpeedPreset;
  language: Language;
  crtScanlines: boolean;
  musicEnabled: boolean;
  sfxEnabled: boolean;
  paused: boolean;
  frozen: boolean; // FREZ Easter egg!
  filterEnabled: boolean; // FILT Amiga hardware LED filter!
  shadowColorIdx: number; // S key cycles shadow tint!
  rippleColorIdx: number; // * key cycles water ripple tint!
  shieldStyle: 'wood' | 'fist'; // B key toggles Bonus Round 1 shield!
  tick: number;
  roundNumber: number;
  roundTimerTicks: number; // 30s * 50 Hz = 1500 ticks!
  phaseTimerTicks: number;
  hitStopTicks: number; // Modern 2026 crisp micro hit-stop on full-point hits!
  screenShake: number;
  /** Winner ID (0, 1, 2) or -1 if tie/in-progress */
  roundWinner: -1 | 0 | 1 | 2;
  /** Whether tiebreaker sudden death is active */
  suddenDeath: boolean;
  /** Anti-lazy warning counter */
  lazyTicks: number;
  /** Bonus Round 1 (Bouncing Balls) state */
  bonusBalls: BonusBall[];
  bonusBallStreak: number;
  bonusBallLives: number;
  bonusBallScore: number;
  bonusShieldDir: 'left_high' | 'left_low' | 'right_high' | 'right_low' | 'center';
  bonusSpawnTimer: number;
  /** Bonus Round 2 (Kick Bombs) state */
  bonusBombs: BonusBomb[];
  bonusBombScore: number;
  bonusBombLives: number;
  bonusBombWave: number;
  /** Active bonus fighter index (0 = White P1, 1 = Red P2) */
  bonusFighterIdx: 0 | 1;
  /** 3 simultaneous karateka fighters */
  fighters: [FighterState, FighterState, FighterState];
  /** Sensei judge state */
  sensei: SenseiState;
  /** Floating score popups */
  popups: HitPopup[];
  /** Visual sparks, dust, shockwaves, sakura petals */
  sparks: ImpactSpark[];
  /** Animated harbor Easter eggs (FISH, BIRD, PERI, PAC) */
  harborEggs: HarborEasterEgg[];
  /** Banner message triggered by Archer Maclean's 20 secret codes */
  secretToast: string;
  secretToastTicks: number;
  /** Profanity warning counter (authentic "TUT TUT" Easter egg) */
  naughtyCount: number;
  /** Queued audio events drained by audio engine each frame */
  audioQueue: AudioEvent[];
  /** High score Hall of Fame */
  highScores: HighScoreEntry[];
  /** Next bonus type alternates between balls & bombs */
  nextBonusKind: 'balls' | 'bombs';
}
