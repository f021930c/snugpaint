import type { ToolId } from '../types';

/**
 * Lightweight, zero-dependency Web Audio synthesizer for gentle kid-friendly UI & drawing sounds.
 */
let sharedAudioCtx: AudioContext | null = null;
let sharedNoiseBuffer: AudioBuffer | null = null;

function getAudioContext(): AudioContext | null {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;
    if (!sharedAudioCtx) {
      sharedAudioCtx = new AudioCtx();
    }
    if (sharedAudioCtx.state === 'suspended') {
      void sharedAudioCtx.resume();
    }
    return sharedAudioCtx;
  } catch {
    return null;
  }
}

function getNoiseBuffer(ctx: AudioContext): AudioBuffer {
  if (sharedNoiseBuffer && sharedNoiseBuffer.sampleRate === ctx.sampleRate) {
    return sharedNoiseBuffer;
  }
  const len = Math.floor(ctx.sampleRate * 1.5);
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) {
    data[i] = Math.random() * 2 - 1;
  }
  sharedNoiseBuffer = buf;
  return buf;
}

/**
 * Natural, soft, cute common UI click sound (warm wooden/bubble pop, ~45ms).
 */
export function playCuteClickSound(): void {
  const ctx = getAudioContext();
  if (!ctx) return;
  try {
    const now = ctx.currentTime;
    // Soft warm bubble-wood fundamental pop
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(520, now);
    osc.frequency.exponentialRampToValueAtTime(340, now + 0.042);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.11, now + 0.006);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.048);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.055);

    // Subtle crisp natural tap overtone
    const tap = ctx.createOscillator();
    const tapGain = ctx.createGain();
    tap.type = 'triangle';
    tap.frequency.setValueAtTime(1180, now);
    tap.frequency.exponentialRampToValueAtTime(680, now + 0.018);
    tapGain.gain.setValueAtTime(0.001, now);
    tapGain.gain.linearRampToValueAtTime(0.045, now + 0.003);
    tapGain.gain.exponentialRampToValueAtTime(0.001, now + 0.022);
    tap.connect(tapGain);
    tapGain.connect(ctx.destination);
    tap.start(now);
    tap.stop(now + 0.025);
  } catch {
    // Ignore audio errors
  }
}

/**
 * Soft, clean Mac-style lid pop when tapping the trash icon.
 */
export function playTrashLidPop(): void {
  const ctx = getAudioContext();
  if (!ctx) return;
  try {
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(340, now);
    osc.frequency.exponentialRampToValueAtTime(620, now + 0.065);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.12, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.1);
  } catch {
    // Ignore audio errors
  }
}

/**
 * Clean, crisp Mac-style paper crumple / trash clear sound (gentle volume for kids).
 */
export function playMacTrashSound(): void {
  const ctx = getAudioContext();
  if (!ctx) return;
  try {
    const now = ctx.currentTime;
    const duration = 0.28;
    const bufferSize = Math.floor(ctx.sampleRate * duration);
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);

    for (let i = 0; i < bufferSize; i++) {
      const t = i / ctx.sampleRate;
      const env =
        Math.exp(-t * 11) *
        (0.55 +
          0.45 * Math.sin(t * 95) * Math.sin(t * 95) +
          0.35 * Math.sin(t * 210 + 1.1) * Math.sin(t * 210 + 1.1));
      data[i] = (Math.random() * 2 - 1) * env;
    }

    const noise = ctx.createBufferSource();
    noise.buffer = buffer;

    const bandpass = ctx.createBiquadFilter();
    bandpass.type = 'bandpass';
    bandpass.frequency.setValueAtTime(2200, now);
    bandpass.frequency.exponentialRampToValueAtTime(1150, now + duration);
    bandpass.Q.value = 1.4;

    const highpass = ctx.createBiquadFilter();
    highpass.type = 'highpass';
    highpass.frequency.value = 750;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.22, now + 0.018);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

    noise.connect(bandpass);
    bandpass.connect(highpass);
    highpass.connect(gain);
    gain.connect(ctx.destination);
    noise.start(now);
    noise.stop(now + duration);

    const thud = ctx.createOscillator();
    const thudGain = ctx.createGain();
    thud.type = 'triangle';
    thud.frequency.setValueAtTime(220, now + 0.05);
    thud.frequency.exponentialRampToValueAtTime(110, now + 0.14);
    thudGain.gain.setValueAtTime(0.001, now + 0.05);
    thudGain.gain.linearRampToValueAtTime(0.09, now + 0.065);
    thudGain.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
    thud.connect(thudGain);
    thudGain.connect(ctx.destination);
    thud.start(now + 0.05);
    thud.stop(now + 0.16);
  } catch {
    // Ignore audio errors
  }
}

