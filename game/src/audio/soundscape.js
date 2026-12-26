// Every sound is synthesised live: engine, footsteps, stove, waves, crickets and a small night band.

const PENTATONIC = [0, 2, 4, 7, 9];
const CHORDS = [[0, 4, 7, 11], [9, 0, 4, 7], [5, 9, 0, 4], [7, 11, 2, 5]];
const BEAT_SECONDS = 0.42;

const noteFrequency = (semitone) => 220 * 2 ** ((semitone + 3) / 12);

class Soundscape {
  constructor() {
    this.context = null;
    this.isMuted = false;
    this.nextBeat = 0;
    this.beat = 0;
    this.melody = 2;
    this.random = createRandom(88);
  }

  /** Must be called from a click: browsers keep audio silent until then. */
  start() {
    if (this.context) {
      this.context.resume();
      return;
    }
    const context = new AudioContext();
    this.context = context;
    this.master = context.createGain();
    this.master.gain.value = this.isMuted ? 0 : 0.8;
    const limiter = context.createDynamicsCompressor();
    this.master.connect(limiter).connect(context.destination);
    this.music = this.createBus(0.34);
    this.effects = this.createBus(0.75);
    this.echo = context.createDelay(1);
    this.echo.delayTime.value = BEAT_SECONDS * 1.5;
    const feedback = this.createBus(0.3);
    this.echo.connect(feedback).connect(this.echo);
    this.echo.connect(this.music);
    this.noise = this.createNoise();
    this.waves = this.createAmbience(420, 0.5);
    this.wind = this.createAmbience(900, 0.7);
    this.startEngine();
    this.nextBeat = context.currentTime + 0.3;
  }

  createBus(volume) {
    const bus = this.context.createGain();
    bus.gain.value = volume;
    bus.connect(this.master);
    return bus;
  }

  createNoise() {
    const buffer = this.context.createBuffer(1, this.context.sampleRate * 2, this.context.sampleRate);
    const samples = buffer.getChannelData(0);
    for (let index = 0; index < samples.length; index += 1) samples[index] = Math.random() * 2 - 1;
    return buffer;
  }

  createAmbience(frequency, quality) {
    const source = this.context.createBufferSource();
    source.buffer = this.noise;
    source.loop = true;
    const filter = this.context.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = frequency;
    filter.Q.value = quality;
    const gain = this.context.createGain();
    gain.gain.value = 0;
    source.connect(filter).connect(gain).connect(this.master);
    source.start();
    return gain;
  }

  startEngine() {
    const { context } = this;
    this.engine = { low: context.createOscillator(), high: context.createOscillator(), pulse: context.createOscillator(), gain: context.createGain(), filter: context.createBiquadFilter() };
    const { low, high, pulse, gain, filter } = this.engine;
    low.type = 'sawtooth';
    high.type = 'triangle';
    pulse.type = 'square';
    filter.type = 'lowpass';
    filter.frequency.value = 340;
    gain.gain.value = 0;
    const putter = context.createGain();
    putter.gain.value = 0.55;
    const depth = context.createGain();
    depth.gain.value = 0.4;
    pulse.connect(depth).connect(putter.gain);
    low.connect(putter);
    high.connect(putter);
    putter.connect(filter).connect(gain).connect(this.effects);
    [low, high, pulse].forEach((oscillator) => oscillator.start());
  }

  setMuted(isMuted) {
    this.isMuted = isMuted;
    if (this.context) this.master.gain.setTargetAtTime(isMuted ? 0 : 0.8, this.context.currentTime, 0.05);
  }

  suspend() {
    if (this.context) this.context.suspend();
  }

  tone({ frequency, slide = 1, seconds = 0.2, volume = 0.3, type = 'sine', delay = 0, bus = this.effects, attack = 0.005, echo = 0 }) {
    const { context } = this;
    const start = Math.max(context.currentTime, delay > 1 ? delay : context.currentTime + delay);
    const oscillator = context.createOscillator();
    const envelope = context.createGain();
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(frequency, start);
    oscillator.frequency.exponentialRampToValueAtTime(frequency * slide, start + seconds);
    envelope.gain.setValueAtTime(0.0001, start);
    envelope.gain.exponentialRampToValueAtTime(volume, start + attack);
    envelope.gain.exponentialRampToValueAtTime(0.0001, start + seconds);
    oscillator.connect(envelope).connect(bus);
    if (echo) {
      const send = context.createGain();
      send.gain.value = echo;
      envelope.connect(send).connect(this.echo);
    }
    oscillator.start(start);
    oscillator.stop(start + seconds + 0.05);
  }

