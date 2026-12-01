import { Shapes, Splats, TAU, mix, tint } from "./art.js";

const manilaMonth = new Intl.DateTimeFormat("en", { timeZone: "Asia/Manila", month: "numeric" });

export function isParolSeason(date = new Date()) {
  return Number(manilaMonth.format(date)) >= 9;
}

function bulb(splats, [x, y, z]) {
  splats.add(x, y, z, 0.064, 0.058, 0.065, 0xd28b47);
  splats.add(x, y + 0.038, z, 0.037, 0.029, 0.037, 0xffdf95);
}

function parol(radius, paper) {
  const shapes = new Shapes(), splats = new Splats();
  // The knot is the origin. X runs along the railing and Y is vertical.
  const point = (x, down, depth = 0) => [
    x * radius, -0.12 - (1 + down) * radius, depth * radius,
  ];
  const rib = 0xd8a55c;
  const edge = Array.from({ length: 10 }, (_, i) => {
    const angle = (TAU * i) / 10 - Math.PI / 2;
    const r = i % 2 ? 0.50 : 1;
    return point(Math.cos(angle) * r, Math.sin(angle) * r);
  });
  const front = point(0, 0, 0.36), back = point(0, 0, -0.36);
  shapes.beam([0, 0, 0], edge[0], 0.016, 0.014, 0x825a37, 4);
  for (let i = 0; i < 10; i++) {
    const next = edge[(i + 1) % 10];
    shapes.tri(front, edge[i], next, paper[i % 2]);
    shapes.tri(back, next, edge[i], tint(paper[i % 2], 0.78));
    shapes.beam(edge[i], next, 0.013, 0.013, rib, 4);
    if (i % 2 === 0) shapes.beam(edge[i], front, 0.012, 0.019, 0xf7d98d, 4);
  }
  splats.add(...front, radius * 0.13, radius * 0.13, 0.035, 0xffe8a0);
  for (const side of [-1, 1]) {
    const tip = edge[side < 0 ? 6 : 4];
    const fold = point(side * 0.38, 1.14, 0.12);
    const outside = point(side * 0.76, 1.22, 0.18);
    shapes.tri(tip, fold, outside, paper[0]);
    shapes.tri(fold, outside, point(side * 0.55, 1.66, 0.30), paper[1]);
  }
  shapes.splatInto(splats, 0.13);
  return splats.mesh();
}

export function hangParols(splats, posts) {
  const shapes = new Shapes();
  const dx = posts.at(-1)[0] - posts[0][0], dz = posts.at(-1)[2] - posts[0][2];
  const length = Math.hypot(dx, dz);
  const out = [-dz / length, dx / length];
  for (let i = 1; i < posts.length; i++) {
    const a = posts[i - 1], b = posts[i];
    let previous = a;
    for (let j = 1; j <= 4; j++) {
      const t = j / 4, sag = 4 * t * (1 - t);
      const p = [
        mix(a[0], b[0], t) + out[0] * sag * 0.15,
        mix(a[1], b[1], t) - sag * 0.09,
        mix(a[2], b[2], t) + out[1] * sag * 0.15,
      ];
      shapes.beam(previous, p, 0.014, 0.014, 0x735839, 4);
      if (j === 2) bulb(splats, p);
      previous = p;
    }
  }
  const lanterns = [
    parol(0.34, [0xbc3938, 0xf38b55]),
    parol(0.43, [0xd98a30, 0xffcc62]),
    parol(0.34, [0x267d6f, 0x8fca87]),
  ];
  const heading = Math.atan2(-dz, dx);
  const lean = -Math.PI / 9;
  lanterns.forEach((lantern, i) => {
    const post = posts[2 * i + 1];
    const hook = [post[0] + out[0] * 0.34, post[1] + 0.16, post[2] + out[1] * 0.34];
    shapes.beam(post, hook, 0.035, 0.022, 0xaa7948, 5);
    lantern.position.fromArray(hook);
    lantern.rotation.set(lean, heading, 0, "YXZ");
  });
  shapes.splatInto(splats, 0.15);
  return {
    lanterns,
    update(time) {
      lanterns.forEach((lantern, i) => {
        const gust = Math.sin(time * 0.91 - i * 0.72);
        const settleIn = Math.min(time, 1);
        lantern.rotation.x = lean - settleIn * 0.045 * gust;
        lantern.rotation.z = settleIn * (0.064 * gust + 0.018 * Math.sin(time * 1.47 - i));
      });
    },
  };
}

export function lightPine(splats, ties, trunkX, trunkZ) {
  const wire = new Shapes();
  for (let i = 1; i < ties.length; i++) {
    const a = ties[i - 1], b = ties[i];
    const span = Math.hypot(b[0] - a[0], b[2] - a[2]);
    const rise = b[1] - a[1];
    const drop = Math.min(span * 0.25, 0.46) + Math.abs(rise) * 0.18;
    // The tips hold the ends; the belly hangs down and drapes around the outside needles.
    const outward = Math.atan2((a[2] + b[2]) / 2 - trunkZ, (a[0] + b[0]) / 2 - trunkX);
    const bowX = Math.cos(outward) * span * 0.19, bowZ = Math.sin(outward) * span * 0.19;
    const sockets = Math.max(1, Math.round(Math.hypot(span, rise) / 0.67));
    const segments = sockets * 6;
    let previous = a;
    for (let j = 1; j <= segments; j++) {
      const t = j / segments, slack = 4 * t * (1 - t);
      const x = mix(a[0], b[0], t) + bowX * slack;
      const y = mix(a[1], b[1], t) - drop * slack;
      const z = mix(a[2], b[2], t) + bowZ * slack;
      const point = [x, y, z];
      wire.beam(previous, point, 0.014, 0.014, 0x52553e, 4);
      if (j % 6 === 3) {
        splats.add(x, y - 0.024, z, 0.024, 0.04, 0.024, 0x4d503d);
        bulb(splats, [x + 0.032 * Math.cos(outward), y - 0.07, z + 0.032 * Math.sin(outward)]);
      }
      previous = point;
    }
  }
  wire.splatInto(splats, 0.16);
}
