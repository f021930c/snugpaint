import type { ToolId } from '../types';

/**
 * Lightweight, zero-dependency Web Audio synthesizer for gentle kid-friendly UI & drawing sounds.
 */
const SOUND_MUTE_KEY = 'snugpaint_sound_muted';
const VOICE_ENABLED_KEY = 'snugpaint_voice_enabled';
let sharedAudioCtx: AudioContext | null = null;
let sharedNoiseBuffer: AudioBuffer | null = null;
let iosKeepAliveAudio: HTMLAudioElement | null = null;
let iosKeepAliveActive = false;
let sharedVoiceAudio: HTMLAudioElement | null = null;

export function isIosDevice(): boolean {
  if (typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent || '';
  return (
    /iPad|iPhone|iPod/.test(ua) ||
    (navigator.platform === 'MacIntel' && (navigator.maxTouchPoints || 0) > 1)
  );
}

function setIosPlaybackAudioSession(): void {
  try {
    const nav = navigator as Navigator & { audioSession?: { type: string } };
    if (nav.audioSession && nav.audioSession.type !== 'playback') {
      nav.audioSession.type = 'playback';
    }
  } catch {
    // Ignore on browsers without navigator.audioSession
  }
}

/**
 * Starts a silent 1-second looping <audio playsinline> channel on iOS/iPadOS (Safari & Chrome WKWebView).
 * iOS routes Web Audio (AudioContext) through the 'ambient' session, which is muted by the iPhone
 * hardware silent switch unless an HTML <audio> element holds the 'playback' audio session active.
 * Automatically paused when muted or when the page is backgrounded.
 */
function ensureIosPlaybackKeepAlive(): void {
  if (mutedState || !isIosDevice() || typeof window === 'undefined' || typeof Audio === 'undefined') return;
  if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
  if (iosKeepAliveActive && iosKeepAliveAudio && !iosKeepAliveAudio.paused) return;

  try {
    if (!iosKeepAliveAudio) {
      const el = new Audio('/audio/silent.wav');
      el.loop = true;
      el.preload = 'auto';
      el.volume = 0.01;
      el.setAttribute('playsinline', 'true');
      el.setAttribute('webkit-playsinline', 'true');
      iosKeepAliveAudio = el;
    }
    const p = iosKeepAliveAudio.play();
    if (p && typeof p.then === 'function') {
      void p
        .then(() => {
          iosKeepAliveActive = true;
        })
        .catch(() => {
          iosKeepAliveActive = false;
        });
    } else {
      iosKeepAliveActive = true;
    }
  } catch {
    // Ignore
  }
}

function pauseIosPlaybackKeepAlive(): void {
  iosKeepAliveActive = false;
  if (iosKeepAliveAudio) {
    try {
      iosKeepAliveAudio.pause();
    } catch {
      // Ignore
    }
  }
}

function getSharedVoiceAudio(): HTMLAudioElement | null {
  if (typeof window === 'undefined' || typeof Audio === 'undefined') return null;
  if (!sharedVoiceAudio) {
    const el = new Audio();
    el.preload = 'auto';
    el.setAttribute('playsinline', 'true');
    el.setAttribute('webkit-playsinline', 'true');
    sharedVoiceAudio = el;
  }
  return sharedVoiceAudio;
}
let mutedState: boolean = (() => {
  try {
    return typeof localStorage !== 'undefined' && localStorage.getItem(SOUND_MUTE_KEY) === '1';
  } catch {
    return false;
  }
})();
let voiceEnabledState: boolean = (() => {
  try {
    return typeof localStorage === 'undefined' || localStorage.getItem(VOICE_ENABLED_KEY) !== '0';
  } catch {
    return true;
  }
})();

export function isSoundMuted(): boolean {
  return mutedState;
}

export function setSoundMuted(muted: boolean): void {
  mutedState = muted;
  try {
    localStorage.setItem(SOUND_MUTE_KEY, muted ? '1' : '0');
  } catch {
    // Ignore storage errors
  }
  if (muted && typeof window !== 'undefined') {
    stopActiveVoiceClip();
    pauseIosPlaybackKeepAlive();
    try {
      (window as unknown as { SnugPaintNative?: { stopSpeaking?: () => void } }).SnugPaintNative?.stopSpeaking?.();
    } catch {
      // Ignore
    }
    if ('speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // Ignore
      }
    }
  }
}

