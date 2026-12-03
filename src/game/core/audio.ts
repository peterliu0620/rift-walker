import type { Settings } from './settings';
import type { AmbienceId, MapSurface } from '../data/mapStyles';

type Layer = 'base' | 'combat' | 'elite';
export type Track =
  | 'moss'
  | 'boss'
  | 'tomb'
  | 'tombBoss'
  | 'forge'
  | 'forgeBoss'
  | 'lobby'
  | 'victory'
  | 'defeat'
  | 'shop';
type Style = 'moss' | 'tomb' | 'forge' | 'boss';

const MIDI_A4 = 69;
const A4 = 440;

function midiToFreq(note: number): number {
  return A4 * Math.pow(2, (note - MIDI_A4) / 12);
}

interface ThemeDef {
  bpm: number;
  bars: number;
  style: Style;
  roots: number[];
  chords: number[][];
  scale: number[];
  melody: number[];
}

const MOSS: ThemeDef = {
  bpm: 112,
  bars: 8,
  style: 'moss',
  roots: [45, 45, 41, 41, 48, 48, 43, 43],
  chords: [
    [57, 60, 64, 69],
    [57, 60, 64, 69],
    [53, 57, 60, 65],
    [53, 57, 60, 65],
    [48, 60, 64, 67],
    [48, 60, 64, 67],
    [55, 59, 62, 67],
    [55, 59, 62, 67],
  ],
  scale: [57, 60, 62, 64, 67, 69, 72, 74, 76, 79],
  melody: [69, 72, 74, 76, 74, 72, 69, 67, 69, 72, 76, 79, 76, 74, 72, 69],
};

const BOSS: ThemeDef = {
  bpm: 150,
  bars: 8,
  style: 'boss',
  roots: [38, 38, 34, 34, 36, 36, 38, 38],
  chords: [
    [50, 53, 57, 62],
    [50, 53, 57, 62],
    [46, 50, 53, 58],
    [46, 50, 53, 58],
    [48, 52, 55, 60],
    [48, 52, 55, 60],
    [50, 53, 57, 62],
    [50, 53, 57, 62],
  ],
  scale: [50, 53, 55, 57, 60, 62, 65, 67, 69, 74],
  melody: [62, 65, 69, 65, 62, 60, 57, 60, 62, 65, 69, 74, 72, 69, 65, 62],
};

const TOMB: ThemeDef = {
  bpm: 80,
  bars: 8,
  style: 'tomb',
  roots: [40, 40, 36, 36, 38, 38, 35, 35],
  chords: [
    [52, 55, 59, 62],
    [52, 55, 59, 62],
    [48, 51, 55, 58],
    [48, 51, 55, 58],
    [50, 53, 56, 60],
    [50, 53, 56, 60],
    [47, 50, 53, 58],
    [47, 50, 53, 58],
  ],
  scale: [52, 53, 55, 56, 59, 62, 64, 67, 70, 74],
  melody: [64, 67, 70, 67, 64, 62, 59, 62, 64, 67, 70, 74, 72, 70, 67, 64],
};

const TOMB_BOSS: ThemeDef = {
  bpm: 138,
  bars: 8,
  style: 'boss',
  roots: [36, 36, 33, 33, 35, 35, 36, 36],
  chords: [
    [48, 51, 55, 60],
    [48, 51, 55, 60],
    [45, 48, 51, 57],
    [45, 48, 51, 57],
    [47, 50, 53, 59],
    [47, 50, 53, 59],
    [48, 51, 55, 60],
    [48, 51, 55, 60],
  ],
  scale: [48, 51, 53, 55, 58, 60, 63, 67, 70, 72],
  melody: [60, 63, 67, 70, 67, 63, 60, 58, 60, 63, 67, 72, 70, 67, 63, 60],
};

const FORGE: ThemeDef = {
  bpm: 128,
  bars: 8,
  style: 'forge',
  roots: [43, 43, 41, 41, 38, 38, 40, 40],
  chords: [
    [55, 59, 62, 67],
    [55, 59, 62, 67],
    [53, 57, 60, 65],
    [53, 57, 60, 65],
    [50, 55, 58, 62],
    [50, 55, 58, 62],
    [52, 55, 59, 64],
    [52, 55, 59, 64],
  ],
  scale: [55, 58, 59, 62, 65, 67, 70, 74, 77, 79],
  melody: [67, 70, 74, 70, 67, 65, 62, 65, 67, 70, 74, 77, 76, 74, 70, 67],
};

const FORGE_BOSS: ThemeDef = {
  bpm: 158,
  bars: 8,
  style: 'boss',
  roots: [38, 38, 34, 34, 36, 36, 37, 37],
  chords: [
    [50, 53, 57, 62],
    [50, 53, 57, 62],
    [46, 50, 53, 58],
    [46, 50, 53, 58],
    [48, 52, 55, 60],
    [48, 52, 55, 60],
    [49, 52, 56, 61],
    [49, 52, 56, 61],
  ],
  scale: [50, 52, 53, 56, 58, 60, 62, 65, 68, 74],
  melody: [62, 65, 68, 65, 62, 60, 56, 60, 62, 65, 68, 74, 72, 68, 65, 62],
};

const LOBBY: ThemeDef = {
  bpm: 84,
  bars: 8,
  style: 'moss',
  roots: [50, 50, 48, 48, 45, 45, 43, 43],
  chords: [
    [50, 53, 57, 60],
    [50, 53, 57, 60],
    [48, 52, 55, 60],
    [48, 52, 55, 60],
    [45, 48, 52, 57],
    [45, 48, 52, 57],
    [43, 47, 50, 55],
    [43, 47, 50, 55],
  ],
  scale: [50, 53, 55, 57, 60, 62, 65, 67, 69, 72],
  melody: [62, 65, 69, 72, 69, 65, 62, 60, 62, 65, 69, 72, 74, 72, 69, 65],
};

const VICTORY: ThemeDef = {
  bpm: 110,
  bars: 8,
  style: 'forge',
  roots: [48, 48, 53, 53, 55, 55, 48, 48],
  chords: [
    [48, 52, 55, 60],
    [48, 52, 55, 60],
    [53, 57, 60, 65],
    [53, 57, 60, 65],
    [55, 59, 62, 67],
    [55, 59, 62, 67],
    [48, 52, 55, 60],
    [48, 52, 55, 60],
  ],
  scale: [60, 62, 64, 65, 67, 69, 71, 72, 74, 76],
  melody: [72, 72, 74, 76, 79, 76, 74, 72, 74, 76, 79, 84, 79, 76, 74, 72],
};

