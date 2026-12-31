/**
 * All sounds of the game, made from noise and tones. Nothing here is recorded or taken from elsewhere.
 * Each entry: `level` is the loudness of its loudest tenth of a second in dB; loops are stereo and have no seam.
 */
import { drive, edges, filter, hit, line, make, mix, mul, noise, osc, random, room, strike } from "./dsp.mjs";

const TAU = Math.PI * 2;
/** A moment of silence first: the codec smears a sudden start a little to the front. */
const LEAD_IN = 0.004;
const sounds = {};
const one = (name, level, make) => { sounds[name] = { level, make: () => [mix([edges(make()), 1, LEAD_IN])] }; };
const loop = (name, level, make) => { sounds[name] = { level, loop: true, make }; };

// ---- feet --------------------------------------------------------------------------------------------------------
for (let i = 1; i <= 4; i++) {
  const r = random(i * 97), v = (x, by = 0.12) => x * (1 + (r() * 2 - 1) * by);
  const [a, b, c, late, seed] = [v(170), v(410), v(1150, 0.2), v(0.055, 0.3), i * 31];
  one(`step-hard-${i}`, -20, () => room(mix(
    [strike(0.16, [[a, 0.9, 0.022], [b, 0.45, 0.012], [c, 0.22, 0.006]])],
    [mul(filter(noise(0.05, seed), "band", 2600, 1), hit(0.0008, 0.007)), 0.9],
    [mul(filter(noise(0.1, seed + 1), "band", 1700, 0.8), hit(0.012, 0.018)), 0.3, late],
  ), 0.25, 0.25));
  one(`step-soft-${i}`, -25, () => mix(
    [strike(0.16, [[v(85), 1, 0.03], [v(150), 0.4, 0.018]])],
    [mul(filter(noise(0.14, seed + 2), "low", 700), hit(0.006, 0.026)), 1.1],
    [mul(filter(noise(0.12, seed + 3), "band", 2200, 0.6), hit(0.02, 0.02)), 0.12, late],
  ));
  one(`step-metal-${i}`, -20, () => room(mix(
    [strike(0.4, [[v(142), 0.8, 0.05], [v(318), 0.5, 0.09], [v(747), 0.3, 0.11], [v(1290), 0.16, 0.08], [v(2110), 0.1, 0.06], [v(3170), 0.05, 0.04]])],
    [mul(filter(noise(0.04, seed + 4), "high", 1800), hit(0.0006, 0.006)), 0.5],
  ), 0.4, 0.3));
}
one("land", -17, () => room(mix(
  [strike(0.3, [[72, 1, 0.06], [135, 0.6, 0.04], [300, 0.3, 0.02]])],
  [mul(filter(noise(0.2, 5), "low", 1300), hit(0.002, 0.035)), 0.9],
), 0.3, 0.25));
one("pickup", -22, () => mix(
  [strike(0.2, [[620, 0.4, 0.03], [1480, 0.3, 0.05], [2650, 0.15, 0.03]])],
  [mul(filter(noise(0.12, 8), "band", 1900, 0.8), hit(0.01, 0.03)), 0.7],
  [strike(0.15, [[880, 0.3, 0.03], [2210, 0.2, 0.03]]), 0.8, 0.07],
));

// ---- weapons and wounds ------------------------------------------------------------------------------------------
one("swing", -20, () => mul(filter(noise(0.32, 11), "band", line([0, 500], [0.12, 2100], [0.32, 420]), 1.6), line([0, 0], [0.11, 1], [0.32, 0])));
one("shot", -9, () => room(drive(mix(
  [mul(noise(0.3, 12), hit(0.0003, 0.012)), 1.6],
  [mul(filter(noise(0.4, 13), "low", line([0, 5200], [0.2, 500])), hit(0.001, 0.07)), 1.8],
  [mul(osc(0.3, line([0, 190], [0.09, 48], [0.3, 40])), hit(0.001, 0.055)), 1.5],
), 1.7), 0.9, 0.5));
one("throw", -24, () => mul(filter(noise(0.26, 14), "band", line([0, 380], [0.12, 1250], [0.26, 600]), 1.1), line([0, 0], [0.09, 1], [0.26, 0])));
one("blast", -7, () => room(drive(mix(
  [mul(osc(1.3, line([0, 95], [0.25, 38], [1.3, 24])), hit(0.002, 0.32)), 1.9],
  [mul(filter(noise(1.3, 15), "low", line([0, 6500], [0.15, 1400], [1.3, 160])), hit(0.001, 0.22)), 2],
  [mul(filter(noise(1.3, 16), "band", 2600, 1), (t) => Math.exp(-t / 0.3) * (random(Math.floor(t * 90))() > 0.8 ? 1 : 0)), 0.35, 0.12],
), 1.6), 1.7, 0.6, 2200));
one("stun", -12, () => room(mix(
  [mul(filter(noise(0.2, 17), "low", 6000), hit(0.001, 0.02)), 1.1],
  [mul(osc(1.4, 3150), (t) => Math.exp(-t / 0.4) * 0.35)], [mul(osc(1.4, 3172), (t) => Math.exp(-t / 0.45) * 0.3)],
  [mul(osc(0.4, line([0, 160], [0.1, 60], [0.4, 50])), hit(0.001, 0.08)), 1],
), 1, 0.4));
one("smoke", -19, () => mul(filter(noise(2.2, 18), "band", line([0, 3800], [0.4, 2300], [2.2, 1200]), 0.6), line([0, 0], [0.03, 1], [0.5, 0.6], [2.2, 0])));
one("wound", -16, () => mix(
  [mul(filter(noise(0.18, 19), "low", 900), hit(0.001, 0.028)), 1.4],
  [strike(0.2, [[95, 1, 0.04], [210, 0.5, 0.02]])],
  [mul(filter(noise(0.1, 20), "band", 3000, 1), hit(0.001, 0.01)), 0.35],
));
/** The same for the player's own body: heavier, with a short ringing. */
one("hurt", -13, () => mix(
  [strike(0.5, [[62, 1.2, 0.09], [118, 0.7, 0.05]])],
  [mul(filter(noise(0.25, 21), "low", 1100), hit(0.001, 0.04)), 1.2],
  [mul(osc(0.6, 2350), (t) => 0.05 * Math.min(1, t / 0.05) * Math.exp(-t / 0.18))],
));

