import assert from "node:assert/strict";
import test from "node:test";
import { Vector3 } from "three";
import { randomFrom, TAU } from "../../components/koi-pond/scene/art.js";
import { pondLife } from "../../components/koi-pond/scene/koi.js";
import { landform } from "../../components/koi-pond/scene/terrain.js";

test("quiet guest koi take the residents' places while all nine coats stay in the studio", () => {
  for (const quiet of [0, 1, 2, 3]) {
    const school = Array.from({ length: 15 + quiet }, (_, i) => ({
      id: String(i),
      message: i < quiet ? null : "Hello",
      template: { coatIndex: i % 9, patternSeed: i },
      marks: {},
    }));
    const pond = pondLife(landform(11), randomFrom(11), { savedDesigns: school });
    assert.equal(pond.count, school.length + 3 - quiet);
    assert.equal(pond.templates.length, 9);
    for (const koi of school) assert.ok(pond.findGuestKoi(koi.id));
  }
});

test("reading one koi's entry holds it steady while its neighbor swims, then releases it", () => {
  const pond = pondLife(landform(87), randomFrom(87));
  for (const id of ["Maple", "Sky"]) {
    pond.putDesign(
      { id, name: id, template: pond.templates[0], marks: {} },
      false,
    );
  }
  pond.update(0, 0);
  const maple = pond.findGuestKoi("Maple").mesh;
  const sky = pond.findGuestKoi("Sky").mesh;
  const mapleStart = maple.position.clone();
  const skyStart = sky.position.clone();
  for (let frame = 1; frame <= 60; frame++) {
    pond.update(frame / 60, 1 / 60, "Maple");
  }
  assert(maple.position.equals(mapleStart));
  assert(sky.position.distanceTo(skyStart) > 0.01);
  pond.update(1.1, 0.1);
  assert(maple.position.distanceTo(mapleStart) > 0.001);
});

test("koi approach food and keep their fins inside the pond when fed along the shore", () => {
  const seed = 87;
  const form = landform(seed);
  const pond = pondLife(form, randomFrom(seed));
  const fish = pond.group.children.filter(
    (mesh) => mesh.geometry.isInstancedBufferGeometry,
  );
  const localTips = fish.map((mesh) => {
    const centers = mesh.geometry.getAttribute("center");
    const outline = [];
    for (let j = 0; j < 8; j++) {
      const a = (j * TAU) / 8;
      const axis = new Vector3(Math.cos(a), 0, Math.sin(a));
      let best = -Infinity,
        tip = new Vector3();
      for (let i = 0; i < centers.count; i++) {
        const point = new Vector3().fromBufferAttribute(centers, i);
        const score = point.dot(axis);
        if (score > best) {
          best = score;
          tip = point;
        }
      }
      outline.push(tip);
    }
    return outline;
  });
  const distanceToFood = () =>
    fish.reduce(
      (sum, mesh) =>
        sum + Math.hypot(mesh.position.x - 0.64, mesh.position.z - 0.93),
      0,
    ) / fish.length;
  pond.update(0, 0);
  const initialDistance = distanceToFood();
  pond.feed();
  for (let frame = 0; frame < 215; frame++) pond.update(frame / 30, 1 / 30);
  assert(distanceToFood() < initialDistance / 2);
  const point = new Vector3();
  for (let bank = 0; bank < 18; bank++) {
    const bearing = (bank * TAU) / 18,
      radius = form.shore(bearing) - 0.7;
    pond.feed(
      form.cx + Math.cos(bearing) * radius,
      form.cz + Math.sin(bearing) * radius,
    );
    for (let frame = 0; frame < 300; frame++) {
      pond.update(8 + bank * 10 + frame / 30, 1 / 30);
      for (let i = 0; i < fish.length; i++) {
        const mesh = fish[i];
        mesh.updateMatrix();
        for (const tip of localTips[i]) {
          point.copy(tip).applyMatrix4(mesh.matrix);
          assert(
            form.dist(point.x, point.z) < 0,
            "A koi crossed the shoreline",
          );
        }
      }
    }
  }
});
