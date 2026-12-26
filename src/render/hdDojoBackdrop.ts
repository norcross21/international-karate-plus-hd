import { RIPPLE_PALETTES } from '../engine/constants';
import type { HarborEasterEgg, IKGameState } from '../engine/types';

export const HD_W = 1280;
export const HD_H = 800;

interface CloudSpec {
  x: number;
  y: number;
  w: number;
  h: number;
  speed: number;
  tint: string;
}

const CLOUDS: CloudSpec[] = [
  { x: 90, y: 120, w: 220, h: 32, speed: 0.09, tint: '#fecdd3' },
  { x: 380, y: 155, w: 185, h: 26, speed: 0.065, tint: '#fde68a' },
  { x: 840, y: 118, w: 230, h: 30, speed: 0.08, tint: '#fda4af' },
  { x: 1110, y: 185, w: 165, h: 22, speed: 0.055, tint: '#fed7aa' },
  { x: 210, y: 212, w: 150, h: 20, speed: 0.05, tint: '#fef3c7' },
  { x: 740, y: 215, w: 175, h: 22, speed: 0.06, tint: '#fed7aa' },
];

/**
 * High-Craft 2026 HD Hand-Painted Ukiyo-e / Studio Ghibli Seaside Dojo Stage.
 * Exact 1:1 horizon & floor proportion alignment with the 1988 Amiga Dojo ($2C5CA)
 * so toggling `Tab` between 2026 HD and 1988 Amiga keeps fighters perfectly grounded!
 */
export class HDDojoBackdrop {
  private staticCanvas: HTMLCanvasElement | null = null;
  private cachedPaletteIdx = -1;
  private cachedBeltTier = '';

  private ensureBaked(rippleIdx: number, beltTier: string): HTMLCanvasElement | null {
    if (typeof document === 'undefined') return null;
    if (
      this.staticCanvas &&
      this.cachedPaletteIdx === rippleIdx &&
      this.cachedBeltTier === beltTier
    ) {
      return this.staticCanvas;
    }

    if (!this.staticCanvas) {
      this.staticCanvas = document.createElement('canvas');
      this.staticCanvas.width = HD_W;
      this.staticCanvas.height = HD_H;
    }
    this.cachedPaletteIdx = rippleIdx;
    this.cachedBeltTier = beltTier;

    const ctx = this.staticCanvas.getContext('2d');
    if (!ctx) return null;

    this.paintStaticStage(ctx, rippleIdx, beltTier);
    return this.staticCanvas;
  }

  private paintStaticStage(
    ctx: CanvasRenderingContext2D,
    rippleIdx: number,
    beltTier: string
  ): void {
    const isTwilight = beltTier === 'black' || beltTier === 'megahero';
    const isAmberDusk = beltTier === 'purple' || beltTier === 'brown';
    const ripple = RIPPLE_PALETTES[rippleIdx] ?? RIPPLE_PALETTES[0];

    // 1. DRAMATIC HAND-PAINTED JAPANESE SUNSET SKY (y = 0..324, exact 1988 horizon y=81*4=324!)
    const sky = ctx.createLinearGradient(0, 0, 0, 326);
    if (isTwilight) {
      sky.addColorStop(0.0, '#140c24');
      sky.addColorStop(0.22, '#3b1037');
      sky.addColorStop(0.48, '#881337');
      sky.addColorStop(0.75, '#e11d48');
      sky.addColorStop(0.92, '#fb923c');
      sky.addColorStop(1.0, '#fef08a');
    } else if (isAmberDusk) {
      sky.addColorStop(0.0, '#2a0a1e');
      sky.addColorStop(0.2, '#6b1236');
      sky.addColorStop(0.5, '#c2410c');
      sky.addColorStop(0.8, '#f59e0b');
      sky.addColorStop(1.0, '#fef9c3');
    } else {
      // Iconic 1988 IK+ Fiery Crimson-to-Rose-Gold Sunset!
      sky.addColorStop(0.0, '#1f0816');
      sky.addColorStop(0.16, '#5c0b22');
      sky.addColorStop(0.38, '#b91c3b');
      sky.addColorStop(0.64, '#ec4868');
      sky.addColorStop(0.84, '#fb923c');
      sky.addColorStop(1.0, '#fef08a');
    }
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, HD_W, 330);

