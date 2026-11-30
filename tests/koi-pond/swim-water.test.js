import assert from "node:assert/strict";
import test from "node:test";
import { Vector3 } from "three";
import { randomFrom } from "../../components/koi-pond/scene/art.js";
import { pondLife } from "../../components/koi-pond/scene/koi.js";
import {
  createWater,
  landform,
  WATER,
} from "../../components/koi-pond/scene/terrain.js";

test("individual koi break the surface nose first, leave a ripple, and settle back into deep water", () => {
  let reduced = false;
  const pond = pondLife(landform(11), randomFrom(11), { reducedMotion: () => reduced });
  const fish = pond.group.children.filter((m) => m.geometry?.isInstancedBufferGeometry);
  const nose = new Vector3(), tail = new Vector3();
  const surfaced = new Set();
  let rippleSeen = false;
  for (let i = 1; i <= 60 * 60; i++) {
    if (i === 45 * 60) reduced = true;
    pond.update(i / 60, 1 / 60);
    let breaking = 0;
    for (const mesh of fish) {
      mesh.updateMatrix();
      nose.set(-0.51, 0, 0).applyMatrix4(mesh.matrix);
      tail.set(0.65, 0, 0).applyMatrix4(mesh.matrix);
      if (nose.y >= WATER) {
        surfaced.add(mesh);
        breaking++;
        assert.ok(tail.y < WATER);
        rippleSeen ||= pond.group.children.some((m) =>
          m.visible && m.renderOrder === 3 && Math.hypot(nose.x - m.position.x, nose.z - m.position.z) < 0.08);
      }
      if (i > 48 * 60) assert.ok(mesh.position.y < WATER - 0.25);
    }
    assert.ok(breaking <= 1);
  }
  assert.ok(surfaced.size > 1 && rippleSeen);
});

test("the message determines swimming depth for restored koi and edits", () => {
  const pond = pondLife(landform(87), randomFrom(87));
  const design = {
    id: "Reed",
    name: "Reed",
    template: pond.templates[0],
    marks: {},
    creator: "Visitor",
  };
  pond.putDesign(design, false);
  const reed = pond.findGuestKoi("Reed").mesh;
  assert.ok(reed.position.y < WATER - 0.25);
  pond.putDesign({ ...design, message: "Hello from the pond" }, false);
  for (let i = 1; i <= 180; i++) pond.update(i / 60, 1 / 60);
  assert.ok(reed.position.y < WATER && reed.position.y > WATER - 0.1);
  pond.putDesign({ ...design, message: "  " }, false);
  for (let i = 181; i <= 360; i++) pond.update(i / 60, 1 / 60);
  assert.ok(reed.position.y < WATER - 0.25);
});

test("a swimming tail displaces the surface and its wake settles while a note is open", () => {
  const form = landform(17);
  const { waves } = createWater(form);
  let reduced = true;
  const pond = pondLife(form, randomFrom(17), {
    reducedMotion: () => reduced,
    onSwim(fish, speed, depth, dt) {
      if (fish.id === "Birch") waves.disturb(fish, speed, depth, dt);
    },
  });
  pond.putDesign(
    {
      id: "Birch",
      name: "Birch",
      template: pond.templates[1],
      marks: {},
      message: "Hi",
    },
    false,
  );
  const pixels = waves.texture.image.data;
  const amplitude = () =>
    pixels.reduce((peak, p) => Math.max(peak, Math.abs(p - 128)), 0);
  let frame = 0;
  function swim(frames, readingId) {
    for (let i = 0; i < frames; i++) {
      pond.update(++frame / 60, 1 / 60, readingId);
      waves.update(1 / 60);
    }
  }
  swim(60);
  assert.equal(amplitude(), 0);
  reduced = false;
  pond.feed();
  swim(150);
  const peak = amplitude();
  assert.ok(peak > 10);
  const moving = pixels.slice();
  swim(12, "Birch");
  assert.notDeepEqual(pixels, moving);
  assert.ok(amplitude() > 0);
  swim(720, "Birch");
  assert.ok(amplitude() < peak * 0.08);
});
