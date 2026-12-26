import { isAttackMove, MOVES, RIPPLE_PALETTES, SHADOW_COLORS } from '../engine/constants';
import type { BonusBall, BonusBomb, FighterState, HarborEasterEgg, IKGameState } from '../engine/types';
import { HD_H, HD_W } from './hdDojoBackdrop';

const AMIGA_CELL = 76;
const HD_CELL = 228;
const SHEET_COLS = 12;

/**
 * Top 15px (60px in HD) of the 1988 Amiga 320x200 screen was a blank black HUD strip.
 * Cropping srcY=15..200 (HD 60..800) to fill 0..800 makes BOTH 2026 HD and 1988 Amiga
 * Classic fill 100% of the dojo frame with zero black letterbox bars!
 */
const CROP_AMIGA_Y = 15;
const CROP_AMIGA_H = 185;
const CROP_HD_Y = CROP_AMIGA_Y * 4;
const CROP_HD_H = CROP_AMIGA_H * 4;

function arenaYToCanvas(arenaY: number): number {
  return ((arenaY - CROP_AMIGA_Y) / CROP_AMIGA_H) * HD_H;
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
 *  - 'hd': 2026 High-Definition Remaster of the real original 1988 Kung Fu Fighters
 *          (`hd_sprites_{white,red,blue}.png`, 228x228 cel-shaded + sunset rim-lit) &
 *          remastered 1280x800 Seaside Torii Dojo (`hd_dojo_bg.png`) + live atmospheric
 *          lighting, shimmering harbor ripples, flickering pedestal lanterns, kinetic
 *          kung-fu motion trails, impact shockwaves, and drifting sakura petals!
 *  - 'amiga': 100% Authentic 1988 Commodore Amiga Pixel-Art Classic (`amiga_dojo_bg.png`
 *             & `amiga_sprites_{white,red,blue}.png`) with optional CRT scanlines!
 */
export class IKRenderer {
  private hdBg: HTMLImageElement | null = null;
  private hdSprites: Record<'white' | 'red' | 'blue', HTMLImageElement | null> = {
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

    // Load 2026 HD Remastered Kung Fu & Dojo Assets (priority!)
    loadImg('./assets/hd_dojo_bg.png', (img) => {
      this.hdBg = img;
    });
    loadImg('./assets/hd_sprites_white.png', (img) => {
      this.hdSprites.white = img;
    });
    loadImg('./assets/hd_sprites_red.png', (img) => {
      this.hdSprites.red = img;
    });
    loadImg('./assets/hd_sprites_blue.png', (img) => {
      this.hdSprites.blue = img;
    });

    // Load Authentic 1988 Amiga Pixel-Art Classic Assets (instant Tab toggle!)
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

    // 1. Remastered 2026 HD Seaside Torii Dojo Backdrop (cropped seamlessly to fill 1280x800!)
    if (this.hdBg) {
      ctx.drawImage(this.hdBg, 0, CROP_HD_Y, HD_W, CROP_HD_H, 0, 0, HD_W, HD_H);
    } else {
      ctx.fillStyle = '#1b0916';
      ctx.fillRect(0, 0, HD_W, HD_H);
    }

    const t = state.tick * 0.02;
    const ripple = RIPPLE_PALETTES[state.rippleColorIdx] ?? RIPPLE_PALETTES[0];

    // 2. Subtle Living Volumetric Sunset Rays & Sun Pulse centered on the Torii Sun!
    const sunCx = HD_W * 0.5;
    const sunCy = arenaYToCanvas(69.5);
    const pulse = 0.88 + Math.sin(t * 1.6) * 0.12;
    ctx.save();
    const glow = ctx.createRadialGradient(sunCx, sunCy, 12, sunCx, sunCy, 240 * pulse);
    glow.addColorStop(0, 'rgba(255, 250, 200, 0.34)');
    glow.addColorStop(0.42, 'rgba(251, 146, 60, 0.12)');
    glow.addColorStop(1, 'rgba(251, 146, 60, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(sunCx - 260, 0, 520, sunCy + 200);
    ctx.restore();

    // 3. Animated Shimmering Harbor Water Ripples & Sun Reflection Column (* key cycles palette!)
    ctx.save();
    const waterTop = arenaYToCanvas(80);
    const waterBot = arenaYToCanvas(104);
    const rows = 14;
    for (let r = 0; r < rows; r++) {
      const frac = r / rows;
      const wy = waterTop + frac * (waterBot - waterTop);
      const wave = Math.sin(t * 2.5 + r * 0.72);
      const colW = 42 + frac * 116 + wave * 16;
      ctx.fillStyle = r % 2 === 0 ? ripple.shimmer : ripple.accent;
      ctx.globalAlpha = Math.max(0.22, 0.72 - frac * 0.32);
      ctx.beginPath();
      ctx.roundRect(sunCx - colW * 0.5 + wave * 6, wy, colW, 3.2, 2);
      ctx.fill();

      // Gentle horizontal harbor glints across bay
      const glintX = ((r * 197 + state.tick * (0.45 + (r % 3) * 0.18)) % (HD_W - 180)) + 90;
      ctx.globalAlpha = 0.2;
      ctx.fillStyle = '#e0f2fe';
      ctx.fillRect(glintX, wy + 1, 24 + (r % 4) * 14, 1.8);
    }
    ctx.restore();

    // 4. Warm Flickering Candle Halos over the 6 Carved Stone Pedestals
    const flicker = 0.85 + Math.sin(t * 7.2) * 0.15;
    const pedXs = [48, 194, 342, 938, 1086, 1232];
    const pedY = arenaYToCanvas(131);
    ctx.save();
    for (let i = 0; i < pedXs.length; i++) {
      const g = ctx.createRadialGradient(pedXs[i], pedY, 2, pedXs[i], pedY, 30 * flicker);
      g.addColorStop(0, 'rgba(254, 240, 138, 0.42)');
      g.addColorStop(0.55, 'rgba(251, 146, 60, 0.14)');
      g.addColorStop(1, 'rgba(251, 146, 60, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(pedXs[i], pedY, 30 * flicker, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    // 5. Animated Harbor Easter Eggs (FISH, BIRD, PERI, PAC!)
    for (const egg of state.harborEggs) {
      this.renderHarborEgg(ctx, egg, false);
    }

    // 6. Remastered 2026 HD Sensei Judge standing centered before the Torii Gate!
    const senseiSpriteId = this.getSenseiSpriteId(state);
    this.drawFighterShadow(ctx, state, 160, 0, 147, 0.62);
    this.drawSpriteCell(ctx, 'hd', 'white', senseiSpriteId, 160, 148, 1, 0.78, false, 1);

    // 7. Remastered 2026 HD Kung Fu Fighters (all 3 simultaneous or single bonus fighter!)
    const activeFighters: FighterState[] =
      state.phase === 'bonus_balls' || state.phase === 'bonus_bombs'
        ? [state.fighters[state.bonusFighterIdx]]
        : [...state.fighters].sort((a, b) => a.y - b.y || a.id - b.id);

    for (const f of activeFighters) {
      this.renderHDKungFuFighter(ctx, state, f);
    }

    // 8. Bonus Round Objects (Balls & Bombs)
    if (state.phase === 'bonus_balls') {
      for (const ball of state.bonusBalls) {
        this.renderBonusBall(ctx, ball);
      }
    } else if (state.phase === 'bonus_bombs') {
      for (const bomb of state.bonusBombs) {
        if (bomb.exploded) {
          const expId = Math.min(81, 73 + Math.floor(bomb.explosionTick / 3));
          this.drawSpriteCell(ctx, 'hd', 'red', expId, bomb.x, bomb.y + 8, 1, 1.15, false, 1);
          this.renderBonusBombExplosionGlow(ctx, bomb);
        } else {
          this.renderBonusBomb(ctx, bomb);
        }
      }
    }

    // 9. Particles (impact shockwaves, sparks, foot dust, water splashes, drifting sakura petals!)
    this.renderParticles(ctx, state);
  }

  private renderHDKungFuFighter(
    ctx: CanvasRenderingContext2D,
    state: IKGameState,
    f: FighterState
  ): void {
    const spec = MOVES[f.move];
    const activeStrike =
      isAttackMove(f.move) && f.moveTick >= spec.hitStart && f.moveTick <= spec.hitEnd;

    // 1. Slanted Dynamic Ground Shadow (cycles color with `S` key!)
    const spread =
      f.move === 'knockdown_back' || f.move === 'knockdown_front'
        ? 1.5
        : f.move === 'splits_kick' || f.move === 'flying_kick'
          ? 1.32
          : 1.0;
    this.drawFighterShadow(ctx, state, f.x, f.y, 178, spread);

    // 2. Subtle Kinetic Kung-Fu Afterimage Ghost + Speed Crescent during high-impact attacks!
    if (activeStrike && (spec.halfPoints === 2 || f.move === 'foot_sweep')) {
      const ghostDx = -f.facing * (f.move === 'flying_kick' ? 8 : 4.5);
      this.drawSpriteCell(
        ctx,
        'hd',
        f.gi,
        f.amigaSprite,
        f.x + ghostDx,
        178 - f.y,
        f.facing,
        1.14,
        false,
        0.28
      );
      this.renderStrikeArcGlow(ctx, f);
    }

    // 3. Crisp 2026 HD Kung Fu Master Sprite (real remastered Archer Maclean pose!)
    const flash = f.hitFlash > 0 && f.hitFlash % 2 === 0;
    this.drawSpriteCell(
      ctx,
      'hd',
      f.gi,
      f.amigaSprite,
      f.x,
      178 - f.y,
      f.facing,
      1.14,
      flash,
      1.0
    );

    // 4. Bonus Round 1 Wooden Deflection Board / Iron Fist (`B` key toggles style!)
    if (state.phase === 'bonus_balls' && f.id === state.bonusFighterIdx) {
      this.renderBonusShield(ctx, state, f);
    }

    // 5. Crisp compact P1 / P2 indicator pill cleanly centered directly over fighter's head!
    if (f.control === 'p1' || f.control === 'p2') {
      const headDrop =
        f.move === 'knockdown_back' || f.move === 'knockdown_front'
          ? 42
          : f.move === 'crouch' || f.move === 'block_low' || f.move === 'foot_sweep'
            ? 20
            : 0;
      const sx = f.x * 4 - f.facing * 20;
      const sy = arenaYToCanvas(178 - f.y - 68 + headDrop);
      const pillColor = f.control === 'p1' ? '#fef08a' : '#fb7185';
      ctx.save();
      ctx.fillStyle = 'rgba(15, 10, 20, 0.86)';
      ctx.strokeStyle = pillColor;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(sx - 18, sy - 11, 36, 19, 9);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = pillColor;
      ctx.font = '900 11px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(f.control === 'p1' ? 'P1' : 'P2', sx, sy - 1);
      ctx.restore();
    }
  }

  private renderStrikeArcGlow(ctx: CanvasRenderingContext2D, f: FighterState): void {
    const sx = f.x * 4;
    const sy = arenaYToCanvas(178 - f.y - 34);
    const dir = f.facing;
    ctx.save();
    ctx.translate(sx, sy);
    ctx.scale(dir, 1);

    const grad = ctx.createLinearGradient(12, 0, 128, -28);
    grad.addColorStop(0, 'rgba(255, 255, 255, 0)');
    grad.addColorStop(0.55, f.gi === 'red' ? 'rgba(251, 113, 133, 0.55)' : 'rgba(253, 224, 71, 0.58)');
    grad.addColorStop(1, 'rgba(255, 255, 255, 0.88)');

    ctx.strokeStyle = grad;
    ctx.lineWidth = 10;
    ctx.lineCap = 'round';
    ctx.beginPath();
    if (f.move === 'foot_sweep') {
      ctx.moveTo(16, 118);
      ctx.quadraticCurveTo(72, 134, 136, 118);
    } else if (f.move === 'splits_kick') {
      ctx.moveTo(-124, 18);
      ctx.quadraticCurveTo(0, 32, 124, 18);
    } else if (f.move === 'roundhouse') {
      ctx.moveTo(22, 12);
      ctx.quadraticCurveTo(86, -42, 136, -68);
    } else {
      ctx.moveTo(24, 8);
      ctx.quadraticCurveTo(82, -14, 138, -8);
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
    const sx = (f.x + f.facing * 17) * 4;
    const sy = arenaYToCanvas(isLow ? 158 : 134);
    ctx.save();
    ctx.translate(sx, sy);
    if (state.shieldStyle === 'wood') {
      const wood = ctx.createLinearGradient(-10, -34, 10, 34);
      wood.addColorStop(0, '#f59e0b');
      wood.addColorStop(0.5, '#b45309');
      wood.addColorStop(1, '#78350f');
      ctx.fillStyle = wood;
      ctx.strokeStyle = '#fef08a';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.roundRect(-9, -36, 18, 72, 6);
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
    this.drawSpriteCell(ctx, 'amiga', 'white', senseiSpriteId, 160, 148, 1, 0.78, false, 1);

    // Authentic 1988 Amiga White, Red & Blue Fighter Sprites!
    const activeFighters: FighterState[] =
      state.phase === 'bonus_balls' || state.phase === 'bonus_bombs'
        ? [state.fighters[state.bonusFighterIdx]]
        : state.fighters;

    for (const f of activeFighters) {
      this.drawFighterShadow(ctx, state, f.x, f.y, 178, 1.0);
      this.drawSpriteCell(ctx, 'amiga', f.gi, f.amigaSprite, f.x, 178 - f.y, f.facing, 1.12, false, 1);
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
          this.drawSpriteCell(ctx, 'amiga', 'red', expId, bomb.x, bomb.y + 8, 1, 1.12, false, 1);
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

  private drawFighterShadow(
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

  private drawSpriteCell(
    ctx: CanvasRenderingContext2D,
    mode: 'hd' | 'amiga',
    gi: 'white' | 'red' | 'blue',
    spriteId: number,
    arenaX: number,
    arenaFeetY: number,
    facing: 1 | -1,
    scaleMult: number,
    flash: boolean,
    alpha: number
  ): void {
    const sheet = mode === 'hd' ? this.hdSprites[gi] ?? this.amigaSprites[gi] : this.amigaSprites[gi];
    if (!sheet) return;
    const isHdSheet = mode === 'hd' && this.hdSprites[gi] !== null;
    const cell = isHdSheet ? HD_CELL : AMIGA_CELL;

    const sid = Math.max(0, Math.min(95, spriteId));
    const sx = (sid % SHEET_COLS) * cell;
    const sy = Math.floor(sid / SHEET_COLS) * cell;

    // Preserve exact Amiga proportions (76 * 4 = 304px native height in 1280x800, scaled slightly for heroic presence!)
    const drawW = AMIGA_CELL * 4 * scaleMult;
    const drawH = AMIGA_CELL * 4 * (200 / CROP_AMIGA_H) * scaleMult;
    const dx = Math.round(arenaX * 4);
    const dy = Math.round(arenaYToCanvas(arenaFeetY));

    ctx.save();
    ctx.globalAlpha = alpha;
    if (flash) {
      ctx.filter = 'brightness(1.85)';
    }
    ctx.translate(dx, dy);
    ctx.scale(facing, 1);
    ctx.drawImage(sheet, sx, sy, cell, cell, -drawW * 0.43, -drawH + 10 * scaleMult, drawW, drawH);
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
      ctx.fillStyle = egg.golden ? '#facc15' : '#e2e8f0';
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(0, 0, 18, 9, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = egg.golden ? '#f97316' : '#94a3b8';
      ctx.beginPath();
      ctx.moveTo(-16, 0);
      ctx.lineTo(-28, -9);
      ctx.lineTo(-28, 9);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.arc(9, -2, 2.2, 0, Math.PI * 2);
      ctx.fill();
    } else if (egg.kind === 'bird') {
      const flap = Math.sin(egg.tick * 0.32) * 10;
      ctx.strokeStyle = '#fffbeb';
      ctx.lineWidth = 3.5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-18, flap);
      ctx.quadraticCurveTo(-8, -8, 0, 0);
      ctx.quadraticCurveTo(8, -8, 18, flap);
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
    ctx.ellipse(sx, arenaYToCanvas(178), r * 0.9, 8, 0, 0, Math.PI * 2);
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
    shine.addColorStop(0, 'rgba(255,255,255,0.65)');
    shine.addColorStop(0.5, 'rgba(255,255,255,0.08)');
    shine.addColorStop(1, 'rgba(0,0,0,0.38)');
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
    ctx.fillStyle = 'rgba(15, 23, 42, 0.4)';
    ctx.beginPath();
    ctx.ellipse(sx, arenaYToCanvas(178), 24, 7, 0, 0, Math.PI * 2);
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

  private renderBonusBombExplosionGlow(ctx: CanvasRenderingContext2D, b: BonusBomb): void {
    const sx = b.x * 4;
    const sy = arenaYToCanvas(b.y - 6);
    const p = b.explosionTick / 26;
    const rad = 28 + p * 120;
    ctx.save();
    const g = ctx.createRadialGradient(sx, sy, 4, sx, sy, rad);
    g.addColorStop(0, `rgba(255, 255, 255, ${0.75 * (1 - p)})`);
    g.addColorStop(0.4, `rgba(253, 224, 71, ${0.55 * (1 - p)})`);
    g.addColorStop(1, 'rgba(239, 68, 68, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(sx, sy, rad, 0, Math.PI * 2);
    ctx.fill();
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
        ctx.fillStyle = s.color;
        ctx.beginPath();
        ctx.arc(sx, sy, s.size * 3 * (1 + s.age / s.maxAge), 0, Math.PI * 2);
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