export function toggleSoundMuted(): boolean {
  setSoundMuted(!mutedState);
  return mutedState;
}

export function isVoiceEnabled(): boolean {
  return voiceEnabledState;
}

export function toggleVoiceEnabled(): boolean {
  voiceEnabledState = !voiceEnabledState;
  try {
    localStorage.setItem(VOICE_ENABLED_KEY, voiceEnabledState ? '1' : '0');
  } catch {
    // Ignore
  }
  if (!voiceEnabledState && typeof window !== 'undefined') {
    stopActiveVoiceClip();
    try {
      (window as unknown as { SnugPaintNative?: { stopSpeaking?: () => void } }).SnugPaintNative?.stopSpeaking?.();
    } catch {
      // Ignore
    }
    if ('speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // Ignore
      }
    }
  }
  return voiceEnabledState;
}

const COLOUR_AUDIO_SLUGS: Record<string, string> = {
  'cherry red': 'cherry-red',
  tangerine: 'tangerine',
  'sunny yellow': 'sunny-yellow',
  'lime green': 'lime-green',
  'grass green': 'grass-green',
  'mint teal': 'mint-teal',
  'sky blue': 'sky-blue',
  'ocean blue': 'ocean-blue',
  'grape purple': 'grape-purple',
  'bubblegum pink': 'bubblegum-pink',
  peach: 'peach',
  'teddy brown': 'teddy-brown',
  'cloud white': 'cloud-white',
  'midnight black': 'midnight-black',
  'custom colour selected': 'custom-colour-selected',
  'colour voice on': 'colour-voice-on',
  'stay inside the lines': 'stay-inside-the-lines',
};

const decodedVoiceBuffers = new Map<string, AudioBuffer>();
const pendingVoiceFetches = new Map<string, Promise<AudioBuffer | null>>();
let activeVoiceSource: AudioBufferSourceNode | null = null;
let activeHtmlAudio: HTMLAudioElement | null = null;
let voicePlaybackToken = 0;

function stopActiveVoiceClip(): void {
  voicePlaybackToken += 1;
  if (activeVoiceSource) {
    try {
      activeVoiceSource.stop();
      activeVoiceSource.disconnect();
    } catch {
      // Ignore
    }
    activeVoiceSource = null;
  }
  if (sharedVoiceAudio) {
    try {
      sharedVoiceAudio.pause();
      sharedVoiceAudio.currentTime = 0;
    } catch {
      // Ignore
    }
  }
  if (activeHtmlAudio) {
    try {
      activeHtmlAudio.pause();
      activeHtmlAudio.currentTime = 0;
    } catch {
      // Ignore
    }
    activeHtmlAudio = null;
  }
}

async function loadVoiceBuffer(ctx: AudioContext, slug: string): Promise<AudioBuffer | null> {
  const cached = decodedVoiceBuffers.get(slug);
  if (cached) return cached;
  const inflight = pendingVoiceFetches.get(slug);
  if (inflight) return inflight;

  const task = (async () => {
    try {
      const res = await fetch(`/audio/colours/${slug}.mp3`, { cache: 'force-cache' });
      if (!res.ok) return null;
      const arr = await res.arrayBuffer();
      const buf = await ctx.decodeAudioData(arr);
      decodedVoiceBuffers.set(slug, buf);
      return buf;
    } catch {
      return null;
    } finally {
      pendingVoiceFetches.delete(slug);
    }
  })();

  pendingVoiceFetches.set(slug, task);
  return task;
}

