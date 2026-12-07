// audio.js — every sound in Senja Cup is synthesized live with WebAudio.
// No audio files are shipped, so the game plays with zero network requests.
let ctx = null;
let muted = false;

function audio() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  }
  if (ctx.state === 'suspended') void ctx.resume();
  return ctx;
}

function tone(freq, dur, type, vol, when = 0, slideTo = null) {
  const ac = audio();
  if (!ac || muted) return;
  const t = ac.currentTime + when;
  const osc = ac.createOscillator();
  const gain = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
  gain.gain.setValueAtTime(vol, t);
  gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
  osc.connect(gain).connect(ac.destination);
  osc.start(t);
  osc.stop(t + dur + 0.02);
}

function noiseBurst(dur, vol, filterFreq, when = 0) {
  const ac = audio();
  if (!ac || muted) return;
  const t = ac.currentTime + when;
  const len = Math.floor(ac.sampleRate * dur);
  const buf = ac.createBuffer(1, len, ac.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ac.createBufferSource();
  src.buffer = buf;
  const filter = ac.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = filterFreq;
  const gain = ac.createGain();
  gain.gain.setValueAtTime(vol, t);
  gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
  src.connect(filter).connect(gain).connect(ac.destination);
  src.start(t);
}

// A boot striking the ball: low thump plus a short click.
export function kickSound(power = 1) {
  noiseBurst(0.09, 0.25 + 0.35 * power, 300);
  tone(140, 0.1, 'sine', 0.4 * power, 0, 60);
}

// A soft tap when the ball is nudged or bounces off a post.
export function tapSound() {
  tone(220, 0.06, 'triangle', 0.18, 0, 160);
}

export function passSound() {
  tone(520, 0.08, 'sine', 0.22, 0, 760);
}

// The crowd roars: a swell of filtered noise with a rising whistle underneath.
export function cheerSound() {
  noiseBurst(1.6, 0.5, 900);
  noiseBurst(1.2, 0.3, 1600, 0.15);
  tone(880, 0.5, 'sine', 0.08, 0.1, 1320);
}

// Referee whistle: one blast, or two short + one long for full time.
export function whistleSound(fullTime = false) {
  if (fullTime) {
    tone(2350, 0.25, 'square', 0.12);
    tone(2350, 0.25, 'square', 0.12, 0.32);
    tone(2350, 0.9, 'square', 0.14, 0.64);
  } else {
    tone(2350, 0.5, 'square', 0.13);
  }
}

export function clickSound() {
  tone(660, 0.06, 'sine', 0.2, 0, 880);
}

export function unlockAudio() {
  audio();
}

export function setMuted(value) {
  muted = value;
}
