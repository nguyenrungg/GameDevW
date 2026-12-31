/**
 * Makes every sound and writes it to assets/audio. Needs ffmpeg on the PATH (or FFMPEG=path to it).
 *   node scripts/audio/build.mjs            all
 *   node scripts/audio/build.mjs boss amb   only names that start like this
 * Then decodes the results and checks loudness, peaks, silence at the ends and the seams of loops.
 */
import { execFileSync } from "node:child_process";
import { mkdirSync, statSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { SR, loudest } from "./dsp.mjs";
import sounds, { LOOP } from "./sounds.mjs";

const ffmpeg = process.env.FFMPEG ?? "ffmpeg";
const out = fileURLToPath(new URL("../../assets/audio/", import.meta.url));
/** Loops carry this much of themselves on both sides, so the codec has no edge to stumble over. Must match `LOOP_LEAD` in the client. */
const LEAD = 0.1;
mkdirSync(out, { recursive: true });

const run = (args, input) => execFileSync(ffmpeg, ["-hide_banner", "-loglevel", "error", ...args], { input, maxBuffer: 1 << 28 });
const interleave = (channels) => {
  const n = channels.length, all = new Float32Array(channels[0].length * n);
  channels.forEach((c, k) => c.forEach((v, i) => { all[i * n + k] = v; }));
  return Buffer.from(all.buffer);
};

let bytes = 0, bad = 0;
const only = process.argv.slice(2);
for (const [name, s] of Object.entries(sounds)) {
  if (only.length && !only.some((o) => name.startsWith(o))) continue;
  let ch = s.make();
  // Take out what cannot be heard but eats headroom, then bring to the wanted loudness.
  const mean = ch.map((c) => c.reduce((a, v) => a + v, 0) / c.length);
  ch = ch.map((c, k) => c.map((v) => v - (s.loop ? mean[k] : 0)));
  const gain = 10 ** ((s.level - loudest(ch)) / 20);
  // Bends peaks above 0.7 softly instead of cutting them.
  const soft = (v) => { const a = Math.abs(v); return a < 0.7 ? v : Math.sign(v) * (0.7 + 0.25 * Math.tanh((a - 0.7) / 0.25)); };
  ch = ch.map((c) => c.map((v) => soft(v * gain)));
  const lead = Math.round(LEAD * SR), n = ch[0].length;
  const sent = s.loop ? ch.map((c) => Float32Array.from({ length: n + 2 * lead }, (_, i) => c[(i - lead + n) % n])) : ch;
  const file = `${out}${name}.ogg`;
  run(["-y", "-f", "f32le", "-ar", `${SR}`, "-ac", `${ch.length}`, "-i", "-", "-c:a", "libopus", "-b:a", s.loop ? "56k" : "48k", "-vbr", "on", "-map_metadata", "-1", "-fflags", "+bitexact", "-flags:a", "+bitexact", file], interleave(sent));

  const raw = run(["-i", file, "-f", "f32le", "-"]), all = new Float32Array(raw.buffer, raw.byteOffset, raw.length / 4);
  const back = ch.map((_, k) => Float32Array.from({ length: all.length / ch.length }, (_, i) => all[i * ch.length + k]));
  const peak = back.reduce((a, c) => c.reduce((b, v) => Math.max(b, Math.abs(v)), a), 0), level = loudest(back), problems = [];
  if (Math.abs(back[0].length - sent[0].length) > 1) problems.push(`length ${back[0].length} instead of ${sent[0].length}`);
  if (Math.abs(level - s.level) > 2) problems.push(`loudness off by ${(level - s.level).toFixed(1)} dB`);
  if (peak >= 1) problems.push("peak too high");
  if (s.loop) for (const c of back) {
    // The jump at the seam against the usual step from one sample to the next.
    let usual = 0;
    for (let i = lead; i < lead + n; i++) usual = Math.max(usual, Math.abs(c[i] - c[i - 1]));
    const seam = Math.abs(c[lead] - c[lead + n - 1]);
    if (seam > usual) problems.push(`seam ${seam.toFixed(4)} > ${usual.toFixed(4)}`);
  } else if (Math.abs(back[0][0]) > 0.02 || Math.abs(back[0].at(-1)) > 0.02) problems.push("does not end in silence");
  const size = statSync(file).size;
  bytes += size;
  if (problems.length) bad++;
  console.log(`${name.padEnd(18)} ${(n / SR).toFixed(2).padStart(5)} s  ${level.toFixed(1).padStart(6)} dB  peak ${peak.toFixed(2)}  ${(size / 1024).toFixed(1).padStart(5)} KB  ${problems.join("; ")}`);
}
console.log(`${(bytes / 1024).toFixed(0)} KB, loops of ${LOOP} s, ${bad} with problems`);
process.exitCode = bad ? 1 : 0;