function playVoiceBufferNow(ctx: AudioContext, buf: AudioBuffer, token: number): void {
  if (mutedState || !voiceEnabledState || token !== voicePlaybackToken) return;
  try {
    const src = ctx.createBufferSource();
    const gain = ctx.createGain();
    src.buffer = buf;
    gain.gain.value = 0.92;
    src.connect(gain);
    gain.connect(ctx.destination);
    activeVoiceSource = src;
    src.onended = () => {
      if (activeVoiceSource === src) activeVoiceSource = null;
    };
    src.start(0);
  } catch {
    // Ignore
  }
}

const PREFERRED_UK_FEMALE_VOICES = [
  'serena',
  'martha',
  'kate',
  'stephanie',
  'sonia',
  'libby',
  'hazel',
  'google uk english female',
  'en-gb-x-gba',
  'en-gb-x-gbc',
];
const MALE_VOICE_HINTS = ['daniel', 'arthur', 'oliver', 'george', 'ryan', 'male', 'gbd', 'gbb'];

let cachedUkLadyVoice: SpeechSynthesisVoice | null = null;
// Module-level reference prevents Android Chrome & iOS Safari GC from dropping mid-speech utterances!
let activeUtterance: SpeechSynthesisUtterance | null = null;

function pickSoftLondonLadyVoice(synth: SpeechSynthesis): SpeechSynthesisVoice | null {
  const voices = synth.getVoices();
  if (!voices || voices.length === 0) return cachedUkLadyVoice;

  const ukVoices = voices.filter((v) => v.lang.toLowerCase().replace('_', '-').startsWith('en-gb'));
  const pool = ukVoices.length > 0 ? ukVoices : voices.filter((v) => v.lang.toLowerCase().startsWith('en'));

  // 1. Prefer named warm British female voices (Serena/Martha/Kate on Safari/iOS, Google UK Female, Sonia/Libby on Edge)
  for (const hint of PREFERRED_UK_FEMALE_VOICES) {
    const enhanced = pool.find(
      (v) =>
        v.name.toLowerCase().includes(hint) &&
        (v.name.toLowerCase().includes('premium') ||
          v.name.toLowerCase().includes('enhanced') ||
          v.name.toLowerCase().includes('natural')),
    );
    if (enhanced) {
      cachedUkLadyVoice = enhanced;
      return enhanced;
    }
    const match = pool.find((v) => v.name.toLowerCase().includes(hint));
    if (match) {
      cachedUkLadyVoice = match;
      return match;
    }
  }

  // 2. Otherwise pick any en-GB voice that isn't male
  const nonMaleUk = ukVoices.find((v) => !MALE_VOICE_HINTS.some((m) => v.name.toLowerCase().includes(m)));
  if (nonMaleUk) {
    cachedUkLadyVoice = nonMaleUk;
    return nonMaleUk;
  }

  cachedUkLadyVoice = ukVoices[0] || pool[0] || null;
  return cachedUkLadyVoice;
}

if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
  try {
    window.speechSynthesis.getVoices();
    window.speechSynthesis.addEventListener?.('voiceschanged', () => {
      cachedUkLadyVoice = null;
      pickSoftLondonLadyVoice(window.speechSynthesis);
    });
  } catch {
    // Ignore
  }
}

/**
 * Speaks a kid-friendly colour name in the exact same warm, soft-spoken British English (London)
 * female voice across Android APK, Android Chrome, iOS Safari, iPadOS, and Desktop.
 *
 * Uses precached offline studio MP3 clips (/audio/colours/*.mp3) played via Web Audio API so the
 * voice sounds identical on every device (including Android WebView where speechSynthesis doesn't exist),
 * with automatic fallback to browser/native TTS for any unmapped phrases.
 */
