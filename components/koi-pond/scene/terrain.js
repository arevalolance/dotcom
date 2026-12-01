import * as THREE from "three";
import { TAU, clamp, mix, tint, blend, fromRamp, noise } from "./art.js";
import { swimWaves } from "./swim-waves.js";

export const WATER = 0.09;
const moss = [0x405937, 0x54703e, 0x6a8545, 0x819849, 0x9aaa59, 0xb7b967];
export function landform(seed) {
  const phase = (seed % 271) * 0.077,
    cx = 0.28,
    cz = 0.22;
  function shore(t) {
    const dx = Math.cos(t),
      dz = Math.sin(t);
    return (
      (1 +
        0.075 * Math.sin(t * 3 + phase * 0.16) +
        0.06 * Math.cos(t * 5 + phase * 0.3) +
        0.035 * Math.sin(t * 7 + phase * 0.18)) /
      Math.hypot(dx / 5.6, dz / 3.1)
    );
  }
  function edge(t) {
    const dx = Math.cos(t),
      dz = Math.sin(t);
    return (
      (1 + 0.018 * Math.sin(5 * t + phase) + 0.016 * Math.cos(9 * t - phase)) /
      (Math.abs(dx / (dx > 0 ? 7.1 : 7.65)) ** 4.4 +
        Math.abs(dz / (dz > 0 ? 4.24 : 4.7)) ** 4.4) **
        (1 / 4.4)
    );
  }
  const dist = (x, z) =>
    Math.hypot(x - cx, z - cz) - shore(Math.atan2(z - cz, x - cx));
  function height(x, z) {
    const d = dist(x, z);
    const hill =
      0.66 * Math.exp(-((x + 5.1) ** 2 + (z + 2.7) ** 2) * 0.32) +
      0.42 * Math.exp(-((x - 4.2) ** 2 + (z + 3.2) ** 2) * 0.35);
    return (
      WATER +
      0.04 +
      clamp(d * 1.85) * (0.24 + hill + 0.28 * noise(x * 0.65 + phase, z * 0.65))
    );
  }
  function color(x, z) {
    const n =
      noise(x * 0.65 + phase, z * 0.65) * 0.55 +
      noise(x * 1.5, z * 1.5) * 0.3 +
      noise(x * 4, z * 4) * 0.15;
    const shade =
      1 -
      0.17 * Math.exp(-((x + 4.2) ** 2 + (z + 2.6) ** 2) * 0.4) -
      0.19 * Math.exp(-((x - 4.6) ** 2 + (z + 2.7) ** 2) * 0.7);
    return tint(fromRamp(moss, n), shade);
  }
  return { cx, cz, shore, edge, dist, height, color, phase };
}

