import assert from "node:assert/strict";
import test from "node:test";
import { landform } from "../../components/koi-pond/scene/terrain.js";
import { isDecemberInManila, snowfall } from "../../components/koi-pond/scene/winter.js";

test("the pond changes for December at midnight in Manila", () => {
  for (const [instant, expected] of [
    ["2026-11-30T15:59:59Z", false],
    ["2026-11-30T16:00:00Z", true],
    ["2026-12-31T15:59:59Z", true],
    ["2026-12-31T16:00:00Z", false],
    ["2027-11-30T16:00:00Z", true],
  ]) {
    assert.equal(isDecemberInManila(new Date(instant)), expected);
  }
});

test("snow drifts within the garden silhouette through repeated flurries", () => {
  const form = landform(28471, true);
  const snow = snowfall(form);
  const positions = snow.mesh.geometry.getAttribute("center");
  snow.update(0);
  const start = positions.array.slice();
  for (let t = 0.25; t <= 22; t += 0.25) {
    snow.update(t);
    for (let i = 0; i < positions.count; i++) {
      const x = positions.getX(i) - form.cx, z = positions.getZ(i) - form.cz;
      assert(Math.hypot(x, z) < form.edge(Math.atan2(z, x)));
    }
  }
  assert.notDeepEqual(positions.array, start);
  snow.mesh.geometry.dispose();
  snow.mesh.material.dispose();
});
