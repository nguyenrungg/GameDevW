/** Small signal toolbox. Every function is deterministic, so a build always gives the same sounds. */
export const SR = 48000;
const TAU = Math.PI * 2;

export function random(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), a | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const make = (seconds, f) => Float32Array.from({ length: Math.round(seconds * SR) }, (_, i) => f(i / SR, i));
export const noise = (seconds, seed) => { const r = random(seed); return make(seconds, () => r() * 2 - 1); };
export const mul = (a, f) => (typeof f === "number" ? a.map((v) => v * f) : a.map((v, i) => v * f(i / SR)));
/** Adds layers given as [signal, gain, start]; the result is as long as the longest. */
export function mix(...layers) {
  const out = new Float32Array(Math.max(...layers.map(([a, , at = 0]) => a.length + Math.round(at * SR))));
  for (const [a, gain = 1, at = 0] of layers) { const o = Math.round(at * SR); for (let i = 0; i < a.length; i++) out[o + i] += a[i] * gain; }
  return out;
}
/** Rises in `attack` seconds, then falls to 1/e every `decay` seconds. */
export const hit = (attack, decay) => (t) => (t < attack ? t / attack : Math.exp(-(t - attack) / decay));
/** Straight lines between [time, value] points. */
export const line = (...points) => (t) => {
  let [t0, v0] = points[0];
  for (const [t1, v1] of points) { if (t < t1) return v0 + ((v1 - v0) * (t - t0)) / (t1 - t0); t0 = t1; v0 = v1; }
  return v0;
};
const at = (f, t) => (typeof f === "function" ? f(t) : f);

/** State variable filter: "low", "high" or "band". The cutoff may change over time. `loop` gives a result without a seam. */
export function filter(a, type, cutoff, q = 0.7, loop = false) {
  const out = new Float32Array(a.length);
  let s1 = 0, s2 = 0;
  for (let pass = loop ? 0 : 1; pass < 2; pass++) {
    for (let i = 0; i < a.length; i++) {
      const g = Math.tan((Math.PI * Math.min(20000, Math.max(10, at(cutoff, i / SR)))) / SR), k = 1 / q, d = 1 / (1 + g * (g + k));
      const v3 = a[i] - s2, v1 = d * (s1 + g * v3), v2 = s2 + g * v1;
      s1 = 2 * v1 - s1; s2 = 2 * v2 - s2;
      out[i] = type === "low" ? v2 : type === "band" ? v1 * k : a[i] - k * v1 - v2;
    }
  }
  return out;
}

/** Oscillator with a frequency that may change over time. Shapes: sine, saw, square, tri. */
export function osc(seconds, freq, shape = "sine", phase = 0) {
  let p = phase;
  return make(seconds, (t) => {
    p = (p + at(freq, t) / SR) % 1;
    return shape === "sine" ? Math.sin(TAU * p) : shape === "saw" ? 2 * p - 1 : shape === "square" ? (p < 0.5 ? 1 : -1) : 1 - 4 * Math.abs(p - 0.5);
  });
}

/** A struck body: tones [frequency, gain, decay] that ring out. */
export const strike = (seconds, tones) => make(seconds, (t) => {
  let v = 0;
  for (const [f, g, d] of tones) v += g * Math.exp(-t / d) * Math.sin(TAU * f * t);
  return v * Math.min(1, t / 0.0008);
});

export const drive = (a, amount) => a.map((v) => Math.tanh(v * amount));

/** Room echo from four combs and two all-passes. */
export function room(a, seconds, wet, tone = 3500) {
  const input = filter(mix([a], [new Float32Array(Math.round((a.length / SR + seconds) * SR))]), "low", tone);
  const sum = new Float32Array(input.length);
  for (const d of [1687, 1931, 2203, 2521]) {
    const line = new Float32Array(d), fb = Math.pow(0.001, d / SR / seconds);
    let damp = 0;
    for (let i = 0; i < input.length; i++) { const v = line[i % d]; damp += (v - damp) * 0.6; line[i % d] = input[i] + damp * fb; sum[i] += v * 0.25; }
  }
  for (const d of [241, 83]) {
    const line = new Float32Array(d);
    for (let i = 0; i < sum.length; i++) { const v = line[i % d], x = sum[i]; line[i % d] = x + v * 0.6; sum[i] = v - line[i % d] * 0.6; }
  }
  return mix([a, 1], [sum, wet]);
}

/** Fades both ends, so that no clip starts or stops with a click. */
export function edges(a, fadeIn = 0.001, fadeOut = 0.03) {
  const n = a.length / SR;
  return mul(a, (t) => Math.min(1, t / fadeIn, Math.max(0, (n - t) / fadeOut)));
}

/** Loudness of the loudest tenth of a second, in dB. `a` may be a list of channels. */
export function loudest(channels) {
  const n = channels[0].length, w = Math.min(n, SR / 10);
  let sum = 0, best = 0;
  for (let i = 0; i < n; i++) {
    for (const c of channels) sum += c[i] ** 2 - (i >= w ? c[i - w] ** 2 : 0);
    best = Math.max(best, sum);
  }
  return 10 * Math.log10(best / w / channels.length + 1e-12);
}
