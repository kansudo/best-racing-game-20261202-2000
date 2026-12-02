// Sound for Emberline Circuit: everything synthesised with WebAudio, no
// audio files. An engine hum whose pitch follows the player's speed, a soft
// scrape when the car kisses the wall, and a short beep for each countdown
// light. Created on the first user gesture, so browsers allow it.

export function createAudio() {
  const audio = {
    ctx: null,
    engine: null,
    engineGain: null,
    skid: null,
    skidGain: null,
    enabled: true,
  };
  audio.ensure = () => {
    if (audio.ctx) {
      if (audio.ctx.state === 'suspended') audio.ctx.resume();
      return;
    }
    try {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      audio.ctx = new Ctx();
      // Engine: two detuned sawtooths through a low-pass filter.
      audio.engine = audio.ctx.createOscillator();
      audio.engine.type = 'sawtooth';
      audio.engine.frequency.value = 60;
      const engine2 = audio.ctx.createOscillator();
      engine2.type = 'sawtooth';
      engine2.frequency.value = 90;
      const filter = audio.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 700;
      audio.engineGain = audio.ctx.createGain();
      audio.engineGain.gain.value = 0.0;
      audio.engine.connect(filter);
      engine2.connect(filter);
      filter.connect(audio.engineGain);
      audio.engineGain.connect(audio.ctx.destination);
      audio.engine.start();
      engine2.start();
      audio.engine2 = engine2;
      // Skid: looped noise, silent until a drift.
      const len = audio.ctx.sampleRate * 0.5;
      const buf = audio.ctx.createBuffer(1, len, audio.ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
      audio.skid = audio.ctx.createBufferSource();
      audio.skid.buffer = buf;
      audio.skid.loop = true;
      const skidFilter = audio.ctx.createBiquadFilter();
      skidFilter.type = 'bandpass';
      skidFilter.frequency.value = 900;
      audio.skidGain = audio.ctx.createGain();
      audio.skidGain.gain.value = 0;
      audio.skid.connect(skidFilter);
      skidFilter.connect(audio.skidGain);
      audio.skidGain.connect(audio.ctx.destination);
      audio.skid.start();
    } catch {
      audio.enabled = false;
    }
  };
  audio.update = (speed, drifting, scraping, racing) => {
    if (!audio.ctx || !audio.enabled) return;
    const t = audio.ctx.currentTime;
    const norm = Math.min(1, Math.abs(speed) / 520);
    const target = racing ? 0.03 + norm * 0.05 : 0;
    audio.engineGain.gain.setTargetAtTime(target, t, 0.1);
    audio.engine.frequency.setTargetAtTime(55 + norm * 165, t, 0.08);
    audio.engine2.frequency.setTargetAtTime(82 + norm * 248, t, 0.08);
    const skidTarget = drifting || scraping ? 0.05 : 0;
    audio.skidGain.gain.setTargetAtTime(skidTarget, t, 0.06);
  };
  audio.beep = (high) => {
    if (!audio.ctx || !audio.enabled) return;
    const osc = audio.ctx.createOscillator();
    const gain = audio.ctx.createGain();
    osc.type = 'square';
    osc.frequency.value = high ? 880 : 440;
    gain.gain.setValueAtTime(0.08, audio.ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, audio.ctx.currentTime + 0.18);
    osc.connect(gain);
    gain.connect(audio.ctx.destination);
    osc.start();
    osc.stop(audio.ctx.currentTime + 0.2);
  };
  return audio;
}
