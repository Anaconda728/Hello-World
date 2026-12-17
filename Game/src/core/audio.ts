/**
 * Procedural audio palette (GDD §9: "build a small original audio palette
 * early"). Everything is synthesised with WebAudio — no files to license.
 */
export class Audio {
  private ctx: AudioContext | null = null;
  private master!: GainNode;
  private rainGain!: GainNode;
  private humGain!: GainNode;
  private interiorFilter!: BiquadFilterNode;
  volume = 0.7;

  /** Must be called from a user gesture (browser autoplay rules). */
  start(): void {
    if (this.ctx) {
      void this.ctx.resume();
      return;
    }
    const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AC) return;
    const ctx = (this.ctx = new AC());
    this.master = ctx.createGain();
    this.master.gain.value = this.volume;
    this.interiorFilter = ctx.createBiquadFilter();
    this.interiorFilter.type = "lowpass";
    this.interiorFilter.frequency.value = 18000;
    this.interiorFilter.connect(this.master);
    this.master.connect(ctx.destination);

    // Rain: filtered white noise
    const rain = this.noise(4, "white");
    const hp = ctx.createBiquadFilter();
    hp.type = "highpass";
    hp.frequency.value = 900;
    const lp = ctx.createBiquadFilter();
    lp.type = "lowpass";
    lp.frequency.value = 7000;
    this.rainGain = ctx.createGain();
    this.rainGain.gain.value = 0.16;
    rain.connect(hp).connect(lp).connect(this.rainGain).connect(this.interiorFilter);
    rain.start();

    // City hum: brown noise, low-passed, plus a faint mains tone
    const hum = this.noise(6, "brown");
    const hlp = ctx.createBiquadFilter();
    hlp.type = "lowpass";
    hlp.frequency.value = 260;
    this.humGain = ctx.createGain();
    this.humGain.gain.value = 0.35;
    hum.connect(hlp).connect(this.humGain).connect(this.interiorFilter);
    hum.start();
    const mains = ctx.createOscillator();
    mains.frequency.value = 50;
    const mg = ctx.createGain();
    mg.gain.value = 0.012;
    mains.connect(mg).connect(this.interiorFilter);
    mains.start();
  }

  private noise(seconds: number, kind: "white" | "brown"): AudioBufferSourceNode {
    const ctx = this.ctx!;
    const buf = ctx.createBuffer(1, ctx.sampleRate * seconds, ctx.sampleRate);
    const d = buf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < d.length; i++) {
      const w = Math.random() * 2 - 1;
      if (kind === "white") d[i] = w;
      else {
        last = (last + 0.02 * w) / 1.02;
        d[i] = last * 3.5;
      }
    }
    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.loop = true;
    return src;
  }

  setRain(on: boolean): void {
    if (this.ctx) this.rainGain.gain.setTargetAtTime(on ? 0.16 : 0.0, this.ctx.currentTime, 0.8);
  }

  /** Muffle the street when indoors. */
  setIndoors(indoors: boolean): void {
    if (this.ctx) this.interiorFilter.frequency.setTargetAtTime(indoors ? 900 : 18000, this.ctx.currentTime, 0.3);
  }

  private blip(freq: number, dur: number, type: OscillatorType, gain: number, when = 0, slideTo?: number): void {
    if (!this.ctx) return;
    const t = this.ctx.currentTime + when;
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(this.master);
    o.start(t);
    o.stop(t + dur + 0.02);
  }

  footstep(): void {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const src = this.noise(0.08, "white");
    const f = this.ctx.createBiquadFilter();
    f.type = "bandpass";
    f.frequency.value = 600 + Math.random() * 500;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.12, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.07);
    src.loop = false;
    src.connect(f).connect(g).connect(this.interiorFilter);
    src.start(t);
    src.stop(t + 0.09);
  }

  ui(): void {
    this.blip(880, 0.06, "square", 0.04);
  }
  money(): void {
    this.blip(1320, 0.08, "triangle", 0.08);
    this.blip(1760, 0.12, "triangle", 0.08, 0.07);
  }
  chime(): void {
    // konbini door chime: two notes
    this.blip(988, 0.35, "sine", 0.08);
    this.blip(784, 0.5, "sine", 0.08, 0.28);
  }
  door(): void {
    this.blip(140, 0.25, "sawtooth", 0.05, 0, 70);
  }
  hack(): void {
    for (let i = 0; i < 5; i++) this.blip(600 + Math.random() * 1400, 0.05, "square", 0.03, i * 0.06);
  }
  alarm(): void {
    for (let i = 0; i < 6; i++) this.blip(900, 0.28, "sawtooth", 0.06, i * 0.5, 600);
  }
  caught(): void {
    this.blip(220, 0.7, "sawtooth", 0.1, 0, 90);
  }
  shutter(): void {
    for (let i = 0; i < 8; i++) this.blip(90 + Math.random() * 40, 0.12, "sawtooth", 0.05, i * 0.1);
  }
}
