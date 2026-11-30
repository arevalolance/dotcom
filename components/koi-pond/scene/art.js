import * as THREE from "three";

export const TAU = Math.PI * 2;
export const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
export const mix = (a, b, t) => a + (b - a) * t;

export function randomFrom(seed) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let n = Math.imul(state ^ (state >>> 15), 1 | state);
    n ^= n + Math.imul(n ^ (n >>> 7), 61 | n);
    return ((n ^ (n >>> 14)) >>> 0) / 4294967296;
  };
}

const fract = (x) => x - Math.floor(x);
const hash = (x, z) => fract(Math.sin(x * 127.1 + z * 311.7) * 43758.5453);
export function noise(x, z) {
  const i = Math.floor(x),
    j = Math.floor(z);
  let u = fract(x),
    v = fract(z);
  u *= u * (3 - 2 * u);
  v *= v * (3 - 2 * v);
  return mix(
    mix(hash(i, j), hash(i + 1, j), u),
    mix(hash(i, j + 1), hash(i + 1, j + 1), u),
    v,
  );
}

const channel = (color, s) => (color >> s) & 255;
export function tint(c, k) {
  return (
    (Math.min(255, Math.round(channel(c, 16) * k)) << 16) |
    (Math.min(255, Math.round(channel(c, 8) * k)) << 8) |
    Math.min(255, Math.round((c & 255) * k))
  );
}
export function blend(c, d, t) {
  return (
    (Math.round(mix(channel(c, 16), channel(d, 16), t)) << 16) |
    (Math.round(mix(channel(c, 8), channel(d, 8), t)) << 8) |
    Math.round(mix(c & 255, d & 255, t))
  );
}
export const fromRamp = (ramp, t) =>
  ramp[Math.floor(clamp(t, 0, 0.9999) * ramp.length)];

export class Shapes {
  pos = [];
  colors = [];
  tri(a, b, c, color) {
    this.pos.push(...a, ...b, ...c);
    this.colors.push(color, color, color);
  }
  quad(a, b, c, d, color) {
    this.tri(a, b, c, color);
    this.tri(a, c, d, color);
  }
  // A pair of perpendicular vectors gives even rings around a leaning branch.
  beam(a, b, r1, r2, color, sides = 7, phase = 0) {
    const axis = new THREE.Vector3(
      b[0] - a[0],
      b[1] - a[1],
      b[2] - a[2],
    ).normalize();
    const u = new THREE.Vector3()
      .crossVectors(
        axis,
        Math.abs(axis.y) > 0.9
          ? new THREE.Vector3(0, 0, 1)
          : new THREE.Vector3(0, 1, 0),
      )
      .normalize();
    const v = new THREE.Vector3().crossVectors(axis, u);
    const lo = [],
      hi = [];
    for (let i = 0; i < sides; i++) {
      const t = (i / sides) * TAU + phase,
        cs = Math.cos(t),
        sn = Math.sin(t);
      const n = [u.x * cs + v.x * sn, u.y * cs + v.y * sn, u.z * cs + v.z * sn];
      lo.push(a.map((k, j) => k + n[j] * r1));
      hi.push(b.map((k, j) => k + n[j] * r2));
    }
    for (let i = 0; i < sides; i++) {
      const j = (i + 1) % sides;
      const normal = new THREE.Vector3(
        lo[i][0] + lo[j][0] - 2 * a[0],
        lo[i][1] + lo[j][1] - 2 * a[1],
        lo[i][2] + lo[j][2] - 2 * a[2],
      ).normalize();
      this.quad(
        lo[i],
        lo[j],
        hi[j],
        hi[i],
        tint(
          color,
          0.81 + 0.22 * (-normal.x * 0.5 + normal.y * 0.72 + normal.z * 0.48),
        ),
      );
      this.tri(b, hi[i], hi[j], tint(color, 1.06));
      this.tri(a, lo[j], lo[i], tint(color, 0.77));
    }
  }
  box(x, y, z, w, h, d, color) {
    const a = x - w / 2,
      b = x + w / 2,
      c = z - d / 2,
      e = z + d / 2,
      t = y + h;
    this.quad([a, y, e], [b, y, e], [b, t, e], [a, t, e], tint(color, 0.87));
    this.quad([b, y, c], [a, y, c], [a, t, c], [b, t, c], tint(color, 0.73));
    this.quad([a, y, c], [a, y, e], [a, t, e], [a, t, c], tint(color, 0.98));
    this.quad([b, y, e], [b, y, c], [b, t, c], [b, t, e], tint(color, 0.69));
    this.quad([a, t, c], [a, t, e], [b, t, e], [b, t, c], color);
    this.quad([a, y, c], [b, y, c], [b, y, e], [a, y, e], tint(color, 0.67));
  }
  // Bisect long faces, then fit a full covariance to the three corners of
  // each patch. Thin fins, railings and leaf blades retain their orientation.
  splatInto(cloud, spacing) {
    const emit = (a, b, c, color) => {
      const ab = a.distanceToSquared(b),
        bc = b.distanceToSquared(c),
        ca = c.distanceToSquared(a);
      const longest = Math.max(ab, bc, ca);
      if (longest > spacing * spacing) {
        if (longest === bc) return split(b, c, a, color);
        if (longest === ca) return split(c, a, b, color);
        return split(a, b, c, color);
      }
      const x = (a.x + b.x + c.x) / 3,
        y = (a.y + b.y + c.y) / 3,
        z = (a.z + b.z + c.z) / 3;
      let xx = 0,
        yy = 0,
        zz = 0,
        xy = 0,
        xz = 0,
        yz = 0;
      for (const v of [a, b, c]) {
        const dx = v.x - x,
          dy = v.y - y,
          dz = v.z - z;
        xx += dx * dx;
        yy += dy * dy;
        zz += dz * dz;
        xy += dx * dy;
        xz += dx * dz;
        yz += dy * dz;
      }
      const k = 0.78,
        floor = spacing * spacing * 0.0005;
      cloud.add(
        x,
        y,
        z,
        Math.sqrt(k * xx + floor),
        Math.sqrt(k * yy + floor),
        Math.sqrt(k * zz + floor),
        color,
        k * xy,
        k * xz,
        k * yz,
      );
    };
    const split = (a, b, c, color) => {
      const mid = new THREE.Vector3().addVectors(a, b).multiplyScalar(0.5);
      emit(a, mid, c, color);
      emit(mid, b, c, color);
    };
    const a = new THREE.Vector3(),
      b = new THREE.Vector3(),
      c = new THREE.Vector3();
    for (let i = 0; i < this.pos.length; i += 9) {
      emit(
        a.fromArray(this.pos, i),
        b.fromArray(this.pos, i + 3),
        c.fromArray(this.pos, i + 6),
        this.colors[i / 3],
      );
    }
  }
}