const DEFEAT: ThemeDef = {
  bpm: 70,
  bars: 8,
  style: 'tomb',
  roots: [45, 45, 41, 41, 43, 43, 45, 45],
  chords: [
    [57, 60, 64, 69],
    [57, 60, 64, 69],
    [53, 57, 60, 65],
    [53, 57, 60, 65],
    [55, 59, 62, 67],
    [55, 59, 62, 67],
    [57, 60, 64, 69],
    [57, 60, 64, 69],
  ],
  scale: [57, 59, 60, 62, 64, 65, 67, 69, 71, 72],
  melody: [69, 67, 65, 64, 62, 60, 59, 57, 59, 60, 62, 64, 65, 64, 62, 60],
};

const SHOP: ThemeDef = {
  bpm: 100,
  bars: 8,
  style: 'moss',
  roots: [41, 41, 43, 43, 48, 48, 46, 46],
  chords: [
    [53, 57, 60, 65],
    [53, 57, 60, 65],
    [55, 58, 62, 67],
    [55, 58, 62, 67],
    [48, 55, 60, 64],
    [48, 55, 60, 64],
    [46, 53, 58, 62],
    [46, 53, 58, 62],
  ],
  scale: [53, 55, 57, 58, 60, 62, 64, 65, 67, 69],
  melody: [65, 69, 72, 69, 65, 64, 62, 60, 65, 69, 72, 74, 72, 69, 65, 62],
};

const THEMES: Record<Track, ThemeDef> = {
  moss: MOSS,
  boss: BOSS,
  tomb: TOMB,
  tombBoss: TOMB_BOSS,
  forge: FORGE,
  forgeBoss: FORGE_BOSS,
  lobby: LOBBY,
  victory: VICTORY,
  defeat: DEFEAT,
  shop: SHOP,
};

export class AudioSystem {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private ambienceGain: GainNode | null = null;
  private layerGains: Record<Layer, GainNode> | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private timer: number | null = null;
  private step = 0;
  private nextTime = 0;
  private theme: Track | null = null;
  private layer: Layer = 'base';
  private floor = 1;
  private floorPitch = 1;
  private settings: Settings;
  private lastHitAt = 0;
  private lastShieldHitAt = 0;
  private musicDuck = 1;
  private baseMusicVolume = 0.55;
  private ambienceTimer: number | null = null;
  private ambienceId: AmbienceId | null = null;
  private ambienceInterval: [number, number] = [3.4, 7.2];
  private surface: MapSurface = 'moss';
  private paused = false;

  constructor(settings: Settings) {
    this.settings = settings;
    this.baseMusicVolume = settings.music;
  }

  unlock(): void {
    const wasLocked = !this.ctx;
    if (!this.ctx) this.init();
    const ctx = this.ctx;
    if (!ctx) return;
    if (ctx.state === 'suspended') void ctx.resume();
    if (wasLocked) {
      this.nextTime = ctx.currentTime + 0.06;
      if (this.theme && this.timer === null) {
        this.timer = window.setInterval(() => this.tick(), 25);
      }
      if (this.ambienceId && this.ambienceTimer === null) this.queueAmbience(420);
    }
  }

  private init(): void {
    const Ctor = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return;
    const ctx = new Ctor();
    this.ctx = ctx;
    const master = ctx.createGain();
    master.gain.value = 0.9;
    const limiter = ctx.createDynamicsCompressor();
    limiter.threshold.value = -10;
    limiter.knee.value = 8;
    limiter.ratio.value = 8;
    limiter.attack.value = 0.003;
    limiter.release.value = 0.24;
    master.connect(limiter);
    limiter.connect(ctx.destination);

    const music = ctx.createGain();
    music.gain.value = this.settings.music;
    music.connect(master);
    const sfx = ctx.createGain();
    sfx.gain.value = this.settings.sfx;
    sfx.connect(master);
    const ambience = ctx.createGain();
    ambience.gain.value = this.settings.sfx * 0.62;
    ambience.connect(master);

    const layers: Record<Layer, GainNode> = {
      base: ctx.createGain(),
      combat: ctx.createGain(),
      elite: ctx.createGain(),
    };
    layers.base.gain.value = 0.92;
    layers.combat.gain.value = 0;
    layers.elite.gain.value = 0;
    for (const g of Object.values(layers)) g.connect(music);

    this.master = master;
    this.musicGain = music;
    this.sfxGain = sfx;
    this.ambienceGain = ambience;
    this.layerGains = layers;
    this.noiseBuffer = this.makeNoise(ctx);
  }

