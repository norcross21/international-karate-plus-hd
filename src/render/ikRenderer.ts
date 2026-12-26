import { isAttackMove, MOVES, RIPPLE_PALETTES, SHADOW_COLORS } from '../engine/constants';
import type { BonusBall, BonusBomb, FighterState, HarborEasterEgg, IKGameState } from '../engine/types';
import { HD_H, HD_W } from './hdDojoBackdrop';

const AMIGA_CELL = 76;
const AMIGA_COLS = 12;

// Compiled photorealistic 32-pose sheets (2048x1024 = 8x4 cells of 256x256 RGBA)
const PHOTO_CELL = 256;
const PHOTO_COLS = 8;

/**
 * Top 15px of the raw 1988 Amiga 320x200 screen was a blank black HUD strip.
 * Cropping srcY=15..200 to fill 0..800 makes 1988 Amiga Classic fill 100% of
 * the frame with zero black letterbox bars!
 * (The 2026 photorealistic hd_dojo_bg.png is already framed full-bleed 1280x800.)
 */
const CROP_AMIGA_Y = 15;
const CROP_AMIGA_H = 185;

function arenaYToCanvas(arenaY: number): number {
  return ((arenaY - CROP_AMIGA_Y) / CROP_AMIGA_H) * HD_H;
}

/**
 * Exact mapping from 1988 Amiga sprite IDs ($48220) to our 32 photorealistic
 * live-action Kung Fu & Sensei poses (photo_fighters_{white,red,blue}.png).
 */
const AMIGA_TO_PHOTO_IDX: Record<number, number> = {
  // Stance & Footwork
  0: 0,
  1: 1,
  2: 2,
  3: 1,
  5: 1,
  12: 1,
  13: 1,
  // Punches & Kicks
  20: 3, // High Punch
  17: 14,
  18: 4, // Low Lunge Punch
  14: 5, // Side Thrust Kick
  15: 5,
  16: 6, // High Roundhouse Kick
  21: 7, // Low Shin Kick
  32: 8, // Foot Sweep
  69: 9, // Flying Side Kick
  67: 10,
  68: 10, // Double Splits Kick
  6: 5,
  7: 11, // Spinning Back Kick
  60: 2,
  61: 12,
  // Close Strikes, Guards & Bow
  4: 12,
  26: 1,
  27: 12, // Headbutt Smash
  19: 13, // High Block
  33: 14, // Crouch / Low Block
  34: 14,
  48: 15,
  49: 15, // Ceremonial Bow
  // Acrobatics & Jumps
  22: 16, // Jump Tuck
  23: 16,
  28: 16,
  66: 16,
  8: 17,
  9: 17, // Somersault 1 (Handstand Arch)
  10: 18, // Somersault 2 (Handstand Vertical)
  11: 19,
  29: 19,
  30: 19, // Backflip
  31: 17,
  // Hit Stun, Knockdowns, Recovery, Trousers Drop & Victory
  25: 20, // Hit Recoil
  36: 20,
  40: 20,
  41: 21, // Knocked Back Air
  42: 21,
  43: 22, // Knocked Back Flat
  44: 20,
  45: 23,
  46: 23, // Knocked Face Air
  47: 24, // Knocked Face Flat
  52: 25,
  54: 25, // Getting Up
  55: 25,
  50: 0,
  51: 26,
  64: 26, // Trousers Dropped!
  24: 27, // Victory Salute
  // Sensei Judge
  70: 28,
  71: 29,
  72: 30,
  82: 31,
  83: 31,
};

function resolvePhotoPose(f: FighterState): number {
  if (f.move === 'block_high') return 13;
  if (f.move === 'block_low' || f.move === 'crouch') return 14;
  if (f.move === 'celebrate') return 27;
  if (f.move === 'bow') return 15;
  if (f.move === 'trousers_drop') {
    return f.amigaSprite === 50 ? 0 : 26;
  }
  return AMIGA_TO_PHOTO_IDX[f.amigaSprite] ?? 0;
}

const BALL_COLORS = [
  ['#22c55e', '#f97316'],
  ['#ec4899', '#22c55e'],
  ['#eab308', '#a16207'],
  ['#3b82f6', '#e2e8f0'],
  ['#ef4444', '#fde047'],
  ['#a855f7', '#38bdf8'],
  ['#14b8a6', '#f43f5e'],
];

/**
 * Master Dual-Mode International Karate+ (IK+) Renderer:
 *  - 'hd': 2026 Photorealistic High-Definition Remaster built directly from
 *          Archer Maclean's 1988 Amiga layout & poses:
 *          - 1280x800 35mm Seaside Torii Sunset Dojo (`hd_dojo_bg.png`)
 *          - 2048x1024 photorealistic live-action Kung Fu Masters & Sensei
 *            (`photo_fighters_{white,red,blue}.png`) with true woven cotton
 *            gi lighting, grounded sunset flagstone shadows, living sunset
 *            water sparkles, flickering lantern warmth, and kinetic impacts.
 *  - 'amiga': 100% Authentic 1988 Commodore Amiga Pixel-Art Classic
 *             (`amiga_dojo_bg.png` & `amiga_sprites_{white,red,blue}.png`)
 *             available at any instant via Tab!
 */
