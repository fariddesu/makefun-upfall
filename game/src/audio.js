// All sound is synthesized on the fly: no audio files, no network, no samples
// borrowed from anywhere. A small master gain keeps the blips gentle.

export class SoundKit {
  constructor() {
    this.context = null;
    this.master = null;
    this.noiseBuffer = null;
    this.ready = false;
  }

  init() {
    if (this.ready) return;
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass) return;
    this.context = new AudioContextClass();
    this.master = this.context.createGain();
    this.master.gain.value = 0.22;
    this.master.connect(this.context.destination);
    this.noiseBuffer = this.makeNoiseBuffer();
    this.ready = true;
  }

  resume() {
    if (this.context && this.context.state === 'suspended') this.context.resume();
  }

  makeNoiseBuffer() {
    const length = Math.floor(this.context.sampleRate * 0.35);
    const buffer = this.context.createBuffer(1, length, this.context.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i += 1) data[i] = Math.random() * 2 - 1;
    return buffer;
  }

  tone(frequency, duration, options = {}) {
    if (!this.ready) return;
    const {
      type = 'sine', gain = 0.24, slide = null, delay = 0, attack = 0.008,
    } = options;
    const now = this.context.currentTime + delay;
    const oscillator = this.context.createOscillator();
    const envelope = this.context.createGain();
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(frequency, now);
    if (slide) oscillator.frequency.exponentialRampToValueAtTime(Math.max(30, slide), now + duration);
    envelope.gain.setValueAtTime(0.0001, now);
    envelope.gain.exponentialRampToValueAtTime(gain, now + attack);
    envelope.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    oscillator.connect(envelope);
    envelope.connect(this.master);
    oscillator.start(now);
    oscillator.stop(now + duration + 0.02);
  }

  whoosh(duration = 0.55, gain = 0.12) {
    if (!this.ready) return;
    const source = this.context.createBufferSource();
    source.buffer = this.noiseBuffer;
    const filter = this.context.createBiquadFilter();
    filter.type = 'bandpass';
    filter.Q.value = 0.9;
    filter.frequency.setValueAtTime(320, this.context.currentTime);
    filter.frequency.exponentialRampToValueAtTime(1900, this.context.currentTime + duration * 0.6);
    filter.frequency.exponentialRampToValueAtTime(420, this.context.currentTime + duration);
    const envelope = this.context.createGain();
    envelope.gain.setValueAtTime(0.0001, this.context.currentTime);
    envelope.gain.exponentialRampToValueAtTime(gain, this.context.currentTime + 0.08);
    envelope.gain.exponentialRampToValueAtTime(0.0001, this.context.currentTime + duration);
    source.connect(filter);
    filter.connect(envelope);
    envelope.connect(this.master);
    source.start();
    source.stop(this.context.currentTime + duration + 0.02);
  }

  breakBlock() {
    this.tone(170, 0.09, { type: 'square', gain: 0.12, slide: 74 });
    this.whoosh(0.12, 0.09);
  }

  placeBlock() {
    this.tone(330, 0.08, { type: 'triangle', gain: 0.16, slide: 470 });
  }

  jump() {
    this.tone(290, 0.08, { type: 'sine', gain: 0.06, slide: 380 });
  }

  land() {
    this.tone(90, 0.13, { type: 'sine', gain: 0.14, slide: 56 });
  }

  flip() {
    this.whoosh(0.75, 0.16);
    this.tone(180, 0.6, { type: 'sine', gain: 0.11, slide: 720 });
    this.tone(270, 0.5, { type: 'triangle', gain: 0.05, slide: 1080, delay: 0.08 });
  }

  shard() {
    this.tone(784, 0.2, { type: 'sine', gain: 0.18 });
    this.tone(1174, 0.32, { type: 'sine', gain: 0.11, delay: 0.07 });
    this.tone(1568, 0.3, { type: 'triangle', gain: 0.06, delay: 0.14 });
  }

  win() {
    const notes = [523, 659, 784, 1046];
    notes.forEach((note, i) => this.tone(note, 0.5, {
      type: 'triangle', gain: 0.12, delay: i * 0.13,
    }));
  }

  fail() {
    this.tone(220, 0.65, { type: 'sine', gain: 0.15, slide: 82 });
    this.tone(164, 0.8, { type: 'triangle', gain: 0.08, slide: 60, delay: 0.08 });
  }
}