    // Subtle atmospheric radial sunset bloom behind the Torii archway
    const sunCx = HD_W * 0.5;
    const sunCy = 276;
    const sunHalo = ctx.createRadialGradient(sunCx, sunCy, 18, sunCx, sunCy, 340);
    sunHalo.addColorStop(0, 'rgba(255, 251, 204, 0.95)');
    sunHalo.addColorStop(0.18, 'rgba(253, 224, 71, 0.52)');
    sunHalo.addColorStop(0.45, 'rgba(251, 146, 60, 0.22)');
    sunHalo.addColorStop(1, 'rgba(251, 146, 60, 0)');
    ctx.fillStyle = sunHalo;
    ctx.fillRect(0, 0, HD_W, 340);

    // Volumetric golden sunset rays radiating softly outward
    ctx.save();
    ctx.translate(sunCx, sunCy);
    for (let i = 0; i < 12; i++) {
      const a = -Math.PI + (i / 11) * Math.PI;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(Math.cos(a - 0.045) * 650, Math.sin(a - 0.045) * 420);
      ctx.lineTo(Math.cos(a + 0.045) * 650, Math.sin(a + 0.045) * 420);
      ctx.closePath();
      ctx.fillStyle = 'rgba(255, 243, 176, 0.055)';
      ctx.fill();
    }
    ctx.restore();

    // Glowing Setting Sun Disk framed right inside the Torii Gate!
    const sunGrad = ctx.createRadialGradient(sunCx - 8, sunCy - 8, 6, sunCx, sunCy, 44);
    sunGrad.addColorStop(0, '#ffffff');
    sunGrad.addColorStop(0.45, '#fef08a');
    sunGrad.addColorStop(0.88, '#facc15');
    sunGrad.addColorStop(1, 'rgba(250, 204, 21, 0)');
    ctx.fillStyle = sunGrad;
    ctx.beginPath();
    ctx.arc(sunCx, sunCy, 44, 0, Math.PI * 2);
    ctx.fill();

    // 2. LAYERED COASTAL VOLCANIC MOUNTAIN HEADLANDS (left & right sloping to bay)
    // Far misty ridge
    ctx.fillStyle = 'rgba(67, 20, 48, 0.55)';
    ctx.beginPath();
    ctx.moveTo(0, 324);
    ctx.lineTo(0, 232);
    ctx.quadraticCurveTo(160, 250, 370, 314);
    ctx.lineTo(440, 324);
    ctx.closePath();
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(HD_W, 324);
    ctx.lineTo(HD_W, 244);
    ctx.quadraticCurveTo(1070, 252, 890, 314);
    ctx.lineTo(830, 324);
    ctx.closePath();
    ctx.fill();

    // Foreground dark coastal cliffs with warm sunset rim ridges
    const leftHill = ctx.createLinearGradient(0, 210, 0, 340);
    leftHill.addColorStop(0, '#3b1708');
    leftHill.addColorStop(0.55, '#1d0d08');
    leftHill.addColorStop(1, '#0f080a');
    ctx.fillStyle = leftHill;
    ctx.beginPath();
    ctx.moveTo(0, 338);
    ctx.lineTo(0, 216);
    ctx.bezierCurveTo(115, 224, 235, 274, 385, 324);
    ctx.lineTo(0, 338);
    ctx.closePath();
    ctx.fill();

    // Golden sunset rim stroke along left cliff ridge + distant watchtower silhouette!
    ctx.strokeStyle = 'rgba(251, 146, 60, 0.55)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(0, 217);
    ctx.bezierCurveTo(115, 225, 235, 275, 382, 324);
    ctx.stroke();

    // Iconic tiny distant temple/lighthouse tower silhouette on left headland (just like 1988 Amiga!)
    ctx.fillStyle = '#1c0c09';
    ctx.fillRect(278, 254, 9, 34);
    ctx.beginPath();
    ctx.moveTo(273, 256);
    ctx.lineTo(282.5, 246);
    ctx.lineTo(292, 256);
    ctx.closePath();
    ctx.fill();

    // Right headland
    const rightHill = ctx.createLinearGradient(0, 235, 0, 345);
    rightHill.addColorStop(0, '#271412');
    rightHill.addColorStop(1, '#0d090c');
    ctx.fillStyle = rightHill;
    ctx.beginPath();
    ctx.moveTo(HD_W, 344);
    ctx.lineTo(HD_W, 254);
    ctx.bezierCurveTo(1120, 254, 995, 286, 872, 324);
    ctx.lineTo(HD_W, 344);
    ctx.closePath();
    ctx.fill();

