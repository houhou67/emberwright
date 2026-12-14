// Short synthesised blips: the game ships no audio files and loads nothing over the network.

let ctx = null;

function context() {
  if (ctx) return ctx;
  const Ctor = globalThis.AudioContext ?? globalThis.webkitAudioContext;
  if (!Ctor) return null;
  try {
    ctx = new Ctor();
  } catch {
    ctx = null;
  }
  return ctx;
}

export function blip(freq, duration = 0.12, kind = 'triangle', gain = 0.05) {
  const ac = context();
  if (!ac || ac.state === 'closed') return;
  if (ac.state === 'suspended') ac.resume?.();
  const osc = ac.createOscillator();
  const amp = ac.createGain();
  osc.type = kind;
  osc.frequency.setValueAtTime(freq, ac.currentTime);
  osc.frequency.exponentialRampToValueAtTime(Math.max(60, freq * 0.62), ac.currentTime + duration);
  amp.gain.setValueAtTime(gain, ac.currentTime);
  amp.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + duration);
  osc.connect(amp).connect(ac.destination);
  osc.start();
  osc.stop(ac.currentTime + duration + 0.02);
}

export const sfx = {
  step: () => blip(320, 0.09, 'sine', 0.03),
  hit: () => blip(180, 0.16, 'square', 0.045),
  mend: () => blip(620, 0.18, 'sine', 0.035),
  fall: () => blip(120, 0.26, 'sawtooth', 0.04),
  turn: () => blip(420, 0.07, 'sine', 0.02),
  win: () => blip(760, 0.3, 'triangle', 0.05),
  lose: () => blip(96, 0.42, 'sawtooth', 0.05),
};
