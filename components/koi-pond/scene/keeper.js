import * as THREE from "three";
import { Shapes, Splats, TAU, mix, tint } from "./art.js";

function shapeMesh(draw, spacing = 0.055) {
  const shapes = new Shapes(),
    cloud = new Splats();
  draw(shapes);
  shapes.splatInto(cloud, spacing);
  return cloud.mesh();
}
function ringPoint(r, y, i, n, depth = 1) {
  const angle = (TAU * i) / n;
  return [Math.cos(angle) * r, y, Math.sin(angle) * r * depth];
}
// A small patch of light in the garden's pixel grid, fitted to the wooden rim.
function bucketAura(rim, depth) {
  const material = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { time: { value: 0 } },
    vertexShader: `
      varying vec2 p;
      void main() {
        p = position.xy;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
      }`,
    fragmentShader: `
      uniform float time;
      varying vec2 p;
      void main() {
        float edge = length(p) - 1.;
        if (edge <= 0.) discard;
        // Let the outer haze lean to one side as the wisps drift past.
        vec2 haze = p - vec2(-.07, .13) * smoothstep(0., .55, edge);
        float angle = atan(haze.y, haze.x);
        float drift = .65 * sin(3. * angle + .8 * time);
        float wisp = .5 + .5 * sin(7. * angle + drift - 1.5 * time + 4. * edge);
        float veil = .5 + .5 * sin(4. * angle - drift + 1.1 * time);
        float width = .10 + .28 * wisp * wisp + .12 * veil;
        float distanceFromRim = max(length(haze) - 1., 0.);
        float blur = exp(-pow(distanceFromRim / width, 2.));
        float alpha = blur * (.24 + .37 * wisp + .13 * veil)
                    * (1. - smoothstep(.58, .8, edge));
        vec3 amber = vec3(1., .69, .32);
        vec3 cream = vec3(1., .94, .72);
        gl_FragColor = vec4(mix(amber, cream, blur * (.55 + .4 * veil)), alpha);
      }`,
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 3.6), material);
  mesh.name = "Bucket aura";
  mesh.rotation.x = -Math.PI / 2;
  mesh.scale.set(rim, rim * depth, 1);
  return mesh;
}

function makeBucket() {
  const n = 20,
    depth = 1.22,
    rim = 0.6,
    base = 0.49,
    top = 0.55;
  const staves = [0xb47944, 0xca9153, 0x9a643d, 0xc38b4e, 0xd39c5e];
  const wood = shapeMesh((s) => {
    const ring = (radius, y, i) => ringPoint(radius, y, i, n, depth);
    for (let i = 0; i < n; i++) {
      const col = staves[i % staves.length],
        j = i + 1;
      const lower = ring(base, 0, i),
        upper = ring(rim, top, i);
      s.quad(lower, ring(base, 0, j), ring(rim, top, j), upper, col);
      s.quad(
        ring(rim - 0.065, top, i),
        ring(rim - 0.065, top, j),
        ring(base - 0.065, 0.06, j),
        ring(base - 0.065, 0.06, i),
        tint(col, 0.67),
      );
      s.quad(
        upper,
        ring(rim, top, j),
        ring(rim - 0.065, top, j),
        ring(rim - 0.065, top, i),
        tint(col, 1.26),
      );
      s.tri(
        [0, 0.055, 0],
        ring(base - 0.065, 0.055, i),
        ring(base - 0.065, 0.055, j),
        tint(col, 0.64),
      );
      s.tri([0, 0, 0], ring(base, 0, j), lower, tint(col, 0.75));
      s.beam(lower, upper, 0.008, 0.009, 0x805536, 4);
      // Paired hoops leave the honey-colored grain visible when the tub tips.
      for (const h of [0.12, 0.4]) {
        const r = base + ((rim - base) * h) / top + 0.008;
        s.quad(
          ring(r, h, i),
          ring(r, h, j),
          ring(r + 0.009, h + 0.044, j),
          ring(r + 0.009, h + 0.044, i),
          0x4f5148,
        );
        s.beam(
          ring(r + 0.009, h + 0.044, i),
          ring(r + 0.009, h + 0.044, j),
          0.009,
          0.009,
          0x85836b,
          4,
        );
      }
    }
  });
  const bail = shapeMesh((s) => {
    let prev;
    for (let i = 0; i <= 16; i++) {
      const a = (i * Math.PI) / 16;
      const p = [0.594 * Math.cos(a), 0.53 * Math.sin(a), 0];
      if (prev) s.beam(prev, p, 0.028, 0.028, 0xe1bf81, 6);
      prev = p;
    }
  });
  const liquid = shapeMesh((s) => {
    for (let i = 0; i < n; i++) {
      s.tri(
        [0, 0, 0],
        ringPoint(0.505, 0, i, n, depth),
        ringPoint(0.505, 0, i + 1, n, depth),
        0x417d73,
      );
    }
    for (const [x, z, length] of [
      [-0.37, -0.12, 0.13],
      [0.27, 0.21, 0.15],
      [-0.15, 0.48, 0.18],
    ]) {
      s.beam(
        [x, 0.008, z],
        [x + length, 0.008, z - 0.013],
        0.011,
        0.006,
        0x98bf9f,
        4,
      );
    }
  });
  liquid.position.y = 0.4;
  const tub = new THREE.Group();
  tub.name = "Wooden bucket";
  bail.name = "Bamboo handle";
  bail.position.y = 0.39;
  const aura = bucketAura(rim, depth);
  aura.position.y = top - 0.02;
  tub.add(wood, liquid, bail, aura);
  return { tub, liquid, bail, aura };
}