    // 3. SERENE HARBOR OCEAN BAY (y = 324..430, exact 1988 Amiga water band!)
    const waterGrad = ctx.createLinearGradient(0, 324, 0, 434);
    waterGrad.addColorStop(0, ripple.water);
    waterGrad.addColorStop(0.5, '#1e3a8a');
    waterGrad.addColorStop(1, '#172554');
    ctx.fillStyle = waterGrad;
    ctx.fillRect(0, 324, HD_W, 114);

    // Subtle sunset color wash reflected across the ocean horizon
    const waterReflect = ctx.createLinearGradient(0, 324, 0, 415);
    waterReflect.addColorStop(0, 'rgba(253, 186, 116, 0.34)');
    waterReflect.addColorStop(0.45, 'rgba(251, 113, 133, 0.14)');
    waterReflect.addColorStop(1, 'rgba(15, 23, 42, 0)');
    ctx.fillStyle = waterReflect;
    ctx.fillRect(0, 324, HD_W, 92);

    // 4. SEASIDE STONE SEAWALL & PERSPECTIVE GRANITE COURTYARD TERRACE (y = 420..800!)
    // Outer stone terrace apron
    const apronGrad = ctx.createLinearGradient(0, 418, 0, 560);
    apronGrad.addColorStop(0, '#64748b');
    apronGrad.addColorStop(0.5, '#475569');
    apronGrad.addColorStop(1, '#334155');
    ctx.fillStyle = apronGrad;
    ctx.beginPath();
    ctx.moveTo(0, 456);
    ctx.lineTo(80, 430);
    ctx.lineTo(310, 422);
    ctx.lineTo(970, 422);
    ctx.lineTo(1200, 434);
    ctx.lineTo(HD_W, 456);
    ctx.lineTo(HD_W, 800);
    ctx.lineTo(0, 800);
    ctx.closePath();
    ctx.fill();

    // Coastal stone retaining walls left & right edges (matching 1988 Amiga whitewashed seawall corners)
    this.paintSeawallCorner(ctx, 0, 428, 66, 46, true);
    this.paintSeawallCorner(ctx, 986, 426, 116, 42, false);

    // Warm golden sunset ambient bounce over the stone terrace
    const floorGrad = ctx.createLinearGradient(0, 424, 0, HD_H);
    floorGrad.addColorStop(0, '#57534e');
    floorGrad.addColorStop(0.28, '#6b6762');
    floorGrad.addColorStop(0.65, '#52525b');
    floorGrad.addColorStop(1, '#3f3f46');
    ctx.fillStyle = floorGrad;
    ctx.fillRect(0, 520, HD_W, 280);

    // Center perspective granite stone flagstone pathway + full terrace tiles!
    this.paintPerspectiveFlagstones(ctx);

    // 5. ICONIC JAPANESE TORII GATE (Exact center x=640, standing at courtyard water edge!)
    this.paintToriiGate(ctx);

    // 6. LEFT WOODEN/STONE GARDEN BENCH & RIGHT MOSSY BOULDER (matching 1988 layout!)
    this.paintGardenBench(ctx, 134, 462);
    this.paintMossyBoulder(ctx, 1046, 488);

    // 7. SIX CARVED STONE TORO LANTERN PEDESTALS WITH TRAILING IVY (3 left, 3 right)
    const pedPositions = [42, 184, 330, 950, 1094, 1236];
    for (const px of pedPositions) {
      this.paintStonePedestal(ctx, px, 566);
    }

