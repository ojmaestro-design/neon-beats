/**
 * Procedural Synth Music Engine
 * Generates original beat-synced music using the Web Audio API.
 * All content is algorithmically generated — fully copyright-free.
 */

export type TrackStyle = "synthwave" | "chiptune" | "hardstyle" | "ambient" | "glitch";

interface AudioEngineOptions {
  bpm: number;
  style: TrackStyle;
  seed: number; // Determines the specific melody/pattern
}

// Musical scales (intervals from root)
const SCALES: Record<string, number[]> = {
  pentatonic: [0, 3, 5, 7, 10],
  minor: [0, 2, 3, 5, 7, 8, 10],
  dorian: [0, 2, 3, 5, 7, 9, 10],
  phrygian: [0, 1, 3, 5, 7, 8, 10],
};

const STYLE_CONFIG: Record<TrackStyle, {
  scale: keyof typeof SCALES;
  rootNote: number; // MIDI note
  kickPattern: boolean[];
  snarePattern: boolean[];
  hihatPattern: boolean[];
  melodyOctave: number;
  bassOctave: number;
  filterFreq: number;
  reverbWet: number;
  distortion: number;
}> = {
  synthwave: {
    scale: "minor",
    rootNote: 45, // A2
    kickPattern:  [1,0,0,0,1,0,0,0,1,0,0,0,1,0,0,0].map(Boolean),
    snarePattern: [0,0,0,0,1,0,0,0,0,0,0,0,1,0,0,0].map(Boolean),
    hihatPattern: [1,0,1,0,1,0,1,0,1,0,1,0,1,0,1,0].map(Boolean),
    melodyOctave: 4, bassOctave: 2, filterFreq: 2000, reverbWet: 0.3, distortion: 0,
  },
  chiptune: {
    scale: "pentatonic",
    rootNote: 48, // C3
    kickPattern:  [1,0,0,0,0,0,1,0,1,0,0,0,0,0,0,0].map(Boolean),
    snarePattern: [0,0,0,0,1,0,0,0,0,0,0,0,1,0,0,0].map(Boolean),
    hihatPattern: [1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1].map(Boolean),
    melodyOctave: 5, bassOctave: 3, filterFreq: 4000, reverbWet: 0.1, distortion: 5,
  },
  hardstyle: {
    scale: "minor",
    rootNote: 40, // E2
    kickPattern:  [1,0,1,0,1,0,1,0,1,0,1,0,1,0,1,0].map(Boolean),
    snarePattern: [0,0,0,0,1,0,0,0,0,0,0,0,1,0,0,1].map(Boolean),
    hihatPattern: [0,0,1,0,0,0,1,0,0,0,1,0,0,0,1,0].map(Boolean),
    melodyOctave: 3, bassOctave: 1, filterFreq: 800, reverbWet: 0.15, distortion: 20,
  },
  ambient: {
    scale: "dorian",
    rootNote: 50, // D3
    kickPattern:  [1,0,0,0,0,0,0,0,1,0,0,0,0,0,0,0].map(Boolean),
    snarePattern: [0,0,0,0,0,0,0,0,1,0,0,0,0,0,0,0].map(Boolean),
    hihatPattern: [0,0,0,1,0,0,0,0,0,0,0,1,0,0,0,0].map(Boolean),
    melodyOctave: 4, bassOctave: 2, filterFreq: 1200, reverbWet: 0.6, distortion: 0,
  },
  glitch: {
    scale: "phrygian",
    rootNote: 52, // E3
    kickPattern:  [1,0,1,1,0,0,1,0,1,1,0,1,0,0,1,0].map(Boolean),
    snarePattern: [0,0,0,0,1,0,0,1,0,0,0,0,1,0,0,0].map(Boolean),
    hihatPattern: [1,1,0,1,1,0,1,0,1,1,0,1,0,1,1,0].map(Boolean),
    melodyOctave: 4, bassOctave: 2, filterFreq: 3000, reverbWet: 0.25, distortion: 15,
  },
};

