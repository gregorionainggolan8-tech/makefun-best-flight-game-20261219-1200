// Synthesised sound, no audio files: engine hum tracking throttle, wind rushing with
// airspeed, and short chimes/thuds for rings, the crate, scrapes and touchdown.

export function createAudio() {
  let ctx = null, engine = null, engineGain = null, wind = null, windGain = null;
  let muted = false;

  function ensure() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return true; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    ctx = new AC();
    engine = ctx.createOscillator();
    engine.type = 'sawtooth';
    const engineFilter = ctx.createBiquadFilter();
    engineFilter.type = 'lowpass'; engineFilter.frequency.value = 420;
    engineGain = ctx.createGain(); engineGain.gain.value = 0;
    engine.connect(engineFilter).connect(engineGain).connect(ctx.destination);
    engine.start();
    const noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const data = noise.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    wind = ctx.createBufferSource(); wind.buffer = noise; wind.loop = true;
    const windFilter = ctx.createBiquadFilter();
    windFilter.type = 'bandpass'; windFilter.frequency.value = 900; windFilter.Q.value = 0.6;
    windGain = ctx.createGain(); windGain.gain.value = 0;
    wind.connect(windFilter).connect(windGain).connect(ctx.destination);
    wind.start();
    return true;
  }

  function tone(freq, seconds, type = 'sine', gain = 0.16, slideTo) {
    if (!ctx || muted) return;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type; osc.frequency.value = freq;
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, ctx.currentTime + seconds);
    g.gain.setValueAtTime(gain, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + seconds);
    osc.connect(g).connect(ctx.destination);
    osc.start(); osc.stop(ctx.currentTime + seconds);
  }

  return {
    start: ensure,
    toggleMute() { muted = !muted; return muted; },
    update(state, flying) {
      if (!ctx) return;
      const t = ctx.currentTime;
      const engineLevel = flying && !muted && !state.engineOut ? 0.028 + state.throttle * 0.05 : 0;
      engineGain.gain.setTargetAtTime(engineLevel, t, 0.12);
      engine.frequency.setTargetAtTime(52 + state.throttle * 68, t, 0.12);
      const windLevel = flying && !muted ? Math.min(0.11, state.speed / 1400) : 0;
      windGain.gain.setTargetAtTime(windLevel, t, 0.2);
    },
    event(name) {
      if (!ctx || muted) return;
      if (name === 'ring') { tone(880, 0.18); tone(1318, 0.24, 'sine', 0.12); }
      else if (name === 'ring-centre') { tone(1046, 0.16); tone(1568, 0.3, 'sine', 0.14); }
      else if (name === 'drop') tone(520, 0.3, 'sine', 0.1, 240);
      else if (name === 'drop-bullseye' || name === 'gate') { tone(784, 0.2); tone(1175, 0.34, 'sine', 0.14); }
      else if (name === 'drop-hit') tone(659, 0.26);
      else if (name === 'drop-miss') tone(220, 0.35, 'triangle', 0.12, 150);
      else if (name === 'scrape') tone(140, 0.3, 'sawtooth', 0.14, 70);
      else if (name === 'fuel-out') { tone(440, 0.25, 'square', 0.07); tone(330, 0.4, 'square', 0.07); }
      else if (name.startsWith('landing')) { tone(392, 0.3); tone(587, 0.4); tone(784, 0.55, 'sine', 0.14); }
      else if (name === 'crashed' || name === 'ditched') tone(110, 0.8, 'sawtooth', 0.18, 42);
    },
  };
}