// ---- people ------------------------------------------------------------------------------------------------------
one("downed", -17, () => room(mix(
  [mul(filter(osc(0.9, line([0, 290], [0.9, 92]), "saw"), "low", line([0, 1500], [0.9, 260])), line([0, 0], [0.03, 1], [0.9, 0])), 0.8],
  [strike(0.4, [[66, 1, 0.09], [140, 0.5, 0.05]]), 1, 0.42],
), 0.7, 0.35));
one("help", -16, () => room(mix(...[0, 0.17, 0.34].map((s) => [mul(osc(0.13, 940, "tri"), hit(0.004, 0.06)), 1, s]), ...[0, 0.17, 0.34].map((s) => [mul(osc(0.13, 1410), hit(0.004, 0.04)), 0.4, s])), 0.4, 0.3));
one("ghost", -19, () => room(mix(...[[392, 0], [311, 0.22], [233, 0.44]].map(([f, s]) => [mul(osc(0.9, (t) => f * (1 + 0.006 * Math.sin(TAU * 5 * t))), (t) => Math.min(1, t / 0.08) * Math.exp(-t / 0.3)), 1, s])), 1.5, 0.7));
const chime = (notes, gap, ring = 0.22) => room(mix(...notes.flatMap((f, i) => [[strike(ring * 4, [[f, 1, ring], [f * 2, 0.35, ring * 0.6], [f * 3.01, 0.12, ring * 0.3]]), 1, i * gap]])), 0.6, 0.3);
one("revived", -18, () => chime([392, 523.3, 659.3], 0.11));

// ---- machines ----------------------------------------------------------------------------------------------------
one("power-off", -12, () => room(mix(
  [strike(0.3, [[110, 1, 0.05], [240, 0.6, 0.03], [900, 0.3, 0.012]]), 1.2],
  [mul(filter(osc(1.7, line([0, 118], [0.3, 104], [1.7, 21]), "saw"), "low", line([0, 1700], [1.7, 90])), line([0, 0.9], [1.7, 0])), 0.8],
  [mul(filter(noise(1.7, 22), "low", line([0, 2200], [1.7, 120])), line([0, 0.4], [1.7, 0])), 0.7],
), 1.2, 0.4));
one("power-on", -14, () => room(mix(
  [strike(0.3, [[130, 1, 0.05], [310, 0.6, 0.03], [1200, 0.3, 0.012]]), 1.2],
  [mul(filter(osc(1.3, line([0, 28], [0.9, 100], [1.3, 100]), "saw"), "low", line([0, 160], [1, 1200])), line([0, 0], [0.6, 0.8], [1.3, 0])), 0.7],
  ...[0.34, 0.46, 0.75].map((s) => [mul(filter(noise(0.05, 40 + s * 100), "band", 4200, 2), hit(0.0005, 0.012)), 0.7, s]),
), 0.7, 0.3));
one("broken", -14, () => {
  const r = random(23);
  const sparks = Array.from({ length: 13 }, (_, i) => [mul(filter(noise(0.09, 50 + i), "band", 2500 + r() * 4500, 1.2), hit(0.0004, 0.006 + r() * 0.02)), 0.5 + r(), r() ** 1.6 * 0.95]);
  return room(mix(...sparks, [mul(drive(osc(0.5, 100, "saw"), 3), (t) => (Math.sin(TAU * 17 * t) > 0.1 ? 0.28 : 0) * Math.exp(-t / 0.25))]), 0.5, 0.3);
});
one("repaired", -18, () => mix(
  ...[0, 0.075, 0.15].map((s) => [strike(0.1, [[1900, 0.4, 0.01], [3400, 0.3, 0.007], [700, 0.4, 0.012]]), 0.8, s]),
  [chime([587.3, 880], 0.1, 0.16), 0.8, 0.26],
));