    // 8. OVERHANGING RIGHT COASTAL TREE TRUNK & STRUCTURAL BOUGHS
    this.paintCoastalTreeBase(ctx);
  }

  private paintSeawallCorner(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    w: number,
    h: number,
    isLeft: boolean
  ): void {
    ctx.save();
    ctx.fillStyle = '#cbd5e1';
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    if (isLeft) {
      ctx.moveTo(x, y + 14);
      ctx.lineTo(x + w, y);
      ctx.lineTo(x + w, y + h);
      ctx.lineTo(x, y + h + 10);
    } else {
      ctx.moveTo(x, y);
      ctx.lineTo(x + w, y + 10);
      ctx.lineTo(x + w, y + h);
      ctx.lineTo(x, y + h - 8);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Stone block seams
    ctx.strokeStyle = 'rgba(30,41,59,0.45)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(x + w * 0.35, y + 5);
    ctx.lineTo(x + w * 0.35, y + h);
    ctx.moveTo(x + w * 0.7, y + 6);
    ctx.lineTo(x + w * 0.7, y + h);
    ctx.stroke();
    ctx.restore();
  }

  private paintPerspectiveFlagstones(ctx: CanvasRenderingContext2D): void {
    const vpX = HD_W * 0.5;
    const vpY = 308; // Vanishing point right at the sun/horizon!
    const topY = 424;
    const botY = HD_H;

    ctx.save();

    // Alternating subtle weathered stone tone variation across tiles
    const rows = 13;
    const rowYs: number[] = [];
    for (let r = 0; r <= rows; r++) {
      const t = r / rows;
      // Perspective foreshortening curve
      rowYs.push(topY + Math.pow(t, 1.65) * (botY - topY));
    }

    // Fill warm golden sunset sheen down the center promenade
    const centerGlow = ctx.createLinearGradient(vpX, topY, vpX, botY);
    centerGlow.addColorStop(0, 'rgba(253, 224, 71, 0.22)');
    centerGlow.addColorStop(0.45, 'rgba(251, 146, 60, 0.1)');
    centerGlow.addColorStop(1, 'rgba(251, 146, 60, 0.02)');
    ctx.fillStyle = centerGlow;
    ctx.beginPath();
    ctx.moveTo(vpX - 110, topY);
    ctx.lineTo(vpX + 110, topY);
    ctx.lineTo(vpX + 410, botY);
    ctx.lineTo(vpX - 410, botY);
    ctx.closePath();
    ctx.fill();

    // Draw individual stone tiles with slight tonal richness & moss accents
    const cols = 14;
    for (let r = 0; r < rows; r++) {
      const y0 = rowYs[r];
      const y1 = rowYs[r + 1];
      const s0 = (y0 - vpY) / (botY - vpY);
      const s1 = (y1 - vpY) / (botY - vpY);

      for (let c = -cols / 2; c < cols / 2; c++) {
        // Keep upper promenade narrower until y=520 (matching 1988 Amiga center stone walk!)
        if (y1 < 540 && Math.abs(c + 0.5) > 2.6) continue;

        const baseSpan = 168;
        const x00 = vpX + c * baseSpan * s0;
        const x01 = vpX + (c + 1) * baseSpan * s0;
        const x10 = vpX + c * baseSpan * s1;
        const x11 = vpX + (c + 1) * baseSpan * s1;

        // Deterministic stone shade per tile
        const hash = Math.sin(r * 19.7 + c * 43.1) * 43758.5453;
        const frac = hash - Math.floor(hash);
        const shade = 86 + Math.floor(frac * 24) - (r > 9 ? 8 : 0);
        const warmR = Math.round(shade + (Math.abs(c + 0.5) < 2 ? 12 : 4));
        const warmG = Math.round(shade + 3);
        const warmB = Math.round(shade + 2);

        ctx.fillStyle = `rgb(${warmR}, ${warmG}, ${warmB})`;
        ctx.beginPath();
        ctx.moveTo(x00, y0);
        ctx.lineTo(x01, y0);
        ctx.lineTo(x11, y1);
        ctx.lineTo(x10, y1);
        ctx.closePath();
        ctx.fill();

        // Top sunlit bevel highlight on each stone flagstone
        ctx.strokeStyle = 'rgba(255, 245, 225, 0.22)';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(x00 + 2, y0 + 1.5);
        ctx.lineTo(x01 - 2, y0 + 1.5);
        ctx.stroke();

        // Deep carved stone mortar groove
        ctx.strokeStyle = 'rgba(20, 22, 28, 0.72)';
        ctx.lineWidth = r > 7 ? 2.4 : 1.5;
        ctx.stroke();

        // Occasional tiny moss tufts or weathering crack
        if (frac > 0.86 && r >= 4 && r <= 11) {
          ctx.fillStyle = 'rgba(74, 222, 128, 0.36)';
          ctx.beginPath();
          ctx.ellipse((x00 + x01) * 0.5, y0 + 2, 7 * s1, 2.5 * s1, 0, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }

    // Crisp foreground shadow vignette at very bottom edge
    const botVig = ctx.createLinearGradient(0, HD_H - 42, 0, HD_H);
    botVig.addColorStop(0, 'rgba(12, 10, 16, 0)');
    botVig.addColorStop(1, 'rgba(12, 10, 16, 0.45)');
    ctx.fillStyle = botVig;
    ctx.fillRect(0, HD_H - 42, HD_W, 42);

    ctx.restore();
  }

  private paintToriiGate(ctx: CanvasRenderingContext2D): void {
    const cx = HD_W * 0.5;
    ctx.save();

    // Drop shadow behind pillars on stone courtyard
    ctx.fillStyle = 'rgba(15, 10, 18, 0.36)';
    ctx.beginPath();
    ctx.ellipse(cx - 150, 488, 28, 8, 0, 0, Math.PI * 2);
    ctx.ellipse(cx + 150, 488, 28, 8, 0, 0, Math.PI * 2);
    ctx.fill();

    // Pillar gradient (ebony-lacquered dark cedar with crimson sunset rim glow!)
    const drawPillar = (px: number, kanji: string[]) => {
      const g = ctx.createLinearGradient(px - 18, 0, px + 18, 0);
      g.addColorStop(0, '#09070b');
      g.addColorStop(0.28, '#1e1419');
      g.addColorStop(0.7, '#120b0f');
      g.addColorStop(1, '#3b1518'); // sunset rim!
      ctx.fillStyle = g;
      ctx.fillRect(px - 17, 152, 34, 336);

      // Stone pedestal base (kamebara)
      ctx.fillStyle = '#18181b';
      ctx.fillRect(px - 22, 466, 44, 24);
      ctx.strokeStyle = '#d97706';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(px - 22, 466, 44, 24);

      // Embossed golden kanji plaques down each pillar (matching 1988 IK+ Torii!)
      ctx.fillStyle = '#f59e0b';
      ctx.font = 'bold 21px serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      kanji.forEach((ch, idx) => {
        ctx.fillText(ch, px, 272 + idx * 42);
      });
    };

    drawPillar(cx - 152, ['力', '道', '空', '手', '勝']);
    drawPillar(cx + 152, ['武', '心', '極', '真', '魂']);

    // Lower crossbeam (Nuki)
    ctx.fillStyle = '#160d12';
    ctx.fillRect(cx - 226, 206, 452, 24);
    ctx.fillStyle = '#b45309';
    ctx.fillRect(cx - 226, 206, 452, 3);
    // Decorative wedges
    ctx.fillStyle = '#d97706';
    ctx.fillRect(cx - 174, 202, 44, 32);
    ctx.fillRect(cx + 130, 202, 44, 32);
    ctx.fillStyle = '#140b10';
    ctx.fillRect(cx - 168, 206, 32, 24);
    ctx.fillRect(cx + 136, 206, 32, 24);

    // Upper sweeping lintel (Kasagi) with classic upturned Japanese eaves
    const kasagiGrad = ctx.createLinearGradient(0, 128, 0, 178);
    kasagiGrad.addColorStop(0, '#27131a');
    kasagiGrad.addColorStop(0.5, '#12090e');
    kasagiGrad.addColorStop(1, '#090508');
    ctx.fillStyle = kasagiGrad;
    ctx.beginPath();
    ctx.moveTo(cx - 266, 134);
    ctx.quadraticCurveTo(cx, 152, cx + 266, 134);
    ctx.lineTo(cx + 248, 178);
    ctx.quadraticCurveTo(cx, 184, cx - 248, 178);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#f59e0b';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Top ridge ornament
    ctx.fillStyle = '#0f080d';
    ctx.fillRect(cx - 98, 114, 196, 24);
    ctx.strokeStyle = '#d97706';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(cx - 98, 114, 196, 24);

    // Iconic gold "IK+" carvings on the left & right Torii wings!
    ctx.fillStyle = '#fbbf24';
    ctx.font = '900 18px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('IK+', cx - 208, 158);
    ctx.fillText('IK+', cx + 208, 158);

    // Center imperial crest medallion (Gakuzuka)
    ctx.fillStyle = '#1a0a10';
    ctx.strokeStyle = '#f59e0b';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(cx, 166, 24, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#dc2626';
    ctx.beginPath();
    ctx.arc(cx, 166, 13, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fde047';
    ctx.beginPath();
    ctx.arc(cx, 166, 6, 0, Math.PI * 2);
    ctx.fill();

    // Hanging red-gold lantern plaque between Kasagi and Nuki
    ctx.fillStyle = '#991b1b';
    ctx.strokeStyle = '#fbbf24';
    ctx.lineWidth = 2;
    ctx.fillRect(cx - 22, 188, 44, 24);
    ctx.strokeRect(cx - 22, 188, 44, 24);

    ctx.restore();
  }

  private paintGardenBench(ctx: CanvasRenderingContext2D, x: number, y: number): void {
    ctx.save();
    // Cast shadow
    ctx.fillStyle = 'rgba(15, 23, 42, 0.4)';
    ctx.beginPath();
    ctx.ellipse(x + 86, y + 58, 92, 14, -0.1, 0, Math.PI * 2);
    ctx.fill();

    // Red-brown lacquered support legs
    ctx.fillStyle = '#7c2d12';
    ctx.fillRect(x + 20, y + 32, 26, 28);
    ctx.fillRect(x + 126, y + 10, 26, 28);

    // Perspective stone/cedar seat slab
    const slab = ctx.createLinearGradient(x, y, x + 170, y + 40);
    slab.addColorStop(0, '#cbd5e1');
    slab.addColorStop(0.5, '#94a3b8');
    slab.addColorStop(1, '#64748b');
    ctx.fillStyle = slab;
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(x, y + 26);
    ctx.lineTo(x + 132, y - 6);
    ctx.lineTo(x + 176, y + 10);
    ctx.lineTo(x + 42, y + 46);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Inset dark seat groove
    ctx.fillStyle = '#334155';
    ctx.beginPath();
    ctx.moveTo(x + 16, y + 25);
    ctx.lineTo(x + 130, y);
    ctx.lineTo(x + 154, y + 9);
    ctx.lineTo(x + 40, y + 36);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  private paintMossyBoulder(ctx: CanvasRenderingContext2D, x: number, y: number): void {
    ctx.save();
    ctx.fillStyle = 'rgba(15, 23, 42, 0.38)';
    ctx.beginPath();
    ctx.ellipse(x, y + 22, 54, 14, 0, 0, Math.PI * 2);
    ctx.fill();

    const rock = ctx.createRadialGradient(x - 14, y - 10, 6, x, y, 52);
    rock.addColorStop(0, '#94a3b8');
    rock.addColorStop(0.6, '#475569');
    rock.addColorStop(1, '#1e293b');
    ctx.fillStyle = rock;
    ctx.beginPath();
    ctx.ellipse(x, y, 48, 30, -0.08, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Sunlit green moss patches
    ctx.fillStyle = '#4ade80';
    ctx.globalAlpha = 0.55;
    ctx.beginPath();
    ctx.ellipse(x - 18, y - 8, 16, 7, -0.3, 0, Math.PI * 2);
    ctx.ellipse(x + 12, y + 6, 14, 5, 0.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  private paintStonePedestal(ctx: CanvasRenderingContext2D, cx: number, baseY: number): void {
    ctx.save();
    // Floor contact shadow
    ctx.fillStyle = 'rgba(12, 10, 18, 0.45)';
    ctx.beginPath();
    ctx.ellipse(cx, baseY + 42, 54, 14, 0, 0, Math.PI * 2);
    ctx.fill();

    // Carved plinth base
    const baseGrad = ctx.createLinearGradient(cx - 48, baseY + 12, cx + 48, baseY + 40);
    baseGrad.addColorStop(0, '#94a3b8');
    baseGrad.addColorStop(0.5, '#64748b');
    baseGrad.addColorStop(1, '#334155');
    ctx.fillStyle = baseGrad;
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 2.2;
    ctx.fillRect(cx - 46, baseY + 12, 92, 30);
    ctx.strokeRect(cx - 46, baseY + 12, 92, 30);

    // Sculpted round stone orb column
    const orbGrad = ctx.createRadialGradient(cx - 10, baseY - 12, 4, cx, baseY - 6, 28);
    orbGrad.addColorStop(0, '#e2e8f0');
    orbGrad.addColorStop(0.55, '#94a3b8');
    orbGrad.addColorStop(1, '#334155');
    ctx.fillStyle = orbGrad;
    ctx.beginPath();
    ctx.arc(cx, baseY - 6, 25, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Top stone tray capstone
    ctx.fillStyle = '#cbd5e1';
    ctx.fillRect(cx - 48, baseY - 40, 96, 16);
    ctx.strokeRect(cx - 48, baseY - 40, 96, 16);
    ctx.fillStyle = '#94a3b8';
    ctx.fillRect(cx - 42, baseY - 24, 84, 7);

    // Delicate trailing emerald ivy vines draped over edge!
    ctx.strokeStyle = '#22c55e';
    ctx.lineWidth = 3.5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(cx + 18, baseY - 38);
    ctx.quadraticCurveTo(cx + 34, baseY - 16, cx + 28, baseY + 14);
    ctx.stroke();
    ctx.fillStyle = '#4ade80';
    for (let k = 0; k < 4; k++) {
      ctx.beginPath();
      ctx.ellipse(cx + 22 + k * 2, baseY - 28 + k * 12, 5, 3, 0.5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  private paintCoastalTreeBase(ctx: CanvasRenderingContext2D): void {
    ctx.save();
    // Gnarled trunk rooted in the right coastal garden (matching 1988 IK+ overhanging tree!)
    const trunkGrad = ctx.createLinearGradient(1140, 260, 1220, 480);
    trunkGrad.addColorStop(0, '#78350f');
    trunkGrad.addColorStop(0.5, '#451a03');
    trunkGrad.addColorStop(1, '#291005');
    ctx.fillStyle = trunkGrad;
    ctx.strokeStyle = '#1c0a04';
    ctx.lineWidth = 3;

    ctx.beginPath();
    ctx.moveTo(1108, 462);
    ctx.quadraticCurveTo(1162, 434, 1170, 355);
    ctx.quadraticCurveTo(1176, 265, 1134, 196);
    ctx.lineTo(1196, 178);
    ctx.quadraticCurveTo(1230, 274, 1226, 376);
    ctx.quadraticCurveTo(1230, 436, 1278, 462);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Sweeping upper branches reaching left toward Torii
    ctx.strokeStyle = '#451a03';
    ctx.lineWidth = 18;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(1176, 270);
    ctx.quadraticCurveTo(1080, 214, 965, 152);
    ctx.stroke();

    ctx.lineWidth = 12;
    ctx.beginPath();
    ctx.moveTo(1170, 326);
    ctx.quadraticCurveTo(1095, 310, 1052, 286);
    ctx.stroke();

    ctx.restore();
  }

  /**
   * Render full 2026 HD Dojo Stage + Live Animated Sky, Harbor Ripples, Tree Canopy, Lantern Glows & Harbor Easter Eggs!
   */
  public render(ctx: CanvasRenderingContext2D, state: IKGameState, beltTier: string): void {
    const baked = this.ensureBaked(state.rippleColorIdx, beltTier);
    if (baked) {
      ctx.drawImage(baked, 0, 0);
    }

    const t = state.tick * 0.02;
    const ripple = RIPPLE_PALETTES[state.rippleColorIdx] ?? RIPPLE_PALETTES[0];

    // 1. Live Drifting Painted Sunset Clouds
    ctx.save();
    for (const c of CLOUDS) {
      const cx = ((c.x + state.tick * c.speed) % (HD_W + 320)) - 160;
      const g = ctx.createLinearGradient(cx, c.y - c.h, cx, c.y + c.h);
      g.addColorStop(0, 'rgba(255, 255, 255, 0.85)');
      g.addColorStop(0.55, c.tint);
      g.addColorStop(1, 'rgba(190, 24, 93, 0.35)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.ellipse(cx, c.y, c.w * 0.5, c.h * 0.45, 0, 0, Math.PI * 2);
      ctx.ellipse(cx - c.w * 0.28, c.y + 4, c.w * 0.3, c.h * 0.34, 0, 0, Math.PI * 2);
      ctx.ellipse(cx + c.w * 0.26, c.y + 5, c.w * 0.32, c.h * 0.32, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    // 2. Live Animated Shimmering Harbor Water Ripples & Sun Reflection Column (exact $18C7E homage!)
    ctx.save();
    for (let row = 0; row < 16; row++) {
      const wy = 329 + row * 6.2;
      const wavePhase = Math.sin(t * 2.4 + row * 0.65);
      const colW = (32 + row * 5.2) + wavePhase * 12;
      ctx.fillStyle = row % 2 === 0 ? ripple.shimmer : ripple.accent;
      ctx.globalAlpha = Math.max(0.18, 0.68 - row * 0.03);
      ctx.beginPath();
      ctx.roundRect(HD_W * 0.5 - colW * 0.5 + wavePhase * 5, wy, colW, 2.8, 2);
      ctx.fill();

      // Secondary wide horizontal ocean glints
      const glintX = ((row * 173 + state.tick * (0.45 + (row % 3) * 0.15)) % (HD_W - 140)) + 70;
      ctx.globalAlpha = 0.22;
      ctx.fillStyle = '#e0f2fe';
      ctx.fillRect(glintX, wy + 2, 26 + (row % 4) * 14, 1.8);
    }
    ctx.restore();

    // 3. Live Animated Harbor Easter Eggs (FISH, BIRD, PERI, PAC!)
    for (const egg of state.harborEggs) {
      this.renderHarborEgg(ctx, egg);
    }

    // 4. Live Swaying Japanese Maple / Pine Tree Canopy on Right Side
    this.renderSwayingCanopy(ctx, t);

    // 5. Warm Flickering Lantern Candle Halos on Pedestals
    const flicker = 0.85 + Math.sin(t * 7.5) * 0.15;
    const pedPositions = [42, 184, 330, 950, 1094, 1236];
    ctx.save();
    for (let i = 0; i < pedPositions.length; i++) {
      const px = pedPositions[i];
      const py = 516;
      const g = ctx.createRadialGradient(px, py, 2, px, py, 32 * flicker);
      g.addColorStop(0, 'rgba(254, 240, 138, 0.55)');
      g.addColorStop(0.5, 'rgba(251, 146, 60, 0.18)');
      g.addColorStop(1, 'rgba(251, 146, 60, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(px, py, 32 * flicker, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  private renderSwayingCanopy(ctx: CanvasRenderingContext2D, t: number): void {
    const sway = Math.sin(t * 1.45) * 6;
    const clusters = [
      { x: 985, y: 155, rx: 94, ry: 56, c: '#15803d', rim: '#fde047' },
      { x: 1095, y: 122, rx: 118, ry: 68, c: '#16a34a', rim: '#facc15' },
      { x: 1218, y: 158, rx: 104, ry: 72, c: '#166534', rim: '#4ade80' },
      { x: 1055, y: 204, rx: 86, ry: 48, c: '#15803d', rim: '#fb923c' },
      { x: 1190, y: 224, rx: 95, ry: 54, c: '#14532d', rim: '#86efac' },
      { x: 1068, y: 294, rx: 52, ry: 34, c: '#15803d', rim: '#facc15' }, // lower right bough cluster (just like Amiga!)
    ];

    ctx.save();
    for (let i = 0; i < clusters.length; i++) {
      const cl = clusters[i];
      const ox = sway * (0.6 + (i % 3) * 0.25);
      const oy = Math.cos(t * 1.2 + i) * 2.5;
      // Backlit golden sunset rim edge
      ctx.fillStyle = cl.rim;
      ctx.globalAlpha = 0.85;
      ctx.beginPath();
      ctx.ellipse(cl.x - 8 + ox, cl.y - 3 + oy, cl.rx, cl.ry, -0.1, 0, Math.PI * 2);
      ctx.fill();

      // Deep painterly emerald canopy body
      ctx.globalAlpha = 1;
      const g = ctx.createRadialGradient(cl.x - cl.rx * 0.35 + ox, cl.y - 12 + oy, 8, cl.x + ox, cl.y + oy, cl.rx);
      g.addColorStop(0, '#4ade80');
      g.addColorStop(0.55, cl.c);
      g.addColorStop(1, '#052e16');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.ellipse(cl.x + ox, cl.y + oy, cl.rx * 0.94, cl.ry * 0.92, -0.1, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  private renderHarborEgg(ctx: CanvasRenderingContext2D, egg: HarborEasterEgg): void {
    const sx = egg.x * 4;
    const sy = egg.y * 4;
    ctx.save();
    ctx.translate(sx, sy);

    if (egg.kind === 'fish') {
      const ang = Math.atan2(egg.vy, egg.vx);
      ctx.rotate(ang);
      ctx.fillStyle = egg.golden ? '#facc15' : '#e2e8f0';
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(0, 0, 18, 9, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // Tail fin
      ctx.fillStyle = egg.golden ? '#f97316' : '#94a3b8';
      ctx.beginPath();
      ctx.moveTo(-16, 0);
      ctx.lineTo(-28, -9);
      ctx.lineTo(-28, 9);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Eye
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
      // Rotating optic head
      const lookDir = Math.sin(egg.tick * 0.08) >= 0 ? 1 : -1;
      ctx.fillStyle = '#f43f5e';
      ctx.fillRect(lookDir > 0 ? 2 : -14, -h - 6, 12, 10);
      ctx.strokeRect(lookDir > 0 ? 2 : -14, -h - 6, 12, 10);
      // Water foam ring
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
}
