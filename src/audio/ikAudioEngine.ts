import type { AudioEvent, AudioStyle } from '../engine/types';

interface SfxMeta {
  id: number;
  offset: number;
  length: number;
  rate: number;
}

interface MusicInstMeta {
  id: number;
  mode: number; // 0 = looped waveform, 1 = attack + loop
  aOff: number;
  aLen: number;
  lOff: number;
  lLen: number;
}

interface MusicData {
  palClock: number;
  tickHz: number;
  totalTicks: number;
  instruments: MusicInstMeta[];
  channels: number[][]; // 4 channels, flat [tick, period, dur, inst, vol]
}

interface DecodedInstrument {
  mode: number;
  atkBuf: AudioBuffer;
  loopBuf: AudioBuffer;
}

/**
 * Dual-Mode International Karate+ Audio Engine:
 * - Loads ALL 18 real 1988 Amiga 8-bit signed PCM Sound Effects ($342CA..$48220)
 * - Loads ALL 15 real 1988 Amiga Paula instrument waveforms + Dave Lowe's exact
 *   4-channel 22,848-tick (7m 36.96s) Rob Hubbard / Dave Lowe IK+ soundtrack!
 * - Supports instant switching between:
 *    * 2026 HD Stereo Master (silky stereo image, subtle dojo space, smooth dynamics)
 *    * 1988 Amiga Classic Paula (authentic LRRL hard panning + optional A500 4.4kHz LED filter!)
 */