// Each instance projects a 3D Gaussian covariance into the orthographic camera's
// image plane. Ordered alpha coverage keeps the silhouettes crisp on the pixel grid.
export class Splats {
  centers = [];
  scales = [];
  colors = [];
  offDiagonal = [];
  add(x, y, z, sx, sy, sz, c, xy = 0, xz = 0, yz = 0) {
    this.offDiagonal.push(xy, xz, yz);
    this.centers.push(x, y, z);
    this.scales.push(sx, sy, sz);
    this.colors.push(channel(c, 16), channel(c, 8), c & 255);
  }
  mesh({ bendTail = false, wind, soft = false, fade = false, waterLevel } = {}) {
    const lightScales = bendTail && !soft;
    const g = new THREE.InstancedBufferGeometry();
    g.setAttribute(
      "position",
      new THREE.Float32BufferAttribute(
        [-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0],
        3,
      ),
    );
    g.setIndex([0, 1, 2, 0, 2, 3]);
    g.setAttribute(
      "crossTerms",
      new THREE.InstancedBufferAttribute(new Float32Array(this.offDiagonal), 3),
    );
    g.setAttribute(
      "center",
      new THREE.InstancedBufferAttribute(new Float32Array(this.centers), 3),
    );
    g.setAttribute(
      "radii",
      new THREE.InstancedBufferAttribute(new Float32Array(this.scales), 3),
    );
    g.setAttribute(
      "pigment",
      new THREE.InstancedBufferAttribute(new Uint8Array(this.colors), 3, true),
    );
    g.instanceCount = this.centers.length / 3;
    if (wind) {
      g.setAttribute(
        "plantWind",
        new THREE.InstancedBufferAttribute(new Float32Array(wind), 3),
      );
    }
    const mat = new THREE.ShaderMaterial({
      transparent: soft || fade,
      depthWrite: !soft && !fade,
      defines: wind ? { PLANT_WIND: 1 } : {},
      uniforms: {
        ...(waterLevel !== undefined && { waterLevel: { value: waterLevel } }),
        ...(fade && { splatOpacity: { value: 0 } }),
        tailPhase: { value: 0 },
        tailMotion: { value: 1 },
        ...(lightScales && { scaleLight: { value: 0 }, lightTime: { value: 0 } }),
        ...(wind && { breezeTime: { value: 0 } }),
      },
      vertexShader: `
        attribute vec3 center, radii, pigment, crossTerms;
        ${waterLevel !== undefined ? "uniform float waterLevel;" : ""}
        uniform float tailPhase, tailMotion;
        ${lightScales ? "uniform float scaleLight, lightTime;" : ""}
        #ifdef PLANT_WIND
          attribute vec3 plantWind;
          uniform float breezeTime;
          // A broad gust travels across the bank. Shorter eddies ripple through
          // nearby sprays of leaves and reverse as the gust releases them.
          vec2 windAt(vec3 p, float response) {
            vec2 direction = vec2(.932, .362);
            vec2 across = vec2(-direction.y, direction.x);
            float distanceAlong = dot(p.xz, direction);
            float front = breezeTime * .91 - distanceAlong * .59;
            float gust = smoothstep(-.7, .9, sin(front + .56 * sin(.47 * front + .28 * p.z)));
            float branch = breezeTime * 1.47 - distanceAlong * .53 - p.y * .48;
            float rustle = breezeTime * (2.1 * response) - distanceAlong * 2.3 + p.z * 1.3;
            float bend = .08 + .78 * gust + .28 * sin(branch) + (.10 + .17 * gust) * sin(rustle);
            float turn = .18 * sin(branch * .8 + p.x * .49) + .10 * gust * cos(rustle);
            return (direction * bend + across * turn) * smoothstep(0., 1., breezeTime);
          }
        #endif
        varying vec2 local;
        varying vec3 ink;
        void main() {
          vec3 p=center;
          ${bendTail ? "float along=clamp((p.x+.35)/1.14,0.,1.);p.z+=tailMotion*sin(tailPhase-along*4.)*along*along*.105;" : ""}
          vec3 rx = vec3(modelViewMatrix[0].x,modelViewMatrix[1].x,modelViewMatrix[2].x);
          vec3 ry = vec3(modelViewMatrix[0].y,modelViewMatrix[1].y,modelViewMatrix[2].y);
          #ifdef PLANT_WIND
            vec2 breeze = windAt(center, plantWind.z);
            p.xz += breeze * plantWind.x;
            vec2 shear = breeze * plantWind.y;
            rx.y += dot(rx.xz, shear);
            ry.y += dot(ry.xz, shear);
          #endif
          vec4 mv = modelViewMatrix * vec4(p,1.);
          vec3 diag=radii*radii;
          mat3 cov=mat3(diag.x,crossTerms.x,crossTerms.y,crossTerms.x,diag.y,crossTerms.z,crossTerms.y,crossTerms.z,diag.z);
          float a=dot(rx,cov*rx), b=dot(rx,cov*ry), c=dot(ry,cov*ry);
          float l=sqrt(max(a,.0000001)), m=b/l;
          local=position.xy*1.7;
          mv.xy+=vec2(l*local.x,m*local.x+sqrt(max(.0000001,c-m*m))*local.y);
          ink=pigment;
          ${lightScales ? `
          if (scaleLight > 0.) {
            // Refract a narrow band of sunlight across the back and fin rays.
            float crest = .5 + .5 * cos(13. * center.x + 9. * center.z
              + 1.3 * sin(12. * center.z + 3. * center.x) - lightTime * 1.9);
            float dorsal = smoothstep(-.035, .062, center.y);
            float fins = smoothstep(.11, .21, abs(center.z)) + smoothstep(.51, .7, center.x);
            float light = smoothstep(.67, .98, crest) * min(1., dorsal + fins);
            light *= smoothstep(-.43, -.32, center.x);
            ink = mix(ink, vec3(1., .96, .76), light * scaleLight * .81);
          }` : ""}
          ${waterLevel !== undefined ? `
          float depth = max(0., waterLevel - (modelMatrix * vec4(p, 1.)).y);
          vec3 transmission = exp(-depth * vec3(2.9, 2.05, 1.7));
          ink = mix(vec3(.065, .33, .35), ink, transmission);` : ""}
          gl_Position=projectionMatrix*mv;
        }`,
      fragmentShader: `
        ${fade ? "uniform float splatOpacity;" : ""}
        varying vec2 local;
        varying vec3 ink;
        float bayer(vec2 p) {
          vec2 a=mod(floor(p),2.), b=mod(floor(p*.5),2.);
          return (4.*(2.*a.x+3.*a.y-4.*a.x*a.y)+(2.*b.x+3.*b.y-4.*b.x*b.y)+.5)/16.;
        }
        void main() {
          float g=exp(-.5*dot(local,local));
          ${soft ? `
          float opacity = smoothstep(.23, .94, g) * .72;
          gl_FragColor = vec4(ink, opacity);` : `
          if (g < .36+.27*bayer(gl_FragCoord.xy)) discard;
          gl_FragColor=vec4(ink*(.95+.05*g),1.);`}
          ${fade ? "gl_FragColor.a *= splatOpacity;" : ""}
        }`,
    });
    const m = new THREE.Mesh(g, mat);
    m.frustumCulled = false;
    return m;
  }
}
