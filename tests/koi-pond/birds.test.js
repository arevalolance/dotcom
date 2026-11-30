import assert from "node:assert/strict";
import test from "node:test";
import { Vector3 } from "three";
import { pondBirds } from "../../components/koi-pond/scene/pond-birds.js";
import { landform } from "../../components/koi-pond/scene/terrain.js";

test("each bird visits all three branches and settles on a separate perch with reduced motion", () => {
  const tips = [[-5, 4, -2], [4.5, 3, -2.5], [0, 2, -3.9]];
  const perches = tips.map((tip) => new Vector3(...tip));
  const flock = pondBirds(landform(87), tips);
  const birds = ["Tree sparrow", "Nuthatch"].map((name) => flock.group.getObjectByName(name));
  const perchOf = (bird) => perches.findIndex((p) => p.distanceTo(bird.position) < 0.0001);
  const visited = birds.map(() => new Set());
  const home = birds.map(perchOf);
  for (let frame = 0; frame < 60 * 30; frame++) {
    flock.update(1 / 30, false);
    const current = birds.map(perchOf);
    assert.notEqual(current[0], current[1], "birds take turns visiting the unoccupied branch");
    current.forEach((perch, i) => {
      if (perch >= 0) visited[i].add(perch);
    });
  }
  for (const stops of visited) assert.equal(stops.size, 3);
  flock.update(1 / 30, true);
  assert.deepEqual(birds.map(perchOf), home);
  flock.size(0.09);
  flock.update(30, true);
  assert.deepEqual(birds.map(perchOf), home);
});
