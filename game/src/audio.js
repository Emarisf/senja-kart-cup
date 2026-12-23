// Procedural WebAudio: engine hum, countdown beeps, item chimes, fanfare.
// Starts on the first user gesture; M mutes. No audio files.
export function createAudio() {
  let ctx = null, engine = null, engineGain = null, muted = false;
  function ensure() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return true; }
    try {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
      engine = ctx.createOscillator();
      engine.type = 'sawtooth';
      engine.frequency.value = 70;
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass'; filter.frequency.value = 620;
      engineGain = ctx.createGain();
      engineGain.gain.value = 0;
      engine.connect(filter).connect(engineGain).connect(ctx.destination);
      engine.start();
      return true;
    } catch { return false; }
  }
  function tone(freq, dur, type = 'sine', gain = 0.16, when = 0) {
    if (!ctx || muted) return;
    const t = ctx.currentTime + when;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(g).connect(ctx.destination);
    osc.start(t); osc.stop(t + dur + 0.02);
  }
  return {
    unlock: ensure,
    toggleMute() { muted = !muted; if (engineGain) engineGain.gain.value = 0; return muted; },
    engine(speedRatio, racing) {
      if (!ctx || !engine) return;
      engine.frequency.value = 65 + speedRatio * 175;
      engineGain.gain.value = muted || !racing ? 0 : 0.028 + speedRatio * 0.03;
    },
    beep(final) { tone(final ? 880 : 440, final ? 0.5 : 0.22, 'square', 0.12); },
    pickup() { tone(660, 0.12, 'triangle', 0.18); tone(990, 0.18, 'triangle', 0.18, 0.09); },
    boost() { tone(320, 0.35, 'sawtooth', 0.1); },
    spin() { tone(520, 0.4, 'triangle', 0.16); tone(260, 0.45, 'triangle', 0.16, 0.12); },
    fanfare() { [523, 659, 784, 1047, 784, 1047].forEach((f, i) => tone(f, 0.34, 'triangle', 0.18, i * 0.16)); },
  };
}