  hiss({ frequency = 1500, seconds = 0.2, volume = 0.2, quality = 0.8, type = 'bandpass', delay = 0 }) {
    const { context } = this;
    const start = context.currentTime + delay;
    const source = context.createBufferSource();
    source.buffer = this.noise;
    const filter = context.createBiquadFilter();
    filter.type = type;
    filter.frequency.value = frequency;
    filter.Q.value = quality;
    const envelope = context.createGain();
    envelope.gain.setValueAtTime(volume, start);
    envelope.gain.exponentialRampToValueAtTime(0.0001, start + seconds);
    source.connect(filter).connect(envelope).connect(this.effects);
    source.start(start, Math.random());
    source.stop(start + seconds);
  }

  play(name, strength = 1) {
    if (this.context) this[Soundscape.effectNames[name]](strength);
  }

  playStep() {
    this.hiss({ frequency: 700 + Math.random() * 300, seconds: 0.07, volume: 0.12 });
  }

  playJump() {
    this.tone({ frequency: 330, slide: 1.9, seconds: 0.16, volume: 0.14, type: 'triangle' });
  }

  playLand() {
    this.hiss({ frequency: 380, seconds: 0.12, volume: 0.25 });
  }

  playSplash() {
    this.hiss({ frequency: 1200, seconds: 0.55, volume: 0.4, quality: 0.4 });
    this.tone({ frequency: 500, slide: 0.4, seconds: 0.3, volume: 0.15 });
  }

  playBump(strength) {
    this.tone({ frequency: 110, slide: 0.5, seconds: 0.18, volume: 0.4 * strength, type: 'triangle' });
    this.hiss({ frequency: 520, seconds: 0.14, volume: 0.3 * strength });
  }

  playRustle() {
    this.hiss({ frequency: 2100 + Math.random() * 1200, seconds: 0.12, volume: 0.1, quality: 0.5 });
  }

  /** Hollow wood: a crate or barrel taking a knock. */
  playKnock(strength) {
    this.tone({ frequency: 230 + Math.random() * 130, slide: 0.6, seconds: 0.09, volume: 0.34 * strength, type: 'triangle' });
    this.hiss({ frequency: 900, seconds: 0.05, volume: 0.22 * strength });
  }

  playBark() {
    for (const delay of [0, 0.17]) {
      this.tone({ frequency: 520, slide: 0.55, seconds: 0.12, volume: 0.22, type: 'sawtooth', delay });
      this.hiss({ frequency: 1100, seconds: 0.08, volume: 0.14, delay });
    }
  }

  playHorn() {
    for (const [frequency, delay] of [[440, 0], [554, 0], [440, 0.2], [554, 0.2]]) this.tone({ frequency, seconds: 0.16, volume: 0.13, type: 'square', delay });
  }

  playBell() {
    for (const [frequency, volume] of [[1318, 0.2], [1976, 0.12], [2637, 0.06]]) this.tone({ frequency, seconds: 1.1, volume, echo: 0.4 });
  }

  playPickup() {
    [659, 880, 1108].forEach((frequency, index) => this.tone({ frequency, seconds: 0.2, volume: 0.17, type: 'triangle', delay: index * 0.07, echo: 0.3 }));
  }

  playBadge() {
    [659, 831, 988, 1318, 1661].forEach((frequency, index) => this.tone({ frequency, seconds: 0.36, volume: 0.17, type: 'triangle', delay: index * 0.09, echo: 0.5 }));
  }

  playCoins() {
    for (let coin = 0; coin < 6; coin += 1) this.tone({ frequency: 1500 + coin * 130, slide: 1.2, seconds: 0.13, volume: 0.1, type: 'square', delay: coin * 0.07 });
  }

  playSizzle() {
    this.hiss({ frequency: 4200, seconds: 0.6, volume: 0.2, type: 'highpass' });
    this.playPickup();
  }

  playClank() {
    this.tone({ frequency: 240, slide: 0.7, seconds: 0.16, volume: 0.18, type: 'square' });
  }

