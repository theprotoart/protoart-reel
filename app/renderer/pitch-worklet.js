// (1.12) The preview's pitch shifter for a clip with its pitch moved (semitones), its timing kept: two read heads
// slide through a short delay line at the pitch ratio, each faded in and out (sin²) half a window apart so their sum
// stays level. Light enough to run on many clips at once; the export uses the finer offline shift (lib/stretch.js).
class PitchShift extends AudioWorkletProcessor {
  static get parameterDescriptors() { return [{ name: 'ratio', defaultValue: 1, minValue: 0.25, maxValue: 4, automationRate: 'k-rate' }]; }
  constructor() {
    super();
    this.W = Math.round(sampleRate * 0.05); // a 50 ms window
    this.B = 1 << 15; // the delay line (well over two windows)
    this.buf = [new Float32Array(this.B), new Float32Array(this.B)];
    this.w = 0; this.ph = 0;
  }
  process(inputs, outputs, params) {
    const inp = inputs[0], out = outputs[0];
    if (!out || !out.length) return true;
    const n = out[0].length, r = params.ratio[0], B = this.B, W = this.W, mask = B - 1;
    const chs = Math.min(2, out.length);
    const step = (1 - r) / W;
    for (let i = 0; i < n; i++) {
      for (let c = 0; c < 2; c++) {
        const x = inp && inp.length ? (inp[Math.min(c, inp.length - 1)][i] || 0) : 0;
        this.buf[c][this.w] = x;
      }
      const p1 = this.ph, p2 = (this.ph + 0.5) % 1;
      const d1 = p1 * W, d2 = p2 * W;
      const g1 = Math.sin(Math.PI * p1) ** 2, g2 = Math.sin(Math.PI * p2) ** 2;
      for (let c = 0; c < chs; c++) {
        const b = this.buf[c];
        const rd = d => { const pos = this.w - d - 1 + B, k = Math.floor(pos), f = pos - k; return b[k & mask] * (1 - f) + b[(k + 1) & mask] * f; };
        out[c][i] = g1 * rd(d1) + g2 * rd(d2);
      }
      this.w = (this.w + 1) & mask;
      this.ph += step; this.ph -= Math.floor(this.ph); // 0…1
    }
    return true;
  }
}
registerProcessor('reel-pitch', PitchShift);
