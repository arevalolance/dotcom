import { coatGrid } from "../../../lib/koi-coat.js";
import { TAU, clamp, mix, noise, tint, Shapes, Splats } from "./art.js";

const cream = 0xf4e7c9,
  red = 0xe45b31,
  black = 0x343d38;
const coats = [
  [cream, red, black],
  [red, cream, black],
  [cream, red, red],
  [0xf5bb53, 0xd88939, 0xf5bb53],
  [cream, black, red],
  [cream, red, red],
  [0xe98344, black, cream],
  [cream, 0xed7a37, red],
  [0xf1dca6, red, black],
];
export function coatCell(x, z) {
  const col = Math.floor((x - coatGrid.left) / coatGrid.step);
  const row = Math.floor((z - coatGrid.top) / coatGrid.step);
  return col >= 0 && col < coatGrid.columns && row >= 0 && row < coatGrid.rows
    ? row * coatGrid.columns + col
    : -1;
}

export function koiBody({ coatIndex, patternSeed }, waterLevel) {
  const mesh = new Shapes(),
    eyes = new Shapes(),
    coat = coats[coatIndex],
    seed = patternSeed,
    len = 1.09;
  const samples = [
    [0, 0.055],
    [0.08, 0.124],
    [0.22, 0.151],
    [0.36, 0.143],
    [0.54, 0.117],
    [0.74, 0.077],
    [0.88, 0.036],
    [1, 0.023],
  ];
  function radius(t) {
    const i = samples.findIndex(([at]) => at >= t);
    if (i <= 0) return samples[0][1];
    const [a, l] = samples[i - 1],
      [b, r] = samples[i];
    return mix(l, r, (t - a) / (b - a));
  }
  function surface(t, a) {
    const r = radius(t);
    return [(t - 0.45) * len, Math.sin(a) * r * 0.62, Math.cos(a) * r];
  }
  const sides = 14,
    steps = 35;
  for (let k = 0; k < steps; k++)
    for (let j = 0; j < sides; j++) {
      const a = (j / sides) * TAU,
        b = ((j + 1) / sides) * TAU,
        t = k / steps,
        u = (k + 1) / steps;
      const sx = t * 7.6,
        sz = Math.cos((a + b) / 2) * 1.21;
      const patch =
        noise(sx + seed, sz + seed) + 0.19 * noise(sx * 2.5, sz * 2.5 + seed);
      const ink =
        patch > 0.67 ? coat[1] : patch < 0.36 && t > 0.14 ? coat[2] : coat[0];
      mesh.quad(
        surface(t, a),
        surface(t, b),
        surface(u, b),
        surface(u, a),
        tint(ink, 0.8 + 0.21 * Math.sin((a + b) * 0.5) + 0.045 * Math.cos(a)),
      );
    }
  for (let j = 0; j < sides; j++)
    mesh.tri(
      [-0.51, 0.004, 0],
      surface(0, (j / sides) * TAU),
      surface(0, ((j + 1) / sides) * TAU),
      coat[0],
    );
  const fin = tint(coat[0], 0.88);
  for (const side of [-1, 1]) {
    mesh.quad(
      [-0.25, 0, 0.088 * side],
      [-0.1, 0.005, 0.136 * side],
      [0.06, -0.035, 0.261 * side],
      [-0.09, -0.021, 0.244 * side],
      fin,
    );
    mesh.tri(
      [0.13, -0.015, 0.08 * side],
      [0.23, -0.024, 0.159 * side],
      [0.28, -0.018, 0.076 * side],
      fin,
    );
    mesh.quad(
      [0.56, 0, 0.022 * side],
      [0.62, 0.003, 0.058 * side],
      [0.79, 0.011, 0.146 * side],
      [0.74, -0.003, 0.025 * side],
      fin,
    );
    eyes.beam(
      [-0.405, 0.045, 0.081 * side],
      [-0.403, 0.062, 0.083 * side],
      0.024,
      0.024,
      0x292f2b,
      6,
    );
  }
  mesh.tri(
    [-0.04, 0.074, 0],
    [0.16, 0.142, 0],
    [0.28, 0.032, 0],
    tint(coat[0], 0.93),
  );
  const cloud = new Splats();
  mesh.splatInto(cloud, 0.07);
  const paintedCount = cloud.centers.length / 3;
  eyes.splatInto(cloud, 0.07);
  const fish = cloud.mesh({ bendTail: true, waterLevel });
  const pigment = fish.geometry.getAttribute("pigment");
  const original = pigment.array.slice();
  const cells = new Int16Array(paintedCount),
    shade = new Float32Array(paintedCount);
  const occupied = new Set();
  for (let i = 0; i < paintedCount; i++) {
    const x = cloud.centers[i * 3],
      y = cloud.centers[i * 3 + 1],
      z = cloud.centers[i * 3 + 2];
    cells[i] = coatCell(x, z);
    occupied.add(cells[i]);
    const t = clamp(x / len + 0.45);
    shade[i] = 0.83 + 0.18 * clamp(y / (radius(t) * 0.62), -1, 1);
  }
  function paint(marks) {
    pigment.array.set(original);
    for (let i = 0; i < paintedCount; i++) {
      const ink = marks[cells[i]];
      if (ink === undefined) continue;
      const color = tint(ink, shade[i]);
      pigment.array[i * 3] = color >> 16;
      pigment.array[i * 3 + 1] = (color >> 8) & 255;
      pigment.array[i * 3 + 2] = color & 255;
    }
    pigment.needsUpdate = true;
  }
  function bend(phase) {
    fish.material.uniforms.tailPhase.value = phase;
  }
  return { fish, bend, paint, occupied };
}
