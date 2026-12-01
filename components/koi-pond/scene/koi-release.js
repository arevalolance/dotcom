import * as THREE from "three";
import { clamp, mix, TAU } from "./art.js";
import { WATER } from "./terrain.js";
import { makeKeeper } from "./keeper.js";
import { bridgeWalk } from "./keeper-walk.js";

// Times within the pour, after both feet have turned toward the pond.
const leaveLip = 1.3,
  touchWater = 1.9;
const waterLevel = WATER + 0.122;
const progress = (time, start, end) => clamp((time - start) / (end - start));
function ease(time, start, end) {
  const p = progress(time, start, end);
  return p * p * (3 - 2 * p);
}

function pouringWater() {
  const group = new THREE.Group(),
    strips = [];
  const segments = 14,
    indices = [];
  for (let i = 0; i < segments; i++) {
    const a = i * 2;
    indices.push(a, a + 1, a + 2, a + 2, a + 1, a + 3);
  }
  for (const color of [0x78bfb8, 0xc3e4d2]) {
    const geometry = new THREE.BufferGeometry();
    const points = new THREE.Float32BufferAttribute(
      new Float32Array((segments + 1) * 6),
      3,
    );
    geometry.setAttribute("position", points);
    geometry.setIndex(indices);
    const mesh = new THREE.Mesh(
      geometry,
      new THREE.MeshBasicMaterial({
        color,
        transparent: true,
        opacity: 0.83,
        depthWrite: false,
        side: THREE.DoubleSide,
      }),
    );
    mesh.frustumCulled = false;
    mesh.renderOrder = 2;
    group.add(mesh);
    strips.push(points);
  }
  const drops = new THREE.InstancedMesh(
    new THREE.IcosahedronGeometry(1, 0),
    new THREE.MeshBasicMaterial({ color: 0xb8e4d3 }),
    12,
  );
  drops.frustumCulled = false;
  group.add(drops);
  const pose = new THREE.Object3D();
  function update(t, lip, forward, side, impact) {
    group.visible = t >= 0.85 && t < 2.39;
    if (!group.visible) return;
    const end = ease(t, 0.85, 1.26),
      start = ease(t, 1.84, 2.2);
    const flow = 0.128 * (1 - ease(t, 1.76, 2.23));
    strips.forEach((points, lane) => {
      for (let i = 0; i <= segments; i++) {
        const u = mix(start, end, i / segments);
        const extent = 0.91 * u + 0.04 * Math.sin(t * 13 + u * 9) * u;
        const x = lip.x + forward.x * extent,
          z = lip.z + forward.z * extent;
        const y = mix(lip.y, WATER + 0.047, u * u);
        const middle =
          (lane ? 0.48 : 0) * flow + 0.025 * Math.sin(u * 17 - t * 12) * u;
        const half = flow * (lane ? 0.17 : 1) * (1 - 0.48 * u);
        for (let k = 0; k < 2; k++) {
          const across = middle + (k ? half : -half);
          points.setXYZ(
            i * 2 + k,
            x + side.x * across,
            y + lane * 0.008,
            z + side.z * across,
          );
        }
      }
      points.needsUpdate = true;
    });
    drops.visible = t >= touchWater && t < touchWater + 0.49;
    if (!drops.visible) return;
    const u = progress(t, touchWater, touchWater + 0.49);
    for (let i = 0; i < drops.count; i++) {
      const a = (i * TAU) / drops.count + 0.27,
        radius = (0.42 + 0.095 * (i % 4)) * u;
      pose.position.set(
        impact.x + Math.cos(a) * radius,
        WATER + 0.055 + (0.26 + 0.05 * (i % 3)) * 4 * u * (1 - u),
        impact.z + Math.sin(a) * radius,
      );
      const s = (0.035 + 0.009 * (i % 3)) * (1 - u);
      pose.scale.set(s, s * 1.5, s);
      pose.updateMatrix();
      drops.setMatrixAt(i, pose.matrix);
    }
    drops.instanceMatrix.needsUpdate = true;
  }
  return { group, update };
}

