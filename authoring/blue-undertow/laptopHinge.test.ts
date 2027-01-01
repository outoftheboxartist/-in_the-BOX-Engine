import assert from "node:assert/strict";
import { test } from "node:test";
import { FRAME_TRIAL_DEPTH, lidHingeOffset } from "../src/utils/laptopFrame";

test("hinge pivot does not move as the front opens and the optical gap stays independent of the seam", () => {
  const y = 120, z = -.275;
  for (const angle of [0, Math.PI / 4, Math.PI / 2, 105 * Math.PI / 180]) {
    const p = lidHingeOffset(angle,y,z);
    assert(Math.abs(y * Math.cos(angle) + z * Math.sin(angle) + p.y - y) < 1e-9);
    assert(Math.abs(-y * Math.sin(angle) + z * Math.cos(angle) + p.z - z) < 1e-9);
  }
  assert.equal(FRAME_TRIAL_DEPTH.gap,15);
  assert(FRAME_TRIAL_DEPTH.seam < 1);
});
