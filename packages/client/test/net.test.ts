import { expect, it } from "vitest";
import { TICK_DT, createMoveState, officeMap, stepMovement, type MoveInput, type MoveState } from "@its/shared";
import { RemoteTrack, ServerClock, newPose } from "../src/net/Interpolation.ts";
import { Prediction } from "../src/net/Prediction.ts";

const input = (seq: number, yaw = 0): MoveInput => ({ seq, moveX: 0, moveZ: 1, yaw, pitch: 0, buttons: 0 });
const start = () => createMoveState(officeMap.spawns[0]!);

it("prediction needs no correction when the server saw the same inputs, even through JSON", () => {
  const p = new Prediction(officeMap, start());
  const server: MoveState[] = [start()];
  for (let i = 0; i < 200; i++) {
    const cmd = input(i, i / 15);
    p.step(cmd, true);
    server.push(stepMovement(server.at(-1)!, cmd, officeMap, TICK_DT));
    if (i >= 8) p.reconcile(i - 8, JSON.parse(JSON.stringify(server[i - 7])));
  }
  expect(p.maxError).toBe(0);
});

it("a correction changes the state at once but the drawn position does not jump", () => {
  const p = new Prediction(officeMap, start());
  for (let i = 0; i < 10; i++) p.step(input(i), true);
  const before = p.curr.pos.z + p.offset.z;
  const s = start(); s.pos.z += 0.5;
  p.reconcile(9, s);
  expect(p.curr.pos.z).toBe(s.pos.z);
  expect(p.curr.pos.z + p.offset.z).toBeCloseTo(before);
  for (let i = 0; i < 60; i++) p.decay(1 / 60);
  expect(Math.abs(p.offset.z)).toBeLessThan(0.001);
});

it("remote players are blended, briefly continued, then held", () => {
  const t = new RemoteTrack();
  const pose = newPose();
  expect(t.at(0, pose)).toBe(false);
  t.push(0, [1, 0, 0, 0, 0, 400, 1, 0, 100]);
  t.push(3, [1, 0, 0, 40, 0, 400, 1, 0, 100]);
  t.at(0.05, pose); expect(pose.pos.z).toBeCloseTo(0.2);
  t.at(0.15, pose); expect(pose.pos.z).toBeCloseTo(0.6);
  t.at(5, pose); expect(pose.pos.z).toBeCloseTo(0.8); expect(pose.speed).toBe(0);
  t.push(6, [1, 5000, 0, 40, 0, 0, 1, 0, 100]);
  t.at(0.15, pose); expect(pose.pos.x).toBe(0); // a teleport is not dragged across the map
});

it("the clock follows fast packets and is not thrown off by late ones", () => {
  const c = new ServerClock();
  for (let i = 0; i < 100; i++) c.sample(i * 2, 10 + i * 2 * TICK_DT + (i % 10 === 5 ? 0.3 : 0.02));
  const drawn = c.renderTime(10 + 200 * TICK_DT);
  expect(200 * TICK_DT - drawn).toBeGreaterThan(0.12);
  expect(200 * TICK_DT - drawn).toBeLessThan(0.2);
});
