import { settings } from "./services";
type Score = {
  tempo: number;
  melody: number[];
  bass: number[];
  wave: OscillatorType;
  spacing: number;
};
const scores: Score[] = [
  {
    tempo: 82,
    melody: [62, 0, 65, 69, 67, 65, 62, 0, 60, 62, 65, 0, 64, 60, 57, 0],
    bass: [50, 46, 48, 45],
    wave: "triangle",
    spacing: 1,
  },
  {
    tempo: 102,
    melody: [62, 69, 69, 67, 65, 62, 65, 0, 67, 70, 69, 65, 64, 60, 62, 0],
    bass: [50, 46, 48, 45],
    wave: "triangle",
    spacing: 0.75,
  },
  {
    tempo: 94,
    melody: [69, 0, 72, 74, 0, 76, 72, 69, 67, 0, 69, 72, 67, 64, 62, 0],
    bass: [53, 57, 55, 50],
    wave: "sine",
    spacing: 0.75,
  },
  {
    tempo: 62,
    melody: [50, 0, 0, 57, 58, 0, 53, 0, 52, 0, 55, 0, 49, 0, 0, 0],
    bass: [38, 34, 36, 33],
    wave: "sine",
    spacing: 1,
  },
];
class Soundtrack {
  ctx?: AudioContext;
  master?: GainNode;
  music?: GainNode;
  fx?: GainNode;
  air?: GainNode;
  filter?: BiquadFilterNode;
  round = 0;
  step = 0;
  next = 0;
  timer = 0;
  private voiceActive = false;
  narrating(active: boolean) {
    this.voiceActive = active;
    this.apply();
  }
  start() {
    if (!this.ctx) {
      const c = (this.ctx = new AudioContext());
      this.master = c.createGain();
      this.master.connect(c.destination);
      this.music = c.createGain();
      this.fx = c.createGain();
      this.music.connect(this.master);
      this.fx.connect(this.master);
      const buffer = c.createBuffer(1, c.sampleRate * 3, c.sampleRate);
      const data = buffer.getChannelData(0);
      let prev = 0;
      for (let i = 0; i < data.length; i++) {
        prev = (prev + (Math.random() * 2 - 1) * 0.11) / 1.025;
        data[i] = prev;
      }
      const noise = c.createBufferSource();
      noise.buffer = buffer;
      noise.loop = true;
      this.filter = c.createBiquadFilter();
      this.filter.type = "lowpass";
      noise.connect(this.filter);
      this.air = c.createGain();
      this.filter.connect(this.air);
      this.air.connect(this.fx);
      noise.start();
      this.next = c.currentTime + 0.06;
      this.timer = window.setInterval(() => this.tick(), 100);
      this.apply();
    }
    void this.ctx.resume().catch(() => {});
    this.apply();
  }
  apply() {
    if (!this.ctx) return;
    let t = this.ctx.currentTime;
    this.master!.gain.setTargetAtTime(
      settings.mute ? 0 : settings.master,
      t,
      0.04,
    );
    this.music!.gain.setTargetAtTime(settings.music * (this.voiceActive ? 0.34 : 1), t, 0.12);
    this.fx!.gain.setTargetAtTime(settings.effects, t, 0.04);
    this.air!.gain.setTargetAtTime(this.round === 3 ? 0.09 : 0.2, t, 0.4);
    this.filter!.frequency.setTargetAtTime(
      this.round === 3 ? 240 : this.round === 2 ? 1700 : 730,
      t,
      0.25,
    );
  }
  scene(n: number) {
    this.round = n;
    this.step = 0;
    this.next = (this.ctx?.currentTime || 0) + 0.08;
    this.apply();
  }
  tone(
    note: number,
    time: number,
    length: number,
    vol: number,
    wave: OscillatorType,
    channel: GainNode | undefined,
    endNote?: number,
  ) {
    if (!this.ctx || !channel) return;
    const o = this.ctx.createOscillator(),
      g = this.ctx.createGain();
    const hz = (n: number) => 440 * 2 ** ((n - 69) / 12);
    o.type = wave;
    o.frequency.setValueAtTime(hz(note), time);
    if (endNote !== undefined)
      o.frequency.exponentialRampToValueAtTime(hz(endNote), time + length);
    g.gain.setValueAtTime(0.0001, time);
    g.gain.exponentialRampToValueAtTime(vol, time + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, time + length);
    o.connect(g);
    g.connect(channel);
    o.start(time);
    o.stop(time + length + 0.02);
    o.onended = () => {
      g.disconnect();
      o.disconnect();
    };
  }
  tick() {
    const c = this.ctx;
    if (!c || c.state !== "running") return;
    let s = scores[this.round] || scores[0];
    if (this.next < c.currentTime) this.next = c.currentTime + 0.03;
    while (this.next < c.currentTime + 0.2) {
      const i = this.step % 16,
        phrase = Math.floor(this.step / 16) % 4;
      const turnarounds = [
        [69, 67, 65, 62],
        [72, 70, 69, 62],
        [76, 74, 72, 69],
        [57, 53, 49, 50],
      ];
      const n =
          phrase % 2 && i >= 12 ? turnarounds[this.round][i - 12] : s.melody[i],
        beat = (60 / s.tempo) * s.spacing;
      if (n)
        this.tone(
          n,
          this.next,
          this.round === 3 ? 2.4 : 0.69,
          0.095,
          s.wave,
          this.music,
        );
      if (i % 4 === 0)
        this.tone(
          s.bass[i / 4],
          this.next,
          beat * 3.7,
          0.068,
          "triangle",
          this.music,
        );
      if (phrase >= 1 && i % 4 === 0) {
        const bass = s.bass[i / 4];
        this.tone(
          bass + 7,
          this.next + 0.03,
          beat * 2.9,
          0.027,
          "sine",
          this.music,
        );
        if (this.round === 3)
          this.tone(
            bass + 19,
            this.next + beat * 0.66,
            beat * 3,
            0.021,
            "sine",
            this.music,
          );
      }
      if (this.round === 2 && i % 2 === 1) {
        this.tone(
          s.bass[Math.floor(i / 4)] + (i % 4 === 1 ? 12 : 19),
          this.next + beat * 0.1,
          0.27,
          0.045,
          "triangle",
          this.music,
        );
        if (i % 4 === 3)
          this.tone(46, this.next + 0.08, 0.13, 0.052, "sine", this.music, 32);
      }
      if (this.round === 1 && i % 4 === 2)
        this.tone(42, this.next, 0.1, 0.045, "triangle", this.music, 29);
      if (this.round === 1 && i === 7)
        this.tone(38, this.next, 0.75, 0.023, "sawtooth", this.fx, 42);
      if (this.round === 2 && i === 13)
        this.tone(92, this.next, 0.23, 0.034, "sine", this.fx, 99);
      if (this.round === 3 && i === 9)
        this.tone(82, this.next, 0.55, 0.038, "sine", this.fx, 78);
      this.next += beat;
      this.step++;
    }
  }
  play(type: "step" | "collect" | "chest" | "victory" | "select") {
    if (!this.ctx) return;
    const t = this.ctx.currentTime,
      notes =
        type === "victory"
          ? [62, 65, 69, 74, 77, 81, 86]
          : type === "chest"
            ? [57, 62, 65, 69, 74]
            : type === "collect"
              ? [76, 83]
              : type === "step"
                ? [34]
                : [69, 74];
    notes.forEach((n, i) =>
      this.tone(
        n,
        t + i * 0.12,
        type === "step" ? 0.09 : type === "victory" ? 1 : 0.46,
        type === "step" ? 0.06 : 0.15,
        type === "step" ? "triangle" : "sine",
        type === "victory" ? this.music : this.fx,
        type === "step" ? 25 : undefined,
      ),
    );
  }
}
export const audio = new Soundtrack();
