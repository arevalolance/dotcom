import * as THREE from "three";
import { Splats, TAU, clamp } from "./art.js";
import { templateNames } from "../../../lib/koi-coat.js";
import { quietKoiPerSchool } from "../../../lib/koi-school.js";
import { koiBody } from "./koi-body.js";
import { keeperReleases } from "./koi-release.js";
import { WATER } from "./terrain.js";

function fishShadow() {
  const g = new THREE.CircleGeometry(1, 20);
  g.rotateX(-Math.PI / 2);
  const m = new THREE.Mesh(
    g,
    new THREE.MeshBasicMaterial({
      color: 0x123f42,
      transparent: true,
      opacity: 0.19,
      depthWrite: false,
    }),
  );
  m.scale.set(0.53, 1, 0.115);
  m.renderOrder = 1;
  return m;
}

// The lit pectoral fin spills gold into the water. The cooler broken strokes
// follow the caudal fin and share its bend as the koi turns.
function finReflections() {
  const spray = new Splats();
  spray.add(-0.25, -0.07, -0.11, 0.22, 0.008, 0.12, 0xffcf80);
  spray.add(-0.06, -0.07, -0.22, 0.13, 0.008, 0.1, 0xffde98, 0, -0.006);
  spray.add(0.65, -0.07, 0.08, 0.16, 0.008, 0.1, 0xf3dc99, 0, 0.008);
  for (const [x, z, length, width, color] of [
    [0.73, -0.16, 0.09, 0.034, 0xe3efd2],
    [0.89, -0.21, 0.059, 0.027, 0xb4dac3],
    [1.06, -0.24, 0.035, 0.019, 0x8bbeb0],
    [0.79, 0.15, 0.09, 0.034, 0xf5edc7],
    [0.98, 0.22, 0.067, 0.022, 0xacd6bd],
    [1.14, 0.25, 0.025, 0.019, 0x8bbeb0],
  ]) {
    const tilt = Math.sign(z) * 0.7 * length * width;
    spray.add(x, -0.07, z, length, 0.008, width, color, 0, tilt);
  }
  return spray.mesh({ bendTail: true, soft: true });
}

