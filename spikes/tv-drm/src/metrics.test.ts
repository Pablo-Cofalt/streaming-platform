import { test } from "node:test";
import assert from "node:assert/strict";
import { frameStats } from "./metrics.ts";

const frames = (intervals: number[]) =>
  intervals.reduce<number[]>((acc, ms) => [...acc, acc.at(-1)! + ms], [0]);

test("steady 60 fps has no jank", () => {
  const s = frameStats(frames(Array(120).fill(1000 / 60)));
  assert.equal(s.frames, 120);
  assert.equal(s.avgFps, 60);
  assert.equal(s.jankyPct, 0);
});

test("dropped frames count as jank and raise p95", () => {
  const intervals = [...Array(90).fill(1000 / 60), ...Array(10).fill(50)];
  const s = frameStats(frames(intervals));
  assert.equal(s.jankyPct, 10);
  assert.equal(s.p95FrameMs, 50);
  assert.ok(s.avgFps < 60);
});

test("empty or single timestamp returns zeros", () => {
  assert.deepEqual(frameStats([]), { frames: 0, avgFps: 0, p95FrameMs: 0, jankyPct: 0 });
  assert.equal(frameStats([5]).frames, 0);
});
