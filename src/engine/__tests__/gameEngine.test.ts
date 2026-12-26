import { describe, expect, it } from 'vitest';
import {
  ARENA_MAX_X,
  ARENA_MIN_X,
  BELT_RANKS,
  getBeltForScore,
  MOVES,
  ROUND_DURATION_TICKS,
  WIN_HALF_POINTS,
} from '../constants';
import {
  applySecretCode,
  createEmptyInput,
  createInitialGameState,
  cycleRipplePalette,
  cycleShadowColor,
  saveHighScore,
  selectMoveFromInput,
  startBonusBalls,
  startBonusBombs,
  startNewMatch,
  stepGameTick,
  toggleGraphicsMode,
  toggleShieldStyle,
  triggerTrousersEasterEgg,
} from '../gameEngine';

function skipBowToFighting(state: ReturnType<typeof createInitialGameState>) {
  const empty = createEmptyInput();
  let guard = 0;
  while (state.phase === 'intro_bow' && guard < 100) {
    stepGameTick(state, empty, empty);
    guard++;
  }
  expect(state.phase).toBe('fighting');
}

describe('International Karate+ (IK+) 2026 HD Engine', () => {
  it('matches all 24 exact 1988 Amiga ROM belt progression thresholds ($0A9E4)', () => {
    expect(BELT_RANKS).toHaveLength(24);
    expect(getBeltForScore(0).label).toBe('WHITE 1');
    expect(getBeltForScore(5999).label).toBe('WHITE 1');
    expect(getBeltForScore(6000).label).toBe('WHITE 2');
    expect(getBeltForScore(10000).label).toBe('YELLOW 1');
    expect(getBeltForScore(18000).label).toBe('GREEN 1');
    expect(getBeltForScore(26000).label).toBe('PURPLE 1');
    expect(getBeltForScore(38000).label).toBe('BROWN 1');
    expect(getBeltForScore(50000).label).toBe('BLACK 1');
    expect(getBeltForScore(100000).label).toBe('BLACK 8');
    expect(getBeltForScore(125000).label).toBe('8MEGAHERO');
  });

  it('maps classic 8-way + Fire AND modern quick buttons to all 16 authentic IK+ moves', () => {
    const state = createInitialGameState();
    const f = state.fighters[0];
    f.facing = 1;

    // Classic 8-way + Fire
    expect(selectMoveFromInput(f, { ...createEmptyInput(), fire: true }, 40)).toBe('high_punch');
    expect(selectMoveFromInput(f, { ...createEmptyInput(), fire: true, down: true }, 40)).toBe('low_punch');
    expect(selectMoveFromInput(f, { ...createEmptyInput(), fire: true, right: true }, 40)).toBe('high_kick');
    expect(selectMoveFromInput(f, { ...createEmptyInput(), fire: true, right: true }, 30)).toBe('roundhouse');
    expect(selectMoveFromInput(f, { ...createEmptyInput(), fire: true, up: true, right: true }, 50)).toBe('flying_kick');
    expect(selectMoveFromInput(f, { ...createEmptyInput(), fire: true, down: true, right: true }, 40)).toBe('foot_sweep');
    expect(selectMoveFromInput(f, { ...createEmptyInput(), fire: true, left: true }, 40)).toBe('spinning_kick');
    expect(selectMoveFromInput(f, { ...createEmptyInput(), fire: true, up: true }, 20)).toBe('headbutt');
    expect(selectMoveFromInput(f, { ...createEmptyInput(), fire: true, up: true }, 50)).toBe('splits_kick');

    // Non-fire movement & acrobatics
    expect(selectMoveFromInput(f, { ...createEmptyInput(), up: true, right: true }, 40)).toBe('somersault');
    expect(selectMoveFromInput(f, { ...createEmptyInput(), up: true, left: true }, 40)).toBe('backflip');
    expect(selectMoveFromInput(f, { ...createEmptyInput(), down: true, left: true }, 40)).toBe('block_low');
    expect(selectMoveFromInput(f, { ...createEmptyInput(), left: true }, 30)).toBe('block_high');

    // Modern dedicated buttons
    expect(selectMoveFromInput(f, { ...createEmptyInput(), kick: true, right: true }, 50)).toBe('flying_kick');
    expect(selectMoveFromInput(f, { ...createEmptyInput(), sweep: true }, 40)).toBe('foot_sweep');
    expect(selectMoveFromInput(f, { ...createEmptyInput(), flip: true }, 40)).toBe('backflip');
  });

  it('awards authentic scores, half/full points, and triggers instant win at 6 full points', () => {
    const state = createInitialGameState();
    startNewMatch(state, '2p');
    skipBowToFighting(state);

    // Position P1 White facing P2 Red cleanly in Roundhouse Kick range, Blue far away
    state.fighters[0].x = 120;
    state.fighters[0].facing = 1;
    state.fighters[1].x = 152;
    state.fighters[1].facing = -1;
    state.fighters[2].x = 275;

    const p1Kick = { ...createEmptyInput(), kick: true };
    const idle = createEmptyInput();
    for (let t = 0; t < 20; t++) {
      stepGameTick(state, t < 3 ? p1Kick : idle, idle);
    }

    expect(state.fighters[0].score).toBe(800);
    expect(state.fighters[0].halfPoints).toBe(2);
    expect(state.fighters[1].move === 'knockdown_back' || state.fighters[1].move === 'get_up').toBe(true);

    // Give P1 10 half-points and score one more full-point strike -> instant round win!
    state.fighters[0].halfPoints = WIN_HALF_POINTS - 2;
    state.fighters[0].move = 'idle';
    state.fighters[0].moveTick = 0;
    state.fighters[1].move = 'idle';
    state.fighters[1].moveTick = 0;
    state.fighters[1].invulnTicks = 0;
    state.fighters[0].x = 120;
    state.fighters[1].x = 150;

    for (let t = 0; t < 20; t++) {
      stepGameTick(state, t < 3 ? p1Kick : idle, idle);
      if (state.phase === 'round_over') break;
    }

    expect(state.phase).toBe('round_over');
    expect(state.roundWinner).toBe(0);
  });

  it('allows Jumping Double Splits to hit BOTH left and right opponents simultaneously', () => {
    const state = createInitialGameState();
    startNewMatch(state, '2p');
    skipBowToFighting(state);

    // Place P1 centered between Red (left) and Blue (right) standing idle
    state.fighters[0].x = 160;
    state.fighters[0].facing = 1;
    state.fighters[1].x = 130;
    state.fighters[1].facing = 1;
    state.fighters[2].x = 190;
    state.fighters[2].facing = -1;
    state.fighters[2].control = 'p2';

    const p1Splits = { ...createEmptyInput(), kick: true, up: true };
    const idle = createEmptyInput();
    for (let t = 0; t < 26; t++) {
      stepGameTick(state, t < 2 ? p1Splits : idle, idle);
    }

    expect(state.fighters[0].score).toBe(2000);
    expect(state.fighters[0].halfPoints).toBe(4);
  });

  it('respects crouching under high kicks, high blocking, low blocking, and headbutt guard break', () => {
    const state = createInitialGameState();
    startNewMatch(state, '2p');
    skipBowToFighting(state);

    // 1. Crouching ducks cleanly beneath High Roundhouse Kick!
    state.fighters[0].x = 120;
    state.fighters[0].facing = 1;
    state.fighters[1].x = 152;
    state.fighters[1].facing = -1;
    state.fighters[2].x = 280;

    const p1Roundhouse = { ...createEmptyInput(), kick: true };
    const p2Crouch = { ...createEmptyInput(), down: true };
    for (let t = 0; t < 24; t++) {
      stepGameTick(state, t < 2 ? p1Roundhouse : createEmptyInput(), p2Crouch);
    }
    expect(state.fighters[0].score).toBe(0);

    // 2. High Block blocks High Punch cleanly!
    state.fighters[0].move = 'idle';
    state.fighters[0].x = 126;
    state.fighters[1].move = 'block_high';
    state.fighters[1].x = 150;
    const p1Punch = { ...createEmptyInput(), punch: true };
    const p2BlockHigh = { ...createEmptyInput(), right: true }; // facing left, pressing right = back = high block!
    for (let t = 0; t < 18; t++) {
      stepGameTick(state, t < 2 ? p1Punch : createEmptyInput(), p2BlockHigh);
    }
    expect(state.fighters[0].score).toBe(0);

    // 3. Close Headbutt smashes straight through standing High Block!
    state.fighters[0].move = 'idle';
    state.fighters[0].x = 128;
    state.fighters[1].move = 'block_high';
    state.fighters[1].x = 148;
    const p1Headbutt = { ...createEmptyInput(), punch: true, up: true };
    for (let t = 0; t < 18; t++) {
      stepGameTick(state, t < 2 ? p1Headbutt : createEmptyInput(), p2BlockHigh);
    }
    expect(state.fighters[0].score).toBe(MOVES.headbutt.points);
  });

  it('triggers Sudden Death tiebreaker when 30-second round expires tied', () => {
    const state = createInitialGameState();
    startNewMatch(state, '1p');
    skipBowToFighting(state);

    state.fighters[0].halfPoints = 4;
    state.fighters[1].halfPoints = 4;
    state.fighters[2].halfPoints = 2;
    state.roundTimerTicks = 1;

    stepGameTick(state, createEmptyInput(), createEmptyInput());
    stepGameTick(state, createEmptyInput(), createEmptyInput());

    expect(state.suddenDeath).toBe(true);
    expect(state.phase).toBe('fighting');
  });

  it('runs Bonus Round 1 (Bouncing Balls) shield deflection and scoring', () => {
    const state = createInitialGameState();
    startBonusBalls(state, 0);
    expect(state.phase).toBe('bonus_balls');

    // Place a ball approaching from the left at high altitude
    state.bonusBalls.push({
      id: 99,
      x: 142,
      y: 126,
      vx: 2.2,
      vy: 0,
      radius: 7.5,
      colorIdx: 0,
      spin: 0,
      deflected: false,
      fromSide: -1,
    });

    const aimLeftHigh = { ...createEmptyInput(), left: true, up: true };
    for (let t = 0; t < 5; t++) {
      stepGameTick(state, aimLeftHigh, createEmptyInput());
    }

    expect(state.bonusBallStreak).toBe(1);
    expect(state.bonusBallScore).toBe(100);
    expect(state.fighters[0].score).toBe(100);
  });

  it('runs Bonus Round 2 (Kick Bombs) kicking & detonation rules', () => {
    const state = createInitialGameState();
    startBonusBombs(state, 0);
    expect(state.phase).toBe('bonus_bombs');

    // Place a bomb right in front of P1 facing right
    state.fighters[0].x = 160;
    state.fighters[0].facing = 1;
    state.bonusBombs.push({
      id: 101,
      x: 180,
      y: 172,
      vx: 0,
      vy: 0,
      fuseTicks: 80,
      maxFuseTicks: 80,
      kicked: false,
      exploded: false,
      explosionTick: 0,
    });

    const kick = { ...createEmptyInput(), kick: true };
    for (let t = 0; t < 12; t++) {
      stepGameTick(state, t < 2 ? kick : createEmptyInput(), createEmptyInput());
    }

    expect(state.bonusBombScore).toBe(100);
    expect(state.fighters[0].score).toBe(100);

    // Test detonation of an un-kicked bomb
    state.bonusBombs.push({
      id: 102,
      x: 60,
      y: 172,
      vx: 0,
      vy: 0,
      fuseTicks: 2,
      maxFuseTicks: 80,
      kicked: false,
      exploded: false,
      explosionTick: 0,
    });
    for (let t = 0; t < 4; t++) {
      stepGameTick(state, createEmptyInput(), createEmptyInput());
    }
    expect(state.bonusBombLives).toBe(2);
  });

  it('triggers all authentic 1988 Archer Maclean Easter eggs and secret codes', () => {
    const state = createInitialGameState();
    startNewMatch(state, '1p');
    skipBowToFighting(state);

    expect(triggerTrousersEasterEgg(state)).toBe(true);
    expect(state.fighters[0].trousersDown).toBe(true);

    cycleShadowColor(state);
    expect(state.shadowColorIdx).toBe(1);

    cycleRipplePalette(state);
    expect(state.rippleColorIdx).toBe(1);

    toggleShieldStyle(state);
    expect(state.shieldStyle).toBe('fist');

    expect(toggleGraphicsMode(state)).toBe('amiga');
    expect(toggleGraphicsMode(state)).toBe('hd');

    expect(applySecretCode(state, 'FISH')).toBe(true);
    expect(applySecretCode(state, 'BIRD')).toBe(true);
    expect(applySecretCode(state, 'PERI')).toBe(true);
    expect(applySecretCode(state, 'PAC')).toBe(true);
    expect(state.harborEggs.length).toBe(4);

    expect(applySecretCode(state, 'ARCH')).toBe(true);
    expect(state.secretToast).toContain('ARCHER MACLEAN');

    expect(applySecretCode(state, 'FREZ')).toBe(true);
    expect(state.frozen).toBe(true);
    expect(applySecretCode(state, 'FREZ')).toBe(true);
    expect(state.frozen).toBe(false);

    expect(applySecretCode(state, 'FAST')).toBe(true);
    expect(state.speedPreset).toBe('turbo');

    expect(applySecretCode(state, 'FILT')).toBe(true);
    expect(state.filterEnabled).toBe(true);

    expect(applySecretCode(state, 'GERM')).toBe(true);
    expect(state.language).toBe('de');

    // Classic 2x TUT TUT profanity reset
    expect(applySecretCode(state, 'FUCK')).toBe(true);
    expect(state.naughtyCount).toBe(1);
    expect(state.secretToast).toContain('TUT TUT');
  });

  it('runs 2,000 ticks of 3-AI Demo combat with zero NaN, valid bounds, and lively scoring', () => {
    const state = createInitialGameState();
    startNewMatch(state, 'demo');
    skipBowToFighting(state);
    expect(state.roundTimerTicks).toBe(ROUND_DURATION_TICKS);

    const idle = createEmptyInput();
    for (let t = 0; t < 2000; t++) {
      stepGameTick(state, idle, idle);
      for (const f of state.fighters) {
        expect(Number.isFinite(f.x)).toBe(true);
        expect(Number.isFinite(f.y)).toBe(true);
        expect(f.x).toBeGreaterThanOrEqual(ARENA_MIN_X);
        expect(f.x).toBeLessThanOrEqual(ARENA_MAX_X);
      }
    }

    const totalScore = state.fighters.reduce((sum, f) => sum + f.score, 0);
    expect(totalScore).toBeGreaterThan(0);

    // Verify Hall of Fame helper sorts cleanly
    const hof = saveHighScore(state.highScores, 'TESTMASTER', 95000);
    expect(hof.some((e) => e.name === 'TESTMASTER' && e.score === 95000)).toBe(true);
  });

  it('triggers exact 1988 Amiga 68000 PCM SFX IDs and Paula pitch curves across combat and bonus rounds', () => {
    const state = createInitialGameState();
    startNewMatch(state, '2p');
    // Round start queues authentic Amiga SFX #15 ($00B04)!
    expect(state.audioQueue.some((e) => e.id === 15)).toBe(true);
    state.audioQueue.length = 0;

    skipBowToFighting(state);
    state.audioQueue.length = 0;

    // Flying Side Kick launch queues SFX #08 ($146D sprite 69) and heavy KO impact queues SFX #06 ($14C2)!
    state.fighters[0].x = 120;
    state.fighters[0].facing = 1;
    state.fighters[1].x = 158;
    state.fighters[1].facing = -1;
    state.fighters[2].x = 278;

    const flyKick = { ...createEmptyInput(), up: true, right: true, kick: true };
    const idle = createEmptyInput();
    for (let t = 0; t < 24; t++) {
      stepGameTick(state, t < 2 ? flyKick : idle, idle);
    }
    const ids = state.audioQueue.map((e) => e.id);
    expect(ids).toContain(8);  // Authentic Flying Kick KIAI (#08)
    expect(ids).toContain(6);  // Authentic Heavy KO Impact (#06)
    expect(ids).toContain(12); // Authentic Back Knockdown Floor Thud (#12)

    // Bonus Round 1 Bouncing Balls triggers authentic floor bounce (#03) & rising-pitch shield deflect (#10)!
    startBonusBalls(state, 0);
    state.audioQueue.length = 0;
    state.bonusBalls.push({
      id: 777,
      x: 144,
      y: 126,
      vx: 2.2,
      vy: 0,
      radius: 7.5,
      colorIdx: 0,
      spin: 0,
      deflected: false,
      fromSide: -1,
    });
    for (let t = 0; t < 5; t++) {
      stepGameTick(state, { ...createEmptyInput(), left: true, up: true }, idle);
    }
    const ballSfx = state.audioQueue.find((e) => e.id === 10);
    expect(ballSfx).toBeDefined();
    expect(ballSfx!.pitchScale).toBeGreaterThan(0.8);

    // Bonus Round 2 Kick Bombs triggers authentic Bomb Kick (#17) & Bomb Detonation (#16)!
    startBonusBombs(state, 0);
    state.audioQueue.length = 0;
    state.fighters[0].x = 160;
    state.fighters[0].facing = 1;
    state.bonusBombs.push({
      id: 778,
      x: 180,
      y: 172,
      vx: 0,
      vy: 0,
      fuseTicks: 60,
      maxFuseTicks: 60,
      kicked: false,
      exploded: false,
      explosionTick: 0,
    });
    for (let t = 0; t < 12; t++) {
      stepGameTick(state, t < 2 ? { ...createEmptyInput(), kick: true } : idle, idle);
    }
    expect(state.audioQueue.some((e) => e.id === 17)).toBe(true);
  });

  it('cycles full tournament flow: Round 1 -> Round 2 -> Bonus Balls -> Round 3 -> Round 4 -> Bonus Bombs', () => {
    const state = createInitialGameState();
    startNewMatch(state, '1p');
    const idle = createEmptyInput();

    const winCurrentRoundAsP1 = () => {
      skipBowToFighting(state);
      state.fighters[0].halfPoints = 10;
      state.fighters[0].x = 120;
      state.fighters[0].facing = 1;
      state.fighters[1].x = 150;
      state.fighters[1].facing = -1;
      state.fighters[1].control = 'p2';
      state.fighters[2].x = 278;
      for (let t = 0; t < 24 && state.phase === 'fighting'; t++) {
        stepGameTick(state, t < 2 ? { ...createEmptyInput(), kick: true } : idle, idle);
      }
      state.fighters[1].control = 'ai';
      expect(state.phase).toBe('round_over');
      for (let t = 0; t < 160 && state.phase === 'round_over'; t++) {
        stepGameTick(state, idle, idle);
      }
    };

    // Win Round 1 -> enters Round 2
    winCurrentRoundAsP1();
    expect(state.roundNumber).toBe(2);
    expect(state.phase).toBe('intro_bow');

    // Win Round 2 -> automatically enters Bonus Round 1 (Bouncing Balls)!
    winCurrentRoundAsP1();
    expect(state.phase).toBe('bonus_balls');
    expect(state.roundNumber).toBe(3);

    // Finish Bonus Round 1 -> enters Round 3 -> win Round 3 -> Round 4 -> win Round 4 -> Bonus Round 2 (Bombs)!
    state.roundTimerTicks = 1;
    stepGameTick(state, idle, idle);
    expect(state.phase).toBe('intro_bow');
    winCurrentRoundAsP1();
    expect(state.roundNumber).toBe(4);
    winCurrentRoundAsP1();
    expect(state.phase).toBe('bonus_bombs');
  });
});
