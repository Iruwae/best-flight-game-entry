
// Golden Hour Ridge Run — synthesised WebAudio only, no audio files.
// Engine hum follows throttle, wind follows speed, plus a ring chime,
// a landing thud and a crash sting. M toggles mute.

export function createAudio() {
  const a = {
    ctx: null, muted: false,
    engineOsc: null, engineGain: null,
    windSrc: null, windGain: null, windFilter: null,
    ensure() {
      if (a.ctx) {
        if (a.ctx.state === 'suspended') a.ctx.resume();
        return;
      }
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      a.ctx = new AC();
      // Engine: two detuned sawtooths through a low-pass filter.
      a.engineGain = a.ctx.createGain();
      a.engineGain.gain.value = 0;
      const filt = a.ctx.createBiquadFilter();
      filt.type = 'lowpass'; filt.frequency.value = 420;
      a.engineOsc = a.ctx.createOscillator();
      a.engineOsc.type = 'sawtooth'; a.engineOsc.frequency.value = 70;
      const osc2 = a.ctx.createOscillator();
      osc2.type = 'sawtooth'; osc2.frequency.value = 71.5;
      a.engineOsc.connect(filt); osc2.connect(filt);
      filt.connect(a.engineGain); a.engineGain.connect(a.ctx.destination);
      a.engineOsc.start(); osc2.start();
      // Wind: looped noise buffer through a band-pass filter.
      const len = a.ctx.sampleRate * 2;
      const buf = a.ctx.createBuffer(1, len, a.ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
      a.windSrc = a.ctx.createBufferSource();
      a.windSrc.buffer = buf; a.windSrc.loop = true;
      a.windFilter = a.ctx.createBiquadFilter();
      a.windFilter.type = 'bandpass'; a.windFilter.frequency.value = 700; a.windFilter.Q.value = 0.6;
      a.windGain = a.ctx.createGain(); a.windGain.gain.value = 0;
      a.windSrc.connect(a.windFilter); a.windFilter.connect(a.windGain);
      a.windGain.connect(a.ctx.destination);
      a.windSrc.start();
    },
    update(speed, throttle) {
      if (!a.ctx || a.muted) return;
      const t = a.ctx.currentTime;
      a.engineOsc.frequency.setTargetAtTime(55 + throttle * 95, t, 0.1);
      a.engineGain.gain.setTargetAtTime(a.muted ? 0 : 0.05 + throttle * 0.09, t, 0.1);
      a.windGain.gain.setTargetAtTime(Math.min(0.16, speed * 0.0016), t, 0.2);
      a.windFilter.frequency.setTargetAtTime(400 + speed * 9, t, 0.2);
    },
    blip(freq, dur, type, vol) {
      if (!a.ctx || a.muted) return;
      const o = a.ctx.createOscillator();
      const g = a.ctx.createGain();
      o.type = type || 'sine'; o.frequency.value = freq;
      g.gain.setValueAtTime(vol || 0.2, a.ctx.currentTime);
      g.gain.exponentialRampToValueAtTime(0.001, a.ctx.currentTime + dur);
      o.connect(g); g.connect(a.ctx.destination);
      o.start(); o.stop(a.ctx.currentTime + dur);
    },
    chime() { a.blip(880, 0.35, 'sine', 0.25); setTimeout(() => a.blip(1318, 0.4, 'sine', 0.2), 90); },
    thud() { a.blip(90, 0.3, 'triangle', 0.35); },
    crash() {
      a.blip(160, 0.7, 'sawtooth', 0.3);
      setTimeout(() => a.blip(70, 0.9, 'sawtooth', 0.3), 120);
    },
    toggleMute() {
      a.muted = !a.muted;
      if (a.ctx && a.engineGain) a.engineGain.gain.value = a.muted ? 0 : 0.08;
      if (a.ctx && a.windGain) a.windGain.gain.value = a.muted ? 0 : 0.05;
      return a.muted;
    },
  };
  return a;
}