  private makeNoise(ctx: AudioContext): AudioBuffer {
    const length = Math.floor(ctx.sampleRate * 1.2);
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) data[i] = Math.random() * 2 - 1;
    return buffer;
  }

  setSettings(settings: Settings): void {
    this.settings = settings;
    this.baseMusicVolume = settings.music;
    if (this.ctx && this.musicGain) {
      this.musicGain.gain.setTargetAtTime(
        settings.music * this.musicDuck,
        this.ctx.currentTime,
        0.05,
      );
    }
    if (this.ctx && this.sfxGain) {
      this.sfxGain.gain.setTargetAtTime(settings.sfx, this.ctx.currentTime, 0.05);
    }
    if (this.ctx && this.ambienceGain) {
      this.ambienceGain.gain.setTargetAtTime(settings.sfx * 0.62, this.ctx.currentTime, 0.08);
    }
  }

  setAmbience(id: AmbienceId, interval: [number, number], surface: MapSurface): void {
    this.surface = surface;
    this.ambienceInterval = interval;
    if (this.ambienceId === id) return;
    this.ambienceId = id;
    if (this.ambienceTimer !== null) {
      window.clearTimeout(this.ambienceTimer);
      this.ambienceTimer = null;
    }
    if (this.ctx && this.ambienceGain) {
      this.ambienceGain.gain.setTargetAtTime(this.settings.sfx * 0.62, this.ctx.currentTime, 0.12);
      this.queueAmbience(520);
    }
  }

  private queueAmbience(delayMs: number): void {
    if (this.ambienceTimer !== null) window.clearTimeout(this.ambienceTimer);
    this.ambienceTimer = window.setTimeout(() => this.ambienceTick(), Math.max(120, delayMs));
  }

  private ambienceTick(): void {
    this.ambienceTimer = null;
    if (!this.ctx || !this.ambienceId || !this.ambienceGain) return;
    if (this.paused || document.hidden || this.ctx.state !== 'running') {
      this.queueAmbience(900);
      return;
    }
    this.ambientCue(this.ambienceId);
    const [lo, hi] = this.ambienceInterval;
    this.queueAmbience((lo + Math.random() * Math.max(0.2, hi - lo)) * 1000);
  }

  setFloor(floor: number): void {
    this.floor = Math.max(1, Math.min(5, Math.floor(floor)));
    const semitones = [0, 2, 4, 5, 7][this.floor - 1] ?? 0;
    this.floorPitch = Math.pow(2, semitones / 12);
  }

  setTheme(theme: Track): void {
    if (this.theme === theme) return;
    this.theme = theme;
    this.step = 0;
    if (this.ctx) this.nextTime = this.ctx.currentTime + 0.06;
    if (this.ctx && this.musicGain) {
      const now = this.ctx.currentTime;
      this.musicGain.gain.cancelScheduledValues(now);
      this.musicGain.gain.setValueAtTime(Math.max(0.0001, this.musicGain.gain.value), now);
      this.musicGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.24);
      this.musicGain.gain.setTargetAtTime(
        this.settings.music * this.musicDuck,
        now + 0.3,
        0.18,
      );
    }
    if (this.timer === null) {
      this.timer = window.setInterval(() => this.tick(), 25);
    }
  }

  setLayer(layer: Layer): void {
    if (this.layer === layer) return;
    this.layer = layer;
    if (!this.ctx || !this.layerGains) return;
    const now = this.ctx.currentTime;
    const targets: Record<Layer, number> = {
      base: 0.92,
      combat: layer === 'combat' || layer === 'elite' ? 0.9 : 0,
      elite: layer === 'elite' ? 0.85 : 0,
    };
    this.layerGains.base.gain.setTargetAtTime(targets.base, now, 0.28);
    this.layerGains.combat.gain.setTargetAtTime(targets.combat, now, 0.28);
    this.layerGains.elite.gain.setTargetAtTime(targets.elite, now, 0.28);
  }

  setPaused(paused: boolean): void {
    this.paused = paused;
    if (paused && this.ambienceTimer !== null) {
      window.clearTimeout(this.ambienceTimer);
      this.ambienceTimer = null;
    }
    if (!paused && this.ambienceId && this.ctx && this.ambienceTimer === null) {
      this.queueAmbience(700);
    }
    if (!this.ctx || !this.musicGain) return;
    this.musicDuck = paused ? 0.22 : 1;
    this.musicGain.gain.setTargetAtTime(
      this.settings.music * this.musicDuck,
      this.ctx.currentTime,
      0.12,
    );
  }

  stopMusic(): void {
    if (this.timer !== null) {
      window.clearInterval(this.timer);
      this.timer = null;
    }
    if (this.ambienceTimer !== null) {
      window.clearTimeout(this.ambienceTimer);
      this.ambienceTimer = null;
    }
    this.ambienceId = null;
    this.ambienceGain?.gain.setTargetAtTime(0.0001, this.ctx?.currentTime ?? 0, 0.08);
    this.theme = null;
  }

  private tick(): void {
    const ctx = this.ctx;
    if (!ctx || !this.theme) return;
    if (document.hidden) {
      this.nextTime = ctx.currentTime + 0.1;
      return;
    }
    if (this.nextTime < ctx.currentTime - 0.5) this.nextTime = ctx.currentTime + 0.05;
    const def = THEMES[this.theme];
    const tempo = def.style !== 'boss' ? 1 + (this.floor - 1) * 0.02 : 1;
    const stepDur = 60 / (def.bpm * tempo) / 4;
    while (this.nextTime < ctx.currentTime + 0.16) {
      this.scheduleStep(def, this.step, this.nextTime);
      this.step = (this.step + 1) % (def.bars * 16);
      this.nextTime += stepDur;
    }
  }

  private note(note: number, pitched: boolean): number {
    return midiToFreq(note) * (pitched ? this.floorPitch : 1);
  }

  private isBossTheme(): boolean {
    return this.theme ? THEMES[this.theme].style === 'boss' : false;
  }

  private scheduleStep(def: ThemeDef, step: number, time: number): void {
    const bar = Math.floor(step / 16) % def.bars;
    const s = step % 16;
    const chord = def.chords[bar];
    const root = def.roots[bar];
    const style = def.style;
    const pitched = style !== 'boss';
    const moss = style === 'moss';
    const tomb = style === 'tomb';
    const forge = style === 'forge';
    const boss = style === 'boss';

    // bass
    if (s === 0 || s === 6 || s === 10) {
      const n = s === 0 ? root - 12 : root - 12 + (s === 10 ? 7 : 0);
      this.bass(this.note(n, pitched), time, s === 0 ? 0.16 : 0.1, moss ? 0.5 : tomb ? 0.34 : 0.26);
    }
    if (s === 8 && !moss) {
      this.bass(this.note(root - 5, pitched), time, 0.1, 0.2);
    }
    if (forge && (s === 4 || s === 12)) {
      this.bass(this.note(root - 12, pitched), time, 0.08, 0.2);
    }

    // pad on bar start
    if (s === 0) {
      this.pad(chord.map((n) => this.note(n, pitched)), time, 16 * (60 / def.bpm / 4), moss || tomb ? 0.045 : 0.055);
    }

    const arpPattern = [0, 2, 1, 3, 2, 1, 3, 2];
    if (boss) {
      if (s % 2 === 0) {
        const idx = arpPattern[(s / 2) % arpPattern.length];
        this.pluck(this.note(chord[idx] + 12, pitched), time, 0.075, 0.14, 'combat');
      }
      if (s % 4 === 3) {
        this.pluck(this.note(chord[(s + 1) % 4] + 24, pitched), time, 0.05, 0.1, 'elite');
      }
    } else if (tomb) {
      if (s % 4 === 0) {
        this.pluck(this.note(chord[(s / 4) % chord.length] + 12, pitched), time, 0.22, 0.16, 'base');
      }
      if (s === 7 || s === 15) {
        this.pluck(this.note(chord[(s + 1) % 4] + 19, pitched), time, 0.12, 0.12, 'combat');
      }
    } else if (forge) {
      if (s % 2 === 0) {
        const idx = arpPattern[(s / 2) % arpPattern.length];
        this.pluck(this.note(chord[idx] + 12, pitched), time, 0.06, 0.13, 'combat');
      }
      if (s === 14) this.brass(this.note(chord[1], pitched), time, 0.1);
    } else {
      if (s % 4 === 0) {
        const idx = (s / 4) % chord.length;
        this.pluck(this.note(chord[idx] + 12, pitched), time, 0.15, 0.25, 'base');
      }
      if (s === 6 || s === 14) {
        this.pluck(this.note(chord[(s / 2) % chord.length] + 12, pitched), time, 0.09, 0.2, 'combat');
      }
    }

    // melody
    if (s % 4 === 0) {
      const mIndex = (bar * 4 + s / 4) % def.melody.length;
      this.lead(this.note(def.melody[mIndex], pitched), time, moss || tomb ? 0.09 : 0.075);
    }
    if ((boss || forge) && (s === 7 || s === 15)) {
      this.brass(this.note(chord[s % 4], pitched), time, 0.1);
    }

    // drums
    if (moss) {
      if (s === 0 || s === 8) this.kick(time, 0.14);
      if (s === 4 || s === 12) this.snare(time, 0.055);
      if (s % 4 === 2) this.hat(time, 0.028);
    } else if (tomb) {
      if (s === 0) this.kick(time, 0.15);
      if (s === 8) this.tom(time, 0.06);
      if (s === 4 || s === 12) this.hat(time, 0.018);
    } else if (forge) {
      if (s === 0 || s === 4 || s === 6 || s === 10 || s === 12) this.kick(time, s === 0 ? 0.18 : 0.11);
      if (s === 8) this.snare(time, 0.07);
      if (s % 2 === 1) this.hat(time, 0.02);
      if (s === 7 || s === 15) this.tom(time, 0.06);
    } else {
      if (s === 0 || s === 3 || s === 6 || s === 8 || s === 11 || s === 14) {
        this.kick(time, s === 0 ? 0.2 : 0.13);
      }
      if (s === 4 || s === 12) this.snare(time, 0.09);
      if (s % 2 === 1) this.hat(time, 0.022);
      if (s === 7 || s === 15) this.tom(time, 0.08);
    }
  }

  private layerTarget(layer: Layer): GainNode | null {
    return this.layerGains ? this.layerGains[layer] : null;
  }

  private bass(freq: number, time: number, dur: number, gain: number): void {
    const ctx = this.ctx;
    const out = this.layerTarget('base');
    if (!ctx || !out) return;
    const osc = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    const g = ctx.createGain();
    const filter = ctx.createBiquadFilter();
    osc.type = 'triangle';
    osc2.type = 'sine';
    osc.frequency.setValueAtTime(freq, time);
    osc2.frequency.setValueAtTime(freq * 0.5, time);
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(420, time);
    filter.Q.value = 0.7;
    g.gain.setValueAtTime(0.0001, time);
    g.gain.exponentialRampToValueAtTime(gain, time + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, time + dur + 0.08);
    osc.connect(filter);
    osc2.connect(filter);
    filter.connect(g);
    g.connect(out);
    osc.start(time);
    osc2.start(time);
    osc.stop(time + dur + 0.1);
    osc2.stop(time + dur + 0.1);
  }

  private pluck(freq: number, time: number, dur: number, gain: number, layer: Layer): void {
    const ctx = this.ctx;
    const out = this.layerTarget(layer);
    if (!ctx || !out) return;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    const filter = ctx.createBiquadFilter();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, time);
    const mod = ctx.createOscillator();
    const modGain = ctx.createGain();
    mod.type = 'sine';
    mod.frequency.setValueAtTime(freq * 2.01, time);
    modGain.gain.setValueAtTime(freq * 0.8, time);
    modGain.gain.exponentialRampToValueAtTime(0.1, time + dur);
    mod.connect(modGain);
    modGain.connect(osc.frequency);
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(Math.min(5000, freq * 3), time);
    filter.Q.value = 1.2;
    g.gain.setValueAtTime(0.0001, time);
    g.gain.exponentialRampToValueAtTime(gain, time + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0001, time + dur);
    osc.connect(filter);
    filter.connect(g);
    g.connect(out);
    osc.start(time);
    mod.start(time);
    osc.stop(time + dur + 0.03);
    mod.stop(time + dur + 0.03);
  }

  private pad(freqs: number[], time: number, dur: number, gain: number): void {
    const ctx = this.ctx;
    const out = this.layerTarget('base');
    if (!ctx || !out) return;
    const g = ctx.createGain();
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(700, time);
    filter.frequency.linearRampToValueAtTime(1100, time + dur);
    g.gain.setValueAtTime(0.0001, time);
    g.gain.linearRampToValueAtTime(gain, time + 0.4);
    g.gain.linearRampToValueAtTime(0.0001, time + dur);
    for (const f of freqs) {
      for (let detune = -6; detune <= 6; detune += 12) {
        const o = ctx.createOscillator();
        o.type = 'triangle';
        o.frequency.setValueAtTime(f, time);
        o.detune.value = detune;
        o.connect(filter);
        o.start(time);
        o.stop(time + dur + 0.1);
      }
    }
    filter.connect(g);
    g.connect(out);
  }

  private lead(freq: number, time: number, gain: number): void {
    const ctx = this.ctx;
    const boss = this.isBossTheme();
    const forge = this.theme ? THEMES[this.theme].style === 'forge' : false;
    const out = this.layerTarget(boss ? 'elite' : 'base');
    if (!ctx || !out) return;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    const filter = ctx.createBiquadFilter();
    osc.type = boss || forge ? 'sawtooth' : 'triangle';
    osc.frequency.setValueAtTime(freq, time);
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(boss ? 1600 : forge ? 1900 : 2200, time);
    filter.Q.value = 0.8;
    const dur = boss ? 0.32 : forge ? 0.38 : 0.5;
    g.gain.setValueAtTime(0.0001, time);
    g.gain.exponentialRampToValueAtTime(gain, time + 0.03);
    g.gain.exponentialRampToValueAtTime(0.0001, time + dur);
    osc.connect(filter);
    filter.connect(g);
    g.connect(out);
    osc.start(time);
    osc.stop(time + dur + 0.05);
  }

  private brass(freq: number, time: number, gain: number): void {
    const ctx = this.ctx;
    const out = this.layerTarget('combat');
    if (!ctx || !out) return;
    const g = ctx.createGain();
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(1200, time);
    filter.Q.value = 1.5;
    for (let d = -8; d <= 8; d += 16) {
      const o = ctx.createOscillator();
      o.type = 'sawtooth';
      o.frequency.setValueAtTime(freq, time);
      o.detune.value = d;
      o.connect(filter);
      o.start(time);
      o.stop(time + 0.22);
    }
    g.gain.setValueAtTime(0.0001, time);
    g.gain.exponentialRampToValueAtTime(gain, time + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, time + 0.2);
    filter.connect(g);
    g.connect(out);
  }

  private kick(time: number, gain: number): void {
    const ctx = this.ctx;
    const out = this.layerTarget('combat');
    if (!ctx || !out) return;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = 'sine';
    o.frequency.setValueAtTime(this.isBossTheme() ? 150 : 130, time);
    o.frequency.exponentialRampToValueAtTime(42, time + 0.1);
    g.gain.setValueAtTime(0.0001, time);
    g.gain.exponentialRampToValueAtTime(gain, time + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0001, time + 0.22);
    o.connect(g);
    g.connect(out);
    o.start(time);
    o.stop(time + 0.25);
  }

  private snare(time: number, gain: number): void {
    const ctx = this.ctx;
    const out = this.layerTarget('combat');
    if (!ctx || !out || !this.noiseBuffer) return;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1800, time);
    filter.Q.value = 0.8;
    const g = ctx.createGain();
    g.gain.setValueAtTime(gain, time);
    g.gain.exponentialRampToValueAtTime(0.0001, time + 0.14);
    src.connect(filter);
    filter.connect(g);
    g.connect(out);
    src.start(time, Math.random() * 0.3, 0.16);
  }

  private hat(time: number, gain: number): void {
    const ctx = this.ctx;
    const out = this.layerTarget('combat');
    if (!ctx || !out || !this.noiseBuffer) return;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.setValueAtTime(6500, time);
    const g = ctx.createGain();
    g.gain.setValueAtTime(gain, time);
    g.gain.exponentialRampToValueAtTime(0.0001, time + 0.045);
    src.connect(filter);
    filter.connect(g);
    g.connect(out);
    src.start(time, Math.random() * 0.4, 0.05);
  }

  private tom(time: number, gain: number): void {
    const ctx = this.ctx;
    const out = this.layerTarget('elite');
    if (!ctx || !out) return;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = 'sine';
    o.frequency.setValueAtTime(240, time);
    o.frequency.exponentialRampToValueAtTime(110, time + 0.16);
    g.gain.setValueAtTime(gain, time);
    g.gain.exponentialRampToValueAtTime(0.0001, time + 0.2);
    o.connect(g);
    g.connect(out);
    o.start(time);
    o.stop(time + 0.22);
  }

  private tone(
    freq: number,
    dur: number,
    type: OscillatorType,
    gain: number,
    slideTo?: number,
    filterFreq?: number,
  ): void {
    const ctx = this.ctx;
    if (!ctx || !this.sfxGain) return;
    const now = ctx.currentTime;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, now);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), now + dur);
    if (filterFreq) {
      const f = ctx.createBiquadFilter();
      f.type = 'lowpass';
      f.frequency.setValueAtTime(filterFreq, now);
      o.connect(f);
      f.connect(g);
    } else {
      o.connect(g);
    }
    g.gain.setValueAtTime(0.0001, now);
    g.gain.exponentialRampToValueAtTime(gain, now + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    g.connect(this.sfxGain);
    o.start(now);
    o.stop(now + dur + 0.03);
  }

  private noise(
    dur: number,
    gain: number,
    type: BiquadFilterType,
    freq: number,
    q = 1,
    slideTo?: number,
  ): void {
    const ctx = this.ctx;
    if (!ctx || !this.sfxGain || !this.noiseBuffer) return;
    const now = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const f = ctx.createBiquadFilter();
    f.type = type;
    f.frequency.setValueAtTime(freq, now);
    f.Q.value = q;
    if (slideTo) f.frequency.exponentialRampToValueAtTime(Math.max(40, slideTo), now + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(gain, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    src.connect(f);
    f.connect(g);
    g.connect(this.sfxGain);
    src.start(now, Math.random() * 0.4, dur + 0.02);
  }

  private ambTone(
    freq: number,
    dur: number,
    type: OscillatorType,
    gain: number,
    opts: { slideTo?: number; filter?: number; delay?: number } = {},
  ): void {
    const ctx = this.ctx;
    const out = this.ambienceGain;
    if (!ctx || !out) return;
    const start = ctx.currentTime + (opts.delay ?? 0);
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, start);
    if (opts.slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(20, opts.slideTo), start + dur);
    let tail: AudioNode = o;
    if (opts.filter) {
      const f = ctx.createBiquadFilter();
      f.type = 'lowpass';
      f.frequency.setValueAtTime(opts.filter, start);
      o.connect(f);
      tail = f;
    }
    g.gain.setValueAtTime(0.0001, start);
    g.gain.exponentialRampToValueAtTime(gain, start + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, start + dur);
    tail.connect(g);
    g.connect(out);
    o.start(start);
    o.stop(start + dur + 0.04);
  }

  private ambNoise(
    dur: number,
    gain: number,
    type: BiquadFilterType,
    freq: number,
    q = 1,
    slideTo?: number,
    delay = 0,
  ): void {
    const ctx = this.ctx;
    const out = this.ambienceGain;
    if (!ctx || !out || !this.noiseBuffer) return;
    const start = ctx.currentTime + delay;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    src.loop = dur > 1;
    const f = ctx.createBiquadFilter();
    f.type = type;
    f.frequency.setValueAtTime(freq, start);
    f.Q.value = q;
    if (slideTo) f.frequency.exponentialRampToValueAtTime(Math.max(40, slideTo), start + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, start);
    g.gain.exponentialRampToValueAtTime(gain, start + Math.min(0.12, dur * 0.2));
    g.gain.exponentialRampToValueAtTime(0.0001, start + dur);
    src.connect(f);
    f.connect(g);
    g.connect(out);
    src.start(start, Math.random() * 0.4, dur + 0.02);
  }

  private ambientCue(id: AmbienceId): void {
    switch (id) {
      case 'fireflies':
        this.ambTone(1650, 0.1, 'sine', 0.03, { slideTo: 2350, delay: 0.02 });
        this.ambTone(2100, 0.08, 'sine', 0.02, { slideTo: 1720, delay: 0.34 });
        this.ambNoise(0.5, 0.012, 'highpass', 3800, 0.8, undefined, 0.18);
        break;
      case 'spores':
        this.ambNoise(1.6, 0.03, 'lowpass', 780, 0.6, 380);
        this.ambTone(220, 0.35, 'sine', 0.028, { slideTo: 130, filter: 900, delay: 0.16 });
        this.ambTone(170, 0.3, 'sine', 0.022, { slideTo: 110, filter: 700, delay: 0.62 });
        break;
      case 'ritual':
        this.ambTone(160, 0.3, 'sine', 0.055, { slideTo: 86, delay: 0.02 });
        this.ambNoise(0.12, 0.03, 'bandpass', 780, 1.8, 320, 0.28);
        this.ambTone(110, 1.5, 'triangle', 0.018, { filter: 420, delay: 0.42 });
        break;
      case 'canopy':
        this.ambNoise(1.3, 0.034, 'bandpass', 1100, 0.5, 620);
        this.ambTone(2250, 0.09, 'sine', 0.025, { slideTo: 2900, delay: 0.3 });
        this.ambTone(2550, 0.07, 'sine', 0.018, { slideTo: 2100, delay: 0.62 });
        break;
      case 'jadechoir':
        this.ambTone(523, 1.9, 'sine', 0.02, { delay: 0.0 });
        this.ambTone(659, 2.0, 'sine', 0.017, { delay: 0.08 });
        this.ambTone(784, 1.8, 'triangle', 0.013, { delay: 0.18 });
        this.ambNoise(1.4, 0.01, 'highpass', 5200, 0.7, undefined, 0.24);
        break;
      case 'ashentrance':
        this.ambNoise(1.7, 0.032, 'lowpass', 620, 0.6, 300);
        this.ambTone(72, 1.6, 'sine', 0.022);
        this.ambNoise(0.08, 0.025, 'highpass', 2400, 0.8, 3200, 0.55);
        break;
      case 'cryptdrip':
        this.ambTone(1250, 0.13, 'sine', 0.04, { slideTo: 620, delay: 0.04 });
        this.ambTone(990, 0.1, 'sine', 0.026, { slideTo: 540, delay: 0.58 });
        this.ambNoise(1.7, 0.016, 'lowpass', 320, 0.7, 180);
        break;
      case 'stelehum':
        this.ambTone(82, 2.1, 'sine', 0.03);
        this.ambTone(123, 1.8, 'triangle', 0.014, { delay: 0.05 });
        this.ambNoise(0.9, 0.024, 'bandpass', 360, 2.2, 190, 0.24);
        break;
      case 'ghostmarket':
        this.ambTone(1480, 0.6, 'sine', 0.021, { slideTo: 1320, delay: 0.03 });
        this.ambNoise(0.55, 0.02, 'bandpass', 1200, 2.4, 820, 0.3);
        this.ambTone(2650, 0.08, 'square', 0.012, { slideTo: 2200, delay: 0.66 });
        break;
      case 'royaldrone':
        this.ambTone(55, 2.3, 'sawtooth', 0.018, { filter: 260 });
        this.ambTone(82, 2.0, 'triangle', 0.014, { filter: 320, delay: 0.06 });
        this.ambTone(1046, 0.8, 'sine', 0.018, { slideTo: 988, delay: 0.7 });
        break;
      case 'embercrackle':
        this.ambNoise(0.055, 0.038, 'highpass', 1500, 0.8, 3200, 0.02);
        this.ambNoise(0.045, 0.03, 'highpass', 2200, 0.9, 3800, 0.22);
        this.ambNoise(0.06, 0.026, 'highpass', 1200, 0.7, 2600, 0.48);
        this.ambNoise(1.5, 0.022, 'lowpass', 240, 0.6, 120);
        break;
      case 'ashgust':
        this.ambNoise(1.7, 0.04, 'bandpass', 900, 0.45, 360);
        this.ambTone(760, 1.2, 'sine', 0.011, { slideTo: 420, filter: 1400, delay: 0.4 });
        break;
      case 'forgeclang':
        this.ambTone(1480, 0.32, 'triangle', 0.03, { slideTo: 1320, filter: 5200, delay: 0.02 });
        this.ambTone(2180, 0.22, 'square', 0.012, { slideTo: 1900, filter: 6000, delay: 0.03 });
        this.ambNoise(0.1, 0.045, 'lowpass', 640, 0.7, 160, 0.4);
        this.ambTone(118, 0.16, 'sine', 0.04, { slideTo: 60, delay: 0.4 });
        break;
      case 'blackmarket':
        this.ambTone(2300, 0.07, 'square', 0.014, { slideTo: 2000, delay: 0.05 });
        this.ambTone(2800, 0.06, 'square', 0.011, { slideTo: 2500, delay: 0.15 });
        this.ambNoise(0.6, 0.022, 'bandpass', 980, 2.1, 700, 0.3);
        this.ambTone(150, 1.2, 'triangle', 0.014, { filter: 500, delay: 0.6 });
        break;
      case 'corepulse':
        this.ambTone(74, 0.26, 'sine', 0.065, { slideTo: 38, delay: 0.02 });
        this.ambTone(70, 0.24, 'sine', 0.05, { slideTo: 36, delay: 0.42 });
        this.ambTone(46, 1.6, 'triangle', 0.022, { filter: 260, delay: 0.1 });
        this.ambNoise(0.7, 0.016, 'highpass', 4200, 0.6, undefined, 0.2);
        break;
    }
  }

  footstep(): void {
    if (!this.ctx) return;
    const p = 0.92 + Math.random() * 0.16;
    switch (this.surface) {
      case 'moss':
        this.noise(0.055, 0.022, 'lowpass', 520 * p, 0.7, 200);
        break;
      case 'water':
        this.noise(0.1, 0.03, 'bandpass', 880 * p, 0.6, 360);
        this.tone(260 * p, 0.06, 'sine', 0.012, 140);
        break;
      case 'wood':
        this.tone(155 * p, 0.055, 'triangle', 0.028, 90, 700);
        this.noise(0.045, 0.014, 'lowpass', 720 * p, 0.8, 300);
        break;
      case 'ash':
        this.noise(0.075, 0.024, 'highpass', 1300 * p, 0.7, 2600);
        break;
      case 'metal':
        this.noise(0.03, 0.016, 'highpass', 3600 * p);
        this.tone(1080 * p, 0.05, 'triangle', 0.015, 700, 5200);
        break;
      case 'stone':
        this.noise(0.04, 0.026, 'bandpass', 1600 * p, 1.4);
        this.tone(140 * p, 0.035, 'square', 0.011, 90);
        break;
    }
  }

  wallHit(pitch = 1): void {
    switch (this.surface) {
      case 'metal':
        this.play('hit_metal', pitch * 1.04);
        break;
      case 'ash':
        this.noise(0.07, 0.07, 'lowpass', 720 * pitch, 0.7, 220);
        this.tone(110 * pitch, 0.05, 'triangle', 0.04, 70);
        break;
      case 'wood':
        this.play('hit_wood', pitch);
        break;
      case 'water':
        this.noise(0.12, 0.06, 'bandpass', 1100 * pitch, 0.8, 420);
        this.tone(180 * pitch, 0.08, 'sine', 0.03, 90);
        break;
      case 'moss':
        this.noise(0.06, 0.06, 'lowpass', 620 * pitch, 0.7, 260);
        break;
      default:
        this.play('hit_stone', pitch);
        break;
    }
  }

  obstacleHit(): void {
    this.play(this.surface === 'metal' ? 'hit_metal' : this.surface === 'stone' ? 'hit_stone' : 'hit_wood', 1.1);
  }

  private arp(notes: number[], interval: number, gain: number, type: OscillatorType = 'sine'): void {
    const ctx = this.ctx;
    if (!ctx) return;
    notes.forEach((n, i) => {
      const start = ctx.currentTime + i * interval;
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = type;
      o.frequency.setValueAtTime(midiToFreq(n), start);
      g.gain.setValueAtTime(0.0001, start);
      g.gain.exponentialRampToValueAtTime(gain, start + 0.008);
      g.gain.exponentialRampToValueAtTime(0.0001, start + interval * 1.6);
      o.connect(g);
      if (this.sfxGain) g.connect(this.sfxGain);
      o.start(start);
      o.stop(start + interval * 1.8);
    });
  }

  play(name: string, pitch = 1): void {
    if (!this.ctx) return;
    switch (name) {
      case 'shoot_pistol':
        this.tone(880 * pitch, 0.07, 'square', 0.16, 180, 2400);
        this.noise(0.04, 0.05, 'highpass', 3000);
        break;
      case 'shoot_rifle':
        this.tone(640 * pitch, 0.055, 'square', 0.13, 140, 2000);
        this.noise(0.035, 0.055, 'bandpass', 2200, 1);
        break;
      case 'shoot_shotgun':
        this.noise(0.14, 0.18, 'lowpass', 1600, 0.7, 300);
        this.tone(160, 0.12, 'square', 0.1, 60, 900);
        break;
      case 'shoot_cannon':
        this.noise(0.28, 0.22, 'lowpass', 900, 0.8, 120);
        this.tone(120, 0.28, 'sine', 0.22, 38);
        break;
      case 'shoot_laser':
        this.tone(1400 * pitch, 0.09, 'sawtooth', 0.12, 420, 3200);
        this.tone(2100 * pitch, 0.06, 'square', 0.05, 900);
        break;
      case 'shoot_bow':
        this.tone(420 * pitch, 0.14, 'triangle', 0.14, 120, 1800);
        this.noise(0.05, 0.04, 'highpass', 2400);
        break;
      case 'swing_light':
        this.noise(0.12, 0.11, 'bandpass', 1200 * pitch, 1.3, 3800);
        this.tone(420 * pitch, 0.07, 'triangle', 0.045, 230);
        break;
      case 'swing_dagger':
        this.noise(0.07, 0.1, 'highpass', 3200 * pitch);
        this.tone(680 * pitch, 0.05, 'square', 0.035, 1300, 4200);
        break;
      case 'swing_thrust':
        this.noise(0.1, 0.12, 'bandpass', 2200 * pitch, 2.2, 5600);
        this.tone(240 * pitch, 0.09, 'sine', 0.08, 620);
        break;
      case 'swing_chain':
        this.noise(0.17, 0.1, 'bandpass', 760 * pitch, 3.4, 2800);
        this.tone(190 * pitch, 0.12, 'square', 0.05, 110);
        break;
      case 'swing_heavy':
        this.noise(0.24, 0.15, 'lowpass', 760 * pitch, 0.8, 180);
        this.tone(125 * pitch, 0.2, 'sawtooth', 0.09, 58);
        break;
      case 'swing_slam':
        this.noise(0.28, 0.18, 'lowpass', 560 * pitch, 0.7, 90);
        this.tone(92 * pitch, 0.24, 'sine', 0.16, 40);
        break;
      case 'swing_shield':
        this.noise(0.12, 0.1, 'bandpass', 520 * pitch, 1.8, 1400);
        this.tone(300 * pitch, 0.09, 'square', 0.07, 190, 2200);
        this.tone(1680 * pitch, 0.05, 'sine', 0.03, 2400);
        break;
      case 'swing_throw':
        this.noise(0.16, 0.1, 'bandpass', 1500 * pitch, 1.6, 4600);
        this.tone(520 * pitch, 0.12, 'triangle', 0.055, 820);
        break;
      case 'swing_fire':
        this.noise(0.2, 0.13, 'bandpass', 900 * pitch, 1.2, 3200);
        this.tone(320 * pitch, 0.14, 'sawtooth', 0.07, 90);
        break;
      case 'swing_ice':
        this.noise(0.14, 0.08, 'highpass', 2800 * pitch);
        this.tone(1380 * pitch, 0.12, 'sine', 0.05, 2300, 5200);
        this.tone(920 * pitch, 0.08, 'triangle', 0.035, 1500);
        break;
      case 'swing_arcane':
        this.noise(0.16, 0.05, 'bandpass', 1800 * pitch, 2.4, 4200);
        this.arp([72, 79, 84], 0.028, 0.045, 'triangle');
        break;
      case 'swing_void':
        this.noise(0.22, 0.09, 'lowpass', 420 * pitch, 0.9, 120);
        this.tone(175 * pitch, 0.22, 'sine', 0.08, 48);
        break;
      case 'swing_holy':
        this.noise(0.1, 0.05, 'highpass', 3600 * pitch);
        this.arp([76, 83, 88], 0.032, 0.06, 'sine');
        break;
      case 'swing_time':
        this.tone(880 * pitch, 0.1, 'sine', 0.05, 440);
        this.tone(1320 * pitch, 0.07, 'triangle', 0.035, 660);
        this.noise(0.08, 0.04, 'bandpass', 2000 * pitch, 2);
        break;
      case 'swing_tide':
        this.noise(0.21, 0.11, 'bandpass', 620 * pitch, 1.2, 1900);
        this.tone(240 * pitch, 0.16, 'sine', 0.06, 160);
        break;
      case 'melee':
        this.noise(0.11, 0.13, 'bandpass', 900, 1.4, 3000);
        this.tone(300, 0.08, 'triangle', 0.06, 160);
        break;
      case 'magic':
        this.tone(520 * pitch, 0.2, 'sine', 0.1, 880, 3000);
        this.tone(780 * pitch, 0.16, 'triangle', 0.05, 1200);
        break;
      case 'hit':
        if (this.ctx.currentTime - this.lastHitAt < 0.028) return;
        this.lastHitAt = this.ctx.currentTime;
        this.noise(0.05, 0.1, 'bandpass', 1800 * pitch, 1.4);
        this.tone(220 * pitch, 0.04, 'square', 0.045, 140);
        break;
      case 'hit_flesh':
        if (this.ctx.currentTime - this.lastHitAt < 0.024) return;
        this.lastHitAt = this.ctx.currentTime;
        this.noise(0.07, 0.11, 'lowpass', 1100 * pitch, 0.9, 300 * pitch);
        this.tone(150 * pitch, 0.06, 'sine', 0.09, 70);
        break;
      case 'hit_bone':
        if (this.ctx.currentTime - this.lastHitAt < 0.024) return;
        this.lastHitAt = this.ctx.currentTime;
        this.noise(0.04, 0.09, 'highpass', 2600 * pitch);
        this.tone(520 * pitch, 0.05, 'triangle', 0.07, 900, 3000);
        this.tone(260 * pitch, 0.03, 'square', 0.03, 180);
        break;
      case 'hit_stone':
        if (this.ctx.currentTime - this.lastHitAt < 0.026) return;
        this.lastHitAt = this.ctx.currentTime;
        this.noise(0.09, 0.12, 'bandpass', 620 * pitch, 1.1);
        this.tone(95 * pitch, 0.08, 'square', 0.08, 50, 500);
        break;
      case 'hit_metal':
        if (this.ctx.currentTime - this.lastHitAt < 0.024) return;
        this.lastHitAt = this.ctx.currentTime;
        this.noise(0.05, 0.05, 'highpass', 3400 * pitch);
        this.tone(1450 * pitch, 0.12, 'triangle', 0.06, 2200, 6000);
        this.tone(720 * pitch, 0.08, 'square', 0.03, 500);
        break;
      case 'hit_wood':
        if (this.ctx.currentTime - this.lastHitAt < 0.024) return;
        this.lastHitAt = this.ctx.currentTime;
        this.noise(0.06, 0.08, 'lowpass', 700 * pitch, 0.8, 200);
        this.tone(180 * pitch, 0.05, 'triangle', 0.07, 90);
        break;
      case 'shield_hit':
        if (this.ctx.currentTime - this.lastShieldHitAt < 0.05) return;
        this.lastShieldHitAt = this.ctx.currentTime;
        this.tone(1180 * pitch, 0.09, 'sine', 0.05, 1900, 4200);
        this.noise(0.04, 0.04, 'highpass', 4200);
        break;
      case 'crit':
        this.noise(0.09, 0.12, 'bandpass', 2600, 1.2);
        this.tone(720 * pitch, 0.1, 'square', 0.1, 1200);
        break;
      case 'skill_hit_fire':
        if (this.ctx.currentTime - this.lastHitAt < 0.03) return;
        this.lastHitAt = this.ctx.currentTime;
        this.noise(0.09, 0.1, 'bandpass', 760, 1.1, 2400);
        this.tone(180, 0.09, 'sawtooth', 0.07, 65);
        break;
      case 'skill_hit_ice':
        if (this.ctx.currentTime - this.lastHitAt < 0.03) return;
        this.lastHitAt = this.ctx.currentTime;
        this.noise(0.06, 0.08, 'highpass', 3600);
        this.tone(1560, 0.08, 'sine', 0.06, 2800);
        break;
      case 'skill_hit_lightning':
        if (this.ctx.currentTime - this.lastHitAt < 0.03) return;
        this.lastHitAt = this.ctx.currentTime;
        this.noise(0.055, 0.1, 'highpass', 2200);
        this.tone(980, 0.055, 'square', 0.05, 320);
        break;
      case 'skill_hit_heavy':
        this.noise(0.12, 0.15, 'lowpass', 640, 0.8, 120);
        this.tone(92, 0.16, 'sine', 0.13, 42);
        break;
      case 'skill_blink':
        this.noise(0.1, 0.07, 'bandpass', 1500, 2.2, 4800);
        this.tone(420, 0.09, 'triangle', 0.05, 1400);
        break;
      case 'skill_end':
        this.tone(520, 0.08, 'triangle', 0.035, 780);
        this.tone(780, 0.1, 'sine', 0.03, 1040);
        break;
      case 'enemy_die':
        this.tone(300 * pitch, 0.22, 'square', 0.1, 70, 1200);
        this.noise(0.16, 0.08, 'lowpass', 1200, 0.8, 300);
        break;
      case 'hurt':
        this.tone(140, 0.2, 'sawtooth', 0.15, 60, 700);
        this.noise(0.14, 0.12, 'lowpass', 900, 0.8, 200);
        break;
      case 'shield_break':
        this.tone(1200, 0.18, 'square', 0.08, 300, 4000);
        this.noise(0.18, 0.1, 'highpass', 3200);
        break;
      case 'pickup':
        this.arp([72, 76, 79], 0.055, 0.08, 'triangle');
        break;
      case 'heal':
        this.arp([60, 64, 67, 72], 0.08, 0.07, 'sine');
        break;
      case 'coin':
        this.tone(1300, 0.08, 'square', 0.055, 1800);
        this.tone(1800, 0.1, 'square', 0.04, 2200);
        break;
      case 'door':
        this.tone(110, 0.22, 'triangle', 0.13, 70, 500);
        this.noise(0.2, 0.08, 'lowpass', 600, 0.7, 160);
        break;
      case 'chest':
        this.arp([69, 72, 76, 81], 0.07, 0.08, 'triangle');
        break;
      case 'buy':
        this.tone(1500, 0.06, 'square', 0.06, 1800);
        this.tone(1900, 0.09, 'square', 0.04, 2300);
        break;
      case 'boss_roar':
        this.tone(90, 1.0, 'sawtooth', 0.2, 42, 420);
        this.tone(61, 0.9, 'sawtooth', 0.14, 38, 300);
        this.noise(0.7, 0.1, 'lowpass', 500, 0.6, 100);
        break;
      case 'phase':
        this.tone(120, 0.8, 'sawtooth', 0.14, 600, 1800);
        this.noise(0.5, 0.08, 'bandpass', 400, 0.8, 2000);
        break;
      case 'explosion':
        this.noise(0.5, 0.24, 'lowpass', 1200, 0.7, 80);
        this.tone(90, 0.4, 'sine', 0.2, 30);
        break;
      case 'level_up':
        this.arp([60, 64, 67, 72, 76], 0.08, 0.08, 'triangle');
        break;
      case 'ui':
        this.tone(880, 0.04, 'square', 0.04, 1100);
        break;
      case 'error':
        this.tone(180, 0.12, 'square', 0.06, 120);
        break;
      case 'dash':
        this.noise(0.12, 0.08, 'highpass', 1200, 0.8, 3000);
        break;
      default:
        break;
    }
  }
}