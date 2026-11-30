import test from "node:test";
import assert from "node:assert/strict";
import { randomFrom } from "../../components/koi-pond/scene/art.js";
import { pondLife } from "../../components/koi-pond/scene/koi.js";
import { koiBody } from "../../components/koi-pond/scene/koi-body.js";
import { landform } from "../../components/koi-pond/scene/terrain.js";

test("a painted pond template keeps its markings when released, edited and restored in another garden", () => {
  const pond = pondLife(landform(28471), randomFrom(28471));
  const template = pond.templates[3];
  const preview = koiBody(template);
  const fishMeshes = (life) =>
    life.group.children.filter((m) => m.geometry.isInstancedBufferGeometry);
  const pigment = (mesh) => mesh.geometry.getAttribute("pigment").array;
  const original = pigment(fishMeshes(pond)[3]).slice();
  assert.deepEqual(pigment(preview.fish), original);

  const cells = [...preview.occupied];
  const marks = Object.fromEntries(
    cells.slice(0, 30).map((cell) => [cell, 0x6678af]),
  );
  const design = { id: "iris", name: "Iris", template, marks };
  preview.paint(marks);
  const painted = pigment(preview.fish).slice();
  assert.notDeepEqual(painted, original);
  pond.putDesign(design, true);
  assert.equal(pond.count, 10);
  assert.deepEqual(pigment(fishMeshes(pond)[9]), painted);
  assert.deepEqual(pigment(fishMeshes(pond)[3]), original);

  const restored = pondLife(landform(12), randomFrom(12));
  restored.putDesign(JSON.parse(JSON.stringify(design)), false);
  assert.deepEqual(pigment(fishMeshes(restored)[9]), painted);
  pond.putDesign({ ...design, marks: {} }, true);
  assert.equal(pond.count, 10);
  assert.deepEqual(pigment(fishMeshes(pond)[9]), original);
});
