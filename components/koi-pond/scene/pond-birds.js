import * as THREE from "three";
import { Splats, TAU } from "./art.js";
import { WATER } from "./terrain.js";

const sparrow = {
  crown: 0xa8643e, back: 0x96694a, cheek: 0xf4dfb9, stripe: 0xdfc498,
  flight: 0x655044, tips: 0x483e39, tail: 0x755846,
};
const nuthatch = {
  crown: 0x658399, back: 0x76929e, cheek: 0xf2e5c6, stripe: 0xaec1bf,
  flight: 0x536a78, tips: 0x3e4d56, tail: 0x566d77,
};

function songbird(name, colors) {
  // Local -Z is the beak. The feet sit at the origin so they meet the twig
  // at every screen size, including when the wings fold over the back.
  const coat = new Splats();
  for (const side of [-1, 1]) {
    coat.add(side * 0.8, 0.2, 0.4, 0.32, 0.24, 0.8, 0x805f45);
    coat.add(side * 0.68, 1.55, 4.25, 0.62, 0.4, 2.1, colors.tail);
    coat.add(side * 1.1, 1.7, -0.1, 1.05, 1.0, 2.05, colors.cheek);
  }
  coat.add(0, 2.3, 0.25, 1.75, 1.3, 2.85, colors.back);
  const face = new Splats();
  face.add(0, 0, 0, 1.45, 1.15, 1.48, colors.crown);
  face.add(0, -0.15, -1.8, 0.48, 0.36, 0.85, 0x4a4136);
  for (const side of [-1, 1]) {
    face.add(side * 1.03, -0.02, -0.4, 0.63, 0.62, 0.96, colors.cheek);
    face.add(side * 1.12, 0.4, -0.58, 0.38, 0.3, 0.45, 0x302f2e);
  }
  const head = face.mesh();
  head.position.set(0, 3.05, -2.5);

  const feathers = new Splats();
  const wing = ["bbss....", "bbbfsst.", ".bffffft", "..ffftt.", "....tt.."];
  const ink = { b: colors.back, s: colors.stripe, f: colors.flight, t: colors.tips };
  wing.forEach((row, z) => {
    Array.from(row).forEach((cell, x) => {
      if (cell !== ".") feathers.add(x + 0.45, 0, z - 0.5, 0.84, 0.36, 0.86, ink[cell]);
    });
  });
  const right = feathers.mesh(), left = right.clone();
  right.material.side = THREE.DoubleSide;
  const body = new THREE.Group();
  body.name = name;
  body.add(coat.mesh(), left, right, head);
  left.position.set(-0.85, 2.95, -1.35);
  right.position.set(0.85, 2.95, -1.35);
  function wings(extension, beat) {
    const sweep = 1.32 - extension * 1.17;
    const span = 0.62 + extension * 0.38;
    left.scale.x = -span;
    right.scale.x = span;
    left.rotation.set(0, sweep, -beat, "YXZ");
    right.rotation.set(0, -sweep, beat, "YXZ");
  }

  const shade = new Splats();
  shade.add(0, 0, 0, 1.8, 0.2, 3.3, 0x253e3a);
  shade.add(0, 0, 0.2, 5.4, 0.2, 1.2, 0x253e3a);
  const shadow = shade.mesh({ soft: true, fade: true });
  shadow.material.uniforms.splatOpacity.value = 0.4;
  return { body, head, wings, shadow };
}

export function pondBirds(form, perches) {
  const group = new THREE.Group();
  const birds = [songbird("Tree sparrow", sparrow), songbird("Nuthatch", nuthatch)];
  for (const { body, shadow } of birds) group.add(body, shadow);
  const branches = perches.map((tip) => new THREE.Vector3(...tip));
  const legs = branches.map((from, i) => {
    const to = branches[(i + 1) % branches.length];
    const high = Math.max(from.y, to.y);
    const dx = to.x - from.x;
    // Swing out over open water, then flare toward the exposed end of the next branch.
    const lift = new THREE.Vector3(from.x + dx * 0.18, high + 1.7, from.z + 2.7);
    const approach = new THREE.Vector3(to.x - dx * 0.16, high + 1.1, to.z + 1.65);
    const path = new THREE.CubicBezierCurve3(from, lift, approach, to);
    return {
      path,
      duration: 1.4 + from.distanceTo(to) * 0.21,
      departure: Math.atan2(from.x - lift.x, from.z - lift.z),
    };
  });
  const cycle = 19;
  const ahead = new THREE.Vector3(), behind = new THREE.Vector3();
  let time = 0;
  function pose(bird, age, start) {
    const elapsed = Math.max(0, age);
    const index = (start + Math.floor(elapsed / cycle)) % legs.length;
    const leg = legs[index];
    const local = elapsed % cycle;
    const u = Math.min(local / leg.duration, 1);
    const progress = THREE.MathUtils.smoothstep(u, 0, 1);
    const position = leg.path.getPoint(progress, bird.body.position);
    // The final tangent keeps the landing heading while the bird is perched.
    leg.path.getPoint(Math.min(1, progress + 0.001), ahead);
    leg.path.getPoint(Math.max(0, progress - 0.001), behind);
    ahead.sub(behind);
    const yaw = Math.atan2(-ahead.x, -ahead.z);
    const turn = legs[(index + 1) % legs.length].departure - yaw;
    const prepare = THREE.MathUtils.smoothstep(local, cycle - 1.1, cycle - 0.25);
    const extension = THREE.MathUtils.smoothstep(u, 0, 0.12) * (1 - THREE.MathUtils.smoothstep(u, 0.84, 1));
    const glide = THREE.MathUtils.smoothstep(u, 0.36, 0.48) * (1 - THREE.MathUtils.smoothstep(u, 0.64, 0.76));
    const stroke = Math.sin(local * TAU * 3.7);
    bird.wings(extension, extension * (0.15 + 0.9 * stroke * (1 - glide)));
    bird.body.rotation.set(
      extension * (0.18 - u * 0.28),
      yaw + Math.atan2(Math.sin(turn), Math.cos(turn)) * prepare,
      extension * Math.sign(leg.path.v3.x - leg.path.v0.x) * 0.17 * Math.sin(TAU * u),
      "YXZ",
    );
    bird.head.rotation.y = (1 - extension) * 0.28 * Math.sin(time * 1.65 + start);
    const sx = position.x + position.y * 0.24, sz = position.z - position.y * 0.16;
    const ground = form.dist(sx, sz) < 0 ? WATER : form.height(sx, sz);
    bird.shadow.position.set(sx, ground + 0.025, sz);
    bird.shadow.rotation.y = bird.body.rotation.y;
    bird.shadow.visible = extension > 0;
    bird.shadow.material.uniforms.splatOpacity.value = extension * 0.4;
  }
  function update(dt, reduced) {
    if (reduced && time === 0) return;
    time = reduced ? 0 : time + dt;
    pose(birds[0], time - 2.5, 0);
    pose(birds[1], time - 12, 2);
  }
  function size(unitsPerPixel) {
    const cell = Math.max(0.052, unitsPerPixel * 1.25);
    for (const bird of birds) {
      bird.body.scale.setScalar(cell);
      bird.shadow.scale.setScalar(cell);
    }
  }
  update(0, false);
  return { group, size, update };
}
