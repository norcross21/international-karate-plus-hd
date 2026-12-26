# International Karate+ (IK+) — 2026 HD Remaster

A faithful, high-definition 2026 web & mobile remaster of Archer Maclean's legendary 1988 Commodore Amiga martial arts classic **International Karate+ (IK+)** — reverse-engineered directly from the original 68000 ByteKiller-crunched Amiga binary (`IK+ (1988-12-20)(System 3)`).

## Highlights

- **2026 HD Kung Fu Remaster + Instant `Tab` 1988 Amiga Classic Toggle**:
  - All **88 original hand-animated Kung Fu / Karate fighter poses** (`$48220`) and the iconic **Seaside Torii Sunset Dojo** (`$2C5CA` + `$00BF0` Copperlist) remastered to 4× super-sampled 2026 HD with sculpted cel-shading, golden sunset rim lighting, kinetic strike trails, impact shockwaves, shimmering harbor ripples, and drifting petals.
  - Press **`Tab`** (or tap **HD / 1988**) at any moment to toggle seamlessly to pixel-accurate **1988 Commodore Amiga Bitplanes** with optional **CRT Scanlines**.
- **Authentic 3-Fighter Simultaneous Martial Arts Combat (50 Hz PAL Engine)**:
  - **1P Tournament** (White Gi vs Red & Blue Masters), **2P Local Versus** (P1 White + P2 Red vs Blue AI), and **3-AI Live Demo Mode**.
  - **All 16 Authentic IK+ Moves** (Flying Side Kick `1000`, Jumping Double Splits `1000` hitting both sides simultaneously, High Roundhouse `800`, Spinning Back Kick `800`, Headbutt `600`, Side Thrust Kick `400`, Foot Sweep `400`, Low Lunge Punch `400`, High Punch `200`, Low Kick `200`, Backflip, Forward Somersault, High/Low Blocks & Crouch Dodge).
  - Exact **24-Tier Belt Progression** extracted verbatim from `$0A9E4` (`WHITE 1` → `YELLOW` → `GREEN` → `PURPLE` → `BROWN` → `BLACK 1–8` → **`8MEGAHERO` at 125,000 pts**), 30-second rounds, Sudden Death tiebreakers, Sensei judge animations, and persistent `localStorage` Hall of Fame.
- **Both Classic Bonus Rounds**:
  - **Bonus Round 1 — Deflecting Bouncing Balls** (`$0B706`) with rising Paula pitch & `B` key shield swap.
  - **Bonus Round 2 — Kick Bombs** (`$0C5AC`) before their burning fuses detonate.
- **Original 1988 Audio Extracted Directly from the Amiga Binary**:
  - **All 18 real 8-bit signed Amiga PCM SFX** (`$342CA–$48220`) with combat pitch randomization & stereo positioning.
  - **Full 7m 37s (22,848-tick) 4-Channel Rob Hubbard / Dave Lowe IK+ Soundtrack** (`$0D284–$18850`) powered by all **15 real 1988 Amiga Paula instrument waveforms**, playable in **2026 HD Stereo Master** or **1988 Amiga Classic Paula** (`M`) with optional Amiga A500 hardware LED filter (`FILT`).
- **28 Authentic Archer Maclean Easter Eggs**:
  - `T` drops trousers when idle, `S` cycles shadow tint, `*` cycles harbor water ripples, `B` swaps bonus shield, `F6–F10` speed presets (`BORING / YAWN / NORMAL / SWIFT / TURBO`), `FISH`, `BIRD`, `PERI`, `PAC`, `FREZ`, `FAST`, `FILT`, `GERM`, `ARCH`, `DATE`, `SLAN`, `JUMP`, and more!
- **Desktop, Gamepad & Mobile Phone Ready**:
  - Supports Keyboard (classic 8-way + Fire AND modern quick-strike keys with 4-tick input buffering), HTML5 Gamepad API (up to 2 controllers), and responsive Mobile Portrait & Landscape continuous thumb-slide D-Pad + 4-button fighting arc.

## Development

```bash
npm install
npm run dev
npm test
npm run build
```
