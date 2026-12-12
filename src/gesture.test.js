import test from "node:test";
import assert from "node:assert/strict";
import { classifyGesture, createGestureDebouncer } from "./gesture.js";

function handWithExtendedFingers(extendedFingers) {
  const landmarks = Array.from({ length: 21 }, () => ({ x: 0, y: 0, z: 0 }));
  for (const [index, tip, pip] of [
    [0, 8, 6],
    [1, 12, 10],
    [2, 16, 14],
    [3, 20, 18],
  ]) {
    landmarks[pip] = { x: 0.4, y: 0, z: 0 };
    landmarks[tip] = { x: extendedFingers.includes(index) ? 0.8 : 0.3, y: 0, z: 0 };
  }
  return landmarks;
}

test("classifies open, fist, rock, and other poses", () => {
  assert.equal(classifyGesture(handWithExtendedFingers([0, 1, 2, 3])), "open");
  assert.equal(classifyGesture(handWithExtendedFingers([])), "fist");
  assert.equal(classifyGesture(handWithExtendedFingers([0, 3])), "rock");
  assert.equal(classifyGesture(handWithExtendedFingers([0, 1])), "follow");
});

test("waits four consecutive frames before changing gesture", () => {
  const debounce = createGestureDebouncer(4);
  assert.equal(debounce("open"), null);
  assert.equal(debounce("open"), null);
  assert.equal(debounce("fist"), null);
  assert.equal(debounce("fist"), null);
  assert.equal(debounce("fist"), null);
  assert.equal(debounce("fist"), "fist");
  assert.equal(debounce("fist"), "fist");
});