// ---- signs of the match ------------------------------------------------------------------------------------------
one("task-done", -18, () => chime([523.3, 784, 1046.5], 0.085));
one("ui-open", -30, () => mix([strike(0.12, [[880, 0.4, 0.02], [1760, 0.15, 0.015]])], [strike(0.12, [[1320, 0.4, 0.025], [2640, 0.12, 0.015]]), 1, 0.045]));
one("ui-close", -31, () => mix([strike(0.12, [[1320, 0.35, 0.018], [2640, 0.1, 0.012]])], [strike(0.12, [[880, 0.4, 0.025]]), 1, 0.04]));
one("skill-ready", -28, () => mix([strike(0.4, [[1175, 0.4, 0.07], [2350, 0.15, 0.05]])], [strike(0.4, [[1760, 0.4, 0.1], [3520, 0.1, 0.05]]), 1, 0.07]));
one("alert", -22, () => mix([mul(osc(0.7, 620), line([0, 0], [0.02, 0.5], [0.16, 0.4], [0.2, 0], [0.7, 0]))], [mul(osc(0.7, 465), line([0, 0], [0.26, 0], [0.28, 0.5], [0.46, 0.4], [0.6, 0], [0.7, 0]))], [mul(osc(0.7, 930), line([0, 0], [0.02, 0.14], [0.18, 0], [0.28, 0.12], [0.5, 0], [0.7, 0]))]));
one("click", -26, () => strike(0.06, [[1350, 0.6, 0.006], [2700, 0.3, 0.004], [420, 0.4, 0.008]]));
one("mini-tick", -30, () => strike(0.05, [[1850, 0.5, 0.006], [3300, 0.2, 0.003], [640, 0.3, 0.007]]));
one("mini-good", -22, () => chime([659.3, 987.8], 0.07, 0.12));
one("mini-bad", -23, () => mix([mul(osc(0.16, 233, "tri"), hit(0.004, 0.07)), 0.9], [mul(osc(0.24, 185, "tri"), hit(0.004, 0.1)), 0.9, 0.12]));
one("meeting", -13, () => room(mix(...[0, 0.42, 0.84].flatMap((s) => [
  [mul(filter(osc(0.2, 622, "square"), "low", 2400), line([0, 0], [0.01, 1], [0.17, 1], [0.2, 0])), 0.5, s],
  [mul(filter(osc(0.2, 466, "square"), "low", 2400), line([0, 0], [0.01, 1], [0.17, 1], [0.2, 0])), 0.5, s + 0.2],
])), 0.8, 0.35));
/** The same for every outcome, so that the vote is not given away before the text. */
one("meeting-end", -15, () => room(mix(
  [strike(1.2, [[98, 1, 0.3], [196, 0.6, 0.22], [294, 0.3, 0.16], [587, 0.12, 0.1]])],
  [mul(filter(noise(0.1, 24), "low", 1400), hit(0.001, 0.015)), 0.7],
), 1.2, 0.5));
const chord = (seconds, notes, cut) => mix(...notes.map((f, i) => [mul(filter(mix([osc(seconds, f, "saw", i * 0.13)], [osc(seconds, f * 1.004, "saw", i * 0.31)]), "low", cut), line([0, 0], [0.05, 1], [seconds * 0.5, 0.7], [seconds, 0])), 0.4]));
one("win", -14, () => room(mix([chord(0.34, [196, 246.9, 293.7], 1500), 1, 0], [chord(0.34, [220, 277.2, 329.6], 1700), 1, 0.3], [chord(1.9, [146.8, 293.7, 370, 440, 587.3], 2100), 1.1, 0.6]), 1.4, 0.4));
one("lose", -14, () => room(mix([chord(0.8, [146.8, 174.6, 220], 900), 1, 0], [chord(0.8, [130.8, 155.6, 207.7], 750), 1, 0.65], [chord(2.4, [73.4, 110, 146.8, 155.6], 620), 1.3, 1.3]), 1.8, 0.5));

