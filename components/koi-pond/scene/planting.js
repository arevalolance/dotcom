import { TAU, clamp, fromRamp, tint, randomFrom, Shapes, Splats } from "./art.js";
import { rock, WATER } from "./terrain.js";
import { lightPine } from "./parols.js";

const maple = [
  0x582a30, 0x782d2c, 0x9e332b, 0xbd412b, 0xd9562e, 0xec6c32, 0xf8893e,
  0xffa953,
];
const pine = [
  0x203e37, 0x2a4c3d, 0x365b43, 0x446b48, 0x547e4c, 0x6b8e53, 0x859f62,
];
const bush = [0x425337, 0x53653a, 0x67783f, 0x7c8c47, 0x92a151, 0xb2b65e];

function crown(splats, rng, x, y, z, w, h, d, ramp, clusters, density) {
  for (let j = 0; j < clusters; j++) {
    const a = rng() * TAU,
      r = Math.sqrt(rng()),
      nx = r * Math.cos(a),
      nz = r * Math.sin(a);
    const ny = Math.sqrt(1 - r * r),
      bx = x + nx * w,
      bz = z + nz * d,
      by = y + (ny * 0.68 + rng() * 0.24) * h;
    const size = 0.17 + rng() * 0.26,
      rx = w * size,
      ry = h * (0.3 + rng() * 0.32),
      rz = d * size;
    const shade = 0.22 + ny * 0.26 - nx * 0.1 + nz * 0.06 + rng() * 0.13;
    for (let i = 0; i < density; i++) {
      const u = rng() * TAU,
        v = 2 * rng() - 1,
        g = Math.sqrt(1 - v * v),
        lx = Math.cos(u) * g,
        lz = Math.sin(u) * g;
      const scale = (0.29 + rng() * 0.36) * Math.min(rx, rz);
      const col = fromRamp(
        ramp,
        clamp(shade + 0.26 * v - 0.1 * lx + 0.055 * lz + rng() * 0.13),
      );
      splats.add(
        bx + lx * rx,
        by + v * ry,
        bz + lz * rz,
        scale,
        scale * (0.37 + rng() * 0.29),
        scale * (0.72 + rng() * 0.24),
        col,
      );
    }
  }
}
function tree(shapes, splats, rng, form, x, z, s, pineTree = false, lightTies = null) {
  const y = form.height(x, z) - 0.04,
    p = (a, b, c) => [x + a * s, y + b * s, z + c * s],
    bark = pineTree ? 0x534638 : 0x5a4033,
    outerBark = pineTree ? 0x797155 : 0x85503b,
    leaves = pineTree ? pine : maple;
  const seg = (a, b, r1, r2, col = bark) =>
    shapes.beam(p(...a), p(...b), r1 * s, r2 * s, col, 8);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU + rng() * 0.3;
    seg(
      [0, 0.22, 0],
      [0.55 * Math.cos(a), 0.05, 0.54 * Math.sin(a)],
      0.16,
      0.025,
    );
  }
  const spine = pineTree
    ? [
        [0, 0, 0],
        [-0.22, 0.88, 0.03],
        [0.19, 1.56, -0.05],
        [0.36, 2.22, -0.16],
        [0.15, 2.84, -0.29],
        [0.39, 3.22, -0.33],
      ]
    : [
        [0, 0, 0],
        [0.11, 0.88, 0.05],
        [-0.21, 1.52, 0.02],
        [-0.03, 2.17, -0.04],
        [0.15, 2.87, -0.16],
        [0.05, 3.26, -0.14],
      ];
  for (let i = 0; i < spine.length - 1; i++)
    seg(spine[i], spine[i + 1], 0.22 - i * 0.033, 0.19 - i * 0.033);
  const branches = pineTree
    ? [
        [1, -1.16, 1.15, 0.6, 1.05],
        [2, 1.03, 1.67, 0.32, 1.0],
        [2, -0.74, 2.04, -0.82, 0.87],
        [3, -0.78, 2.45, 0.17, 0.88],
        [3, 0.96, 2.55, -0.55, 0.83],
        [4, 0.21, 3.25, -0.29, 0.92],
      ]
    : [
        [1, -1.42, 2.13, 0.47, 1.05],
        [1, 1.29, 2.02, 0.7, 1.02],
        [2, -1.18, 2.69, -0.66, 1.16],
        [2, 0.38, 2.55, 1.0, 1.03],
        [3, 1.29, 2.93, -0.32, 1.03],
        [3, -0.25, 3.04, -1.1, 1.18],
        [4, -0.42, 3.61, 0.02, 1.16],
        [4, 0.72, 3.42, 0.31, 1.0],
      ];
  const innerLeaves = randomFrom(Math.round((x + 10) * 127 + z * 211));
  let perch, perchScore = -Infinity;
  for (const [node, dx, dy, dz, spread] of branches) {
    const tips = lightTies && [];
    if (tips) lightTies.push(tips);
    const end = [
        dx + (rng() - 0.5) * 0.26,
        dy + (rng() - 0.5) * 0.21,
        dz + (rng() - 0.5) * 0.25,
      ],
      origin = spine[node];
    const elbow = [
      origin[0] * 0.43 + end[0] * 0.57,
      origin[1] + (end[1] - origin[1]) * 0.28,
      origin[2] * 0.43 + end[2] * 0.57,
    ];
    const upper = node >= 3;
    const heading = Math.atan2(end[2] - origin[2], end[0] - origin[0]);
    const fork = [end[0], end[1] + spread * (pineTree ? 0.46 : 0.55), end[2]];
    seg(origin, elbow, 0.12, 0.08);
    const sideJoint = elbow.map((v, i) => v + (fork[i] - v) * 0.68);
    if (upper) {
      seg(elbow, sideJoint, 0.08, 0.067);
      seg(sideJoint, fork, 0.067, 0.052);
      // The open crotch carries the bird; each arm beyond it carries foliage.
      const score = fork[1] + 0.26 * fork[2];
      if (score > perchScore) {
        perchScore = score;
        perch = p(fork[0], fork[1] + 0.048, fork[2]);
      }
      // A lower pad of foliage shows through the gap between the upper sprays.
      const under = p(
        fork[0] - Math.cos(heading + 0.5) * 0.28,
        fork[1] - (pineTree ? 0.28 : 0.4),
        fork[2] - Math.sin(heading + 0.5) * 0.28,
      );
      crown(splats, innerLeaves, ...under, spread * s * 0.48, s * 0.13, spread * s * 0.36,
        leaves, 11, 13);
    } else {
      seg(elbow, end, 0.08, 0.03);
    }
    for (let j = 0; j < 3; j++) {
      const turn = rng() * 0.5;
      const a = upper ? heading + (j - 1) * 1.24 + turn - 0.25 : (j / 3) * TAU + turn;
      const reach = spread * (upper ? [0.64, 0.88, 0.76][j] : 0.55);
      const depth = upper ? reach * 0.89 : spread * 0.45;
      const tip = [
        end[0] + Math.cos(a) * reach,
        end[1] + 0.12 + rng() * 0.18,
        end[2] + Math.sin(a) * depth,
      ];
      if (upper) {
        // A maple shoot lifts as it divides. A pine bough runs almost level
        // before its needles turn upward. The unequal arms leave windows of bark.
        const joint = j === 0 ? sideJoint : fork;
        const bend = [
          (joint[0] + tip[0]) * 0.5 + Math.sin(a) * 0.1,
          joint[1] + (pineTree ? -0.035 : 0.04),
          (joint[2] + tip[2]) * 0.5 - Math.cos(a) * 0.1,
        ];
        seg(joint, bend, j === 1 ? 0.056 : 0.04, 0.03, outerBark);
        seg(bend, tip, 0.03, 0.012, outerBark);
      } else {
        seg(elbow, tip, 0.055, 0.014);
      }
      const worldTip = p(...tip);
      const firstNeedle = splats.centers.length;
      const tuft = spread * s * (upper ? (j === 1 ? 0.92 : 0.8) : 1);
      crown(
        splats,
        rng,
        ...worldTip,
        tuft * (pineTree ? 0.78 : 0.75),
        (pineTree ? 0.18 : 0.37) * s,
        tuft * (pineTree ? 0.56 : 0.63),
        leaves,
        pineTree ? 22 : 28,
        27,
      );
      if (tips) {
        // Clip to the outer needles of this shoot, where the cord can hang clear of the pad.
        const [tx, ty, tz] = worldTip;
        const bearing = Math.atan2(tz - z + 0.35 * s, tx - x);
        const clipX = tx + Math.cos(bearing) * tuft * 0.65;
        const clipZ = tz + Math.sin(bearing) * tuft * 0.53;
        let outer = firstNeedle, best = Infinity;
        for (let k = firstNeedle; k < splats.centers.length; k += 3) {
          const distance = (splats.centers[k] - clipX) ** 2 +
            (splats.centers[k + 1] - ty) ** 2 + (splats.centers[k + 2] - clipZ) ** 2;
          if (distance < best) {
            outer = k;
            best = distance;
          }
        }
        tips.push(splats.centers.slice(outer, outer + 3));
      }
    }
  }
  return perch;
}
function shrub(splats, rng, form, x, z, s, palette = bush) {
  const y = form.height(x, z);
  crown(
    splats,
    rng,
    x,
    y + 0.11 * s,
    z,
    s * 0.64,
    s * 0.43,
    s * 0.61,
    palette,
    24,
    20,
  );
}
function lily(shapes, splats, rng, x, z, flower) {
  const r = 0.09 + rng() * 0.11,
    a0 = rng() * TAU,
    y = WATER + 0.035;
  for (let i = 0; i < 10; i++) {
    const a = a0 + i * 0.582,
      b = a + 0.582;
    shapes.tri(
      [x, y + 0.012, z],
      [x + Math.cos(a) * r, y, z + Math.sin(a) * r],
      [x + Math.cos(b) * r, y, z + Math.sin(b) * r],
      i % 4 === 0 ? 0x93a95c : 0x819c55,
    );
  }
  if (!flower) return;
  for (let k = 0; k < 9; k++) {
    const a = (k / 9) * TAU,
      rx = x + Math.cos(a) * 0.045,
      rz = z + Math.sin(a) * 0.045;
    splats.add(
      rx,
      y + 0.064,
      rz,
      0.037,
      0.034,
      0.039,
      k % 3 ? 0xe3bcae : 0xfbe1cb,
    );
  }
  splats.add(x, y + 0.09, z, 0.032, 0.02, 0.03, 0xffc45c);
}
export function plantGarden(form, shapes, splats, rng, christmas = false) {
  const plants = new Splats(),
    wind = [],
    perches = [];
  // Store bend and its slope at each splat's height. Roots have zero travel;
  // the slope also tilts the long, thin splats that make up a grass blade.
  function setBendWeights(ground, flexibility, response) {
    for (let i = wind.length; i < plants.centers.length; i += 3) {
      const height = Math.max(0, plants.centers[i + 1] - ground);
      wind.push(
        flexibility * height * height,
        2 * flexibility * height,
        response,
      );
    }
  }
  for (const [x, z, size, evergreen, lights] of [
    [-5.22, -2.72, 1, false],
    [4.55, -2.96, 1.02, true, christmas],
    [0.05, -3.88, 0.61, true],
  ]) {
    const boughTips = lights ? [] : null;
    perches.push(tree(shapes, plants, rng, form, x, z, size, evergreen, boughTips));
    if (boughTips) {
      const [west, east, back, upperWest, upperEast, crown] = boughTips;
      // Drape across the low front boughs, climb behind the pine and return over the upper tier.
      lightPine(plants, [
        west[1], west[0], east[1], east[0], east[2], back[0], upperEast[0],
        upperEast[2], crown[0], upperWest[0], upperWest[2], back[2],
      ], x, z);
    }
    setBendWeights(
      form.height(x, z),
      (evergreen ? 0.019 : 0.027) / size,
      evergreen ? 0.72 : 0.9,
    );
  }
  const shrubs = [
    [-6.56, -2.08, 1.15],
    [-5.36, -3.4, 1.1],
    [-3.48, -3.75, 1.02],
    [1.98, -3.7, 0.95],
    [5.66, -1.9, 1.15],
    [6.15, 0.14, 0.8],
    [-6.93, 0.42, 0.65],
    [-0.45, 3.65, 0.72],
    [4.11, 2.96, 0.83],
    [-3.95, 3.32, 0.67],
  ];
  for (let i = 0; i < shrubs.length; i++) {
    const [x, z, s] = shrubs[i];
    shrub(
      plants,
      rng,
      form,
      x,
      z,
      s,
      i === 2 || i === 8
        ? [0x666334, 0x8d8136, 0xb39b40, 0xc5ab45, 0xd9bc5e]
        : bush,
    );
    setBendWeights(form.height(x, z), 0.53 / s, 1.45);
  }

  // Boulders emerge in groups, leaving breaks of exposed moss at the waterline.
  const stones = [0x878776, 0x747c70, 0x777c71, 0x969485, 0x828575, 0x67736b];
  for (let i = 0; i < 125; i++) {
    const t = (i / 125) * TAU + rng() * 0.025,
      bank = form.shore(t);
    const sx = Math.cos(t),
      sz = Math.sin(t),
      r = bank - 0.13 + rng() * 0.26;
    const x = form.cx + sx * r,
      z = form.cz + sz * r;
    const band = 0.5 + 0.5 * Math.sin(t * 7 + 0.5);
    if (rng() < 0.18 && band < 0.62) continue;
    const size = 0.12 + rng() * 0.22 + band * 0.1;
    rock(
      shapes,
      splats,
      rng,
      x,
      WATER - 0.065,
      z,
      size,
      size * (0.7 + rng() * 0.51),
      size * (0.65 + rng() * 0.44),
      stones[Math.floor(rng() * stones.length)],
      rng() < 0.31,
    );
  }
  for (const [x, z, s] of [
    [-6.0, -2.16, 0.69],
    [3.96, -3.1, 0.8],
    [5.67, -2.5, 0.61],
    [5.46, 1.96, 0.62],
    [-6.91, 0.27, 0.39],
    [1.32, 3.69, 0.46],
    [-0.91, -3.65, 0.61],
  ]) {
    rock(
      shapes,
      splats,
      rng,
      x,
      form.height(x, z) - 0.12,
      z,
      s,
      s * 0.98,
      s * 0.74,
      0x818574,
      true,
    );
  }
  function grassBlade(px, pz, h, lean, angle, width, color) {
    // Leave room at the bridge landing for the bucket and the keeper’s turn.
    if (Math.hypot((px + 5.65) / 1.6, (pz - 1.8) / 1.45) < 1) return;
    const ground = form.height(px, pz) - 0.02;
    const dx = Math.cos(angle),
      dz = Math.sin(angle);
    const blade = new Shapes();
    blade.tri(
      [px - dz * width, ground, pz + dx * width],
      [px + dz * width, ground, pz - dx * width],
      [px + lean * dx, ground + h, pz + lean * dz],
      color,
    );
    blade.splatInto(plants, 0.095);
    setBendWeights(ground, 0.54 / h, 2.8);
  }
  for (let i = 0; i < 115; i++) {
    const t = rng() * TAU,
      r = form.shore(t) + 0.26 + rng() * 0.43,
      x = form.cx + Math.cos(t) * r,
      z = form.cz + Math.sin(t) * r;
    const tall = i % 7 === 0;
    for (let j = 0; j < (tall ? 13 : 7); j++) {
      const a = rng() * TAU,
        lean = 0.04 + rng() * 0.15,
        px = x + (rng() - 0.5) * 0.21,
        pz = z + (rng() - 0.5) * 0.21,
        h = (0.09 + rng() * 0.18) * (tall ? 1.8 : 1);
      grassBlade(
        px, pz, h + 0.02, lean, a, 0.015 + rng() * 0.018,
        tint(tall ? 0x87994e : 0x97a44f, 0.76 + rng() * 0.42),
      );
    }
  }
  // A few taller tufts let the passing wind read against the low bank moss.
  // Their own seed keeps the original garden and its koi templates reproducible.
  const meadow = randomFrom(Math.round(form.phase * 1000));
  for (const [x, z] of [
    [-6.92, 0.65], [-3.85, 3.03], [-2.5, 3.7], [0.75, 3.85],
    [2.85, 3.42], [5.2, 2.55], [6.18, 0.8],
  ]) {
    for (let i = 0; i < 8; i++) {
      const tx = x + (meadow() - 0.5) * 1.12,
        tz = z + (meadow() - 0.5) * 0.45;
      if (form.dist(tx, tz) < 0.35) continue;
      const bearing = 0.5 + (meadow() - 0.5) * 2.4;
      const height = 0.22 + meadow() * 0.22;
      for (let j = 0; j < 6; j++) {
        const spread = j / 5 - 0.5, h = height * (0.8 + meadow() * 0.35);
        grassBlade(
          tx + spread * 0.09, tz + (meadow() - 0.5) * 0.06,
          h, h * (0.34 + meadow() * 0.37), bearing + spread * 3.9, 0.026,
          tint(j % 3 === 0 ? 0xaab062 : 0x798c48, 0.89 + meadow() * 0.19),
        );
      }
    }
  }
  for (const [x, z] of [
    [2.15, -1.5],
    [4.03, 0.63],
    [-0.51, 2.38],
    [-3.6, 0.02],
  ]) {
    for (let i = 0; i < 12; i++) {
      const px = x + (rng() - 0.5) * 1.19,
        pz = z + (rng() - 0.5) * 0.75;
      if (form.dist(px, pz) < -0.3) {
        lily(shapes, splats, rng, px, pz, i === 0 || i === 4);
      }
    }
  }
  // Individual fallen leaves accumulate below the maple and along the shore.
  for (let i = 0; i < 290; i++) {
    const a = rng() * TAU,
      r = Math.sqrt(rng()) * 3.02,
      x = -5.08 + Math.cos(a) * r,
      z = -2.5 + Math.sin(a) * r;
    const t = Math.atan2(z - form.cz, x - form.cx);
    if (Math.hypot(x - form.cx, z - form.cz) > form.edge(t) - 0.1) continue;
    const land = form.dist(x, z) > 0;
    if (!land && rng() > 0.36) continue;
    splats.add(
      x,
      land ? form.height(x, z) + 0.041 : WATER + 0.043,
      z,
      0.032 + rng() * 0.038,
      0.012,
      0.027,
      tint(rng() > 0.45 ? 0xe68440 : 0xc4522d, 0.9 + rng() * 0.21),
    );
  }
  return { foliage: plants.mesh({ wind }), perches };
}