// Fade the keeper on the garden’s pixel grid as he arrives and leaves.
function pixelFade(material) {
  const coverage = { value: 1 };
  material.onBeforeCompile = (shader) => {
    shader.uniforms.coverage = coverage;
    shader.fragmentShader =
      "uniform float coverage;\n" +
      shader.fragmentShader.replace(
        /void main\(\)\s*\{/,
        `void main() {
        vec2 lo = mod(floor(gl_FragCoord.xy), 2.);
        vec2 hi = mod(floor(gl_FragCoord.xy * .5), 2.);
        vec2 rank = vec2(dot(lo, vec2(2.,3.)) - 4.*lo.x*lo.y,
                         dot(hi, vec2(2.,3.)) - 4.*hi.x*hi.y);
        if (coverage < (dot(rank, vec2(4.,1.)) + .5) / 16.) discard;`,
      );
  };
  material.needsUpdate = true;
  return coverage;
}

const cloth = 0x355974,
  cuff = 0x526f80,
  collar = 0xe2d7af;
const skin = 0xd5a17d,
  cheek = 0xc58d70;
const hair = 0xbcc3b9,
  silver = 0xe0e0ce,
  hairShade = 0x818c87;

// Stack elliptical sections to make closed, faceted volumes. Each section
// gives the height, two radii, and the displacement toward the front (+Z).
function shell(s, rings, color, sides = 12) {
  const point = ([y, rx, rz, z = 0], i) => {
    const a = (TAU * (i + 0.5)) / sides;
    return [rx * Math.cos(a), y, z + rz * Math.sin(a)];
  };
  for (let i = 0; i < sides; i++) {
    for (let r = 1; r < rings.length; r++) {
      const lo = rings[r - 1],
        hi = rings[r];
      s.quad(
        point(lo, i),
        point(hi, i),
        point(hi, i + 1),
        point(lo, i + 1),
        color,
      );
    }
    const base = rings[0],
      cap = rings.at(-1);
    s.tri(
      [0, base[0], base[3] ?? 0],
      point(base, i),
      point(base, i + 1),
      color,
    );
    s.tri([0, cap[0], cap[3] ?? 0], point(cap, i + 1), point(cap, i), color);
  }
}
function oval(s, x, y, z, w, h, d, color) {
  const start = s.pos.length;
  shell(
    s,
    [
      [-h, w * 0.34, d * 0.34],
      [-h * 0.58, w * 0.85, d * 0.85],
      [0, w, d],
      [h * 0.58, w * 0.85, d * 0.85],
      [h, w * 0.34, d * 0.34],
    ],
    color,
    10,
  );
  for (let i = start; i < s.pos.length; i += 3) {
    s.pos[i] += x;
    s.pos[i + 1] += y;
    s.pos[i + 2] += z;
  }
}
function makeHead(s) {
  oval(s, 0, 0.09, 0.014, 0.22, 0.255, 0.204, skin);
  // Silver ponytail gathered at the nape and a receding hairline with an
  // exposed crown. The beard, brow and nose project from the facial plane.
  oval(s, 0, 0.13, -0.081, 0.237, 0.205, 0.182, hair);
  oval(s, 0, 0.167, -0.243, 0.11, 0.1, 0.08, hairShade);
  oval(s, 0, 0.188, -0.28, 0.126, 0.101, 0.11, silver);
  oval(s, 0, 0.257, 0.035, 0.166, 0.092, 0.15, 0xe1b28c);
  for (const side of [-1, 1]) {
    oval(s, side * 0.197, 0.078, 0.042, 0.058, 0.075, 0.047, cheek);
    oval(s, side * 0.19, 0.144, -0.014, 0.044, 0.118, 0.119, hair);
    oval(s, side * 0.1, 0.092, 0.187, 0.031, 0.022, 0.018, 0x443b34);
    s.beam(
      [side * 0.047, 0.137, 0.21],
      [side * 0.156, 0.127, 0.174],
      0.03,
      0.021,
      silver,
      6,
    );
    oval(s, side * 0.053, -0.035, 0.193, 0.077, 0.043, 0.049, silver);
  }
  oval(s, 0, 0.048, 0.209, 0.054, 0.065, 0.055, skin);
  shell(
    s,
    [
      [-0.208, 0.052, 0.04, 0.122],
      [-0.134, 0.135, 0.074, 0.136],
      [-0.07, 0.171, 0.081, 0.117],
      [-0.05, 0.148, 0.068, 0.116],
    ],
    hair,
  );
}
function makeJacket(s) {
  shell(
    s,
    [
      [-0.16, 0.317, 0.226],
      [0.16, 0.265, 0.202],
      [0.48, 0.342, 0.228, 0.008],
      [0.57, 0.319, 0.198],
      [0.63, 0.14, 0.139],
    ],
    cloth,
  );
  shell(
    s,
    [
      [0.078, 0.286, 0.217],
      [0.182, 0.279, 0.216],
    ],
    0xc79850,
  );
  shell(
    s,
    [
      [0.113, 0.286, 0.219],
      [0.137, 0.284, 0.218],
    ],
    0x89683f,
  );
  for (const side of [-1, 1]) {
    const a = [side * 0.109, 0.636, -0.061],
      b = [side * 0.183, 0.599, 0.093];
    const c = [side * 0.146, 0.53, 0.198],
      d = [side * -0.014, 0.37, 0.234];
    for (const [p, q] of [
      [a, b],
      [b, c],
      [c, d],
    ])
      s.beam(p, q, 0.034, 0.034, collar, 6);
    if (side < 0) s.beam(d, [0.134, 0.19, 0.182], 0.032, 0.028, collar, 6);
  }
}
function makeSandal(s) {
  oval(s, 0, -0.052, 0.041, 0.104, 0.027, 0.178, 0xb59054);
  oval(s, 0, -0.016, 0.034, 0.088, 0.043, 0.15, 0xe4debd);
  for (const side of [-1, 1])
    s.beam(
      [side * 0.081, 0.007, 0.018],
      [0, 0.017, 0.109],
      0.018,
      0.021,
      0x604c37,
      6,
    );
}
const down = new THREE.Vector3(0, -1, 0);
function joint(parent, name) {
  const bone = new THREE.Bone();
  bone.name = name;
  parent.add(bone);
  return bone;
}
// A rigid two-bone chain with a pole direction for the knee or elbow. Solve
// the joint angles without ever stretching a segment to reach its target.
function limb(root, prefix, a, b, upperMesh, lowerMesh, endMesh) {
  const upper = joint(root, prefix + " upper"),
    lower = joint(upper, prefix + " lower");
  const end = joint(lower, prefix + " tip");
  lower.position.y = -a;
  end.position.y = -b;
  upper.add(upperMesh);
  lower.add(lowerMesh);
  end.add(endMesh);
  const axis = new THREE.Vector3(),
    bend = new THREE.Vector3(),
    dir = new THREE.Vector3();
  const upperQ = new THREE.Quaternion(),
    lowerQ = new THREE.Quaternion();
  function place(start, target, pole, endQ) {
    axis.subVectors(target, start);
    const distance = THREE.MathUtils.clamp(
      axis.length(),
      Math.abs(a - b) + 0.0001,
      a + b - 0.0001,
    );
    axis.normalize();
    const along = (a * a - b * b + distance * distance) / (2 * distance);
    bend.copy(pole).addScaledVector(axis, -pole.dot(axis)).normalize();
    bend
      .multiplyScalar(Math.sqrt(Math.max(0, a * a - along * along)))
      .addScaledVector(axis, along);
    upper.position.copy(start);
    upperQ.setFromUnitVectors(down, dir.copy(bend).normalize());
    lowerQ.setFromUnitVectors(
      down,
      dir.copy(axis).multiplyScalar(distance).sub(bend).normalize(),
    );
    upper.quaternion.copy(upperQ);
    lower.quaternion.copy(upperQ).invert().multiply(lowerQ);
    end.quaternion.copy(lowerQ).invert().multiply(endQ);
  }
  return { place };
}

export function makeKeeper() {
  const root = new THREE.Group();
  const figure = new THREE.Group();
  figure.name = "Pond keeper";
  root.add(figure);
  const material = new THREE.MeshLambertMaterial({
    vertexColors: true,
    flatShading: true,
    side: THREE.DoubleSide,
  });
  const coverage = pixelFade(material);
  function solid(draw) {
    const s = new Shapes(),
      geometry = new THREE.BufferGeometry();
    draw(s);
    const rgb = [],
      color = new THREE.Color();
    for (const hex of s.colors) {
      color.setHex(hex);
      rgb.push(color.r, color.g, color.b);
    }
    geometry.setAttribute(
      "position",
      new THREE.Float32BufferAttribute(s.pos, 3),
    );
    geometry.setAttribute("color", new THREE.Float32BufferAttribute(rgb, 3));
    geometry.computeVertexNormals();
    return new THREE.Mesh(geometry, material);
  }
  const spine = joint(figure, "Spine"),
    head = joint(spine, "Neck");
  spine.add(solid(makeJacket));
  head.position.set(0, 0.716, 0.023);
  head.add(solid(makeHead));
  const { tub, liquid, bail, aura } = makeBucket();
  root.add(tub);
  const arms = [],
    legs = [];
  for (const side of [-1, 1]) {
    const label = side < 0 ? "Left" : "Right";
    legs.push(
      limb(
        figure,
        label + " leg",
        0.445,
        0.423,
        solid((s) =>
          shell(
            s,
            [
              [-0.445, 0.128, 0.126],
              [-0.19, 0.153, 0.155],
              [0.041, 0.142, 0.136],
            ],
            0x334657,
          ),
        ),
        solid((s) => {
          shell(
            s,
            [
              [-0.423, 0.069, 0.075],
              [-0.385, 0.093, 0.086],
              [-0.15, 0.107, 0.1],
              [0.024, 0.122, 0.123],
            ],
            0x455e67,
          );
          shell(
            s,
            [
              [-0.408, 0.08, 0.08],
              [-0.318, 0.103, 0.1],
            ],
            0xaeb8a6,
          );
        }),
        solid(makeSandal),
      ),
    );
    arms.push(
      limb(
        figure,
        label + " arm",
        0.375,
        0.444,
        solid((s) =>
          shell(
            s,
            [
              [-0.405, 0.144, 0.135],
              [-0.195, 0.154, 0.148],
              [0.046, 0.143, 0.14],
            ],
            cloth,
          ),
        ),
        solid((s) => {
          shell(
            s,
            [
              [-0.42, 0.058, 0.06],
              [-0.16, 0.097, 0.094],
              [0.015, 0.099, 0.11],
            ],
            skin,
          );
          shell(
            s,
            [
              [-0.24, 0.111, 0.112],
              [-0.19, 0.126, 0.131],
              [0.016, 0.13, 0.13],
            ],
            cuff,
          );
        }),
        solid((s) => {
          oval(s, 0, 0, 0, 0.077, 0.075, 0.09, skin);
          oval(s, -side * 0.052, 0.024, 0.029, 0.036, 0.04, 0.056, 0xe3b28b);
        }),
      ),
    );
  }
  const start = new THREE.Vector3(),
    target = new THREE.Vector3(),
    pole = new THREE.Vector3();
  const rotation = new THREE.Quaternion(),
    euler = new THREE.Euler(0, 0, 0, "YXZ");
  const inverseRoot = new THREE.Matrix4();
  const freeHand = new THREE.Vector3(),
    handle = new THREE.Matrix4();
  const scale = 1.12;
  tub.scale.setScalar(scale);
  function pose(
    walk,
    { lean, lift, tilt, brace, opacity, grounded, grip },
    bucketHome,
  ) {
    const { feet, center, yaw, sway, rise, twist } = walk;
    root.position.copy(center);
    root.rotation.y = yaw;
    root.updateMatrix();
    inverseRoot.copy(root.matrix).invert();
    figure.visible = opacity > 0;
    coverage.value = opacity;
    // Lower his hips toward the downhill sandal as he steps onto the bridge.
    const lowerGround = Math.min(
      0,
      feet[0].point.y - center.y,
      feet[1].point.y - center.y,
    );
    const hips = 0.803 + rise - 0.178 * lean + lowerGround;
    spine.position.set(sway, hips, -0.092 * lean);
    spine.rotation.set(
      0.11 + 0.56 * lean,
      -twist,
      -sway * 0.67 - 0.065 * (1 - brace),
      "YXZ",
    );
    spine.updateMatrix();
    head.rotation.set(0.09 + 0.17 * lean, twist * 0.53, sway * 0.22);
    const hy = 0.4 * scale,
      hz = -0.18 * scale;
    const cs = Math.cos(tilt),
      sn = Math.sin(tilt);
    // Hang the pail beside his left hip. As he turns, he brings it forward
    // and catches the far rim with his free hand before lifting its base.
    tub.position.set(
      -0.71 * (1 - brace) + sway * 0.73,
      mix(0.55, 0.69, brace) +
        rise * 0.7 +
        lift * 0.13 +
        hy -
        (hy * cs - hz * sn),
      mix(0.29, 0.71, brace) + lean * 0.26 + hz - (hy * sn + hz * cs),
    );
    tub.position.lerp(
      target.copy(bucketHome).applyMatrix4(inverseRoot),
      grounded,
    );
    tub.rotation.set(tilt * (1 - grounded), -twist * 0.45, -sway * 0.45, "YXZ");
    tub.updateMatrix();
    bail.rotation.x = mix(mix(-0.2, -0.93, brace), -0.78, grounded);
    bail.updateMatrix();
    handle.multiplyMatrices(tub.matrix, bail.matrix);
    const handAngle = Math.PI * mix(0.46, 0.94, brace);
    const armSwing =
      (feet[0].point.x - feet[1].point.x) * Math.sin(yaw) +
      (feet[0].point.z - feet[1].point.z) * Math.cos(yaw);
    for (let i = 0; i < 2; i++) {
      const side = i ? 1 : -1,
        foot = feet[i];
      start.set(side * 0.157 + sway, hips, -0.092 * lean);
      rotation.setFromEuler(euler.set(foot.roll, foot.yaw - yaw, 0, "YXZ"));
      target.copy(foot.point).applyMatrix4(inverseRoot);
      target.y += 0.08;
      legs[i].place(start, target, pole.set(side * 0.13, 0, 1), rotation);
      start.set(side * 0.286, 0.536, 0.017).applyMatrix4(spine.matrix);
      if (side < 0) {
        target
          .set(0.594 * Math.cos(handAngle), 0.53 * Math.sin(handAngle), 0)
          .applyMatrix4(handle);
        if (grip < 1) {
          freeHand.set(-0.36, hips - 0.13, 0.1);
          target.lerp(freeHand, 1 - grip);
        }
      } else {
        target.set(0.51, 0.445, -0.25).applyMatrix4(tub.matrix);
        freeHand.set(
          0.392 + sway,
          hips - 0.17 + Math.abs(armSwing) * 0.09,
          0.06 + armSwing * 0.59,
        );
        target.lerp(freeHand, 1 - brace);
      }
      arms[i].place(
        start,
        target,
        pole.set(side * 0.67, -1, -0.37),
        tub.quaternion,
      );
    }
  }
  return { root, tub, liquid, aura, pose };
}