// ---- the boss ----------------------------------------------------------------------------------------------------
/** A throat of metal: a rough buzz through three moving resonances. `pitch` and `open` are curves, `rough` is the speed of the rattle. */
function voice(seconds, seed, pitch, open, shape, rough = 27) {
  const jitter = filter(noise(seconds, seed), "low", 14), flutter = filter(noise(seconds, seed + 1), "low", 30);
  let i = 0;
  const wobble = (t) => pitch(t) * (1 + 1.6 * jitter[Math.min(jitter.length - 1, i++)]);
  const cords = drive(mix([osc(seconds, wobble, "saw")], [osc(seconds, (t) => pitch(t) * 0.503, "saw"), 0.8], [filter(noise(seconds, seed + 2), "band", 900, 0.5), 0.9]), 2);
  const rattle = make(seconds, (t, n) => 0.62 + 0.38 * Math.sin(TAU * rough * t + 9 * flutter[n]));
  const throat = mix(
    [filter(cords, "band", (t) => 260 + 330 * open(t), 3), 1.3], [filter(cords, "band", (t) => 700 + 720 * open(t), 4), 0.9],
    [filter(cords, "band", (t) => 2100 + 900 * open(t), 5), 0.4], [filter(cords, "low", 170), 1],
  );
  return drive(throat.map((v, n) => v * rattle[n] * shape(n / 48000)), 1.8);
}
one("boss-roar", -7, () => room(voice(2, 61, line([0, 62], [0.35, 104], [1.2, 82], [2, 40]), line([0, 0.1], [0.4, 1], [1.3, 0.8], [2, 0.1]), line([0, 0], [0.12, 0.8], [0.5, 1], [1.4, 0.85], [2, 0])), 1.8, 0.5, 2600));
/** From far away: only the low part comes through the walls. */
one("boss-far", -14, () => room(filter(voice(2, 62, line([0, 58], [0.5, 96], [2, 38]), line([0, 0.1], [0.5, 0.9], [2, 0.1]), line([0, 0], [0.3, 1], [1.3, 0.8], [2, 0])), "low", 480), 2.6, 1.1, 700));
one("boss-growl-1", -17, () => room(voice(1.3, 63, line([0, 44], [0.6, 53], [1.3, 38]), line([0, 0.1], [0.6, 0.35], [1.3, 0.05]), line([0, 0], [0.3, 1], [0.9, 0.7], [1.3, 0]), 19), 0.9, 0.35, 1800));
one("boss-growl-2", -17, () => room(voice(1.6, 64, line([0, 52], [0.4, 40], [1.1, 47], [1.6, 35]), line([0, 0.3], [0.8, 0.1], [1.2, 0.4], [1.6, 0]), line([0, 0], [0.2, 0.9], [0.75, 0.35], [1.1, 1], [1.6, 0]), 16), 0.9, 0.35, 1800));
for (let i = 1; i <= 3; i++) one(`boss-step-${i}`, -11, () => room(mix(
  [mul(osc(0.4, line([0, 82 + i * 4], [0.1, 44], [0.4, 34])), hit(0.002, 0.09)), 1.5],
  [strike(0.5, [[205 + i * 9, 0.4, 0.06], [512 - i * 14, 0.25, 0.08], [1130 + i * 37, 0.12, 0.06], [1890, 0.06, 0.05]])],
  [mul(filter(noise(0.2, 70 + i), "low", 1000), hit(0.001, 0.03)), 0.9],
), 0.7, 0.35));
// Warnings end exactly when the blow falls: 0.8, 1 and 1.6 seconds (matchConfig.boss.attacks).
one("boss-slam-warn", -13, () => mix(
  [voice(0.8, 65, line([0, 58], [0.8, 128]), line([0, 0.1], [0.8, 0.9]), line([0, 0], [0.15, 0.7], [0.72, 1], [0.8, 0]), 24)],
  [mul(filter(noise(0.8, 66), "band", line([0, 300], [0.8, 1500]), 1.2), line([0, 0], [0.75, 0.8], [0.8, 0])), 0.8],
));
one("boss-charge-warn", -13, () => mix(
  [mul(filter(osc(1, line([0, 48], [1, 250]), "saw"), "low", line([0, 350], [1, 3000])), line([0, 0], [0.2, 0.6], [0.95, 1], [1, 0])), 0.9],
  ...[0.06, 0.4, 0.7].map((s, i) => [mul(filter(noise(0.18, 80 + i), "band", 1500, 1.5), line([0, 0], [0.06, 1], [0.18, 0])), 0.9, s]),
));
one("boss-pulse-warn", -12, () => {
  const rate = (t) => 5 * t + 5 * t * t; // beats come faster and faster
  return mix(
    [mul(osc(1.6, line([0, 180], [1.6, 760])), (t) => (0.35 + 0.65 * Math.abs(Math.sin(TAU * rate(t) / 2))) * Math.min(1, t / 0.2) * Math.min(1, (1.6 - t) / 0.03)), 0.6],
    [mul(osc(1.6, line([0, 271], [1.6, 1140]), "tri"), (t) => (t / 1.6) * Math.min(1, (1.6 - t) / 0.03)), 0.35],
    [mul(osc(1.6, line([0, 42], [1.6, 74])), line([0, 0], [1.5, 1], [1.6, 0])), 1],
  );
});
one("boss-slam", -7, () => room(drive(mix(
  [mul(osc(0.8, line([0, 105], [0.12, 42], [0.8, 28])), hit(0.001, 0.2)), 2],
  [mul(filter(noise(0.6, 85), "low", line([0, 3800], [0.3, 400])), hit(0.001, 0.08)), 1.7],
  [strike(0.8, [[310, 0.5, 0.12], [688, 0.3, 0.14], [1505, 0.15, 0.1]])],
  ...[0.12, 0.2, 0.27, 0.36, 0.5].map((s, i) => [mul(filter(noise(0.06, 90 + i), "band", 1300 + i * 330, 2), hit(0.001, 0.012)), 0.5, s]),
), 1.5), 1.2, 0.45, 2400));
one("boss-charge", -10, () => room(mix(
  [mul(filter(noise(0.6, 86), "band", line([0, 500], [0.12, 1700], [0.6, 300]), 0.9), line([0, 0], [0.08, 1], [0.6, 0])), 1.3],
  [strike(0.6, [[74, 1, 0.12], [262, 0.5, 0.09], [590, 0.3, 0.1]])],
), 0.8, 0.35));
one("boss-pulse", -7, () => room(drive(mix(
  [mul(osc(1.5, line([0, 520], [0.12, 70], [1.5, 26])), hit(0.001, 0.4)), 1.7],
  [mul(osc(1.5, (t) => 90 + 60 * Math.sin(TAU * 37 * t), "saw"), hit(0.002, 0.25)), 0.6],
  [mul(filter(noise(1.5, 87), "band", line([0, 5200], [0.8, 300]), 0.8), hit(0.004, 0.25)), 1.3],
), 1.5), 1.8, 0.55, 2600));
/** Released: three calls of a siren over a rumble. */
one("release", -11, () => room(mix(
  [mul(filter(osc(3, (t) => 330 + 210 * Math.min(1, (t % 1) / 0.55), "saw"), "low", 1900), (t) => Math.min(1, (t % 1) / 0.05, (1 - (t % 1)) / 0.2)), 0.55],
  [mul(filter(osc(3, (t) => 247 + 157 * Math.min(1, (t % 1) / 0.55), "saw"), "low", 1500), (t) => Math.min(1, (t % 1) / 0.05, (1 - (t % 1)) / 0.2)), 0.4],
  [mul(osc(3, 41), line([0, 0], [0.5, 1], [2.4, 1], [3, 0])), 0.7],
), 1.7, 0.5));