export function bridgeAndPath(form, shapes, splats, rng) {
  const bridge = new Shapes(),
    railPosts = [],
    x = 0,
    w = 0.97;
  const intoWorld = (cross, along) => [
    -2.67 + 0.6 * cross + 0.8 * along,
    -1.52 + 0.8 * cross - 0.6 * along,
  ];
  let left = 0,
    right = 0;
  while (form.dist(...intoWorld(0, left)) < 0.28) left -= 0.04;
  while (form.dist(...intoWorld(0, right)) < 0.28) right += 0.04;
  const deck = (t) => mixHeight(t) + 0.72 * Math.sin(Math.PI * t);
  const y0 = form.height(...intoWorld(0, left)) + 0.06,
    y1 = form.height(...intoWorld(0, right)) + 0.06;
  function mixHeight(t) {
    return y0 + (y1 - y0) * t;
  }
  const zAt = (t) => left + (right - left) * t;
  // The outline of the bridge and the gaps between each board stay readable at low resolution.
  for (const side of [-1, 1]) {
    const px = x + side * w * 0.44;
    for (let i = 0; i < 22; i++) {
      const a = i / 22,
        b = (i + 1) / 22;
      bridge.beam(
        [px, deck(a) - 0.11, zAt(a)],
        [px, deck(b) - 0.11, zAt(b)],
        0.11,
        0.11,
        0x913f2e,
        6,
      );
    }
  }
  for (let i = 0; i < 32; i++) {
    const t = (i + 0.5) / 32;
    bridge.box(
      x,
      deck(t) - 0.074,
      zAt(t),
      w,
      0.087,
      ((right - left) / 32) * 0.96,
      tint(0xae6945, 0.9 + rng() * 0.16),
    );
  }
  for (const side of [-1, 1]) {
    const px = x + side * w * 0.47;
    for (let i = 0; i <= 6; i++) {
      const t = i / 6,
        z = zAt(t),
        y = deck(t);
      bridge.box(px, y - 0.11, z, 0.115, 0.65, 0.12, 0xcc482f);
      bridge.box(px, y + 0.52, z, 0.155, 0.06, 0.157, 0x3d4135);
      if (side === 1) {
        const [postX, postZ] = intoWorld(px, z);
        railPosts.push([postX, y + 0.58, postZ]);
      }
      if (i === 0 || i === 6)
        bridge.beam(
          [px, y + 0.58, z],
          [px, y + 0.67, z],
          0.077,
          0.025,
          0xc8a465,
          6,
        );
      if (i === 6) continue;
      const b = (i + 1) / 6;
      for (const [h, r, c] of [
        [0.48, 0.065, 0xf06a3c],
        [0.22, 0.037, 0xbc472d],
      ]) {
        bridge.beam([px, y + h, z], [px, deck(b) + h, zAt(b)], r, r, c, 6);
      }
    }
  }
  for (let i = 0; i < bridge.pos.length; i += 3) {
    const [px, pz] = intoWorld(bridge.pos[i], bridge.pos[i + 2]);
    shapes.pos.push(px, bridge.pos[i + 1], pz);
    shapes.colors.push(bridge.colors[i / 3]);
  }
  // A walking path continues from both landings.
  for (const [dir, end] of [
    [1, right],
    [-1, left],
  ]) {
    for (let i = 0; i < 6; i++) {
      const [px, pz] = intoWorld(
        0.07 * i * i * (dir === 1 ? -1 : 1),
        end + dir * (0.25 + Math.sin(i * 0.46) * 0.82),
      );
      const angle = Math.atan2(pz - form.cz, px - form.cx);
      if (
        form.dist(px, pz) < 0.17 ||
        Math.hypot(px - form.cx, pz - form.cz) > form.edge(angle) - 0.27
      )
        continue;
      rock(
        shapes,
        splats,
        rng,
        px,
        form.height(px, pz) - 0.025,
        pz,
        0.29 + rng() * 0.07,
        0.09,
        0.19 + rng() * 0.07,
        0xbcb09a,
      );
    }
  }
  // The tōrō has a carved pedestal, a hollow fire chamber and a flared stone roof.
  const lx = 5.76,
    lz = 1.52,
    ly = form.height(lx, lz);
  const post = (lo, hi, r0, r1, c, n = 8) =>
    shapes.beam(
      [lx, ly + lo, lz],
      [lx, ly + hi, lz],
      r0,
      r1,
      c,
      n,
      Math.PI / 8,
    );
  post(0, 0.11, 0.48, 0.47, 0x838879);
  post(0.11, 0.25, 0.4, 0.25, 0x969987);
  post(0.25, 0.88, 0.19, 0.15, 0x8c9181);
  post(0.88, 1.03, 0.23, 0.38, 0x9b9d8b);
  post(1.03, 1.12, 0.4, 0.34, 0xa6a690);
  shapes.box(lx, ly + 1.12, lz, 0.28, 0.3, 0.28, 0xdfab69);
  for (const a of [-1, 1])
    for (const b of [-1, 1])
      shapes.box(
        lx + a * 0.208,
        ly + 1.1,
        lz + b * 0.208,
        0.085,
        0.34,
        0.085,
        0x858b7c,
      );
  post(1.42, 1.49, 0.32, 0.47, 0x737e70);
  post(1.49, 1.56, 0.57, 0.59, 0x8b9381);
  post(1.56, 1.7, 0.59, 0.3, 0xa8aa96);
  post(1.7, 1.8, 0.3, 0.16, 0xa1a28a);
  post(1.8, 1.88, 0.14, 0.11, 0x858b7b);
  post(1.88, 1.98, 0.083, 0.13, 0x9b9f87);
  post(1.98, 2.11, 0.13, 0.012, 0xb1af95);
  // Low bamboo fence follows the rear edge.
  const start = -4.2,
    end = 3.92,
    fz = -3.99;
  for (let i = 0; i < 9; i++) {
    const fx = start + ((end - start) * i) / 8,
      fy = form.height(fx, fz);
    shapes.beam(
      [fx, fy - 0.05, fz],
      [fx, fy + 0.61, fz],
      0.052,
      0.048,
      0xb19962,
      7,
    );
    if (i === 8) continue;
    const nx = start + ((end - start) * (i + 1)) / 8,
      ny = form.height(nx, fz);
    for (const h of [0.21, 0.43]) {
      shapes.beam(
        [fx, fy + h, fz + 0.018],
        [nx, ny + h, fz + 0.018],
        0.027,
        0.028,
        0xb7a16c,
        6,
      );
      shapes.beam(
        [fx, fy + h - 0.027, fz],
        [fx, fy + h + 0.025, fz],
        0.059,
        0.06,
        0x514a37,
        7,
      );
    }
  }
  // The keeper walks on the same arched boards that the garden draws.
  function bridgePosition(t) {
    const [x, z] = intoWorld(0, zAt(t));
    return [x, deck(t) + 0.02, z];
  }
  return { bridgePosition, railPosts };
}