  playChop() {
    this.hiss({ frequency: 2200, seconds: 0.05, volume: 0.35 });
    this.tone({ frequency: 700, slide: 0.5, seconds: 0.07, volume: 0.22, type: 'triangle' });
  }

  playBubble() {
    this.tone({ frequency: 240 + Math.random() * 160, slide: 1.9, seconds: 0.12, volume: 0.14 });
  }

  playServe() {
    [523, 659, 784, 1046].forEach((frequency, index) => this.tone({ frequency, seconds: 0.32, volume: 0.16, type: 'triangle', delay: index * 0.1, echo: 0.4 }));
  }

  playLighthouse() {
    [131, 196, 262, 330, 392, 523].forEach((frequency, index) => this.tone({ frequency, seconds: 4.5, volume: 0.13, type: 'triangle', delay: index * 0.22, attack: 0.5, echo: 0.6 }));
  }

  /** Follows the scene: sea near the coast, crickets at night, engine under the saddle. */
  update({ height, driving, speed, throttle, night, isPlaying }) {
    if (!this.context || this.context.state !== 'running') return;
    const now = this.context.currentTime;
    const swell = 0.72 + 0.28 * Math.sin(now * 0.55);
    this.waves.gain.setTargetAtTime(smoothstep(24, 1, height) * 0.2 * swell, now, 0.3);
    this.wind.gain.setTargetAtTime(smoothstep(20, 75, height) * 0.07 + (driving ? speed * 0.0016 : 0), now, 0.3);
    const { low, high, pulse, gain, filter } = this.engine;
    const revs = 42 + speed * 5.4;
    low.frequency.setTargetAtTime(revs, now, 0.08);
    high.frequency.setTargetAtTime(revs * 2.02, now, 0.08);
    pulse.frequency.setTargetAtTime(8 + speed * 1.1, now, 0.08);
    filter.frequency.setTargetAtTime(280 + speed * 30 + throttle * 160, now, 0.1);
    gain.gain.setTargetAtTime(driving && isPlaying ? 0.13 + throttle * 0.05 : 0, now, 0.12);
    if (night > 0.6 && Math.random() < 0.02) for (let chirp = 0; chirp < 3; chirp += 1) this.tone({ frequency: 4100 + Math.random() * 300, seconds: 0.045, volume: 0.018, delay: chirp * 0.075 });
    while (this.nextBeat < now + 0.25) this.playBeat(night);
  }

  /** One eighth note of the endless night tune: soft pad, plucked melody, brushed shaker. */
  playBeat(night) {
    const bar = Math.floor(this.beat / 8);
    const chord = CHORDS[bar % CHORDS.length];
    const step = this.beat % 8;
    const at = this.nextBeat;
    if (step === 0) {
      chord.forEach((semitone) => this.tone({ frequency: noteFrequency(semitone), seconds: BEAT_SECONDS * 8.4, volume: 0.055, type: 'triangle', delay: at, attack: 0.6, bus: this.music }));
    }
    if (step === 0 || step === 5) this.tone({ frequency: noteFrequency(chord[0] - 12), seconds: 0.7, volume: 0.24, delay: at, attack: 0.02, bus: this.music });
    if (this.random.next() < (step % 2 ? 0.34 : 0.7)) {
      this.melody = clamp(this.melody + Math.floor(this.random.range(-2, 3)), 0, 9);
      const semitone = PENTATONIC[this.melody % 5] + 12 * Math.floor(this.melody / 5) + 12;
      this.tone({ frequency: noteFrequency(semitone), seconds: lerp(0.5, 0.95, night), volume: 0.15, type: 'triangle', delay: at, bus: this.music, echo: 0.45 });
      this.tone({ frequency: noteFrequency(semitone + 12), seconds: 0.16, volume: 0.035, delay: at, bus: this.music });
    }
    this.beat += 1;
    this.nextBeat += BEAT_SECONDS * (step % 2 ? 0.92 : 1.08);
  }
}

Soundscape.effectNames = {
  step: 'playStep', jump: 'playJump', land: 'playLand', splash: 'playSplash', bump: 'playBump', knock: 'playKnock', rustle: 'playRustle', bark: 'playBark', horn: 'playHorn',
  bell: 'playBell', pickup: 'playPickup', badge: 'playBadge', coins: 'playCoins', sizzle: 'playSizzle', clank: 'playClank',
  chop: 'playChop', bubble: 'playBubble', serve: 'playServe', lighthouse: 'playLighthouse',
};
