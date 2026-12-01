import assert from "node:assert/strict";
import test from "node:test";
import { Vector3 } from "three";
import { Splats } from "../../components/koi-pond/scene/art.js";
import { hangParols, isParolSeason, lightPine } from "../../components/koi-pond/scene/parols.js";

test("the Christmas lights follow September through December in Manila", () => {
  for (const [instant, decorated] of [
    ["2026-08-31T15:59:59Z", false],
    ["2026-08-31T16:00:00Z", true],
    ["2026-12-31T15:59:59Z", true],
    ["2026-12-31T16:00:00Z", false],
  ]) {
    assert.equal(isParolSeason(new Date(instant)), decorated, instant);
  }
});

test("the pine strand meets both tips and carries its lamps in a low outward curve", () => {
  const splats = new Splats();
  const ties = [[-1, 3, 1], [1, 3, 1]];
  lightPine(splats, ties, 0, 0);
  const lamps = [];
  for (let i = 0; i < splats.centers.length; i += 3) {
    const [r, g, b] = splats.colors.slice(i, i + 3);
    if (r === 0xff && g === 0xdf && b === 0x95) lamps.push(splats.centers.slice(i, i + 3));
  }
  for (const [x, y, z] of ties) {
    assert(splats.centers.some((v, i, p) =>
      i % 3 === 0 && Math.hypot(v - x, p[i + 1] - y, p[i + 2] - z) < 0.03));
  }
  assert(lamps.length >= 3);
  const lowest = lamps.reduce((a, b) => a[1] < b[1] ? a : b);
  assert(Math.abs(lowest[0]) < 0.2 && lowest[1] < 2.7 && lowest[2] > 1.2);
});

test("the paper lanterns hang below fixed hooks and sway along the railing", () => {
  const along = new Vector3(0.8, 0, -0.6);
  const outward = new Vector3(-along.z, 0, along.x);
  const posts = Array.from({ length: 7 }, (_, i) => [along.x * i, 1, along.z * i]);
  const { lanterns, update } = hangParols(new Splats(), posts);
  assert.equal(lanterns.length, 3);
  const hooks = lanterns.map((lantern) => lantern.position.clone());
  const rest = lanterns.map((lantern) => lantern.quaternion.clone());
  update(2);
  for (const [i, lantern] of lanterns.entries()) {
    assert.deepEqual(lantern.position, hooks[i]);
    const swing = rest[i].angleTo(lantern.quaternion);
    assert(swing > 0 && swing < Math.PI / 24);
    const centers = lantern.geometry.getAttribute("center");
    const point = new Vector3();
    let drop = 0, width = 0, depth = 0;
    for (let j = 0; j < centers.count; j++) {
      point.fromBufferAttribute(centers, j).applyQuaternion(lantern.quaternion);
      drop = Math.max(drop, -point.y);
      width = Math.max(width, Math.abs(point.dot(along)));
      depth = Math.max(depth, Math.abs(point.dot(outward)));
    }
    assert(drop > depth * 1.6, "the star should hang mostly vertically");
    assert(2 * width > depth, "the face should run along the railing");
  }
});