/**
 * Cute, clean printer paper-feed whir + gentle paper slide sound.
 */
export function playPrinterSound(): void {
  const ctx = getAudioContext();
  if (!ctx) return;
  try {
    const now = ctx.currentTime;
    const duration = 0.36;

    const roller = ctx.createOscillator();
    const rollerFilter = ctx.createBiquadFilter();
    const rollerGain = ctx.createGain();
    roller.type = 'triangle';
    roller.frequency.setValueAtTime(165, now);
    roller.frequency.linearRampToValueAtTime(220, now + 0.16);
    roller.frequency.linearRampToValueAtTime(190, now + duration);
    rollerFilter.type = 'lowpass';
    rollerFilter.frequency.value = 650;
    rollerGain.gain.setValueAtTime(0.001, now);
    rollerGain.gain.linearRampToValueAtTime(0.09, now + 0.04);
    rollerGain.gain.setValueAtTime(0.08, now + 0.24);
    rollerGain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    roller.connect(rollerFilter);
    rollerFilter.connect(rollerGain);
    rollerGain.connect(ctx.destination);
    roller.start(now);
    roller.stop(now + duration);

    const bufferSize = Math.floor(ctx.sampleRate * duration);
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      const t = i / ctx.sampleRate;
      const env = Math.sin(Math.PI * (t / duration));
      data[i] = (Math.random() * 2 - 1) * env * 0.45;
    }
    const slide = ctx.createBufferSource();
    slide.buffer = buffer;
    const slideFilter = ctx.createBiquadFilter();
    slideFilter.type = 'bandpass';
    slideFilter.frequency.setValueAtTime(1600, now);
    slideFilter.frequency.linearRampToValueAtTime(2400, now + duration);
    slideFilter.Q.value = 2.0;
    const slideGain = ctx.createGain();
    slideGain.gain.setValueAtTime(0.001, now);
    slideGain.gain.linearRampToValueAtTime(0.11, now + 0.06);
    slideGain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    slide.connect(slideFilter);
    slideFilter.connect(slideGain);
    slideGain.connect(ctx.destination);
    slide.start(now);
    slide.stop(now + duration);

    const ping = ctx.createOscillator();
    const pingGain = ctx.createGain();
    ping.type = 'sine';
    ping.frequency.setValueAtTime(880, now + 0.24);
    pingGain.gain.setValueAtTime(0.001, now + 0.24);
    pingGain.gain.linearRampToValueAtTime(0.08, now + 0.26);
    pingGain.gain.exponentialRampToValueAtTime(0.001, now + 0.42);
    ping.connect(pingGain);
    pingGain.connect(ctx.destination);
    ping.start(now + 0.24);
    ping.stop(now + 0.44);
  } catch {
    // Ignore audio errors
  }
}

/**
 * Cheerful, clean two-note crystal download chime (friendly & Mac-like).
 */
export function playDownloadSound(): void {
  const ctx = getAudioContext();
  if (!ctx) return;
  try {
    const now = ctx.currentTime;
    const notes = [
      { freq: 587.33, start: 0, dur: 0.14 },
      { freq: 880.0, start: 0.09, dur: 0.24 },
    ];
    for (const n of notes) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(n.freq, now + n.start);
      gain.gain.setValueAtTime(0.001, now + n.start);
      gain.gain.linearRampToValueAtTime(0.13, now + n.start + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.001, now + n.start + n.dur);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + n.start);
      osc.stop(now + n.start + n.dur + 0.02);
    }
  } catch {
    // Ignore audio errors
  }
}

/**
 * Cutesy soft "boop-hop" chime when tapping the Back button.
 */
export function playBackSound(): void {
  const ctx = getAudioContext();
  if (!ctx) return;
  try {
    const now = ctx.currentTime;
    const notes = [
      { f0: 660, f1: 520, start: 0, dur: 0.09, vol: 0.12 },
      { f0: 493.88, f1: 587.33, start: 0.06, dur: 0.12, vol: 0.1 },
    ];
    for (const n of notes) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(n.f0, now + n.start);
      osc.frequency.exponentialRampToValueAtTime(n.f1, now + n.start + n.dur);
      gain.gain.setValueAtTime(0.001, now + n.start);
      gain.gain.linearRampToValueAtTime(n.vol, now + n.start + 0.014);
      gain.gain.exponentialRampToValueAtTime(0.001, now + n.start + n.dur);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + n.start);
      osc.stop(now + n.start + n.dur + 0.02);
    }
  } catch {
    // Ignore audio errors
  }
}

