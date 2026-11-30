import assert from "node:assert/strict";
import test from "node:test";
import { Vector3 } from "three";
import {
  Shapes,
  Splats,
  randomFrom,
} from "../../components/koi-pond/scene/art.js";
import { pondLife } from "../../components/koi-pond/scene/koi.js";
import { bridgeAndPath } from "../../components/koi-pond/scene/planting.js";
import { landform, WATER } from "../../components/koi-pond/scene/terrain.js";

function garden(seed) {
  const form = landform(seed),
    rng = randomFrom(seed);
  const bridgePosition = bridgeAndPath(form, new Shapes(), new Splats(), rng);
  const events = [];
  let reduced = false,
    time = 0;
  const pond = pondLife(form, rng, {
    bridgePosition,
    reducedMotion: () => reduced,
    onRelease: (name, phase) => events.push([name, phase]),
  });
  const design = (name, index) => ({
    id: name,
    name,
    template: pond.templates[index],
    marks: { 120: 0xda9154 },
  });
  function advance(seconds) {
    const steps = Math.ceil(seconds * 60);
    for (let i = 0; i < steps; i++) {
      const dt = seconds / steps;
      time += dt;
      pond.update(time, dt);
    }
  }
  function advanceUntil(predicate) {
    for (let i = 0; i < 600 && !predicate(); i++) advance(0.05);
    assert(
      predicate(),
      "Release did not reach its next stage within 30 seconds",
    );
  }
  const meshes = () =>
    pond.group.children.filter((c) => c.geometry?.isInstancedBufferGeometry);
  return {
    form,
    pond,
    events,
    design,
    advance,
    advanceUntil,
    meshes,
    reduce: () => {
      reduced = true;
    },
  };
}

test("the keeper carries the painted fish inside the bucket, then hands that same fish to the school", () => {
  for (const seed of [0, 28471, 999999]) {
    const { form, pond, events, design, advance, advanceUntil, meshes } =
      garden(seed);
    const koi = design("Haru", 2);
    const tub = pond.parkedBucket;
    const home = tub.getWorldPosition(new Vector3());
    assert(form.dist(home.x, home.z) > 0);
    pond.putDesign(koi, true);
    assert.equal(pond.parkedBucket, null);
    const fish = meshes()[9],
      ink = fish.geometry.getAttribute("pigment").array.slice();
    advance(0.55);
    assert(tub.getWorldPosition(new Vector3()).distanceTo(home) < 0.001);
    advance(0.88);
    assert(tub.getWorldPosition(new Vector3()).y > home.y + 0.3);
    const inside = tub.worldToLocal(fish.getWorldPosition(new Vector3()));
    assert(
      Math.abs(inside.x) < 0.1 &&
        inside.y > 0.4 &&
        inside.y < 0.55 &&
        Math.abs(inside.z) < 0.5,
    );
    assert.deepEqual(events, [["Haru", "carrying"]]);
    advanceUntil(() => events.length === 2);
    assert.deepEqual(events, [
      ["Haru", "carrying"],
      ["Haru", "landed"],
    ]);
    assert.equal(meshes()[9], fish);
    assert.deepEqual(fish.geometry.getAttribute("pigment").array, ink);
    assert(Math.abs(fish.position.y - (WATER + 0.122)) < 0.02);
    assert(form.dist(fish.position.x, fish.position.z) < -0.7);
    const contact = fish.position.clone();
    advanceUntil(() => fish.position.distanceTo(contact) > 0.3);
    advanceUntil(() => !pond.group.getObjectByName("Pond keeper").visible);
    assert.equal(pond.parkedBucket, tub);
    assert(tub.getWorldPosition(new Vector3()).distanceTo(home) < 0.001);
    assert.equal(pond.count, 10);
  }
});

test("edits and restored koi skip the ceremony and queued arrivals each land once", () => {
  const { pond, events, design, advance, advanceUntil, reduce } = garden(42);
  const existing = design("Momo", 1),
    first = design("Sora", 3),
    second = design("Iris", 5);
  pond.putDesign(existing, false);
  pond.putDesign(existing, true);
  assert.deepEqual(events, []);
  pond.putDesign(first, true);
  pond.putDesign(second, true);
  pond.putDesign({ ...first, name: "Blue Sora" }, true);
  advanceUntil(() => events.length === 3);
  assert.deepEqual(events, [
    ["Sora", "carrying"],
    ["Blue Sora", "landed"],
    ["Iris", "carrying"],
  ]);
  reduce();
  advance(0.1);
  assert.equal(pond.group.getObjectByName("Pond keeper").visible, false);
  assert.deepEqual(events.at(-1), ["Iris", "landed"]);
  pond.putDesign(design("Plum", 4), true);
  advance(7);
  assert.deepEqual(events.slice(3), [
    ["Iris", "landed"],
    ["Plum", "landed"],
  ]);
  assert.equal(pond.count, 13);
});

test("the walking keeper plants alternating feet and holds the bucket through the pour", () => {
  const { pond, events, design, advance } = garden(28471);
  pond.putDesign(design("Reed", 4), true);
  const keeper = pond.group.getObjectByName("Pond keeper");
  const bucket = pond.group.getObjectByName("Wooden bucket");
  assert.equal(keeper.visible, false);
  const handle = bucket.getObjectByName("Bamboo handle");
  const feet = ["Left", "Right"].map((side) =>
    keeper.getObjectByName(side + " leg tip"),
  );
  const hands = ["Left", "Right"].map((side) =>
    keeper.getObjectByName(side + " arm tip"),
  );
  const previous = feet.map((f) => f.getWorldPosition(new Vector3()));
  const strides = [0, 0];
  let swinging = -1;
  for (let frame = 0; frame < 800 && events.length < 2; frame++) {
    advance(0.025);
    const movement = feet.map((foot, i) => {
      const point = foot.getWorldPosition(new Vector3());
      const moved = previous[i].distanceTo(point);
      previous[i].copy(point);
      return moved;
    });
    assert(Math.min(...movement) < 0.00001, "one foot must stay planted");
    const moving = movement.findIndex((d) => d > 0.007);
    if (moving >= 0 && moving !== swinging) {
      strides[moving]++;
      swinging = moving;
    }
    if ((frame + 1) * 0.025 >= 0.65) {
      const left = handle.worldToLocal(
        hands[0].getWorldPosition(new Vector3()),
      );
      assert(
        Math.abs(left.z) < 0.004,
        "the carrying hand remains on the hinged handle",
      );
      assert(Math.abs(Math.hypot(left.x / 0.594, left.y / 0.53) - 1) < 0.01);
    }
    if (bucket.rotation.x > 0.5) {
      const grip = bucket.localToWorld(new Vector3(0.51, 0.445, -0.25));
      assert(hands[1].getWorldPosition(new Vector3()).distanceTo(grip) < 0.004);
    }
  }
  assert(strides.every((n) => n >= 4));
  assert.equal(events.at(-1)[1], "landed");
});
