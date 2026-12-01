import test from "node:test";
import assert from "node:assert/strict";
import { randomFrom } from "../../components/koi-pond/scene/art.js";
import { pondLife } from "../../components/koi-pond/scene/koi.js";
import { koiBody } from "../../components/koi-pond/scene/koi-body.js";
import { landform } from "../../components/koi-pond/scene/terrain.js";

test("a painted pond template keeps its markings when released, edited and restored in another garden", () => {
  const pond = pondLife(landform(28471), randomFrom(28471));
  const template = pond.templates[0];
  const preview = koiBody(template);
  const fishMeshes = (life) =>
    life.group.children.filter((m) => m.geometry.isInstancedBufferGeometry);
  const pigment = (mesh) => mesh.geometry.getAttribute("pigment").array;
  const resident = fishMeshes(pond)[0];
  const original = pigment(resident).slice();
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
  assert.equal(pond.count, 4);
  assert.deepEqual(pigment(pond.findGuestKoi("iris").mesh), painted);
  assert.deepEqual(pigment(resident), original);

  const restored = pondLife(landform(12), randomFrom(12));
  restored.putDesign(JSON.parse(JSON.stringify(design)), false);
  assert.deepEqual(pigment(restored.findGuestKoi("iris").mesh), painted);
  pond.putDesign({ ...design, marks: {} }, true);
  assert.equal(pond.count, 4);
  assert.deepEqual(pigment(pond.findGuestKoi("iris").mesh), original);
});

test("guestbook light follows the selected koi and preserves its painted coat", () => {
  const pond = pondLife(landform(72), randomFrom(72));
  const template = pond.templates[0];
  const [cell] = koiBody(template).occupied;
  for (const id of ["Iris", "Amber"]) {
    pond.putDesign(
      { id, name: id, template, marks: { [cell]: 0x6678af } },
      false,
    );
  }
  const iris = pond.findGuestKoi("Iris").mesh;
  const amber = pond.findGuestKoi("Amber").mesh;
  const pigment = iris.geometry.getAttribute("pigment").array;
  const painted = pigment.slice();

  pond.highlight("Iris", 1);
  const [reflections] = iris.children;
  assert.ok(reflections.visible);
  assert.equal(iris.material.uniforms.scaleLight.value, 1);
  assert.equal(amber.material.uniforms.scaleLight.value, 0);
  assert.deepEqual(pigment, painted);

  pond.highlight("Amber", 2);
  assert.equal(iris.material.uniforms.scaleLight.value, 0);
  assert.equal(amber.material.uniforms.scaleLight.value, 1);
  assert.equal(reflections.parent, amber);
  assert.equal(
    reflections.material.uniforms.tailPhase,
    amber.material.uniforms.tailPhase,
  );
  assert.deepEqual(pigment, painted);

  pond.highlight(null, 3);
  assert.equal(amber.material.uniforms.scaleLight.value, 0);
  assert.equal(reflections.visible, false);
});