// ---- the cell and the awakening ----------------------------------------------------------------------------------------
const swell = (seconds, at) => line([0, 0], [seconds * at, 1], [seconds, 0]);
/** An alarm of two tones over a heavy door that begins to move. */
one("cell-open", -13, () => room(mix(
  ...[0, 0.5, 1, 1.5].map((s, i) => [mul(filter(osc(0.42, i % 2 ? 392 : 523, "saw"), "low", 1700), line([0, 0], [0.02, 1], [0.34, 0.9], [0.42, 0])), 0.45, s]),
  [mul(filter(noise(2.3, 301), "band", line([0, 160], [2.3, 330]), 2), (t) => Math.min(1, t / 0.4, (2.3 - t) / 0.5) * (0.7 + 0.3 * Math.sin(TAU * 11 * t))), 1.6],
  [strike(0.6, [[58, 1, 0.14], [173, 0.5, 0.1], [421, 0.25, 0.07]]), 1.1],
), 1.6, 0.45));
one("cell-stop", -14, () => room(mix(
  [strike(0.9, [[52, 1.2, 0.16], [146, 0.7, 0.12], [388, 0.35, 0.1], [903, 0.15, 0.06]])],
  [mul(filter(noise(0.5, 302), "low", line([0, 2600], [0.5, 200])), hit(0.001, 0.09)), 1.2],
  [strike(0.8, [[523, 0.35, 0.16], [784, 0.25, 0.14]]), 0.8, 0.3],
), 1.2, 0.4));
one("layer-down", -15, () => room(mix(
  ...[[440, 0], [349, 0.16], [262, 0.32]].map(([f, s]) => [mul(filter(osc(0.22, f, "saw"), "low", 1500), hit(0.004, 0.09)), 0.7, s]),
  [mul(filter(noise(0.5, 303), "band", 2400, 1.4), (t) => Math.exp(-t / 0.16) * (Math.sin(TAU * 27 * t) > 0 ? 1 : 0.1)), 0.7, 0.1],
), 0.9, 0.35));
one("layer-up", -17, () => chime([262, 349.2, 440, 587.3], 0.08, 0.14));
/** Pressure builds, breaks, and leaves a low chord behind. */
one("awaken", -8, () => room(drive(mix(
  [mul(filter(noise(0.75, 304), "band", line([0, 180], [0.75, 3600]), 1.1), line([0, 0], [0.68, 1], [0.75, 0])), 1],
  [mul(osc(0.75, line([0, 48], [0.75, 210]), "saw"), line([0, 0], [0.7, 0.55], [0.75, 0])), 0.8],
  [mul(osc(1.7, line([0, 130], [0.2, 44], [1.7, 30])), hit(0.002, 0.42)), 2, 0.74],
  [mul(filter(noise(1.2, 305), "low", line([0, 6000], [0.4, 700], [1.2, 150])), hit(0.001, 0.2)), 1.5, 0.74],
  ...[98, 116.5, 146.8, 233].map((f, i) => [mul(filter(osc(1.9, (t) => f * (1 + 0.004 * Math.sin(TAU * (4 + i) * t)), "saw"), "low", line([0, 2300], [1.9, 260])), (t) => Math.min(1, t / 0.03) * Math.exp(-t / 0.55)), 0.35, 0.76]),
), 1.5), 1.9, 0.5, 2600));
one("cast", -18, () => room(mix(
  [mul(osc(0.8, line([0, 180], [0.8, 720]), "tri"), line([0, 0], [0.7, 0.8], [0.8, 0])), 0.7],
  [mul(osc(0.8, line([0, 270], [0.8, 1085])), (t) => (t / 0.8) * 0.4 * (0.6 + 0.4 * Math.sin(TAU * 18 * t)) * Math.min(1, (0.8 - t) / 0.08)), 0.8],
  [mul(filter(noise(0.8, 306), "band", line([0, 600], [0.8, 4200]), 2), line([0, 0], [0.74, 0.6], [0.8, 0])), 0.7],
), 0.6, 0.35));
one("zap", -16, () => room(mix(
  [mul(osc(0.22, line([0, 2300], [0.09, 420], [0.22, 180]), "saw"), hit(0.001, 0.05)), 0.7],
  [mul(filter(noise(0.18, 307), "high", 3200), hit(0.0005, 0.02)), 0.8],
), 0.5, 0.35));
one("pop", -15, () => room(mix(
  [mul(filter(noise(0.4, 308), "band", line([0, 5200], [0.4, 900]), 0.9), hit(0.001, 0.07)), 1.2],
  [strike(0.6, [[1240, 0.4, 0.09], [1873, 0.3, 0.07], [2790, 0.2, 0.05], [3710, 0.12, 0.04]])],
  [mul(osc(0.3, line([0, 320], [0.12, 90], [0.3, 70])), hit(0.001, 0.06)), 0.9],
), 0.9, 0.4));
/** Three voices that fall apart. */
one("awaken-programmer", -16, () => room(mix(...[0, 0.07, 0.14].map((s, i) => [mul(filter(osc(0.5, (t) => (260 + 130 * i) * (Math.sin(TAU * 21 * t) > 0 ? 1 : 1.5), "saw"), "band", 1400 + 500 * i, 1.2), swell(0.5, 0.12)), 0.9, s])), 0.8, 0.4));
one("awaken-network", -13, () => room(mix(
  [mul(osc(0.7, line([0, 1500], [0.25, 130], [0.7, 60]), "saw"), swell(0.7, 0.15)), 0.4],
  [mul(filter(noise(0.8, 309), "band", line([0, 500], [0.3, 5200], [0.8, 700]), 1.2), swell(0.8, 0.3)), 1.2],
  [mul(osc(0.5, line([0, 170], [0.5, 36])), hit(0.002, 0.12)), 1.4, 0.24],
), 1.1, 0.45));
one("awaken-security", -15, () => room(mix(
  ...[196, 293.7, 440, 587.3].map((f, i) => [mul(osc(1.1, f, "tri"), (t) => Math.min(1, t / 0.05) * Math.exp(-t / 0.32)), 0.5, i * 0.03]),
  [mul(filter(noise(0.5, 310), "band", line([0, 900], [0.5, 3300]), 3), swell(0.5, 0.4)), 0.9],
), 1.1, 0.45));
one("awaken-technician", -17, () => room(mix(
  [mul(filter(osc(1.1, (t) => 95 + 130 * Math.min(1, t / 0.6) + 6 * Math.sin(TAU * 33 * t), "saw"), "low", 1800), line([0, 0], [0.3, 1], [0.8, 0.8], [1.1, 0])), 0.8],
  ...[0.02, 0.12].map((s, i) => [mul(filter(noise(0.05, 311 + i), "band", 3000, 2), hit(0.0005, 0.01)), 1, s]),
  [strike(0.3, [[1047, 0.4, 0.06], [1568, 0.3, 0.05]]), 0.8, 0.62],
), 0.5, 0.3));
one("awaken-analyst", -17, () => room(mix(...[0, 0.34].map((s, i) => [mul(osc(0.9, (t) => 1180 - 90 * t), (t) => Math.min(1, t / 0.01) * Math.exp(-t / 0.2)), i ? 0.4 : 1, s])), 1.7, 0.75));
one("awaken-operator", -16, () => room(mix(
  ...[0, 0.09, 0.18, 0.27, 0.36].map((s, i) => [mul(osc(0.08, [660, 880, 550, 990, 440][i], "saw"), hit(0.002, 0.03)), 0.5, s]),
  [mul(filter(noise(0.6, 313), "band", 2100, 1.5), (t) => (Math.sin(TAU * 34 * t) > 0.2 ? 1 : 0) * Math.exp(-t / 0.25)), 0.8],
), 0.7, 0.35));
one("awaken-researcher", -13, () => room(mix(
  [mul(osc(1.4, (t) => 74 + 9 * Math.sin(TAU * 5 * t), "saw"), swell(1.4, 0.2)), 0.5],
  [mul(osc(1.4, line([0, 62], [1.4, 41])), swell(1.4, 0.1)), 1.4],
  [mul(filter(noise(1.4, 314), "band", (t) => 700 + 400 * Math.sin(TAU * 3 * t), 2.5), swell(1.4, 0.25)), 1],
), 1.4, 0.5));
one("awaken-support", -16, () => room(mix(...[293.7, 349.2, 440, 698.5].map((f, i) => [mul(osc(1.5, (t) => f * (1 + 0.005 * Math.sin(TAU * 5.5 * t))), swell(1.5, 0.35)), 0.5, i * 0.06]), [mul(filter(noise(1.4, 315), "band", 3000, 2), swell(1.4, 0.4)), 0.3]), 1.3, 0.5));