export function keeperReleases(
  parent,
  bridgePosition,
  groundHeight,
  ripple,
  notify,
) {
  const keeper = makeKeeper(),
    water = pouringWater();
  parent.add(keeper.root, water.group);
  let splats = 0;
  keeper.root.traverse((part) => {
    if (part.geometry?.isInstancedBufferGeometry)
      splats += part.geometry.instanceCount;
  });
  water.group.visible = false;
  const walk = bridgeWalk(bridgePosition, groundHeight);
  const { along, forward, facePond, pourStart, finish } = walk;
  const lip = new THREE.Vector3(),
    launch = new THREE.Vector3(),
    impact = new THREE.Vector3();
  const bucketRotation = new THREE.Quaternion(),
    launchRotation = new THREE.Quaternion();
  const noseForward = new THREE.Quaternion().setFromAxisAngle(
    new THREE.Vector3(0, 1, 0),
    Math.PI / 2,
  );
  const swimmingRotation = new THREE.Quaternion().setFromAxisAngle(
    new THREE.Vector3(0, 1, 0),
    facePond + Math.PI / 2,
  );
  const queue = [];
  let current = null,
    elapsed = 0,
    landed = false;

  function stageKeeper(time) {
    // Run the same reach in reverse when he sets the bucket back on the bank.
    const handling = Math.min(time, finish - time);
    const grounded = 1 - ease(handling, 0.65, walk.pickupEnd);
    const grip = ease(handling, 0.13, 0.64);
    const crouch = grip * grounded;
    const t = time - pourStart;
    const lift = ease(t, 0.08, 0.78) * (1 - ease(t, 2.08, 2.64));
    const lean = crouch + 0.25 * ease(t, 0.12, 1.23) * (1 - ease(t, 2.08, 2.76));
    const tilt = -0.12 + 1.32 * ease(t, 0.43, 1.26) * (1 - ease(t, 1.97, 2.64));
    const opacity =
      ease(time, 0, 0.78) * (1 - ease(time, finish - 0.72, finish));
    const brace = ease(t, -0.86, 0.05) * (1 - ease(t, 2.65, 3.65));
    keeper.pose(
      walk.sample(time),
      { lean, lift, tilt, brace, opacity, grounded, grip },
      walk.bucketHome,
    );
    const fill = 1 - ease(t, 0.84, 1.91);
    keeper.liquid.visible = Boolean(current) && fill > 0.025;
    keeper.liquid.position.y = 0.09 + 0.31 * fill;
    keeper.liquid.scale.set(0.88 + 0.12 * fill, 1, 0.88 + 0.12 * fill);
    keeper.root.updateWorldMatrix(true, true);
    lip.set(0, 0.55, 0.71).applyMatrix4(keeper.tub.matrixWorld);
  }
  function carry(f, t) {
    const u = progress(t, 0.93, leaveLip);
    const slide = u * u * (2 - u);
    const overRim = ease(t, 0.78, 1.06);
    f.mesh.position
      .set(0.015, 0.454 + 0.17 * overRim, 0.13 + 0.58 * slide)
      .applyMatrix4(keeper.tub.matrixWorld);
    keeper.tub.getWorldQuaternion(bucketRotation);
    f.mesh.quaternion.copy(bucketRotation).multiply(noseForward);
    f.bend(t * 5);
  }
  function enterWater(f) {
    f.x = impact.x;
    f.z = impact.z;
    f.heading = Math.atan2(forward.z, forward.x);
    f.mesh.position.copy(impact);
    f.mesh.quaternion.copy(swimmingRotation);
    f.mesh.visible = f.shadow.visible = true;
    f.carried = false;
    landed = true;
    ripple(f.x, f.z, 1.75);
    notify(f.name, "landed");
  }
  function begin() {
    current = queue.shift();
    keeper.aura.visible = !current;
    elapsed = 0;
    landed = false;
    if (!current) {
      stageKeeper(0);
      water.group.visible = false;
      return;
    }
    // Sample the exact pose at separation so the flight is independent of frame rate.
    stageKeeper(pourStart + leaveLip);
    carry(current, leaveLip);
    launch.copy(current.mesh.position);
    launchRotation.copy(current.mesh.quaternion);
    impact.copy(lip).addScaledVector(forward, 0.91);
    impact.y = waterLevel;
    current.mesh.visible = true;
    stageKeeper(0);
    carry(current, -pourStart);
    water.group.visible = false;
    notify(current.name, "carrying");
  }
  function enqueue(f) {
    f.carried = true;
    f.mesh.visible = f.shadow.visible = false;
    queue.push(f);
    if (!current) begin();
  }
  function update(dt, reduced) {
    if (!current) {
      elapsed = reduced ? 0 : elapsed + dt;
      keeper.rustleBucket(elapsed);
      if (!reduced) keeper.aura.material.uniforms.time.value += dt;
      return;
    }
    if (reduced) {
      while (current) {
        if (!landed) enterWater(current);
        begin();
      }
      return;
    }
    const previous = elapsed - pourStart;
    elapsed += dt;
    const t = elapsed - pourStart,
      f = current;
    stageKeeper(elapsed);
    if (t < leaveLip) carry(f, t);
    else if (t < touchWater) {
      const u = progress(t, leaveLip, touchWater);
      f.mesh.position.lerpVectors(launch, impact, u);
      f.mesh.position.y = mix(launch.y, impact.y, u * u);
      f.mesh.quaternion.slerpQuaternions(
        launchRotation,
        swimmingRotation,
        ease(t, leaveLip, touchWater),
      );
      f.tail = leaveLip * 5 + (t - leaveLip) * 7;
      f.bend(f.tail);
    } else if (!landed) enterWater(f);
    if (previous < 1.24 && t >= 1.24)
      ripple(lip.x + forward.x * 0.91, lip.z + forward.z * 0.91, 1.2);
    water.update(t, lip, forward, along, impact);
    if (elapsed >= finish) begin();
  }
  stageKeeper(0);
  return {
    get parkedBucket() {
      return current ? null : keeper.tub;
    },
    enqueue,
    update,
    splats,
  };
}