export function speakColourName(name: string): void {
  if (mutedState || !voiceEnabledState) return;
  if (typeof window === 'undefined') return;

  setIosPlaybackAudioSession();
  stopActiveVoiceClip();
  const myToken = voicePlaybackToken;

  // 1. Primary path: Synchronous HTMLAudioElement playback of precached offline MP3 clips.
  // Reusing a single <audio playsinline> element synchronously inside the user tap handler is
  // the most reliable method across iOS Safari, Chrome on iOS (WKWebView), Android Chrome,
  // Android APK WebView, and Desktop — and plays out loud even when iPhone's silent switch is ON.
  const slug = COLOUR_AUDIO_SLUGS[name.trim().toLowerCase()];
  if (slug) {
    const audio = getSharedVoiceAudio();
    if (audio) {
      try {
        audio.src = `/audio/colours/${slug}.mp3`;
        audio.volume = 0.92;
        audio.currentTime = 0;
        const playPromise = audio.play();
        if (playPromise && typeof playPromise.catch === 'function') {
          void playPromise.catch(() => {
            if (myToken !== voicePlaybackToken) return;
            // Fallback to Web Audio decoded buffer if <audio>.play() was blocked
            const ctx = getAudioContext();
            if (ctx) {
              void loadVoiceBuffer(ctx, slug).then((buf) => {
                if (buf) {
                  playVoiceBufferNow(ctx, buf, myToken);
                } else if (myToken === voicePlaybackToken) {
                  speakColourFallback(name);
                }
              });
            } else {
              speakColourFallback(name);
            }
          });
        }
        return;
      } catch {
        // Fall through to Web Audio / TTS
      }
    }

    const ctx = getAudioContext();
    if (ctx) {
      const cached = decodedVoiceBuffers.get(slug);
      if (cached) {
        playVoiceBufferNow(ctx, cached, myToken);
        return;
      }
      void loadVoiceBuffer(ctx, slug).then((buf) => {
        if (buf) {
          playVoiceBufferNow(ctx, buf, myToken);
        } else if (myToken === voicePlaybackToken) {
          speakColourFallback(name);
        }
      });
      return;
    }
  }

  speakColourFallback(name);
}

function speakColourFallback(name: string): void {
  if (mutedState || !voiceEnabledState || typeof window === 'undefined') return;

  // Native Android WebView APK bridge (fallback for unmapped text)
  const nativeBridge = (
    window as unknown as { SnugPaintNative?: { speak?: (text: string) => void } }
  ).SnugPaintNative;
  if (nativeBridge?.speak) {
    try {
      nativeBridge.speak(name);
      return;
    } catch {
      // Fall through to browser TTS
    }
  }

  // Browser speechSynthesis fallback
  if (!('speechSynthesis' in window)) return;
  try {
    const synth = window.speechSynthesis;
    if (synth.paused) {
      synth.resume();
    }
    if (synth.speaking || synth.pending) {
      synth.cancel();
    }

    const utter = new SpeechSynthesisUtterance(name);
    const voice = pickSoftLondonLadyVoice(synth);
    if (voice) {
      utter.voice = voice;
      utter.lang = voice.lang || 'en-GB';
    } else {
      utter.lang = 'en-GB';
    }
    utter.pitch = 1.02;
    utter.rate = 0.88;
    utter.volume = 0.85;
    utter.onend = () => {
      if (activeUtterance === utter) activeUtterance = null;
    };
    utter.onerror = () => {
      if (activeUtterance === utter) activeUtterance = null;
    };
    activeUtterance = utter;
    synth.speak(utter);
  } catch {
    // Ignore unsupported TTS environments
  }
}

/**
 * Unlocks Web Audio & iOS AVAudioSession on macOS Safari, iOS Safari, and Chrome on iOS (WKWebView)
 * synchronously inside a real user gesture (touchend / click / touchstart).
 * - Sets navigator.audioSession.type = 'playback' (iOS 16.4+)
 * - Primes a tiny silent WAV on an <audio> tag once so iOS switches from Ambient to Playback
 *   (allows Web Audio sounds to play out loud even when the iPhone hardware silent switch is ON)
 * - Resumes AudioContext (handling both 'suspended' and iOS 'interrupted' states) and plays a
 *   1-sample silent buffer until AudioContext actually reaches 'running'.
 */