// Convert MIDI note to frequency
function midiToFreq(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

// Seeded random (deterministic per level)
function seededRandom(seed: number) {
  let s = seed;
  return () => {
    s = (s * 1664525 + 1013904223) & 0xffffffff;
    return (s >>> 0) / 0xffffffff;
  };
}

export class AudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private analyser: AnalyserNode | null = null;
  private compressor: DynamicsCompressorNode | null = null;

  private stepInterval: ReturnType<typeof setInterval> | null = null;
  private currentStep = 0;
  private isRunning = false;

  private melodyBars: number[][] = [];   // 4 bars of 16-step melody patterns
  private bassBars: number[][] = [];     // 4 bars of bass patterns
  private chordRoots: number[] = [];     // root shift per bar
  private cfg: typeof STYLE_CONFIG[TrackStyle] | null = null;
  private style: TrackStyle = "synthwave"; // stored separately for node type lookups
  private bpm = 140;

  private reverbBuffer: AudioBuffer | null = null;
  private reverbNode: ConvolverNode | null = null;
  private reverbGain: GainNode | null = null;
  private dryGain: GainNode | null = null;

  getAnalyser(): AnalyserNode | null {
    return this.analyser;
  }

  /**
   * Prepares melody/bass patterns and stores config.
   * Does NOT create an AudioContext — call start() from a user gesture for that.
   */
  prepare(options: AudioEngineOptions) {
    this.bpm = options.bpm;
    this.style = options.style;
    this.cfg = STYLE_CONFIG[options.style];

    const rand = seededRandom(options.seed);
    const scale = SCALES[this.cfg.scale];

    // Chord progressions: semitone offsets from root for each of 4 bars
    // Common progressions: I-VI-IV-V, I-IV-VI-V, I-V-VI-IV
    const progressions = [
      [0, 7, 5, 2],   // I-V-IV-II
      [0, 9, 5, 7],   // I-VI-IV-V  (classic pop)
      [0, 5, 7, 4],   // I-IV-V-III
      [0, 2, 5, 7],   // I-II-IV-V
    ];
    const chosenProg = progressions[Math.floor(rand() * progressions.length)];
    this.chordRoots = chosenProg;

    // Generate 4 distinct melody bars, each with a different rhythmic character
    this.melodyBars = chosenProg.map((chordShift, barIdx) => {
      // Different density per bar for variety
      const density = [0.55, 0.45, 0.6, 0.4][barIdx];
      return Array.from({ length: 16 }, (_, step) => {
        if (rand() > density) return -1;
        const degree = Math.floor(rand() * scale.length);
        // Bias toward chord tones on beat positions
        const isOnBeat = step % 4 === 0;
        const octaveShift = rand() > (isOnBeat ? 0.8 : 0.7) ? 12 : 0;
        const chordBias = isOnBeat && rand() > 0.5 ? scale[Math.min(degree, 2)] : scale[degree];
        return this.cfg!.rootNote + chordShift + chordBias + this.cfg!.melodyOctave * 12 + octaveShift;
      });
    });

    // Generate 4 bass bars following chord roots
    this.bassBars = chosenProg.map((chordShift) => {
      return Array.from({ length: 8 }, (_, i) => {
        if (rand() > 0.55) return -1;
        const degree = Math.floor(rand() * 3); // root, 3rd, 5th
        return this.cfg!.rootNote + chordShift + scale[degree] + this.cfg!.bassOctave * 12;
      });
    });
  }

  /** @deprecated Use prepare() instead — kept for compatibility */
  async init(options: AudioEngineOptions) {
    this.prepare(options);
  }

  /** Build the Web Audio node graph. Must be called from a user gesture. */
  private createContext() {
    if (this.ctx) return; // already created
    try {
      this.ctx = new AudioContext();

      // Master chain: dryGain → compressor → masterGain → analyser → destination
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = 0.75;

      this.analyser = this.ctx.createAnalyser();
      this.analyser.fftSize = 128;

      this.compressor = this.ctx.createDynamicsCompressor();
      this.compressor.threshold.value = -18;
      this.compressor.knee.value = 8;
      this.compressor.ratio.value = 6;
      this.compressor.attack.value = 0.003;
      this.compressor.release.value = 0.15;

      this.dryGain = this.ctx.createGain();
      this.dryGain.gain.value = 1;

      // Reverb
      this.reverbBuffer = this.createReverbBuffer(this.ctx, 1.5, 2);
      this.reverbNode = this.ctx.createConvolver();
      this.reverbNode.buffer = this.reverbBuffer;
      this.reverbGain = this.ctx.createGain();
      this.reverbGain.gain.value = this.cfg?.reverbWet ?? 0.2;

      this.dryGain.connect(this.compressor);
      this.reverbNode.connect(this.reverbGain);
      this.reverbGain.connect(this.compressor);
      this.compressor.connect(this.masterGain);
      this.masterGain.connect(this.analyser);
      this.analyser.connect(this.ctx.destination);
    } catch (e) {
      console.warn("AudioEngine: failed to create AudioContext", e);
      this.ctx = null;
    }
  }

  private createReverbBuffer(ctx: AudioContext, duration: number, decay: number): AudioBuffer {
    const sampleRate = ctx.sampleRate;
    const length = sampleRate * duration;
    const buffer = ctx.createBuffer(2, length, sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const data = buffer.getChannelData(ch);
      for (let i = 0; i < length; i++) {
        data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / length, decay);
      }
    }
    return buffer;
  }

  /**
   * Creates the AudioContext (if needed) and begins playback.
   * MUST be called directly from a user gesture (click/tap) for audio to work.
   */
  start() {
    if (!this.cfg) return;

    // Create AudioContext here — inside user gesture — so browser allows it
    this.createContext();
    if (!this.ctx) return;

    // Resume if suspended (also requires being in user gesture chain)
    if (this.ctx.state === "suspended") {
      this.ctx.resume().catch(e => console.warn("AudioContext resume failed:", e));
    }

    // Reset master gain in case stop() faded it
    if (this.masterGain) {
      this.masterGain.gain.cancelScheduledValues(this.ctx.currentTime);
      this.masterGain.gain.setValueAtTime(0.75, this.ctx.currentTime);
    }

    if (this.stepInterval) clearInterval(this.stepInterval);
    this.isRunning = true;
    this.currentStep = 0;

    const stepDuration = (60 / this.bpm) / 4; // 16th notes
    this.tick();
    this.stepInterval = setInterval(() => this.tick(), stepDuration * 1000);
  }

  stop() {
    this.isRunning = false;
    if (this.stepInterval) clearInterval(this.stepInterval);
    this.stepInterval = null;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.3);
    }
  }

  resume() {
    if (this.ctx?.state === "suspended") this.ctx.resume();
    if (!this.isRunning) this.start();
  }

  async destroy() {
    this.stop();
    if (this.ctx) {
      await this.ctx.close();
      this.ctx = null;
    }
  }

  private tick() {
    if (!this.ctx || !this.cfg || !this.dryGain) return;
    const now = this.ctx.currentTime;
    const globalStep = this.currentStep;
    const step = globalStep % 16;
    // Which of the 4 bars we're in (cycles: 0,1,2,3,0,1,2,3,...)
    const bar = Math.floor(globalStep / 16) % 4;
    const stepDur = (60 / this.bpm) / 4;

    // Drums — always use 16-step pattern
    if (this.cfg.kickPattern[step])  this.playKick(now, stepDur);
    if (this.cfg.snarePattern[step]) this.playSnare(now, stepDur);
    if (this.cfg.hihatPattern[step]) this.playHihat(now, stepDur);

    // Melody — use bar-specific pattern for variety
    const melBar = this.melodyBars[bar] ?? this.melodyBars[0] ?? [];
    const melNote = melBar[step];
    if (melNote != null && melNote >= 0) {
      this.playMelody(now, stepDur * 1.8, melNote);
    }

    // Bass (every 2 steps) — use bar-specific bass pattern
    if (step % 2 === 0) {
      const bassBar = this.bassBars[bar] ?? this.bassBars[0] ?? [];
      const bassNote = bassBar[Math.floor(step / 2)];
      if (bassNote != null && bassNote >= 0) {
        this.playBass(now, stepDur * 2, bassNote);
      }
    }

    this.currentStep++;
  }

  private playKick(time: number, dur: number) {
    if (!this.ctx || !this.dryGain) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    const distortion = this.createDistortion(this.cfg!.distortion);

    osc.frequency.setValueAtTime(150, time);
    osc.frequency.exponentialRampToValueAtTime(40, time + 0.08);
    gain.gain.setValueAtTime(1.2, time);
    gain.gain.exponentialRampToValueAtTime(0.001, time + 0.35);

    osc.connect(gain);
    gain.connect(distortion);
    distortion.connect(this.dryGain);
    if (this.reverbNode) gain.connect(this.reverbNode);

    osc.start(time);
    osc.stop(time + 0.4);
  }

  private playSnare(time: number, dur: number) {
    if (!this.ctx || !this.dryGain) return;

    // Noise component
    const bufferSize = this.ctx.sampleRate * 0.2;
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) data[i] = Math.random() * 2 - 1;

    const noise = this.ctx.createBufferSource();
    noise.buffer = buffer;
    const noiseFilter = this.ctx.createBiquadFilter();
    noiseFilter.type = "bandpass";
    noiseFilter.frequency.value = 2000;
    noiseFilter.Q.value = 0.5;
    const noiseGain = this.ctx.createGain();
    noiseGain.gain.setValueAtTime(0.7, time);
    noiseGain.gain.exponentialRampToValueAtTime(0.001, time + 0.2);

    noise.connect(noiseFilter);
    noiseFilter.connect(noiseGain);
    noiseGain.connect(this.dryGain);

    // Tone component
    const osc = this.ctx.createOscillator();
    const oscGain = this.ctx.createGain();
    osc.frequency.setValueAtTime(200, time);
    osc.frequency.exponentialRampToValueAtTime(100, time + 0.1);
    oscGain.gain.setValueAtTime(0.5, time);
    oscGain.gain.exponentialRampToValueAtTime(0.001, time + 0.15);

    osc.connect(oscGain);
    oscGain.connect(this.dryGain);
    if (this.reverbNode) noiseGain.connect(this.reverbNode);

    noise.start(time);
    noise.stop(time + 0.25);
    osc.start(time);
    osc.stop(time + 0.2);
  }

  private playHihat(time: number, dur: number) {
    if (!this.ctx || !this.dryGain) return;

    const bufferSize = Math.floor(this.ctx.sampleRate * 0.08);
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) data[i] = Math.random() * 2 - 1;

    const noise = this.ctx.createBufferSource();
    noise.buffer = buffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = "highpass";
    filter.frequency.value = 7000;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.3, time);
    gain.gain.exponentialRampToValueAtTime(0.001, time + 0.07);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(this.dryGain);

    noise.start(time);
    noise.stop(time + 0.1);
  }

  private playMelody(time: number, dur: number, midi: number) {
    if (!this.ctx || !this.dryGain || !this.cfg) return;

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    const filter = this.ctx.createBiquadFilter();

    osc.type = this.style === "chiptune" ? "square" : "sawtooth";
    osc.frequency.value = midiToFreq(midi);

    filter.type = "lowpass";
    filter.frequency.setValueAtTime(this.cfg.filterFreq, time);
    filter.frequency.exponentialRampToValueAtTime(this.cfg.filterFreq * 0.5, time + dur * 0.8);

    gain.gain.setValueAtTime(0, time);
    gain.gain.linearRampToValueAtTime(0.18, time + 0.01);
    gain.gain.setValueAtTime(0.18, time + dur * 0.7);
    gain.gain.exponentialRampToValueAtTime(0.001, time + dur);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.dryGain);
    if (this.reverbNode) gain.connect(this.reverbNode);

    osc.start(time);
    osc.stop(time + dur + 0.05);
  }

  private playBass(time: number, dur: number, midi: number) {
    if (!this.ctx || !this.dryGain || !this.cfg) return;

    const osc = this.ctx.createOscillator();
    const sub = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    const filter = this.ctx.createBiquadFilter();

    osc.type = "sawtooth";
    osc.frequency.value = midiToFreq(midi);
    sub.type = "sine";
    sub.frequency.value = midiToFreq(midi - 12);

    filter.type = "lowpass";
    filter.frequency.value = 400;
    filter.Q.value = 2;

    gain.gain.setValueAtTime(0, time);
    gain.gain.linearRampToValueAtTime(0.3, time + 0.005);
    gain.gain.setValueAtTime(0.3, time + dur * 0.85);
    gain.gain.exponentialRampToValueAtTime(0.001, time + dur);

    osc.connect(filter);
    sub.connect(filter);
    filter.connect(gain);
    gain.connect(this.dryGain);

    osc.start(time);
    sub.start(time);
    osc.stop(time + dur + 0.05);
    sub.stop(time + dur + 0.05);
  }

  private createDistortion(amount: number): AudioNode {
    if (!this.ctx) throw new Error("No audio context");
    if (amount === 0) {
      const bypass = this.ctx.createGain();
      return bypass;
    }
    const waveshaper = this.ctx.createWaveShaper();
    const curve = new Float32Array(256);
    for (let i = 0; i < 256; i++) {
      const x = (i * 2) / 256 - 1;
      curve[i] = ((Math.PI + amount) * x) / (Math.PI + amount * Math.abs(x));
    }
    waveshaper.curve = curve;
    return waveshaper;
  }
}

// Map level properties to audio style
export function levelToStyle(bpm: number, difficulty: string, seed: number): TrackStyle {
  if (difficulty === "Insane") return "hardstyle";
  if (difficulty === "Hardcore") return "glitch";
  if (difficulty === "Hard") return "synthwave";
  if (bpm > 160) return "chiptune";
  return seed % 2 === 0 ? "synthwave" : "ambient";
}
