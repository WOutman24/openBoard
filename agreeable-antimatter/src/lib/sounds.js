// Little sound effects made with the browser's built-in audio (no sound files needed).

let audio = null;
function context() {
  const Ctx = window.AudioContext || window.webkitAudioContext;
  if (!Ctx) return null;
  if (!audio) audio = new Ctx();
  if (audio.state === "suspended") audio.resume();
  return audio;
}

// a quick burst of static, shaped like a thump (the paper landing in the can)
function thump(ctx, start) {
  const length = Math.floor(ctx.sampleRate * 0.18);
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
  const noise = ctx.createBufferSource();
  noise.buffer = buffer;
  const filter = ctx.createBiquadFilter();
  filter.type = "lowpass";
  filter.frequency.value = 700;
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.7, start);
  gain.gain.exponentialRampToValueAtTime(0.001, start + 0.18);
  noise.connect(filter).connect(gain).connect(ctx.destination);
  noise.start(start);
}

// a ringing note that fades away
function ring(ctx, start, freq, seconds, volume, type = "sine") {
  const osc = ctx.createOscillator();
  osc.type = type;
  osc.frequency.value = freq;
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(volume, start);
  gain.gain.exponentialRampToValueAtTime(0.001, start + seconds);
  osc.connect(gain).connect(ctx.destination);
  osc.start(start);
  osc.stop(start + seconds + 0.05);
}

// "clunk" of the lid and can, then a bright two-note chime to say it's gone
export function playTrashSound() {
  const ctx = context();
  if (!ctx) return;
  const t = ctx.currentTime + 0.02;
  thump(ctx, t);
  ring(ctx, t, 180, 0.22, 0.25, "triangle"); // the metal can
  ring(ctx, t + 0.02, 310, 0.16, 0.12, "triangle");
  ring(ctx, t + 0.16, 988, 0.5, 0.18); // chime
  ring(ctx, t + 0.27, 1319, 0.7, 0.16);
}
