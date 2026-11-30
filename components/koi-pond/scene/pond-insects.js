import * as THREE from "three";
import { Splats, TAU } from "./art.js";
import { WATER } from "./terrain.js";

// Each row starts at the spine and runs out to one wingtip. Mirroring the
// wing at the spine lets the two sides fold together above the body.
function insect(name, rows, palette) {
  const spine = new Splats(), wing = new Splats();
  rows.forEach((row, z) => {
    Array.from(row).forEach((cell, x) => {
      if (cell === ".") return;
      const part = x === 0 ? spine : wing;
      part.add(x, x === 0 ? 0.3 : 0, z - rows.length / 2, 0.83, 0.32, 0.83, palette[cell]);
    });
  });
  const body = new THREE.Group();
  body.name = name;
  const right = wing.mesh(), left = right.clone();
  // Mirroring flips Three's face culling, while splat quads still face the camera.
  right.material.side = THREE.DoubleSide;
  left.scale.x = -1;
  body.add(spine.mesh(), left, right);
  const shade = new Splats();
  shade.add(0, 0, 0, 0.85, 0.2, 3, 0x24463f);
  shade.add(0, 0, -0.8, 3.2, 0.2, 1, 0x24463f);
  const shadow = shade.mesh({ soft: true, fade: true });
  shadow.material.uniforms.splatOpacity.value = 0.44;
  function fold(angle) {
    right.rotation.z = angle;
    left.rotation.z = -angle;
  }
  return { body, shadow, fold };
}

export function pondInsects(form) {
  const dragonfly = insect("Dragonfly", [
    "ae.....", "td.....", "t...vlp", "apvplv.", "tv.....", "tvpp...",
    "b..lvpl", "a.....v", "b......", "a......", "b......", "d......",
  ], {
    d: 0x324742, b: 0x538d92, a: 0x80c7bc, t: 0x619c8f, e: 0x9ebbad,
    v: 0x92afa0, p: 0xc1d4bf, l: 0xe2e7c8,
  });
  const butterfly = insect("Butterfly", [
    "...kk.", "..klpk", "dkLllk", "bkLLpk", "bpLlg.",
    "bpgk..", "bllpk.", "dkpgk.", "..kk..",
  ], {
    d: 0x423c35, b: 0x594c3c, k: 0x715840, g: 0xc98d55,
    p: 0xe5b778, l: 0xf8dda1, L: 0xfff3ce,
  });
  const group = new THREE.Group();
  group.add(dragonfly.body, butterfly.body, dragonfly.shadow, butterfly.shadow);

  // The dragonfly returns to the lilies. The butterfly settles on the yellow
  // shrub on the south bank, then follows the flowering edge.
  const lilyRoute = new THREE.CatmullRomCurve3([
    new THREE.Vector3(2.15, WATER + 0.22, -1.5),
    new THREE.Vector3(1.05, WATER + 0.56, -0.82),
    new THREE.Vector3(2.25, WATER + 0.43, 0.15),
    new THREE.Vector3(3.95, WATER + 0.3, 0.64),
  ], true);
  const bankRoute = new THREE.CatmullRomCurve3([
    new THREE.Vector3(4.11, form.height(4.11, 2.96) + 0.6, 2.96),
    new THREE.Vector3(3.3, 1.2, 2.18),
    new THREE.Vector3(2.35, 0.92, 2.84),
    new THREE.Vector3(3.02, 1.12, 3.24),
  ], true);
  const ahead = new THREE.Vector3();
  function fly(bug, route, progress) {
    const waypoint = Math.floor(progress);
    const travel = THREE.MathUtils.smoothstep(progress - waypoint, 0.17, 0.94);
    const u = ((waypoint + travel) % route.points.length) / route.points.length;
    const position = route.getPoint(u, bug.body.position);
    route.getPoint((u + 0.002) % 1, ahead).sub(position);
    bug.body.rotation.y = Math.atan2(-ahead.x, -ahead.z);
    return Math.sin(Math.PI * travel);
  }
  function castShadow(bug, ground) {
    const { x, y, z } = bug.body.position;
    const height = Math.max(0, y - ground);
    bug.shadow.position.set(x + height * 0.35, ground + 0.016, z - height * 0.24);
    bug.shadow.rotation.y = bug.body.rotation.y;
  }
  function update(t) {
    const dart = fly(dragonfly, lilyRoute, t / 3.3);
    dragonfly.fold(0.18 + 0.14 * Math.sin(t * TAU * 6));
    dragonfly.body.position.y += dart * 0.16;
    castShadow(dragonfly, WATER);
    const flutter = (1 - Math.cos(t * TAU * 2.25)) / 2;
    const flight = fly(butterfly, bankRoute, t / 4.9);
    butterfly.fold(0.69 + flight * (flutter * 0.95 - 0.53));
    butterfly.body.position.x += flight * 0.09 * Math.sin(t * 3.2);
    butterfly.body.position.z += flight * 0.13 * Math.sin(t * 3.8);
    butterfly.body.position.y += flight * (0.15 + flutter * 0.09);
    const { x, z } = butterfly.body.position;
    castShadow(butterfly, form.dist(x, z) < 0 ? WATER : form.height(x, z));
  }
  function size(unitsPerPixel) {
    const cell = Math.max(0.04, unitsPerPixel * 1.1);
    dragonfly.body.scale.setScalar(cell);
    butterfly.body.scale.setScalar(cell * 1.08);
    dragonfly.shadow.scale.copy(dragonfly.body.scale);
    butterfly.shadow.scale.copy(butterfly.body.scale);
  }
  update(0);
  return { group, size, update };
}