function ringGeometry() {
  const p = [],
    idx = [];
  for (let j = 0; j < 32; j++) {
    const a = (j / 32) * TAU,
      b = ((j + 1) / 32) * TAU;
    if (j === 8 || j === 9 || j === 23) continue;
    const k = p.length / 3;
    for (const [angle, r] of [
      [a, 0.972],
      [a, 1.025],
      [b, 0.972],
      [b, 1.025],
    ])
      p.push(Math.cos(angle) * r, 0, Math.sin(angle) * r);
    idx.push(k, k + 1, k + 2, k + 2, k + 1, k + 3);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(p, 3));
  g.setIndex(idx);
  return g;
}
export function pondLife(
  form,
  rng,
  { bridgePosition, savedDesigns = [], reducedMotion = () => false, onRelease = () => {}, onSwim } = {},
) {
  const group = new THREE.Group(),
    fish = [],
    ripples = [],
    pellets = [];
  let reflections;
  let litFish = null;
  const rings = ringGeometry(),
    foodGeometry = new THREE.IcosahedronGeometry(0.033, 0);
  const foodMaterial = new THREE.MeshBasicMaterial({ color: 0xe9b871 });
  let feeding = 0,
    foodX = 0,
    foodZ = 0;
  function ripple(x, z, strength = 1) {
    let r = ripples.find((item) => !item.mesh.visible);
    if (!r) {
      const mesh = new THREE.Mesh(
        rings,
        new THREE.MeshBasicMaterial({
          color: 0xbbe4cb,
          transparent: true,
          depthWrite: false,
          side: THREE.DoubleSide,
        }),
      );
      mesh.renderOrder = 3;
      group.add(mesh);
      r = { mesh, age: 0 };
      ripples.push(r);
    }
    r.mesh.position.set(x, WATER + 0.039, z);
    r.mesh.visible = true;
    r.age = 0;
    r.strength = strength;
  }
  function path(f, t) {
    const a = f.phase + t * f.omega;
    const rx = f.lane * (1.22 + 0.11 * Math.sin(a * 2 + f.wobble));
    const rz = f.lane * (0.64 + 0.06 * Math.cos(a * 3 + f.wobble));
    return [form.cx + Math.cos(a) * rx, form.cz + Math.sin(a) * rz];
  }
  const releases = bridgePosition
    ? keeperReleases(group, bridgePosition, form.height, ripple, onRelease)
    : null;
  function swimmingHeight(f, t) {
    const swell = Math.sin(t * 0.55 + f.wobble);
    return WATER - (f.hasMessage ? 0.065 + 0.014 * swell : 0.43 + 0.13 * swell);
  }
  function addFish(template, design) {
    const i = fish.length;
    const { fish: mesh, bend, paint } = koiBody(template, WATER),
      shadow = fishShadow();
    if (design) paint(design.marks);
    const f = {
      id: design?.id,
      name: design?.name,
      hasMessage: Boolean(design?.message?.trim()),
      carried: false,
      paint,
      mesh,
      shadow,
      bend,
      phase: i * Math.PI * (3 - Math.sqrt(5)) + rng() * 0.23,
      omega: (i % 3 === 0 ? -1 : 1) * (0.1 + rng() * 0.12),
      lane: 1.35 + (i % 3) * 0.89 + rng() * 0.18,
      wobble: rng() * TAU,
      scale: 0.81 + rng() * 0.34,
      heading: 0,
      x: 0,
      z: 0,
      tail: rng() * TAU,
    };
    [f.x, f.z] = path(f, 0);
    const [nx, nz] = path(f, 0.2);
    f.heading = Math.atan2(nz - f.z, nx - f.x);
    mesh.scale.setScalar(f.scale);
    mesh.position.set(f.x, swimmingHeight(f, 0), f.z);
    group.add(mesh, shadow);
    fish.push(f);
    return f;
  }
  const templates = templateNames.map((_, coatIndex) => ({ coatIndex, patternSeed: rng() * 200 }));
  const quietGuests = savedDesigns.filter((koi) => !koi.message?.trim()).length;
  const residents = [0, 3, 4].slice(0, Math.max(0, quietKoiPerSchool - quietGuests));
  for (const coat of residents) addFish(templates[coat]);
  for (const design of savedDesigns) addFish(design.template, design);
  let surfacer = null;
  let riseStarted = -Infinity;
  let nextRise = 1.5 + rng() * 1.5;
  let brokeSurface = false;

  function startRise(t, readingId) {
    const swimmers = fish.filter((f) => !f.carried && f.id !== readingId);
    const deep = swimmers.filter((f) => !f.hasMessage);
    const candidates = deep.length && (!surfacer || rng() < 0.8) ? deep : swimmers;
    if (!candidates.length) {
      nextRise = t + 1;
      return;
    }
    let index = Math.floor(rng() * candidates.length);
    if (candidates[index] === surfacer) index = (index + 1) % candidates.length;
    surfacer = candidates[index];
    riseStarted = t;
    nextRise = t + 8 + rng() * 6;
    brokeSurface = false;
  }
  function findGuestKoi(id) {
    return fish.find((f) => f.id === id);
  }
  function highlight(id, time) {
    const next = id ? findGuestKoi(id) : null;
    const target = next && !next.carried ? next : null;
    if (target !== litFish) {
      if (litFish) litFish.mesh.material.uniforms.scaleLight.value = 0;
      litFish = target;
      if (target) {
        reflections ??= finReflections();
        target.mesh.add(reflections);
        reflections.material.uniforms.tailPhase = target.mesh.material.uniforms.tailPhase;
        target.mesh.material.uniforms.scaleLight.value = 1;
      }
      reflections.visible = Boolean(target);
    }
    if (litFish) {
      litFish.mesh.material.uniforms.lightTime.value = time;
      reflections.material.uniforms.tailMotion.value = reducedMotion() ? 0 : 1;
    }
  }
  function putDesign(design, announce) {
    const existing = findGuestKoi(design.id);
    if (existing) {
      existing.name = design.name;
      existing.hasMessage = Boolean(design.message?.trim());
      existing.paint(design.marks);
      if (announce && !existing.carried) ripple(existing.x, existing.z);
      return;
    }
    const f = addFish(design.template, design);
    if (announce && releases && !reducedMotion()) {
      releases.enqueue(f);
    } else if (announce) {
      f.x = form.cx + 0.4;
      f.z = form.cz + 1.15;
      ripple(f.x, f.z);
      onRelease(f.name, "landed");
    }
  }
  function feed(x = 0.64, z = 0.93) {
    feeding = 8;
    foodX = x;
    foodZ = z;
    for (const p of pellets) group.remove(p);
    pellets.length = 0;
    for (let i = 0; i < 18; i++) {
      const a = rng() * TAU,
        r = 0.16 + rng() * 0.36,
        m = new THREE.Mesh(foodGeometry, foodMaterial);
      m.position.set(x + Math.cos(a) * r, WATER + 0.045, z + Math.sin(a) * r);
      group.add(m);
      pellets.push(m);
    }
    ripple(x, z);
  }
  function update(t, dt, readingId = null) {
    const reduced = reducedMotion();
    releases?.update(dt, reduced);
    feeding = Math.max(0, feeding - dt);
    if (reduced) {
      surfacer = null;
      nextRise = t + 2;
    } else if (t >= nextRise) {
      startRise(t, readingId);
    }
    const age = t - riseStarted;
    const lift = THREE.MathUtils.smoothstep(age, 0, 1.7) * (1 - THREE.MathUtils.smoothstep(age, 2.25, 4.8));
    const tilt = THREE.MathUtils.lerp(-0.28, 0.18, THREE.MathUtils.smoothstep(age, 1.9, 3)) * lift;
    fish.forEach((f, i) => {
      if (f.carried) return;
      if (f.id === readingId) {
        f.tail += dt * 2;
        f.bend(f.tail);
        return;
      }
      let [tx, tz] = path(f, t + 1.05);
      if (feeding > 0) {
        const a = (i / fish.length) * TAU + t * 0.48,
          r = 0.26 + (i % 3) * 0.2;
        tx = foodX + Math.cos(a) * r;
        tz = foodZ + Math.sin(a) * r;
      }
      // Leave room for a complete turn between the feeding orbit and the bank.
      const bearing = Math.atan2(tz - form.cz, tx - form.cx);
      const radius = Math.min(
        Math.hypot(tx - form.cx, tz - form.cz),
        form.shore(bearing) - 0.72,
      );
      tx = form.cx + Math.cos(bearing) * radius;
      tz = form.cz + Math.sin(bearing) * radius;
      for (const neighbor of fish) {
        if (neighbor === f || neighbor.carried) continue;
        const dx = f.x - neighbor.x,
          dz = f.z - neighbor.z;
        const gap = Math.hypot(dx, dz);
        if (gap > 0.001 && gap < 0.65) {
          const avoid = (0.65 - gap) / gap;
          tx += dx * avoid;
          tz += dz * avoid;
        }
      }
      // Keep the turning radius and swimming speed finite during both feeding and roaming.
      const dx = tx - f.x,
        dz = tz - f.z,
        distance = Math.hypot(dx, dz);
      const desired = Math.atan2(dz, dx);
      const delta = Math.atan2(
        Math.sin(desired - f.heading),
        Math.cos(desired - f.heading),
      );
      f.heading += clamp(delta, -dt * 2.15, dt * 2.15);
      const speed = Math.min(
        distance * (feeding ? 1.3 : 1),
        feeding ? 0.83 : 0.58,
      );
      f.x += Math.cos(f.heading) * speed * dt;
      f.z += Math.sin(f.heading) * speed * dt;
      // A fish can swing its tail onto a curved bank even with its head in water.
      for (const extent of [0.51, -0.79]) {
        const tipX = f.x + Math.cos(f.heading) * f.scale * extent;
        const tipZ = f.z + Math.sin(f.heading) * f.scale * extent;
        const a = Math.atan2(tipZ - form.cz, tipX - form.cx);
        const correction = Math.max(0, form.dist(tipX, tipZ) + 0.17);
        f.x -= Math.cos(a) * correction;
        f.z -= Math.sin(a) * correction;
      }
      f.tail += dt * (feeding ? 8.6 : 6.3);
      const rising = f === surfacer && lift > 0;
      const depthTarget = swimmingHeight(f, t);
      const targetY = rising ? THREE.MathUtils.lerp(depthTarget, WATER - 0.035 * f.scale, lift) : depthTarget;
      const height = THREE.MathUtils.damp(f.mesh.position.y, targetY, rising ? 5 : 2.1, dt);
      const pitch = THREE.MathUtils.damp(f.mesh.rotation.z, rising ? tilt : 0, 6, dt);
      f.mesh.position.set(f.x, height, f.z);
      f.mesh.rotation.set(0, Math.PI - f.heading, pitch, "YXZ");
      // The snout parts the surface while the tail is still below it.
      const nose = 0.51 * f.scale;
      if (rising && !brokeSurface && height - nose * Math.sin(pitch) >= WATER) {
        const reach = nose * Math.cos(pitch);
        ripple(f.x + Math.cos(f.heading) * reach, f.z + Math.sin(f.heading) * reach, 0.82);
        brokeSurface = true;
      }
      const shadowOffset = (height - (WATER - 0.92)) * 0.12;
      f.shadow.position.set(f.x + shadowOffset, WATER - 0.92, f.z + shadowOffset);
      f.shadow.rotation.y = f.mesh.rotation.y;
      f.bend(f.tail);
      if (!reduced && dt > 0 && speed > 0.001) {
        onSwim?.(f, speed, Math.max(0, WATER - height), dt);
      }
      for (let j = pellets.length - 1; j >= 0; j--) {
        const p = pellets[j];
        if (
          feeding === 0 ||
          Math.hypot(p.position.x - f.x, p.position.z - f.z) < 0.27
        ) {
          group.remove(p);
          pellets.splice(j, 1);
        }
      }
    });
    for (const r of ripples)
      if (r.mesh.visible) {
        r.age += dt;
        const s = (0.085 + r.age * 0.3) * r.strength;
        r.mesh.scale.set(s, 1, s * 0.86);
        r.mesh.material.opacity = 0.48 * (1 - r.age / 2.4);
        if (r.age > 2.4) r.mesh.visible = false;
      }
  }
  function dispose() {
    rings.dispose();
    foodGeometry.dispose();
    foodMaterial.dispose();
  }
  return {
    group,
    feed,
    update,
    dispose,
    templates,
    get parkedBucket() {
      return releases?.parkedBucket ?? null;
    },
    putDesign,
    findGuestKoi,
    highlight,
    get count() {
      return fish.length;
    },
    get splats() {
      return fish.reduce(
        (sum, f) => sum + f.mesh.geometry.instanceCount,
        releases?.splats ?? 0,
      );
    },
  };
}