export function buildTerrain(form, shapes, splats, rng) {
  const { cx, cz, shore, edge, height, color, phase } = form;
  const sides = 160,
    bands = 14;
  function pt(i, s) {
    const t = (i / sides) * TAU,
      r = mix(shore(t) - 0.035, edge(t), s),
      x = cx + r * Math.cos(t),
      z = cz + r * Math.sin(t);
    return [x, height(x, z), z];
  }
  for (let i = 0; i < sides; i++) {
    for (let k = 0; k < bands; k++) {
      const a = pt(i, k / bands),
        b = pt(i + 1, k / bands),
        c = pt(i + 1, (k + 1) / bands),
        d = pt(i, (k + 1) / bands);
      shapes.quad(
        a,
        b,
        c,
        d,
        k === 0 ? 0x83865c : color((a[0] + c[0]) / 2, (a[2] + c[2]) / 2),
      );
    }
    const a = pt(i, 1),
      b = pt(i + 1, 1);
    const cut = (p, level) => {
      const n = noise(p[0] * 1.35 + phase, p[2] * 1.35);
      const heights = [
        p[1],
        p[1] - 0.09,
        p[1] - 0.2,
        -0.16 + 0.12 * n,
        -0.41 + 0.13 * n,
        -0.64 + 0.085 * n,
        -0.91 + 0.15 * n,
        -1.06 + 0.09 * n,
      ];
      const shrink = [1, 1.001, 1, 0.995, 0.985, 0.975, 0.95, 0.934][level];
      return [
        cx + (p[0] - cx) * shrink,
        heights[level],
        cz + (p[2] - cz) * shrink,
      ];
    };
    const soils = [
      0x8b984b, 0x616a38, 0x605332, 0x795a3d, 0x5b4939, 0x4b443b, 0x39413b,
    ];
    for (let j = 0; j < soils.length; j++) {
      const k =
        0.77 +
        0.19 * Math.sin((i / sides) * TAU) +
        0.14 * noise(a[0] * 3 + j, a[2] * 3);
      shapes.quad(
        cut(a, j),
        cut(b, j),
        cut(b, j + 1),
        cut(a, j + 1),
        tint(soils[j], k),
      );
    }
    // Fractures, stones and threads of moss in the exposed soil.
    for (let j = 0; j < 13; j++) {
      const t = ((i + rng()) / sides) * TAU,
        r = edge(t),
        x = cx + Math.cos(t) * r,
        z = cz + Math.sin(t) * r;
      const level = rng(),
        s = 1 - 0.055 * level * level;
      const y = mix(height(x, z) - 0.06, -0.97, level);
      const crumb =
        level < 0.22
          ? [0x656b36, 0x89954b, 0x596338]
          : [0x806348, 0x60503e, 0x4e4537, 0x8b6e50, 0x464538];
      splats.add(
        cx + (x - cx) * s + 0.025 * Math.cos(t),
        y,
        cz + (z - cz) * s + 0.025 * Math.sin(t),
        0.035 + rng() * 0.085,
        0.014 + rng() * 0.037,
        0.035 + rng() * 0.085,
        crumb[Math.floor(rng() * crumb.length)],
      );
    }
  }
  for (let i = 0; i < 47500; i++) {
    const x = (rng() - 0.5) * 15.7,
      z = (rng() - 0.5) * 9.7,
      t = Math.atan2(z - cz, x - cx),
      r = Math.hypot(x - cx, z - cz);
    if (r < shore(t) + 0.035 || r > edge(t)) continue;
    const y = height(x, z),
      s = 0.027 + rng() * 0.076;
    splats.add(
      x,
      y + 0.016,
      z,
      s,
      s * 0.36,
      s * 0.82,
      tint(color(x, z), 0.88 + rng() * 0.25),
    );
  }
}

export function createWater(form) {
  const positions = [],
    depths = [],
    indices = [];
  const sides = 160,
    bands = 16;
  for (let k = 0; k <= bands; k++) {
    for (let i = 0; i < sides; i++) {
      const t = (i / sides) * TAU,
        s = k / bands,
        r = (form.shore(t) + 0.1) * s;
      positions.push(
        form.cx + r * Math.cos(t),
        WATER,
        form.cz + r * Math.sin(t),
      );
      depths.push(1 - s);
      if (k < bands) {
        const a = k * sides + i,
          b = k * sides + ((i + 1) % sides);
        indices.push(a, b, a + sides, b, b + sides, a + sides);
      }
    }
  }
  const geom = new THREE.BufferGeometry();
  geom.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geom.setAttribute("depth", new THREE.Float32BufferAttribute(depths, 1));
  geom.setIndex(indices);
  const mat = new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    uniforms: { time: { value: 0 }, phase: { value: form.phase } },
    vertexShader: `attribute float depth; varying vec2 p; varying float deep;
      void main(){p=position.xz;deep=depth;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: `
      varying vec2 p; varying float deep; uniform float time,phase;
      float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
      float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y);}
      void main(){
        vec2 q=floor(p*35.)/35.;
        float d=deep+.085*(n(q*2.+phase)-.5);
        vec3 c=mix(vec3(.39,.65,.51),vec3(.15,.51,.47),smoothstep(0.,.21,d));
        c=mix(c,vec3(.085,.37,.38),smoothstep(.18,.65,d));
        float cloud=n(q*.65+phase)*.55+n(q*1.8)*.29+n(q*6.)*.16;
        c+=(floor(cloud*8.)/8.-.50)*vec3(.12,.18,.14);
        float caustic=abs(sin(q.x*4.8+2.8*n(q*2.+time*.07))+sin(q.y*6.+2.3*n(q*1.6-time*.08)));
        c+=vec3(.14,.135,.075)*(1.-smoothstep(.045,.12,caustic))*(1.-smoothstep(.02,.39,d));
        c+=vec3(.13,.16,.10)*(1.-smoothstep(.003,.015,abs(deep-.024-.009*sin(q.x*5.+time))));
        gl_FragColor=vec4(c,1.);
      }`,
  });
  // Bring the bottom up to the bank so an oblique camera sees a closed basin.
  const basin = geom.clone();
  const bottom = basin.getAttribute("position");
  for (let i = 0; i < bottom.count; i++) {
    const shoreHeight = form.height(bottom.getX(i), bottom.getZ(i));
    const slope = THREE.MathUtils.smoothstep(depths[i], 0, 0.15);
    bottom.setY(i, mix(shoreHeight, WATER - 1.05, slope));
  }
  const bed = new THREE.Mesh(basin, mat);
  geom.computeBoundingBox();
  const waves = swimWaves(geom.boundingBox);
  const surface = new THREE.Mesh(geom, new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    forceSinglePass: true,
    uniforms: {
      time: mat.uniforms.time,
      waveHeight: { value: waves.texture },
      waveMap: { value: waves.mapping },
      texel: { value: waves.texel },
    },
    vertexShader: `varying vec2 p;
      void main(){p=position.xz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: `
      varying vec2 p;
      uniform float time;
      uniform sampler2D waveHeight;
      uniform vec4 waveMap;
      uniform vec2 texel;
      void main(){
        vec2 q = floor(p * 46.) / 46.;
        vec2 uv = (q - waveMap.xy) * waveMap.zw;
        vec2 slope = vec2(
          texture2D(waveHeight, uv + vec2(texel.x, 0.)).r - texture2D(waveHeight, uv - vec2(texel.x, 0.)).r,
          texture2D(waveHeight, uv + vec2(0., texel.y)).r - texture2D(waveHeight, uv - vec2(0., texel.y)).r
        );
        // A fish bends the passing reflections and turns the sunward face
        // of each wave bright. The opposite face reflects the darker bank.
        vec2 flow = q + slope * 1.15;
        float current = sin(flow.y * 18. + flow.x * 2.9 + 2.1 * sin(flow.x * 1.7 - time * .32) + time * 1.35);
        float broken = sin(flow.x * 3.8 + flow.y * 4.1 - time * .47) * .5 + .5;
        float glint = smoothstep(.88, .99, current) * smoothstep(.42, .92, broken);
        float tilt = dot(slope, vec2(-.52, -.85));
        float crest = smoothstep(.012, .085, tilt);
        float trough = smoothstep(.016, .11, -tilt);
        float shine = max(glint * .42, crest * .88);
        vec3 color = mix(vec3(.09, .34, .35), vec3(.70, .86, .74), shine);
        color = mix(color, vec3(.035, .23, .26), trough);
        gl_FragColor = vec4(color, .065 + .76 * shine + .32 * trough);
      }`,
  }));
  surface.renderOrder = 2;
  return { bed, surface, waves };
}