function unlockAudioForSafari(): void {
  if (mutedState || typeof window === 'undefined') return;
  setIosPlaybackAudioSession();
  ensureIosPlaybackKeepAlive();

  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    if (!sharedAudioCtx) {
      sharedAudioCtx = new AudioCtx();
    }
    if (sharedAudioCtx.state !== 'running') {
      void sharedAudioCtx.resume();
      const silentBuf = sharedAudioCtx.createBuffer(1, 1, 22050);
      const src = sharedAudioCtx.createBufferSource();
      src.buffer = silentBuf;
      src.connect(sharedAudioCtx.destination);
      src.start(0);
    }
  } catch {
    // Ignore unlock failures
  }
}

if (typeof window !== 'undefined') {
  // Include touchend & click — iOS Safari/WKWebView often unlocks AudioContext on touchend/click rather than touchstart/pointerdown!
  const gestureEvents: Array<keyof WindowEventMap> = [
    'touchstart',
    'touchend',
    'pointerdown',
    'pointerup',
    'click',
    'keydown',
  ];
  for (const evt of gestureEvents) {
    window.addEventListener(evt, unlockAudioForSafari, { capture: true, passive: true });
  }
  // Pause silent iOS playback channel when backgrounded; recover AudioContext when returning
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') {
      pauseIosPlaybackKeepAlive();
    } else if (document.visibilityState === 'visible' && !mutedState) {
      setIosPlaybackAudioSession();
      if (sharedAudioCtx && sharedAudioCtx.state !== 'running') {
        void sharedAudioCtx.resume();
      }
    }
  });
}

function getAudioContext(): AudioContext | null {
  if (mutedState) return null;
  setIosPlaybackAudioSession();
  ensureIosPlaybackKeepAlive();
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;
    if (!sharedAudioCtx) {
      sharedAudioCtx = new AudioCtx();
    }
    if (sharedAudioCtx.state !== 'running') {
      void sharedAudioCtx.resume();
      try {
        const silentBuf = sharedAudioCtx.createBuffer(1, 1, 22050);
        const src = sharedAudioCtx.createBufferSource();
        src.buffer = silentBuf;
        src.connect(sharedAudioCtx.destination);
        src.start(0);
      } catch {
        // Ignore
      }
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
    if (tool === 'bucket' || tool === 'sticker') return;
    this.activeTool = tool;

    const ctx = getAudioContext();
    if (!ctx) return;

    if (tool === 'rainbow' || tool === 'glitter') {
      // Rainbow & Glitter use gentle periodic sparkle notes on movement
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

    if (this.activeTool === 'rainbow' || this.activeTool === 'glitter') {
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

/**
 * Playful bouncy rubber-stamp "boop-pop" when stamping a kid sticker onto the canvas.
 */
export function playStickerStampSound(): void {
  const ctx = getAudioContext();
  if (!ctx) return;
  try {
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(320, now);
    osc.frequency.exponentialRampToValueAtTime(740, now + 0.08);
    osc.frequency.exponentialRampToValueAtTime(520, now + 0.14);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.15, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.17);
  } catch {
    // Ignore audio errors
  }
}

/**
 * Joyful "I'm Done!" celebration fanfare chime (bright C-E-G-C arpeggio).
 */
export function playCelebrationFanfare(): void {
  const ctx = getAudioContext();
  if (!ctx) return;
  try {
    const now = ctx.currentTime;
    const notes = [
      { freq: 523.25, start: 0.0, dur: 0.18 },
      { freq: 659.25, start: 0.09, dur: 0.18 },
      { freq: 783.99, start: 0.18, dur: 0.2 },
      { freq: 1046.5, start: 0.28, dur: 0.42 },
    ];
    for (const n of notes) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(n.freq, now + n.start);
      gain.gain.setValueAtTime(0.001, now + n.start);
      gain.gain.linearRampToValueAtTime(0.14, now + n.start + 0.015);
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
 * Cute bubbly pop when a child pops a floating celebration star with their finger!
 */
export function playStarPopSound(): void {
  const ctx = getAudioContext();
  if (!ctx) return;
  try {
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    const base = 580 + Math.random() * 260;
    osc.frequency.setValueAtTime(base, now);
    osc.frequency.exponentialRampToValueAtTime(base * 1.85, now + 0.09);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.14, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.12);
  } catch {
    // Ignore audio errors
  }
}