/**
 * Cute distinct selection sound when tapping a colouring tool.
 */
export function playToolSelectSound(tool: ToolId): void {
  const ctx = getAudioContext();
  if (!ctx) return;
  try {
    const now = ctx.currentTime;
    if (tool === 'bucket') {
      // Hollow cute water-bucket "bloop"
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(280, now);
      osc.frequency.exponentialRampToValueAtTime(560, now + 0.07);
      osc.frequency.exponentialRampToValueAtTime(420, now + 0.13);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.14, now + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.15);
    } else if (tool === 'crayon') {
      // Crisp wooden pencil tap
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(720, now);
      osc.frequency.exponentialRampToValueAtTime(380, now + 0.05);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.13, now + 0.008);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.07);
    } else if (tool === 'marker') {
      // Satisfying marker cap "pop"
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(240, now);
      osc.frequency.exponentialRampToValueAtTime(780, now + 0.055);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.14, now + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.075);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.085);
    } else if (tool === 'brush') {
      // Soft airy brush swoosh
      const src = ctx.createBufferSource();
      src.buffer = getNoiseBuffer(ctx);
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(900, now);
      filter.frequency.exponentialRampToValueAtTime(2200, now + 0.11);
      filter.Q.value = 1.6;
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.11, now + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
      src.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      src.start(now);
      src.stop(now + 0.14);
    } else if (tool === 'rainbow') {
      // Magical sparkling 3-note fairy arpeggio
      const freqs = [659.25, 880, 1174.66];
      freqs.forEach((f, i) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        const t = now + i * 0.045;
        osc.type = 'sine';
        osc.frequency.setValueAtTime(f, t);
        gain.gain.setValueAtTime(0.001, t);
        gain.gain.linearRampToValueAtTime(0.1, t + 0.012);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.15);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(t);
        osc.stop(t + 0.16);
      });
    } else {
      // Soft rubbery eraser boop
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(420, now);
      osc.frequency.exponentialRampToValueAtTime(250, now + 0.08);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.12, now + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.095);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.11);
    }
  } catch {
    // Ignore audio errors
  }
}

/**
 * Cute liquid splash sound like water/paint dumping from a bucket onto the page!
 */
export function playBucketSplashSound(): void {
  const ctx = getAudioContext();
  if (!ctx) return;
  try {
    const now = ctx.currentTime;

    // 1. Soft water-pour splash wash
    const dur = 0.24;
    const src = ctx.createBufferSource();
    src.buffer = getNoiseBuffer(ctx);
    const splashFilter = ctx.createBiquadFilter();
    splashFilter.type = 'bandpass';
    splashFilter.frequency.setValueAtTime(1600, now);
    splashFilter.frequency.exponentialRampToValueAtTime(620, now + dur);
    splashFilter.Q.value = 1.2;
    const splashGain = ctx.createGain();
    splashGain.gain.setValueAtTime(0.001, now);
    splashGain.gain.linearRampToValueAtTime(0.16, now + 0.025);
    splashGain.gain.exponentialRampToValueAtTime(0.001, now + dur);
    src.connect(splashFilter);
    splashFilter.connect(splashGain);
    splashGain.connect(ctx.destination);
    src.start(now);
    src.stop(now + dur + 0.02);

    // 2. Cheerful bubbly water droplets ("glug-bloop-pop!")
    const drops = [
      { f0: 260, f1: 520, t: 0.0, d: 0.09, v: 0.13 },
      { f0: 360, f1: 740, t: 0.055, d: 0.085, v: 0.11 },
      { f0: 480, f1: 960, t: 0.115, d: 0.08, v: 0.08 },
    ];
    for (const drop of drops) {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(drop.f0, now + drop.t);
      osc.frequency.exponentialRampToValueAtTime(drop.f1, now + drop.t + drop.d);
      g.gain.setValueAtTime(0.001, now + drop.t);
      g.gain.linearRampToValueAtTime(drop.v, now + drop.t + 0.015);
      g.gain.exponentialRampToValueAtTime(0.001, now + drop.t + drop.d);
      osc.connect(g);
      g.connect(ctx.destination);
      osc.start(now + drop.t);
      osc.stop(now + drop.t + drop.d + 0.015);
    }
  } catch {
    // Ignore audio errors
  }
}

/**
 * Continuous velocity-sensitive drawing sound controller:
 * - Crayon/Pencil: gentle pencil-on-paper scratch
 * - Marker: smooth felt-tip glide
 * - Paintbrush: soft airy bristle whisper
 * - Rainbow: twinkling fairy-dust notes while moving
 * - Eraser: soft rubber rub
 */