export class IKAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private a500Filter: BiquadFilterNode | null = null;
  private hdAmbience: DelayNode | null = null;
  private hdAmbienceGain: GainNode | null = null;

  private sfxBuffers: Map<number, AudioBuffer> = new Map();
  private musicData: MusicData | null = null;
  private instruments: Map<number, DecodedInstrument> = new Map();

  private loaded = false;
  private loading = false;
  private musicEnabled = true;
  private sfxEnabled = true;
  private audioStyle: AudioStyle = 'hd';
  private filterEnabled = false;
  private masterVolume = 0.78;

  // Precision lookahead sequencer state for Dave Lowe's 4-channel score
  private musicPlaying = false;
  private songTick = 0;
  private nextTickTime = 0;
  private chCursors: [number, number, number, number] = [0, 0, 0, 0];
  private schedulerId: number | null = null;
  private activeMusicSources: Set<AudioBufferSourceNode> = new Set();

  constructor() {
    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', () => {
        if (!this.ctx) return;
        if (document.hidden) {
          this.ctx.suspend().catch(() => {});
        } else if (this.musicEnabled || this.sfxEnabled) {
          this.ctx.resume().catch(() => {});
        }
      });
    }
  }

  public async unlockAndLoad(): Promise<void> {
    if (typeof window === 'undefined') return;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();

      const comp = this.ctx.createDynamicsCompressor();
      comp.threshold.value = -14;
      comp.knee.value = 18;
      comp.ratio.value = 4;
      comp.attack.value = 0.005;
      comp.release.value = 0.14;

      this.a500Filter = this.ctx.createBiquadFilter();
      this.a500Filter.type = 'lowpass';
      this.a500Filter.frequency.value = 18000;
      this.a500Filter.Q.value = 0.7;

      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.masterVolume;

      this.musicGain = this.ctx.createGain();
      this.musicGain.gain.value = this.musicEnabled ? 0.56 : 0;

      this.sfxGain = this.ctx.createGain();
      this.sfxGain.gain.value = this.sfxEnabled ? 0.92 : 0;

      // Subtle 2026 HD dojo room ambience for music
      this.hdAmbience = this.ctx.createDelay(0.25);
      this.hdAmbience.delayTime.value = 0.085;
      this.hdAmbienceGain = this.ctx.createGain();
      this.hdAmbienceGain.gain.value = this.audioStyle === 'hd' ? 0.14 : 0;

      const ambienceLp = this.ctx.createBiquadFilter();
      ambienceLp.type = 'lowpass';
      ambienceLp.frequency.value = 2600;

      this.musicGain.connect(this.a500Filter);
      this.musicGain.connect(this.hdAmbience);
      this.hdAmbience.connect(ambienceLp);
      ambienceLp.connect(this.hdAmbienceGain);
      this.hdAmbienceGain.connect(this.a500Filter);

      this.sfxGain.connect(this.a500Filter);
      this.a500Filter.connect(comp);
      comp.connect(this.masterGain);
      this.masterGain.connect(this.ctx.destination);
    }

    if (this.ctx.state === 'suspended') {
      await this.ctx.resume().catch(() => {});
    }

    if (!this.loaded && !this.loading) {
      this.loading = true;
      await this.loadAmigaAssets().catch(() => {});
      this.loading = false;
      this.loaded = true;
      if (this.musicEnabled && !this.musicPlaying) {
        this.startMusic();
      }
    }
  }

  private createBufferFromInt8(bytes: Uint8Array, offset: number, length: number, sampleRate: number): AudioBuffer {
    const ctx = this.ctx!;
    const safeLen = Math.max(2, Math.min(length, bytes.length - offset));
    const buf = ctx.createBuffer(1, safeLen, sampleRate);
    const ch = buf.getChannelData(0);
    for (let i = 0; i < safeLen; i++) {
      const b = bytes[offset + i];
      const signed = b >= 128 ? b - 256 : b;
      ch[i] = signed / 128;
    }
    return buf;
  }

  private async loadAmigaAssets(): Promise<void> {
    if (!this.ctx) return;
    const [sfxBinRes, sfxMetaRes, musBinRes, musJsonRes] = await Promise.all([
      fetch('./assets/ik_sfx.bin'),
      fetch('./assets/ik_sfx_meta.json'),
      fetch('./assets/ik_music_samples.bin'),
      fetch('./assets/ik_music.json'),
    ]);

    if (sfxBinRes.ok && sfxMetaRes.ok) {
      const sfxBytes = new Uint8Array(await sfxBinRes.arrayBuffer());
      const sfxMeta = (await sfxMetaRes.json()) as SfxMeta[];
      for (const m of sfxMeta) {
        const buf = this.createBufferFromInt8(sfxBytes, m.offset, m.length, m.rate);
        this.sfxBuffers.set(m.id, buf);
      }
    }

    if (musBinRes.ok && musJsonRes.ok) {
      const musBytes = new Uint8Array(await musBinRes.arrayBuffer());
      const musData = (await musJsonRes.json()) as MusicData;
      this.musicData = musData;
      // Base reference rate 16574 Hz (Paula period 214 = C-3); playbackRate scales smoothly from actual Amiga period!
      const BASE_RATE = 16574;
      for (const inst of musData.instruments) {
        const atkBuf = this.createBufferFromInt8(musBytes, inst.aOff, inst.aLen, BASE_RATE);
        const loopBuf = this.createBufferFromInt8(musBytes, inst.lOff, inst.lLen, BASE_RATE);
        this.instruments.set(inst.id, { mode: inst.mode, atkBuf, loopBuf });
      }
    }
  }

  public setMusicEnabled(enabled: boolean): void {
    this.musicEnabled = enabled;
    if (this.musicGain && this.ctx) {
      this.musicGain.gain.setTargetAtTime(enabled ? 0.56 : 0, this.ctx.currentTime, 0.03);
    }
    if (enabled && this.loaded && !this.musicPlaying) {
      this.startMusic();
    } else if (!enabled && this.musicPlaying) {
      this.stopMusic();
    }
  }

  public setSfxEnabled(enabled: boolean): void {
    this.sfxEnabled = enabled;
    if (this.sfxGain && this.ctx) {
      this.sfxGain.gain.setTargetAtTime(enabled ? 0.92 : 0, this.ctx.currentTime, 0.02);
    }
  }

  public setAudioStyle(style: AudioStyle): void {
    this.audioStyle = style;
    this.applyFilterAndAmbience();
  }

  public setFilterEnabled(enabled: boolean): void {
    this.filterEnabled = enabled;
    this.applyFilterAndAmbience();
  }

  public adjustVolume(delta: number): number {
    this.masterVolume = Math.max(0.05, Math.min(1.0, this.masterVolume + delta));
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(this.masterVolume, this.ctx.currentTime, 0.02);
    }
    return this.masterVolume;
  }

  private applyFilterAndAmbience(): void {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    if (this.a500Filter) {
      const targetFreq = this.filterEnabled
        ? 3800 // Authentic Commodore Amiga A500 hardware LED low-pass filter!
        : this.audioStyle === 'amiga'
          ? 7400
          : 18500;
      this.a500Filter.frequency.setTargetAtTime(targetFreq, now, 0.03);
    }
    if (this.hdAmbienceGain) {
      this.hdAmbienceGain.gain.setTargetAtTime(this.audioStyle === 'hd' ? 0.14 : 0, now, 0.04);
    }
  }

  public startMusic(): void {
    if (!this.ctx || !this.musicData || this.musicPlaying || !this.musicEnabled) return;
    this.musicPlaying = true;
    this.songTick = 0;
    this.chCursors = [0, 0, 0, 0];
    this.nextTickTime = this.ctx.currentTime + 0.06;
    this.schedulerId = window.setInterval(() => this.scheduleMusicChunk(), 40);
  }

  public stopMusic(): void {
    this.musicPlaying = false;
    if (this.schedulerId !== null) {
      clearInterval(this.schedulerId);
      this.schedulerId = null;
    }
    for (const src of this.activeMusicSources) {
      try {
        src.stop();
      } catch {
        // already stopped
      }
    }
    this.activeMusicSources.clear();
  }

  private scheduleMusicChunk(): void {
    if (!this.ctx || !this.musicData || !this.musicGain || !this.musicPlaying) return;
    if (this.ctx.state !== 'running') return;

    const tickSec = 1 / this.musicData.tickHz; // 0.02s (50 Hz PAL)
    const lookaheadUntil = this.ctx.currentTime + 0.16;

    while (this.nextTickTime < lookaheadUntil) {
      for (let ch = 0; ch < 4; ch++) {
        const arr = this.musicData.channels[ch];
        let cursor = this.chCursors[ch];
        while (cursor < arr.length && arr[cursor] === this.songTick) {
          const period = arr[cursor + 1];
          const durTicks = arr[cursor + 2];
          const instId = arr[cursor + 3];
          const vol = arr[cursor + 4];
          this.triggerMusicNote(ch, period, durTicks * tickSec, instId, vol, this.nextTickTime);
          cursor += 5;
        }
        this.chCursors[ch] = cursor;
      }

      this.songTick++;
      this.nextTickTime += tickSec;

      if (this.songTick >= this.musicData.totalTicks) {
        this.songTick = 0;
        this.chCursors = [0, 0, 0, 0];
      }
    }
  }

  private triggerMusicNote(
    ch: number,
    period: number,
    durSec: number,
    instId: number,
    volRaw: number,
    when: number
  ): void {
    if (!this.ctx || !this.musicGain || period <= 0) return;
    const inst = this.instruments.get(instId);
    if (!inst) return;

    // Exact Amiga Paula playback frequency = PAL_CLOCK / period (relative to 16574 Hz buffer rate)
    const sampleHz = this.musicData!.palClock / period;
    const rate = Math.max(0.08, Math.min(6.0, sampleHz / 16574));

    const src = this.ctx.createBufferSource();
    src.buffer = inst.atkBuf;
    src.playbackRate.setValueAtTime(rate, when);

    // Looping instruments (mode === 0) loop continuously through note duration!
    if (inst.mode === 0) {
      src.loop = true;
    }

    const gain = this.ctx.createGain();
    const normVol = Math.min(1, Math.max(0.08, volRaw / 64)) * 0.34;
    const safeDur = Math.max(0.03, durSec);
    gain.gain.setValueAtTime(0.0001, when);
    gain.gain.linearRampToValueAtTime(normVol, when + 0.006);
    gain.gain.setValueAtTime(normVol * 0.88, when + safeDur * 0.75);
    gain.gain.exponentialRampToValueAtTime(0.0001, when + safeDur + 0.025);

    const panner = this.ctx.createStereoPanner();
    // Classic Amiga Paula hardware stereo: CH0=L, CH1=R, CH2=R, CH3=L
    // 2026 HD Stereo Master: balanced musical soundstage
    const panMap =
      this.audioStyle === 'amiga'
        ? [-0.82, 0.82, 0.78, -0.78]
        : [-0.36, 0.36, 0.24, -0.24];
    panner.pan.setValueAtTime(panMap[ch], when);

    src.connect(gain);
    gain.connect(panner);
    panner.connect(this.musicGain);

    this.activeMusicSources.add(src);
    src.onended = () => {
      this.activeMusicSources.delete(src);
    };

    src.start(when);
    src.stop(when + safeDur + 0.035);
  }

  public drainEvents(events: AudioEvent[]): void {
    if (events.length === 0) return;
    if (!this.ctx || !this.sfxGain || !this.sfxEnabled || this.ctx.state !== 'running') {
      events.length = 0;
      return;
    }

    for (const ev of events) {
      if (ev.type !== 'sfx') continue;
      const buf = this.sfxBuffers.get(ev.id);
      if (!buf) continue;
      const src = this.ctx.createBufferSource();
      src.buffer = buf;
      src.playbackRate.value = Math.max(0.45, Math.min(2.4, ev.pitchScale ?? 1.0));

      const gain = this.ctx.createGain();
      gain.gain.value = Math.max(0.05, Math.min(1.2, ev.volume ?? 0.9));

      const panner = this.ctx.createStereoPanner();
      panner.pan.value = Math.max(-0.9, Math.min(0.9, ev.pan ?? 0));

      src.connect(gain);
      gain.connect(panner);
      panner.connect(this.sfxGain);
      src.start();
    }
    events.length = 0;
  }
}
