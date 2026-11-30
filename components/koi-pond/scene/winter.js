import { Splats, TAU, blend, clamp, randomFrom } from "./art.js";

export function isDecemberInManila(date = new Date()) {
  return new Intl.DateTimeFormat("en", {
    timeZone: "Asia/Manila",
    month: "numeric",
  }).format(date) === "12";
}

// Place each glass ornament on the outermost needles at its part of the crown.
// Adding it to the foliage batch gives the cord and bauble the bough's wind.
export function decoratePine(splats, start, x, z) {
  const end = splats.centers.length;
  for (const [dx, dz, radius, glass] of [
    [-1.28, 0.37, 0.096, 0xb74643],
    [-0.68, -0.82, 0.081, 0xd6ab62],
    [0.18, 0.74, 0.098, 0xc99a50],
    [0.67, -0.33, 0.087, 0xae4243],
    [1.32, 0.22, 0.092, 0xc2694e],
  ]) {
    const bx = x + dx, bz = z + dz;
    let y = -Infinity;
    for (let i = start; i < end; i += 3) {
      if (Math.hypot(splats.centers[i] - bx, splats.centers[i + 2] - bz) < 0.21) {
        y = Math.max(y, splats.centers[i + 1]);
      }
    }
    if (!Number.isFinite(y)) continue;
    splats.add(bx, y + 0.09, bz - radius * 1.5, 0.014, 0.018, radius * 0.65, 0x9b8962);
    splats.add(bx, y + 0.10, bz - radius, radius * 0.38, 0.022, radius * 0.32, 0xc3a97f);
    splats.add(bx, y + 0.07, bz, radius, radius, radius, blend(glass, 0x392e32, 0.45));
    splats.add(bx - radius * 0.13, y + 0.11, bz - radius * 0.09, radius * 0.81, radius * 0.62, radius * 0.82, glass);
    splats.add(bx - radius * 0.40, y + 0.15, bz - radius * 0.32, radius * 0.26, 0.013, radius * 0.22, 0xffe5bf);
  }
}

export function snowfall(form) {
  const rng = randomFrom(1201);
  const cloud = new Splats();
  const flakes = Array.from({ length: 44 }, () => {
    const angle = rng() * TAU;
    const distance = Math.sqrt(rng()) * (form.edge(angle) - 1.45);
    const x = form.cx + Math.cos(angle) * distance;
    const z = form.cz + Math.sin(angle) * distance;
    cloud.add(x, 0, z, 0.04, 0.025, 0.04, rng() < 0.3 ? 0xcbdedc : 0xf4f3e9);
    const ground = form.height(x + 0.57, z + 0.89);
    return { x, z, ground, offset: rng(), period: 6 + rng() * 5, radius: 0.032 + rng() * 0.027 };
  });
  const mesh = cloud.mesh({ soft: true });
  mesh.name = "Pond snowfall";
  mesh.renderOrder = 4;
  const centers = mesh.geometry.getAttribute("center");
  const radii = mesh.geometry.getAttribute("radii");
  function update(time) {
    flakes.forEach((flake, i) => {
      const age = (flake.offset + time / flake.period) % 1;
      const drift = age - 0.5;
      const curl = age * TAU + flake.offset * TAU;
      const x = flake.x + drift * 1.14 + Math.sin(curl) * 0.12;
      const z = flake.z + drift * 1.78 + Math.cos(curl) * 0.09;
      const r = flake.radius * clamp(Math.min(age, 1 - age) * 9);
      centers.setXYZ(i, x, flake.ground + 5.6 * (1 - age), z);
      radii.setXYZ(i, r, r * 0.6, r * 0.91);
    });
    centers.needsUpdate = true;
    radii.needsUpdate = true;
  }
  return { mesh, update };
}