export function driftingLeaves(form, rng) {
  const cloud = new Splats(),
    leaves = [];
  const lobes = [
    [0, 0],
    [-0.036, 0.018],
    [0.033, 0.016],
    [0.007, -0.034],
  ];
  for (let i = 0; i < 12; i++) {
    const a = rng() * TAU,
      x = -5.22 + 1.41 * Math.cos(a),
      z = -2.72 + 1.14 * Math.sin(a);
    leaves.push({
      x,
      z,
      y: form.height(x, z) + 2.18 + rng() * 1.02,
      phase: rng(),
      period: 7 + rng() * 7,
    });
    const ink = fromRamp(maple, 0.62 + rng() * 0.36);
    for (const [dx, dz] of lobes)
      cloud.add(x + dx, 0, z + dz, 0.026, 0.014, 0.025, ink);
  }
  const mesh = cloud.mesh(),
    centers = mesh.geometry.getAttribute("center");
  function update(t) {
    let index = 0;
    for (const leaf of leaves) {
      const age = (leaf.phase + t / leaf.period) % 1,
        flutter = age * 13 + leaf.phase * TAU;
      const x = leaf.x + age * 1.26 + 0.24 * Math.sin(flutter),
        z = leaf.z + age * 0.53 + 0.18 * Math.cos(flutter);
      const y = leaf.y * (1 - age) + (form.height(x, z) + 0.06) * age;
      const cs = Math.cos(flutter),
        sn = Math.sin(flutter);
      for (const [dx, dz] of lobes)
        centers.setXYZ(
          index++,
          x + cs * dx - sn * dz,
          y + 0.014 * sn,
          z + sn * dx + cs * dz,
        );
    }
    centers.needsUpdate = true;
  }
  return { mesh, update };
}
