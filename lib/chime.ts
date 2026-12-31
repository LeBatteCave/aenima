const SAMPLE_RATE = 44100;
const CHIME_SECONDS = 2.8;

type ChimeResult = {
  played: boolean;
  method: "audio" | "webaudio" | "none";
  error?: string;
};

type ChimeWindow = Window & {
  webkitAudioContext?: typeof AudioContext;
  __aenimaChime?: ChimeResult & { at: number };
};

let chimeUrl: string | null = null;
let bingUrl: string | null = null;
let finishUrl: string | null = null;
let silentUrl: string | null = null;
let audioEl: HTMLAudioElement | null = null;
let audioCtx: AudioContext | null = null;
let unlocked = false;

function writeString(view: DataView, offset: number, value: string) {
  for (let i = 0; i < value.length; i += 1) view.setUint8(offset + i, value.charCodeAt(i));
}

function encodeWav(samples: Float32Array, sampleRate: number): Blob {
  const bytes = samples.length * 2;
  const buffer = new ArrayBuffer(44 + bytes);
  const view = new DataView(buffer);
  writeString(view, 0, "RIFF");
  view.setUint32(4, 36 + bytes, true);
  writeString(view, 8, "WAVE");
  writeString(view, 12, "fmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeString(view, 36, "data");
  view.setUint32(40, bytes, true);
  let offset = 44;
  for (let i = 0; i < samples.length; i += 1) {
    const clipped = Math.max(-1, Math.min(1, samples[i]));
    view.setInt16(offset, clipped < 0 ? clipped * 0x8000 : clipped * 0x7fff, true);
    offset += 2;
  }
  return new Blob([buffer], { type: "audio/wav" });
}

function synthesizeBell(): Float32Array {
  const length = Math.floor(SAMPLE_RATE * CHIME_SECONDS);
  const samples = new Float32Array(length);
  const partials = [
    { freq: 432, amp: 0.55, decay: 1.15 },
    { freq: 864.8, amp: 0.28, decay: 1.55 },
    { freq: 1193, amp: 0.18, decay: 1.9 },
    { freq: 1298, amp: 0.12, decay: 2.2 },
    { freq: 1728, amp: 0.08, decay: 2.6 },
    { freq: 2164, amp: 0.05, decay: 3.1 },
  ];

  for (let i = 0; i < length; i += 1) {
    const t = i / SAMPLE_RATE;
    const attack = Math.min(1, t / 0.018);
    let value = 0;
    for (const partial of partials) {
      value += partial.amp * Math.sin(2 * Math.PI * partial.freq * t) * Math.exp(-partial.decay * t);
    }
    const fade = t > CHIME_SECONDS - 0.25 ? Math.max(0, (CHIME_SECONDS - t) / 0.25) : 1;
    samples[i] = value * attack * fade * 0.92;
  }
  return samples;
}

function synthesizeBing(): Float32Array {
  const seconds = 0.7;
  const length = Math.floor(SAMPLE_RATE * seconds);
  const samples = new Float32Array(length);
  for (let i = 0; i < length; i += 1) {
    const t = i / SAMPLE_RATE;
    const attack = Math.min(1, t / 0.008);
    const value =
      0.7 * Math.sin(2 * Math.PI * 880 * t) * Math.exp(-4.2 * t) +
      0.28 * Math.sin(2 * Math.PI * 1760 * t) * Math.exp(-6.4 * t);
    samples[i] = value * attack * 0.9;
  }
  return samples;
}

function synthesizeFinish(): Float32Array {
  const seconds = 1.8;
  const length = Math.floor(SAMPLE_RATE * seconds);
  const samples = new Float32Array(length);
  const starts = [0, 0.28, 0.56];
  for (let i = 0; i < length; i += 1) {
    const t = i / SAMPLE_RATE;
    let value = 0;
    for (const start of starts) {
      const local = t - start;
      if (local < 0) continue;
      const attack = Math.min(1, local / 0.008);
      value +=
        attack *
        (0.62 * Math.sin(2 * Math.PI * 660 * local) * Math.exp(-3.6 * local) +
          0.24 * Math.sin(2 * Math.PI * 1320 * local) * Math.exp(-5.2 * local));
    }
    samples[i] = value * 0.85;
  }
  return samples;
}

function ensureUrls() {
  if (!chimeUrl) chimeUrl = URL.createObjectURL(encodeWav(synthesizeBell(), SAMPLE_RATE));
  if (!bingUrl) bingUrl = URL.createObjectURL(encodeWav(synthesizeBing(), SAMPLE_RATE));
  if (!finishUrl) finishUrl = URL.createObjectURL(encodeWav(synthesizeFinish(), SAMPLE_RATE));
  if (!silentUrl) silentUrl = URL.createObjectURL(encodeWav(new Float32Array(Math.floor(SAMPLE_RATE * 0.08)), SAMPLE_RATE));
}

function getAudioContext(): AudioContext | null {
  if (typeof window === "undefined") return null;
  const Ctor = window.AudioContext || (window as ChimeWindow).webkitAudioContext;
  if (!Ctor) return null;
  audioCtx ??= new Ctor();
  return audioCtx;
}

export function getChimeAudioElement(): HTMLAudioElement {
  if (audioEl) return audioEl;
  ensureUrls();
  const audio = new Audio();
  audio.preload = "auto";
  audio.setAttribute("playsinline", "true");
  audio.setAttribute("webkit-playsinline", "true");
  audio.src = chimeUrl ?? "";
  audio.load();
  audio.setAttribute("data-aenima-chime", "true");
  audio.style.display = "none";
  document.body.appendChild(audio);
  audioEl = audio;
  return audio;
}

function record(result: ChimeResult) {
  if (typeof window === "undefined") return;
  (window as ChimeWindow).__aenimaChime = { ...result, at: Date.now() };
}

export async function unlockChimeAudio(): Promise<void> {
  if (typeof window === "undefined") return;
  ensureUrls();
  const audio = getChimeAudioElement();
  const ctx = getAudioContext();
  const resume = ctx && ctx.state === "suspended" ? ctx.resume().catch(() => undefined) : Promise.resolve();
  try {
    audio.src = silentUrl ?? audio.src;
    audio.currentTime = 0;
    const playing = audio.play();
    await playing;
    audio.pause();
    audio.currentTime = 0;
    audio.src = chimeUrl ?? audio.src;
    unlocked = true;
  } catch {
    audio.src = chimeUrl ?? audio.src;
  }
  await resume;
}

async function playWithWebAudio(): Promise<void> {
  const ctx = getAudioContext();
  if (!ctx) throw new Error("Web Audio unavailable");
  if (ctx.state === "suspended") await ctx.resume();
  ensureUrls();
  const response = await fetch(chimeUrl ?? "");
  const raw = await response.arrayBuffer();
  const buffer = await ctx.decodeAudioData(raw.slice(0));
  const source = ctx.createBufferSource();
  const gain = ctx.createGain();
  gain.gain.value = 1;
  source.buffer = buffer;
  source.connect(gain);
  gain.connect(ctx.destination);
  source.start();
}

async function playUrl(url: string | null): Promise<ChimeResult> {
  if (typeof window === "undefined") return { played: false, method: "none", error: "no window" };
  const audio = getChimeAudioElement();
  try {
    if (!unlocked) await unlockChimeAudio();
    audio.pause();
    audio.src = url ?? audio.src;
    audio.currentTime = 0;
    await audio.play();
    const result = { played: true, method: "audio" as const };
    record(result);
    return result;
  } catch (error) {
    try {
      const ctx = getAudioContext();
      if (!ctx || !url) throw error;
      if (ctx.state === "suspended") await ctx.resume();
      const response = await fetch(url);
      const raw = await response.arrayBuffer();
      const buffer = await ctx.decodeAudioData(raw.slice(0));
      const source = ctx.createBufferSource();
      source.buffer = buffer;
      source.connect(ctx.destination);
      source.start();
      const result = { played: true, method: "webaudio" as const };
      record(result);
      return result;
    } catch (fallbackError) {
      const message = fallbackError instanceof Error ? fallbackError.message : "playback failed";
      const result = { played: false, method: "none" as const, error: message };
      record(result);
      return result;
    }
  }
}

export async function playIntervalBell(): Promise<ChimeResult> {
  ensureUrls();
  return playUrl(bingUrl);
}

export async function playIntervalFinish(): Promise<ChimeResult> {
  ensureUrls();
  return playUrl(finishUrl);
}

export async function playMeditationChime(): Promise<ChimeResult> {
  if (typeof window === "undefined") return { played: false, method: "none", error: "no window" };
  try {
    navigator.vibrate?.([200, 100, 200]);
  } catch {
    // Vibration is optional.
  }

  const audio = getChimeAudioElement();
  try {
    if (!unlocked) await unlockChimeAudio();
    audio.pause();
    audio.src = chimeUrl ?? audio.src;
    audio.currentTime = 0;
    await audio.play();
    const result = { played: true, method: "audio" as const };
    record(result);
    return result;
  } catch (error) {
    try {
      await playWithWebAudio();
      const result = { played: true, method: "webaudio" as const };
      record(result);
      return result;
    } catch (fallbackError) {
      const message = fallbackError instanceof Error ? fallbackError.message : error instanceof Error ? error.message : "playback failed";
      const result = { played: false, method: "none" as const, error: message };
      record(result);
      return result;
    }
  }
}