export class DrawingSoundController {
  private source: AudioBufferSourceNode | null = null;
  private filter: BiquadFilterNode | null = null;
  private gain: GainNode | null = null;
  private activeTool: ToolId | null = null;
  private idleTimer: number | null = null;
  private lastSparkleAt = 0;
  private sparkleStep = 0;

  start(tool: ToolId): void {
    this.stop();
    if (tool === 'bucket') return;
    this.activeTool = tool;

    const ctx = getAudioContext();
    if (!ctx) return;

    if (tool === 'rainbow') {
      // Rainbow uses gentle periodic sparkle notes on movement
      this.playSparkleNote(ctx);
      return;
    }

    try {
      const src = ctx.createBufferSource();
      src.buffer = getNoiseBuffer(ctx);
      src.loop = true;

      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      if (tool === 'crayon') {
        // Crisp soft pencil/crayon grain on paper
        filter.frequency.value = 3100;
        filter.Q.value = 1.9;
      } else if (tool === 'marker') {
        // Warm smooth felt-tip glide
        filter.frequency.value = 1350;
        filter.Q.value = 2.8;
      } else if (tool === 'brush') {
        // Soft silky brush whisper
        filter.frequency.value = 1850;
        filter.Q.value = 0.9;
      } else {
        // Soft rubber eraser rub
        filter.frequency.value = 780;
        filter.Q.value = 1.5;
      }

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.0001, ctx.currentTime);

      src.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      src.start();

      this.source = src;
      this.filter = filter;
      this.gain = gain;
    } catch {
      // Ignore audio errors
    }
  }

  onMove(speedPx: number): void {
    const ctx = getAudioContext();
    if (!ctx || !this.activeTool) return;

    if (this.activeTool === 'rainbow') {
      const nowMs = performance.now();
      if (speedPx > 1.5 && nowMs - this.lastSparkleAt > 110) {
        this.lastSparkleAt = nowMs;
        this.playSparkleNote(ctx);
      }
      return;
    }

    if (!this.gain || !this.filter) return;
    try {
      const now = ctx.currentTime;
      const clamped = Math.min(1, Math.max(0, speedPx / 18));
      const baseVol =
        this.activeTool === 'crayon'
          ? 0.075
          : this.activeTool === 'marker'
            ? 0.05
            : this.activeTool === 'brush'
              ? 0.045
              : 0.065;
      const targetVol = Math.max(0.004, clamped * baseVol);
      this.gain.gain.setTargetAtTime(targetVol, now, 0.025);

      // Subtle pitch shift with drawing speed for natural organic feel
      const baseFreq =
        this.activeTool === 'crayon'
          ? 2700
          : this.activeTool === 'marker'
            ? 1200
            : this.activeTool === 'brush'
              ? 1600
              : 680;
      this.filter.frequency.setTargetAtTime(baseFreq + clamped * 900, now, 0.03);

      // Quiet down smoothly if the child holds the finger/stylus still
      if (this.idleTimer !== null) window.clearTimeout(this.idleTimer);
      this.idleTimer = window.setTimeout(() => {
        if (this.gain && sharedAudioCtx) {
          this.gain.gain.setTargetAtTime(0.0001, sharedAudioCtx.currentTime, 0.035);
        }
      }, 75);
    } catch {
      // Ignore audio errors
    }
  }

  stop(): void {
    if (this.idleTimer !== null) {
      window.clearTimeout(this.idleTimer);
      this.idleTimer = null;
    }
    this.activeTool = null;
    if (this.gain && sharedAudioCtx) {
      try {
        const now = sharedAudioCtx.currentTime;
        this.gain.gain.cancelScheduledValues(now);
        this.gain.gain.setTargetAtTime(0.0001, now, 0.02);
      } catch {
        // Ignore
      }
    }
    const src = this.source;
    this.source = null;
    this.filter = null;
    this.gain = null;
    if (src) {
      window.setTimeout(() => {
        try {
          src.stop();
          src.disconnect();
        } catch {
          // Ignore
        }
      }, 90);
    }
  }

  private playSparkleNote(ctx: AudioContext): void {
    try {
      const pentatonic = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5, 1174.66];
      const freq = pentatonic[this.sparkleStep % pentatonic.length];
      this.sparkleStep += 1;
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now);
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.065, now + 0.012);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
      osc.connect(g);
      g.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.15);
    } catch {
      // Ignore
    }
  }
}