export class IKRenderer {
  private hdBg: HTMLImageElement | null = null;
  private photoSprites: Record<'white' | 'red' | 'blue', HTMLImageElement | null> = {
    white: null,
    red: null,
    blue: null,
  };

  private amigaBg: HTMLImageElement | null = null;
  private amigaSprites: Record<'white' | 'red' | 'blue', HTMLImageElement | null> = {
    white: null,
    red: null,
    blue: null,
  };

  private assetsStarted = false;

  public loadAmigaAssets(): void {
    if (typeof Image === 'undefined' || this.assetsStarted) return;
    this.assetsStarted = true;

    const loadImg = (src: string, onDone: (img: HTMLImageElement) => void) => {
      const img = new Image();
      img.onload = () => onDone(img);
      img.src = src;
    };

    // 2026 Photorealistic HD Remaster Assets (priority!)
    loadImg('./assets/hd_dojo_bg.png', (img) => {
      this.hdBg = img;
    });
    loadImg('./assets/photo_fighters_white.png', (img) => {
      this.photoSprites.white = img;
    });
    loadImg('./assets/photo_fighters_red.png', (img) => {
      this.photoSprites.red = img;
    });
    loadImg('./assets/photo_fighters_blue.png', (img) => {
      this.photoSprites.blue = img;
    });

    // Authentic 1988 Amiga Pixel-Art Classic Assets (instant Tab toggle!)
    loadImg('./assets/amiga_dojo_bg.png', (img) => {
      this.amigaBg = img;
    });
    loadImg('./assets/amiga_sprites_white.png', (img) => {
      this.amigaSprites.white = img;
    });
    loadImg('./assets/amiga_sprites_red.png', (img) => {
      this.amigaSprites.red = img;
    });
    loadImg('./assets/amiga_sprites_blue.png', (img) => {
      this.amigaSprites.blue = img;
    });
  }

  public render(ctx: CanvasRenderingContext2D, state: IKGameState): void {
    ctx.save();

    if (state.screenShake > 0.25) {
      const sx = (Math.random() - 0.5) * state.screenShake * 2.8;
      const sy = (Math.random() - 0.5) * state.screenShake * 2.2;
      ctx.translate(sx, sy);
    }

    if (state.graphicsMode === 'amiga') {
      this.renderAmigaClassic(ctx, state);
    } else {
      this.renderHD2026(ctx, state);
    }

    this.renderPopups(ctx, state);
    this.renderSenseiBanner(ctx, state);
    this.renderSecretToast(ctx, state);

    if (state.crtScanlines) {
      this.renderCrtOverlay(ctx);
    }

    ctx.restore();
  }

