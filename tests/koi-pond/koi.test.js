import assert from "node:assert/strict";
import test from "node:test";
import { Vector3 } from "three";
import { randomFrom, TAU } from "../../components/koi-pond/scene/art.js";
import { pondLife } from "../../components/koi-pond/scene/koi.js";
import { landform } from "../../components/koi-pond/scene/terrain.js";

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