// ---- loops -------------------------------------------------------------------------------------------------------
export const LOOP = 8;
/** Tones must fit the loop a whole number of times. */
const fit = (f) => Math.round(f * LOOP) / LOOP;
/** Moving air, different on both ears. `swell` goes round a whole number of times. */
const air = (seed, type, cut, q, swell = 0, turns = 1) => [0, 1].map((ear) => mul(filter(noise(LOOP, seed + ear), type, cut, q, true), (t) => 1 + swell * Math.sin(TAU * (turns * t / LOOP + ear * 0.2))));
/** Mains hum with overtones; the ears hear it a little out of step. */
const hum = (base, tones) => [0, 1].map((ear) => make(LOOP, (t) => tones.reduce((v, [k, g]) => v + g * Math.sin(TAU * (fit(base * k) * t + ear * 0.07 * k)), 0)));
const both = (...layers) => [0, 1].map((ear) => {
  const out = new Float32Array(LOOP * 48000);
  // What reaches past the end goes on at the beginning.
  for (const [a, gain, at = 0, pan = 0] of layers) { const c = Array.isArray(a) ? a[ear] : a, o = Math.round(at * 48000), g = gain * (ear ? 1 + pan : 1 - pan); for (let i = 0; i < c.length; i++) out[(o + i) % out.length] += c[i] * g; }
  return out;
});
const drip = (seed) => room(strike(0.2, [[900 + seed * 130, 0.6, 0.02], [1700 + seed * 210, 0.4, 0.015]]), 1.6, 0.9);
const creak = (seed, f) => room(mul(filter(osc(0.7, (t) => f * (1 + 0.25 * Math.sin(TAU * 0.9 * t)) + 7 * Math.sin(TAU * 31 * t), "saw"), "band", f * 5, 4), line([0, 0], [0.2, 1], [0.5, 0.6], [0.7, 0])), 1.5, 0.7);
const relay = (seed) => mul(filter(noise(0.03, seed), "band", 3600, 2), hit(0.0004, 0.004));