  private renderHD2026(ctx: CanvasRenderingContext2D, state: IKGameState): void {
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';

    // 1. Full-bleed 1280x800 Photorealistic 35mm Seaside Torii Sunset Dojo!
    if (this.hdBg) {
      ctx.drawImage(this.hdBg, 0, 0, HD_W, HD_H);
    } else {
      ctx.fillStyle = '#1b0916';
      ctx.fillRect(0, 0, HD_W, HD_H);
    }

    const t = state.tick * 0.022;
    const ripple = RIPPLE_PALETTES[state.rippleColorIdx] ?? RIPPLE_PALETTES[0];

    // 2. Subtle Camera-Grade Sunset Lens Bloom centered cleanly on the Torii sun (640, 248)
    const sunCx = HD_W * 0.5;
    const sunCy = 248;
    const pulse = 0.92 + Math.sin(t * 1.4) * 0.08;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const glow = ctx.createRadialGradient(sunCx, sunCy, 8, sunCx, sunCy, 190 * pulse);
    glow.addColorStop(0, 'rgba(255, 248, 200, 0.24)');
    glow.addColorStop(0.4, 'rgba(251, 146, 60, 0.09)');
    glow.addColorStop(1, 'rgba(251, 146, 60, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(sunCx - 210, 40, 420, 420);

    // 3. Delicate Living Harbor Water Sparkles (* key cycles ripple palette!)
    const waterTop = 282;
    const waterBot = 374;
    const rows = 11;
    for (let r = 0; r < rows; r++) {
      const frac = r / rows;
      const wy = waterTop + frac * (waterBot - waterTop);
      const wave = Math.sin(t * 2.4 + r * 0.78);
      const colW = 30 + frac * 94 + wave * 12;
      ctx.fillStyle = r % 2 === 0 ? ripple.shimmer : ripple.accent;
      ctx.globalAlpha = Math.max(0.12, 0.34 - frac * 0.14);
      ctx.beginPath();
      ctx.roundRect(sunCx - colW * 0.5 + wave * 5, wy, colW, 2.2, 2);
      ctx.fill();

      // Tiny sparkling sun glints drifting gently across the bay
      const glintX = ((r * 211 + state.tick * (0.38 + (r % 3) * 0.15)) % (HD_W - 240)) + 120;
      ctx.globalAlpha = 0.14 + Math.abs(wave) * 0.08;
      ctx.fillStyle = '#fffbeb';
      ctx.fillRect(glintX, wy + 1, 16 + (r % 3) * 10, 1.4);
    }

    // 4. Warm Flickering Candlelight inside the 6 Mossy Stone Tōrō Lantern Openings
    const flicker = 0.86 + Math.sin(t * 7.8) * 0.14;
    const lanternXs = [48, 192, 336, 944, 1088, 1232];
    const lanternY = 568;
    ctx.globalAlpha = 1;
    for (let i = 0; i < lanternXs.length; i++) {
      const fLocal = flicker * (0.94 + Math.sin(t * 6.3 + i * 1.7) * 0.06);
      const g = ctx.createRadialGradient(
        lanternXs[i],
        lanternY,
        2,
        lanternXs[i],
        lanternY,
        34 * fLocal
      );
      g.addColorStop(0, 'rgba(255, 240, 170, 0.44)');
      g.addColorStop(0.5, 'rgba(251, 146, 60, 0.14)');
      g.addColorStop(1, 'rgba(251, 146, 60, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(lanternXs[i], lanternY, 34 * fLocal, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    // 5. Animated Harbor Easter Eggs (FISH, BIRD, PERI, PAC!)
    for (const egg of state.harborEggs) {
      this.renderHarborEgg(ctx, egg, false);
    }

    // 6. Photorealistic Sensei Judge standing centered between the Torii pillars!
    this.renderPhotoSensei(ctx, state);

    // 7. Photorealistic Kung Fu Fighters standing solidly on the sunlit stone courtyard!
    const activeFighters: FighterState[] =
      state.phase === 'bonus_balls' || state.phase === 'bonus_bombs'
        ? [state.fighters[state.bonusFighterIdx]]
        : [...state.fighters].sort((a, b) => a.y - b.y || a.id - b.id);

    for (const f of activeFighters) {
      this.renderPhotoKungFuFighter(ctx, state, f);
    }

    // 8. Bonus Round Objects (Balls & Bombs)
    if (state.phase === 'bonus_balls') {
      for (const ball of state.bonusBalls) {
        this.renderBonusBall(ctx, ball);
      }
    } else if (state.phase === 'bonus_bombs') {
      for (const bomb of state.bonusBombs) {
        if (bomb.exploded) {
          this.renderHDExplosionBurst(ctx, bomb);
        } else {
          this.renderBonusBomb(ctx, bomb);
        }
      }
    }

    // 9. Particles (impact shockwaves, sparks, foot dust, water splashes, drifting sakura petals!)
    this.renderParticles(ctx, state);
  }

  private renderPhotoSensei(ctx: CanvasRenderingContext2D, state: IKGameState): void {
    const feetX = HD_W * 0.5;
    const feetY = 478;
    const size = 162;

    let poseIdx = 28;
    let leanX = 0;
    let rot = 0;
    if (state.sensei.pose === 'point_left') {
      poseIdx = 29;
      leanX = -5;
      rot = -0.04;
    } else if (state.sensei.pose === 'point_right') {
      poseIdx = 30;
      leanX = 5;
      rot = 0.04;
    } else if (state.sensei.pose === 'shake') {
      poseIdx = 31;
      leanX = Math.sin(state.tick * 0.7) * 3.5;
      rot = Math.sin(state.tick * 0.7) * 0.03;
    }

    // Grounded contact shadow on shrine threshold
    ctx.save();
    ctx.fillStyle = SHADOW_COLORS[state.shadowColorIdx] ?? SHADOW_COLORS[0];
    ctx.beginPath();
    ctx.ellipse(feetX + leanX, feetY + 2, 34, 8, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    this.drawPhotoCell(ctx, 'white', poseIdx, feetX + leanX, feetY, 1, size, false, 1, rot);
  }

  private renderPhotoKungFuFighter(
    ctx: CanvasRenderingContext2D,
    state: IKGameState,
    f: FighterState
  ): void {
    const spec = MOVES[f.move];
    const activeStrike =
      isAttackMove(f.move) && f.moveTick >= spec.hitStart && f.moveTick <= spec.hitEnd;

    const poseIdx = resolvePhotoPose(f);
    const feetBaseY = 736;
    const airOffset = f.y * 3.85;
    const cheerHop = f.move === 'celebrate' ? Math.abs(Math.sin(state.tick * 0.22)) * 10 : 0;
    const sx = f.x * 4;
    const sy = feetBaseY - airOffset - cheerHop;
    const drawSize = 312;

    // 1. Realistic Multi-Layer Sunset Courtyard Shadow (cycles tint with `S` key!)
    const spread =
      f.move === 'knockdown_back' || f.move === 'knockdown_front'
        ? 1.52
        : f.move === 'splits_kick' || f.move === 'flying_kick' || f.move === 'foot_sweep'
          ? 1.32
          : 1.0;
    this.drawPhotoFighterShadow(ctx, state, sx, f.y, feetBaseY, spread);

    // 2. Subtle Kinetic Motion Trail + Cinema Strike Arc during heavy KO strikes!
    if (activeStrike && (spec.halfPoints === 2 || f.move === 'foot_sweep')) {
      const ghostDx = -f.facing * (f.move === 'flying_kick' ? 28 : 16);
      this.drawPhotoCell(ctx, f.gi, poseIdx, sx + ghostDx, sy, f.facing, drawSize, false, 0.24, 0);
      this.renderStrikeArcGlow(ctx, f, sx, sy);
    }

    // 3. Full Photorealistic Live-Action Kung Fu Master Sprite!
    const flash = f.hitFlash > 0 && f.hitFlash % 2 === 0;
    this.drawPhotoCell(ctx, f.gi, poseIdx, sx, sy, f.facing, drawSize, flash, 1.0, 0);

    // 4. Bonus Round 1 Wooden Deflection Board / Iron Fist (`B` key toggles style!)
    if (state.phase === 'bonus_balls' && f.id === state.bonusFighterIdx) {
      this.renderBonusShield(ctx, state, f);
    }

    // 5. Crisp compact P1 / P2 indicator pill cleanly positioned above the fighter's head!
    if (f.control === 'p1' || f.control === 'p2') {
      const headHeight =
        f.move === 'knockdown_back' || f.move === 'knockdown_front'
          ? 86
          : f.move === 'crouch' || f.move === 'block_low' || f.move === 'foot_sweep'
            ? 172
            : f.move === 'splits_kick'
              ? 200
              : 248;
      const px = sx;
      const py = Math.max(46, sy - headHeight);
      const pillColor = f.control === 'p1' ? '#fef08a' : '#fb7185';
      ctx.save();
      ctx.fillStyle = 'rgba(15, 10, 20, 0.86)';
      ctx.strokeStyle = pillColor;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(px - 18, py - 11, 36, 19, 9);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = pillColor;
      ctx.font = '900 11px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(f.control === 'p1' ? 'P1' : 'P2', px, py - 1);
      ctx.restore();
    }
  }

  private drawPhotoFighterShadow(
    ctx: CanvasRenderingContext2D,
    state: IKGameState,
    canvasX: number,
    airY: number,
    groundY: number,
    spread: number
  ): void {
    const airScale = Math.max(0.45, 1 - airY / 64);
    const shadowColor = SHADOW_COLORS[state.shadowColorIdx] ?? SHADOW_COLORS[0];

    ctx.save();
    // Soft directional sunset shadow cast slightly forward from the Torii sun behind the fighters!
    const rx = 68 * airScale * spread;
    const ry = 15 * airScale;
    const grad = ctx.createRadialGradient(canvasX, groundY + 4, rx * 0.12, canvasX, groundY + 4, rx);
    grad.addColorStop(0, shadowColor);
    grad.addColorStop(0.65, shadowColor);
    grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = grad;
    ctx.save();
    ctx.translate(canvasX, groundY + 4);
    ctx.scale(1, ry / Math.max(1, rx));
    ctx.beginPath();
    ctx.arc(0, 0, rx, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    ctx.restore();
  }

  private drawPhotoCell(
    ctx: CanvasRenderingContext2D,
    gi: 'white' | 'red' | 'blue',
    poseIdx: number,
    canvasX: number,
    canvasFeetY: number,
    facing: 1 | -1,
    drawSize: number,
    flash: boolean,
    alpha: number,
    rotation: number
  ): void {
    const sheet = this.photoSprites[gi];
    if (!sheet) return;

    const pid = Math.max(0, Math.min(31, poseIdx));
    const sx = (pid % PHOTO_COLS) * PHOTO_CELL;
    const sy = Math.floor(pid / PHOTO_COLS) * PHOTO_CELL;

    ctx.save();
    ctx.globalAlpha = alpha;
    if (flash) {
      ctx.filter = 'brightness(1.75) contrast(1.08)';
    }
    ctx.translate(Math.round(canvasX), Math.round(canvasFeetY));
    if (rotation !== 0) ctx.rotate(rotation);
    ctx.scale(facing, 1);
    // Feet baseline sits at y = PHOTO_CELL - 10 inside each 256x256 cell, so offset cleanly to ground!
    const feetPad = (10 / PHOTO_CELL) * drawSize;
    ctx.drawImage(
      sheet,
      sx,
      sy,
      PHOTO_CELL,
      PHOTO_CELL,
      -drawSize * 0.5,
      -drawSize + feetPad,
      drawSize,
      drawSize
    );
    ctx.restore();
  }

  private renderStrikeArcGlow(
    ctx: CanvasRenderingContext2D,
    f: FighterState,
    canvasX: number,
    canvasFeetY: number
  ): void {
    ctx.save();
    ctx.translate(canvasX, canvasFeetY - 122);
    ctx.scale(f.facing, 1);

    const grad = ctx.createLinearGradient(12, 0, 134, -24);
    grad.addColorStop(0, 'rgba(255, 255, 255, 0)');
    grad.addColorStop(0.55, f.gi === 'red' ? 'rgba(251, 113, 133, 0.45)' : 'rgba(253, 224, 71, 0.48)');
    grad.addColorStop(1, 'rgba(255, 255, 255, 0.82)');

    ctx.strokeStyle = grad;
    ctx.lineWidth = 8;
    ctx.lineCap = 'round';
    ctx.beginPath();
    if (f.move === 'foot_sweep') {
      ctx.moveTo(16, 102);
      ctx.quadraticCurveTo(72, 118, 136, 104);
    } else if (f.move === 'splits_kick') {
      ctx.moveTo(-124, 10);
      ctx.quadraticCurveTo(0, 24, 124, 10);
    } else if (f.move === 'roundhouse') {
      ctx.moveTo(22, 8);
      ctx.quadraticCurveTo(86, -44, 136, -68);
    } else {
      ctx.moveTo(24, 6);
      ctx.quadraticCurveTo(82, -16, 138, -8);
    }
    ctx.stroke();
    ctx.restore();
  }

  private renderBonusShield(
    ctx: CanvasRenderingContext2D,
    state: IKGameState,
    f: FighterState
  ): void {
    const isLow = state.bonusShieldDir === 'left_low' || state.bonusShieldDir === 'right_low';
    const sx = (f.x + f.facing * 22) * 4;
    const sy = state.graphicsMode === 'hd' ? (isLow ? 662 : 574) : arenaYToCanvas(isLow ? 158 : 134);
    ctx.save();
    ctx.translate(sx, sy);
    if (state.shieldStyle === 'wood') {
      const wood = ctx.createLinearGradient(-10, -38, 10, 38);
      wood.addColorStop(0, '#f59e0b');
      wood.addColorStop(0.5, '#b45309');
      wood.addColorStop(1, '#78350f');
      ctx.fillStyle = wood;
      ctx.strokeStyle = '#fef08a';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.roundRect(-10, -38, 20, 76, 6);
      ctx.fill();
      ctx.stroke();
    } else {
      ctx.fillStyle = '#fbbf24';
      ctx.strokeStyle = '#78350f';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, 0, 26, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
  }

  private renderAmigaClassic(ctx: CanvasRenderingContext2D, state: IKGameState): void {
    ctx.imageSmoothingEnabled = false;
    ctx.fillStyle = '#000000';
    ctx.fillRect(0, 0, HD_W, HD_H);

    // Full-bleed pixel-sharp 1988 Amiga Dojo Background (cropped y=15..200 so zero black top bar!)
    if (this.amigaBg) {
      ctx.drawImage(this.amigaBg, 0, CROP_AMIGA_Y, 320, CROP_AMIGA_H, 0, 0, HD_W, HD_H);
    }

    // Authentic Amiga animated sun water ripples (* key cycles palette!)
    const ripple = RIPPLE_PALETTES[state.rippleColorIdx] ?? RIPPLE_PALETTES[0];
    ctx.save();
    for (let r = 0; r < 11; r++) {
      const wy = Math.round(arenaYToCanvas(82 + r * 2));
      const w = Math.round((10 + r * 2.2 + Math.sin(state.tick * 0.14 + r) * 4) * 4);
      ctx.fillStyle = r % 2 === 0 ? ripple.shimmer : ripple.accent;
      ctx.fillRect(Math.round(HD_W * 0.5 - w * 0.5), wy, w, 4);
    }
    ctx.restore();

    for (const egg of state.harborEggs) {
      this.renderHarborEgg(ctx, egg, true);
    }

    // Authentic 1988 Amiga Sensei Sprite
    const senseiSpriteId = this.getSenseiSpriteId(state);
    this.drawAmigaSpriteCell(ctx, 'white', senseiSpriteId, 160, 148, 1, 0.78, 1);

    // Authentic 1988 Amiga White, Red & Blue Fighter Sprites!
    const activeFighters: FighterState[] =
      state.phase === 'bonus_balls' || state.phase === 'bonus_bombs'
        ? [state.fighters[state.bonusFighterIdx]]
        : state.fighters;

    for (const f of activeFighters) {
      this.drawAmigaShadow(ctx, state, f.x, f.y, 178, 1.0);
      this.drawAmigaSpriteCell(ctx, f.gi, f.amigaSprite, f.x, 178 - f.y, f.facing, 1.12, 1);
      if (state.phase === 'bonus_balls' && f.id === state.bonusFighterIdx) {
        this.renderBonusShield(ctx, state, f);
      }
    }

    if (state.phase === 'bonus_balls') {
      for (const ball of state.bonusBalls) {
        this.renderBonusBall(ctx, ball);
      }
    } else if (state.phase === 'bonus_bombs') {
      for (const bomb of state.bonusBombs) {
        if (bomb.exploded) {
          const expId = Math.min(81, 73 + Math.floor(bomb.explosionTick / 3));
          this.drawAmigaSpriteCell(ctx, 'red', expId, bomb.x, bomb.y + 8, 1, 1.12, 1);
        } else {
          this.renderBonusBomb(ctx, bomb);
        }
      }
    }

    this.renderParticles(ctx, state);
  }

  private getSenseiSpriteId(state: IKGameState): number {
    if (state.sensei.pose === 'point_left') return 71;
    if (state.sensei.pose === 'point_right') return 72;
    if (state.sensei.pose === 'shake') {
      return Math.floor(state.tick / 6) % 2 === 0 ? 82 : 83;
    }
    return 70;
  }

  private drawAmigaShadow(
    ctx: CanvasRenderingContext2D,
    state: IKGameState,
    arenaX: number,
    airY: number,
    groundArenaY: number,
    spread: number
  ): void {
    const sx = arenaX * 4;
    const gy = arenaYToCanvas(groundArenaY);
    const airScale = Math.max(0.45, 1 - airY / 58);
    const shadowColor = SHADOW_COLORS[state.shadowColorIdx] ?? SHADOW_COLORS[0];

    ctx.save();
    ctx.fillStyle = shadowColor;
    ctx.beginPath();
    ctx.ellipse(sx + 8, gy + 2, 58 * airScale * spread, 12 * airScale, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  private drawAmigaSpriteCell(
    ctx: CanvasRenderingContext2D,
    gi: 'white' | 'red' | 'blue',
    spriteId: number,
    arenaX: number,
    arenaFeetY: number,
    facing: 1 | -1,
    scaleMult: number,
    alpha: number
  ): void {
    const sheet = this.amigaSprites[gi];
    if (!sheet) return;

    const sid = Math.max(0, Math.min(95, spriteId));
    const sx = (sid % AMIGA_COLS) * AMIGA_CELL;
    const sy = Math.floor(sid / AMIGA_COLS) * AMIGA_CELL;

    const drawW = AMIGA_CELL * 4 * scaleMult;
    const drawH = AMIGA_CELL * 4 * (200 / CROP_AMIGA_H) * scaleMult;
    const dx = Math.round(arenaX * 4);
    const dy = Math.round(arenaYToCanvas(arenaFeetY));

    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(dx, dy);
    ctx.scale(facing, 1);
    ctx.drawImage(
      sheet,
      sx,
      sy,
      AMIGA_CELL,
      AMIGA_CELL,
      -drawW * 0.43,
      -drawH + 10 * scaleMult,
      drawW,
      drawH
    );
    ctx.restore();
  }

  private renderHarborEgg(
    ctx: CanvasRenderingContext2D,
    egg: HarborEasterEgg,
    pixelStyle: boolean
  ): void {
    const sx = egg.x * 4;
    const sy = arenaYToCanvas(egg.y);
    ctx.save();
    ctx.translate(sx, sy);

    if (pixelStyle) {
      ctx.fillStyle =
        egg.kind === 'pacman' ? '#facc15' : egg.kind === 'fish' ? '#fb923c' : '#f8fafc';
      ctx.fillRect(-12, -8, 24, 16);
      ctx.restore();
      return;
    }

    if (egg.kind === 'fish') {
      ctx.rotate(Math.atan2(egg.vy, egg.vx));
      const bodyGrad = ctx.createLinearGradient(0, -10, 0, 10);
      bodyGrad.addColorStop(0, egg.golden ? '#fef08a' : '#f8fafc');
      bodyGrad.addColorStop(0.5, egg.golden ? '#f59e0b' : '#94a3b8');
      bodyGrad.addColorStop(1, egg.golden ? '#92400e' : '#334155');
      ctx.fillStyle = bodyGrad;
      ctx.beginPath();
      ctx.ellipse(0, 0, 18, 8.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = egg.golden ? '#d97706' : '#64748b';
      ctx.beginPath();
      ctx.moveTo(-15, 0);
      ctx.lineTo(-27, -8.5);
      ctx.lineTo(-27, 8.5);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.6)';
      ctx.beginPath();
      ctx.ellipse(3, -3, 7, 2.2, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.arc(9, -1.5, 2, 0, Math.PI * 2);
      ctx.fill();
    } else if (egg.kind === 'bird') {
      const flap = Math.sin(egg.tick * 0.32) * 9;
      ctx.strokeStyle = 'rgba(255, 248, 230, 0.88)';
      ctx.lineWidth = 2.8;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-17, flap);
      ctx.quadraticCurveTo(-7, -7, 0, 0);
      ctx.quadraticCurveTo(7, -7, 17, flap);
      ctx.stroke();
    } else if (egg.kind === 'periscope') {
      const rise = Math.min(1, egg.tick / 28) * Math.min(1, (egg.maxTicks - egg.tick) / 28);
      const h = 34 * rise;
      ctx.fillStyle = '#cbd5e1';
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 2.5;
      ctx.fillRect(-5, -h, 10, h);
      ctx.strokeRect(-5, -h, 10, h);
      const lookDir = Math.sin(egg.tick * 0.08) >= 0 ? 1 : -1;
      ctx.fillStyle = '#f43f5e';
      ctx.fillRect(lookDir > 0 ? 2 : -14, -h - 6, 12, 10);
      ctx.strokeRect(lookDir > 0 ? 2 : -14, -h - 6, 12, 10);
      ctx.strokeStyle = '#e0f2fe';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(0, 2, 18, 4, 0, 0, Math.PI * 2);
      ctx.stroke();
    } else if (egg.kind === 'pacman') {
      const mouth = 0.25 + Math.abs(Math.sin(egg.tick * 0.35)) * 0.45;
      ctx.fillStyle = '#facc15';
      ctx.strokeStyle = '#713f12';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.arc(0, 0, 18, mouth, Math.PI * 2 - mouth);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.arc(4, -8, 2.6, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  private renderBonusBall(ctx: CanvasRenderingContext2D, b: BonusBall): void {
    const sx = b.x * 4;
    const sy = arenaYToCanvas(b.y);
    const r = b.radius * 4;
    const [c1, c2] = BALL_COLORS[b.colorIdx % BALL_COLORS.length];

    ctx.save();
    ctx.fillStyle = 'rgba(15, 23, 42, 0.35)';
    ctx.beginPath();
    ctx.ellipse(sx, 738, r * 0.9, 8, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.translate(sx, sy);
    ctx.rotate(b.spin);

    for (let q = 0; q < 4; q++) {
      ctx.fillStyle = q % 2 === 0 ? c1 : c2;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.arc(0, 0, r, (q * Math.PI) / 2, ((q + 1) * Math.PI) / 2);
      ctx.closePath();
      ctx.fill();
    }

    const shine = ctx.createRadialGradient(-r * 0.3, -r * 0.3, 2, 0, 0, r);
    shine.addColorStop(0, 'rgba(255,255,255,0.68)');
    shine.addColorStop(0.5, 'rgba(255,255,255,0.08)');
    shine.addColorStop(1, 'rgba(0,0,0,0.42)');
    ctx.fillStyle = shine;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.restore();
  }

  private renderBonusBomb(ctx: CanvasRenderingContext2D, b: BonusBomb): void {
    const sx = b.x * 4;
    const sy = arenaYToCanvas(b.y);
    const fuseRatio = Math.max(0, b.fuseTicks / Math.max(1, b.maxFuseTicks));
    const pulse = fuseRatio < 0.35 ? 1 + Math.sin(b.fuseTicks * 0.9) * 0.12 : 1;

    ctx.save();
    ctx.fillStyle = 'rgba(15, 23, 42, 0.42)';
    ctx.beginPath();
    ctx.ellipse(sx, 738, 26, 7, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.translate(sx, sy);
    ctx.scale(pulse, pulse);

    const body = ctx.createRadialGradient(-8, -10, 3, 0, 0, 26);
    body.addColorStop(0, fuseRatio < 0.3 ? '#fca5a5' : '#64748b');
    body.addColorStop(0.45, fuseRatio < 0.3 ? '#991b1b' : '#1e293b');
    body.addColorStop(1, '#020617');
    ctx.fillStyle = body;
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 0, 24, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#ca8a04';
    ctx.fillRect(-7, -30, 14, 8);
    ctx.strokeStyle = '#d6d3d1';
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(0, -30);
    ctx.quadraticCurveTo(10, -44, 16 * fuseRatio + 4, -40 - fuseRatio * 8);
    ctx.stroke();

    const tipX = 16 * fuseRatio + 4;
    const tipY = -40 - fuseRatio * 8;
    ctx.fillStyle = '#fef08a';
    ctx.beginPath();
    ctx.arc(tipX, tipY, 7 + Math.random() * 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ef4444';
    ctx.beginPath();
    ctx.arc(tipX, tipY, 3.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  private renderHDExplosionBurst(ctx: CanvasRenderingContext2D, b: BonusBomb): void {
    const sx = b.x * 4;
    const sy = arenaYToCanvas(b.y - 6);
    const p = Math.min(1, b.explosionTick / 26);
    const fade = Math.max(0, 1 - p);

    ctx.save();
    // Dark expanding smoke cloud
    const smokeR = 34 + p * 124;
    const smoke = ctx.createRadialGradient(sx, sy - p * 26, 8, sx, sy - p * 26, smokeR);
    smoke.addColorStop(0, `rgba(45, 24, 18, ${0.72 * fade})`);
    smoke.addColorStop(0.55, `rgba(28, 18, 16, ${0.42 * fade})`);
    smoke.addColorStop(1, 'rgba(20, 12, 12, 0)');
    ctx.fillStyle = smoke;
    ctx.beginPath();
    ctx.arc(sx, sy - p * 26, smokeR, 0, Math.PI * 2);
    ctx.fill();

    // Incandescent fireball core
    ctx.globalCompositeOperation = 'lighter';
    const fireR = 24 + p * 110;
    const fire = ctx.createRadialGradient(sx, sy, 4, sx, sy, fireR);
    fire.addColorStop(0, `rgba(255, 255, 240, ${0.95 * fade})`);
    fire.addColorStop(0.32, `rgba(253, 224, 71, ${0.82 * fade})`);
    fire.addColorStop(0.65, `rgba(234, 88, 12, ${0.55 * fade})`);
    fire.addColorStop(1, 'rgba(220, 38, 38, 0)');
    ctx.fillStyle = fire;
    ctx.beginPath();
    ctx.arc(sx, sy, fireR, 0, Math.PI * 2);
    ctx.fill();

    // Shockwave ring
    ctx.strokeStyle = `rgba(254, 240, 138, ${0.7 * fade})`;
    ctx.lineWidth = Math.max(1, 6 * fade);
    ctx.beginPath();
    ctx.arc(sx, sy, 22 + p * 135, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  private renderParticles(ctx: CanvasRenderingContext2D, state: IKGameState): void {
    ctx.save();
    for (const s of state.sparks) {
      const alpha = Math.max(0, 1 - s.age / s.maxAge);
      ctx.globalAlpha = alpha;
      const sx = s.x * 4;
      const sy = arenaYToCanvas(s.y);

      if (s.kind === 'ring') {
        ctx.strokeStyle = s.color;
        ctx.lineWidth = 4.5 * alpha;
        ctx.beginPath();
        ctx.arc(sx, sy, s.size * 4, 0, Math.PI * 2);
        ctx.stroke();
      } else if (s.kind === 'petal') {
        ctx.fillStyle = s.color;
        ctx.save();
        ctx.translate(sx, sy);
        ctx.rotate(s.age * 0.08);
        ctx.beginPath();
        ctx.ellipse(0, 0, s.size * 2.8, s.size * 1.4, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      } else if (s.kind === 'dust') {
        const rad = s.size * 3.4 * (1 + s.age / s.maxAge);
        const dg = ctx.createRadialGradient(sx, sy, 0, sx, sy, rad);
        dg.addColorStop(0, `rgba(226, 206, 182, ${0.42 * alpha})`);
        dg.addColorStop(0.6, `rgba(196, 172, 148, ${0.18 * alpha})`);
        dg.addColorStop(1, 'rgba(180, 155, 130, 0)');
        ctx.globalAlpha = 1;
        ctx.fillStyle = dg;
        ctx.beginPath();
        ctx.arc(sx, sy, rad, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillStyle = s.color;
        ctx.beginPath();
        ctx.arc(sx, sy, s.size * 2.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  private renderPopups(ctx: CanvasRenderingContext2D, state: IKGameState): void {
    ctx.save();
    for (const p of state.popups) {
      const alpha = Math.max(0, 1 - Math.pow(p.age / p.maxAge, 2));
      ctx.globalAlpha = alpha;
      const sx = p.x * 4;
      const sy = arenaYToCanvas(p.y);

      const bg =
        p.gi === 'white'
          ? 'rgba(248, 250, 252, 0.94)'
          : p.gi === 'red'
            ? 'rgba(220, 38, 38, 0.94)'
            : 'rgba(37, 99, 235, 0.94)';
      const fg = p.gi === 'white' ? '#0f172a' : '#ffffff';
      const border = p.halfPoints === 2 ? '#facc15' : '#0f172a';

      const text = p.points > 0 ? `+${p.points}` : p.label ?? 'BLOCK';
      ctx.font = '900 26px system-ui, -apple-system, sans-serif';
      const tw = ctx.measureText(text).width;
      const bw = tw + 26;
      const bh = 36;

      ctx.fillStyle = bg;
      ctx.strokeStyle = border;
      ctx.lineWidth = p.halfPoints === 2 ? 3.5 : 2.5;
      ctx.beginPath();
      ctx.roundRect(sx - bw * 0.5, sy - bh * 0.5, bw, bh, 10);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = fg;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(text, sx, sy + 1);

      if (p.points > 0 && p.label) {
        ctx.font = '800 13px system-ui, sans-serif';
        ctx.fillStyle = '#fde047';
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 3;
        ctx.strokeText(p.label, sx, sy - 27);
        ctx.fillText(p.label, sx, sy - 27);
      }
    }
    ctx.restore();
  }

  private renderSenseiBanner(ctx: CanvasRenderingContext2D, state: IKGameState): void {
    if (!state.sensei.bannerText || state.phase === 'title') return;

    ctx.save();
    const cy = 224;
    const grad = ctx.createLinearGradient(280, cy - 52, 1000, cy + 52);
    grad.addColorStop(0, 'rgba(15, 10, 20, 0)');
    grad.addColorStop(0.15, 'rgba(24, 10, 20, 0.88)');
    grad.addColorStop(0.5, 'rgba(69, 10, 20, 0.92)');
    grad.addColorStop(0.85, 'rgba(24, 10, 20, 0.88)');
    grad.addColorStop(1, 'rgba(15, 10, 20, 0)');

    ctx.fillStyle = grad;
    ctx.fillRect(240, cy - 46, 800, state.sensei.bannerSubtext ? 94 : 68);

    ctx.fillStyle = '#f59e0b';
    ctx.fillRect(340, cy - 46, 600, 3);
    ctx.fillRect(340, cy + (state.sensei.bannerSubtext ? 45 : 19), 600, 3);

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '900 40px system-ui, -apple-system, sans-serif';
    ctx.fillStyle = '#fef08a';
    ctx.strokeStyle = '#09090b';
    ctx.lineWidth = 6;
    ctx.strokeText(state.sensei.bannerText, HD_W * 0.5, cy - (state.sensei.bannerSubtext ? 12 : 10));
    ctx.fillText(state.sensei.bannerText, HD_W * 0.5, cy - (state.sensei.bannerSubtext ? 12 : 10));

    if (state.sensei.bannerSubtext) {
      ctx.font = '700 19px system-ui, sans-serif';
      ctx.fillStyle = '#fed7aa';
      ctx.fillText(state.sensei.bannerSubtext, HD_W * 0.5, cy + 24);
    }
    ctx.restore();
  }

  private renderSecretToast(ctx: CanvasRenderingContext2D, state: IKGameState): void {
    if (!state.secretToast || state.secretToastTicks <= 0) return;

    const alpha = Math.min(1, state.secretToastTicks / 24);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.font = '800 18px system-ui, sans-serif';
    const tw = ctx.measureText(state.secretToast).width;
    const bw = Math.min(HD_W - 80, tw + 46);
    const bx = (HD_W - bw) * 0.5;
    const by = HD_H - 60;

    ctx.fillStyle = 'rgba(15, 10, 22, 0.9)';
    ctx.strokeStyle = '#f59e0b';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.roundRect(bx, by, bw, 42, 21);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#fef08a';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(state.secretToast, HD_W * 0.5, by + 21);
    ctx.restore();
  }

  private renderCrtOverlay(ctx: CanvasRenderingContext2D): void {
    ctx.save();
    ctx.fillStyle = 'rgba(0, 0, 0, 0.22)';
    for (let y = 0; y < HD_H; y += 4) {
      ctx.fillRect(0, y, HD_W, 1.5);
    }
    const vig = ctx.createRadialGradient(
      HD_W / 2,
      HD_H / 2,
      HD_W * 0.34,
      HD_W / 2,
      HD_H / 2,
      HD_W * 0.64
    );
    vig.addColorStop(0, 'rgba(0,0,0,0)');
    vig.addColorStop(1, 'rgba(0,0,0,0.42)');
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, HD_W, HD_H);
    ctx.restore();
  }
}
