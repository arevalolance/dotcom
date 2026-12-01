import * as THREE from "three";
import { Shapes, Splats, randomFrom } from "./art.js";
import { landform, buildTerrain, createWater } from "./terrain.js";
import { plantGarden, bridgeAndPath, driftingLeaves } from "./planting.js";
import { pondLife } from "./koi.js";
import { pondInsects } from "./pond-insects.js";
import { pondBirds } from "./pond-birds.js";
import { hangParols, isParolSeason } from "./parols.js";

function lightField(renderer, clouds, water) {
  const size = 1536;
  const target = new THREE.WebGLRenderTarget(size, size);
  target.depthTexture = new THREE.DepthTexture(
    size,
    size,
    THREE.UnsignedIntType,
  );
  const sun = new THREE.OrthographicCamera(-10, 10, 10, -10, 0.1, 46);
  sun.position.set(-10, 17, 7);
  sun.lookAt(0, 0, 0);
  sun.updateMatrixWorld();
  const lightScene = new THREE.Scene();
  lightScene.add(...clouds);
  renderer.setRenderTarget(target);
  renderer.render(lightScene, sun);
  renderer.setRenderTarget(null);
  const matrix = new THREE.Matrix4().multiplyMatrices(
    sun.projectionMatrix,
    sun.matrixWorldInverse,
  );
  const vary = "varying vec4 sunPosition;\n";
  const uniforms = {
    sunDepth: { value: target.depthTexture },
    sunMatrix: { value: matrix },
  };
  const sample = `
    uniform sampler2D sunDepth;
    float sunlight(){
      vec3 p=sunPosition.xyz/sunPosition.w*.5+.5;
      float s=0.;
      for(int i=0;i<4;i++) {
        vec2 o=vec2(float(i%2)-.5,float(i/2)-.5)*.0019;
        s+=step(p.z-.0044,texture2D(sunDepth,p.xy+o).r);
      }
      return s*.25;
    }`;
  for (const mesh of [...clouds, water]) {
    const pos = mesh === water ? "position" : "center";
    const needle = mesh === water ? "vec4(c,1.)" : "ink*(.95+.05*g)";
    const mat = mesh.material;
    Object.assign(mat.uniforms, uniforms);
    mat.vertexShader =
      vary +
      "uniform mat4 sunMatrix;\n" +
      mat.vertexShader.replace(
        /void main\(\)\s*\{/,
        (m) => m + "sunPosition=sunMatrix*modelMatrix*vec4(" + pos + ",1.);",
      );
    const replacement =
      mesh !== water
        ? "ink*(.95+.05*g)*mix(vec3(.82,.85,.86),vec3(1.),sunlight())"
        : "vec4(c*mix(vec3(.63,.76,.77),vec3(1.),sunlight()),1.)";
    mat.fragmentShader =
      vary + sample + mat.fragmentShader.replace(needle, replacement);
    mat.needsUpdate = true;
  }
  return target;
}
export function createGarden(canvas, savedDesigns, { onRelease } = {}) {
  const renderer = new THREE.WebGLRenderer({
    canvas,
    alpha: true,
    antialias: false,
    powerPreference: "high-performance",
  });
  renderer.setClearColor(0x000000, 0);
  const scene = new THREE.Scene();
  const footprint = new THREE.Box2();
  const motionPreference = window.matchMedia(
    "(prefers-reduced-motion: reduce)",
  );
  const sun = new THREE.DirectionalLight(0xffe8c4, 1.6);
  sun.position.set(-10, 17, 7);
  scene.add(
    new THREE.HemisphereLight(0xfff3dc, 0x839489, 1.6),
    sun,
  );
  const seed = 28471;
  const rng = randomFrom(seed),
    shapes = new Shapes(),
    splats = new Splats();
  const form = landform(seed);
  const christmas = isParolSeason();
  buildTerrain(form, shapes, splats, rng);
  const { foliage, perches } = plantGarden(form, shapes, splats, rng, christmas);
  const { bridgePosition, railPosts } = bridgeAndPath(form, shapes, splats, rng);
  const parols = christmas ? hangParols(splats, railPosts) : null;
  shapes.splatInto(splats, 0.185);
  const cloud = splats.mesh();
  // Fit the same rest-pose bounds for every frame, including the tree overhang.
  for (const mesh of [cloud, foliage]) {
    const centers = mesh.geometry.getAttribute("center");
    const radii = mesh.geometry.getAttribute("radii");
    for (let i = 0; i < centers.count; i++) {
      const x = centers.getX(i), z = centers.getZ(i);
      const rx = radii.getX(i) * 1.7, rz = radii.getZ(i) * 1.7;
      footprint.min.x = Math.min(footprint.min.x, x - rx);
      footprint.max.x = Math.max(footprint.max.x, x + rx);
      footprint.min.y = Math.min(footprint.min.y, z - rz);
      footprint.max.y = Math.max(footprint.max.y, z + rz);
    }
  }
  const water = createWater(form);
  const pond = pondLife(form, rng, {
    bridgePosition,
    savedDesigns,
    reducedMotion: () => motionPreference.matches,
    onRelease,
    onSwim: water.waves.disturb,
  });
  const leaves = driftingLeaves(form, rng);
  leaves.update(0);
  const insects = pondInsects(form);
  const birds = pondBirds(form, perches);
  const gardenArt = [cloud, foliage, ...(parols?.lanterns ?? [])];
  const shadows = lightField(renderer, gardenArt, water.bed);
  const garden = new THREE.Group();
  garden.add(water.bed, water.surface, ...gardenArt, pond.group, leaves.mesh, insects.group, birds.group);
  scene.add(garden);
  pond.update(0, 0);
  let worldTime = 0, breezeTime = 0;
  return {
    scene, garden, footprint, motionPreference, form, pond,
    sizeWildlife(unitsPerPixel) {
      insects.size(unitsPerPixel);
      birds.size(unitsPerPixel);
    },
    update(dt, readingId = null) {
      worldTime += dt;
      birds.update(dt, motionPreference.matches);
      if (!motionPreference.matches) {
        breezeTime += dt;
        water.bed.material.uniforms.time.value = breezeTime;
        foliage.material.uniforms.breezeTime.value = breezeTime;
        parols?.update(breezeTime);
        leaves.update(breezeTime);
        insects.update(breezeTime);
      }
      pond.update(worldTime, dt, readingId);
      water.waves.update(dt);
      return breezeTime;
    },
    start(camera, { resize, frame, pixelWidth = 540 }) {
      const stage = canvas.parentElement;
      function size() {
        const { width, height } = stage.getBoundingClientRect();
        if (!width || !height) return;
        resize(width, height);
        const scale = Math.max(1, Math.min(2.15, width / pixelWidth));
        renderer.setSize(Math.round(width / scale), Math.round(height / scale), false);
      }
      const dimensions = new ResizeObserver(size);
      dimensions.observe(stage);
      size();
      let animation, lastTime = 0;
      function draw(now) {
        const dt = lastTime ? Math.min((now - lastTime) / 1000, 0.065) : 0;
        lastTime = now;
        frame(dt, now);
        renderer.render(scene, camera);
        animation = requestAnimationFrame(draw);
      }
      const visibility = new IntersectionObserver(([entry]) => {
        cancelAnimationFrame(animation);
        lastTime = 0;
        if (entry.isIntersecting) animation = requestAnimationFrame(draw);
      });
      visibility.observe(stage);
      return () => {
        visibility.disconnect();
        dimensions.disconnect();
        cancelAnimationFrame(animation);
      };
    },
    dispose() {
      const geometries = new Set(),
        materials = new Set();
      scene.traverse((part) => {
        if (!part.isMesh) return;
        if (part.isInstancedMesh) part.dispose();
        geometries.add(part.geometry);
        materials.add(part.material);
      });
      for (const geometry of geometries) geometry.dispose();
      for (const material of materials) material.dispose();
      shadows.dispose();
      water.waves.texture.dispose();
      pond.dispose();
      renderer.dispose();
    },
  };
}