export function rock(
  shapes,
  splats,
  rng,
  x,
  y,
  z,
  rx,
  ry,
  rz,
  base,
  mossy = false,
) {
  const n = 6 + Math.floor(rng() * 3),
    offset = rng() * TAU;
  const rings = [[], [], []];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU + offset,
      k = 0.84 + rng() * 0.28,
      dx = Math.cos(a) * k * rx,
      dz = Math.sin(a) * k * rz;
    rings[0].push([x + dx * 0.74, y - 0.06, z + dz * 0.74]);
    rings[1].push([x + dx, y + ry * (0.28 + rng() * 0.14), z + dz]);
    rings[2].push([
      x + dx * (0.52 + rng() * 0.22),
      y + ry * (0.8 + rng() * 0.15),
      z + dz * (0.52 + rng() * 0.22),
    ]);
  }
  const top = [x - rx * 0.16, y + ry, z + rz * 0.06];
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n,
      a = ((i + 0.5) / n) * TAU + offset,
      light = -Math.cos(a) * 0.12 + Math.sin(a) * 0.1;
    shapes.quad(
      rings[0][i],
      rings[0][j],
      rings[1][j],
      rings[1][i],
      tint(base, 0.65 + light),
    );
    shapes.quad(
      rings[1][i],
      rings[1][j],
      rings[2][j],
      rings[2][i],
      tint(base, 0.86 + light + rng() * 0.09),
    );
    shapes.tri(
      rings[2][i],
      rings[2][j],
      top,
      tint(mossy ? blend(base, 0x91a054, 0.5) : base, 1.04 + rng() * 0.12),
    );
  }
  for (let i = 0; i < 18; i++) {
    const a = rng() * TAU,
      r = Math.sqrt(rng()) * 0.53,
      s = 0.015 + rng() * 0.045;
    splats.add(
      x + rx * Math.cos(a) * r,
      y + ry * (0.98 - r * 0.09) + 0.012,
      z + rz * Math.sin(a) * r,
      s,
      0.012,
      s * 0.8,
      tint(mossy ? 0x9eaa5b : base, 0.92 + rng() * 0.32),
    );
  }
}