loop("amb-corridor", -27, () => both([air(101, "low", 240, 0.7, 0.2), 1.6], [air(103, "band", 900, 0.5, 0.35, 2), 0.16], [hum(50, [[1, 0.05], [2, 0.09], [4, 0.03]]), 0.5], [creak(1, 74), 0.12, 5.3, 0.5]));
loop("amb-lobby", -29, () => both([air(111, "low", 420, 0.6, 0.25), 0.9], [air(113, "band", 1500, 0.5, 0.3), 0.1], [hum(50, [[2, 0.08], [6, 0.02]]), 0.5], [drip(1), 0.05, 2.1, -0.5], [drip(3), 0.04, 6.4, 0.6]));
loop("amb-office", -30, () => both([air(121, "band", 420, 0.5, 0.12), 0.9], [hum(50, [[2, 0.07], [4, 0.05], [8, 0.02]]), 0.6], ...[0.9, 1.05, 1.31, 3.8, 5.6, 5.7, 5.95].map((s, i) => [relay(130 + i), 0.1, s, i % 2 ? 0.7 : -0.6])));
loop("amb-meeting", -32, () => both([air(141, "low", 300, 0.6, 0.15), 1.1], [hum(50, [[2, 0.06], [3, 0.02]]), 0.5], [air(143, "band", 2400, 0.6, 0.4), 0.05]));
loop("amb-server", -21, () => both([air(151, "band", 520, 0.6, 0.06), 0.9], [air(153, "band", 2100, 0.8, 0.1, 3), 0.22], [hum(50, [[2, 0.1], [4, 0.08], [6, 0.03]]), 0.7], [hum(186.5, [[1, 0.07], [2, 0.04], [3, 0.03], [5, 0.012]]), 0.8], [hum(191.3, [[1, 0.05], [2, 0.03]]), 0.8], ...[1.2, 2.9, 3.05, 4.7, 6.6].map((s, i) => [relay(160 + i), 0.14, s, i % 2 ? 0.8 : -0.8])));
loop("amb-storage", -29, () => both([air(171, "low", 190, 0.8, 0.3), 1.8], [creak(2, 61), 0.16, 1.7, -0.6], [creak(3, 92), 0.1, 6.1, 0.7], [drip(2), 0.05, 4.2, 0.3]));
loop("amb-workshop", -24, () => both([air(181, "band", 330, 0.6, 0.1), 1], [hum(50, [[1, 0.1], [2, 0.14], [3, 0.05], [4, 0.05]]), 0.8], [hum(73.4, [[1, 0.08], [2, 0.05]]), 0.7], [room(strike(0.5, [[410, 0.4, 0.09], [980, 0.3, 0.07], [2300, 0.1, 0.04]]), 1.4, 0.8), 0.07, 3.3, 0.6], [mul(filter(noise(0.7, 190), "high", 3000), line([0, 0], [0.05, 1], [0.7, 0])), 0.06, 6.2, -0.5]));
/** Without power the machines stop, and what is left is the building. */
loop("amb-hall", -27, () => both([air(221, "low", 230, 0.7, 0.22), 1.6], [air(223, "band", 760, 0.5, 0.3, 2), 0.14], [hum(50, [[1, 0.06], [2, 0.09], [3, 0.03]]), 0.5], [creak(6, 66), 0.14, 3.6, 0.5]));
loop("amb-canteen", -30, () => both([air(231, "low", 380, 0.6, 0.15), 0.9], [hum(50, [[2, 0.1], [4, 0.05], [6, 0.02]]), 0.8], [hum(118, [[1, 0.03], [2, 0.02]]), 0.6], [drip(4), 0.06, 1.8, 0.5], [drip(5), 0.05, 5.7, -0.4]));
loop("amb-generator", -20, () => both([air(241, "low", 260, 0.8, 0.08), 1.7], [hum(50, [[1, 0.2], [2, 0.18], [3, 0.1], [4, 0.07], [6, 0.03]]), 1], [hum(24.8, [[1, 0.16], [2, 0.12], [3, 0.07]]), 1], [air(243, "band", 1700, 0.8, 0.12, 2), 0.12], ...[2.2, 5.1].map((s, i) => [relay(170 + i), 0.12, s, i ? 0.7 : -0.7])));
loop("amb-security", -31, () => both([air(251, "band", 480, 0.5, 0.1), 0.8], [hum(50, [[2, 0.06], [4, 0.04]]), 0.6], [hum(212, [[1, 0.03], [2, 0.015]]), 0.7], ...[1.4, 4.4, 6.9].map((s, i) => [relay(180 + i), 0.09, s, i % 2 ? 0.6 : -0.6])));
loop("amb-containment", -24, () => both([air(261, "low", 150, 0.9, 0.35), 2.4], [hum(38, [[1, 0.14], [2, 0.09], [3, 0.03]]), 1], [creak(7, 48), 0.22, 1.9, -0.6], [creak(8, 71), 0.16, 5.4, 0.7], [air(263, "band", 900, 0.9, 0.5, 2), 0.1]));
loop("amb-dark", -30, () => both([air(201, "low", 130, 0.9, 0.4), 2.6], [air(203, "band", 640, 1.5, 0.7, 2), 0.09], [creak(4, 55), 0.2, 2.6, 0.6], [creak(5, 83), 0.12, 6.7, -0.7]));
/** Boss near: a low cluster that beats slowly. */
loop("tension", -22, () => both([hum(41.2, [[1, 0.5], [2, 0.2]]), 0.8], [hum(43.65, [[1, 0.42], [2, 0.18], [3, 0.08]]), 0.8], [hum(61.7, [[1, 0.18], [4, 0.07], [7, 0.03]]), 0.7], [hum(87.3, [[2, 0.09], [3, 0.06], [5, 0.025]]), 0.7], [air(211, "band", 1200, 3, 0.8, 3), 0.07]));
// Driven hard, because small speakers play only the overtones of such low notes.
const beat = drive(mix([mul(osc(0.2, line([0, 72], [0.08, 44], [0.2, 38])), hit(0.004, 0.045)), 1], [mul(osc(0.2, line([0, 62], [0.08, 40], [0.2, 36])), hit(0.004, 0.04)), 0.7, 0.2]), 5);
loop("heartbeat", -19, () => both(...Array.from({ length: 10 }, (_, i) => [beat, 1, i * 0.8])));

export default sounds;
