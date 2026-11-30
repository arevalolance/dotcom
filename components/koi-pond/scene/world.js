import * as THREE from "three";
import { Shapes, Splats, randomFrom } from "./art.js";
import { landform, buildTerrain, createWater, WATER } from "./terrain.js";
import { plantGarden, bridgeAndPath, driftingLeaves } from "./planting.js";
import { pondLife } from "./koi.js";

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
export function createWorld(
  canvas,
  savedDesigns,
  onFeed,
  onRelease,
  onBucketPosition,
) {
  const renderer = new THREE.WebGLRenderer({
    canvas,
    alpha: true,
    antialias: false,
    powerPreference: "high-performance",
  });
  renderer.setClearColor(0x000000, 0);
  const scene = new THREE.Scene(),
    camera = new THREE.OrthographicCamera(-10, 10, 7, -7, 0.1, 100);
  // Screen up is north (-Z), with the view axis pointing straight down (-Y).
  camera.up.set(0, 0, -1);
  camera.position.set(0, 20, 0);
  camera.lookAt(0, 0, 0);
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
  buildTerrain(form, shapes, splats, rng);
  const foliage = plantGarden(form, shapes, splats, rng);
  const bridgePosition = bridgeAndPath(form, shapes, splats, rng);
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
  const center = footprint.getCenter(new THREE.Vector2());
  camera.position.set(center.x, 20, center.y);
  camera.lookAt(center.x, 0, center.y);
  const water = createWater(form);
  const pond = pondLife(form, rng, {
    bridgePosition,
    reducedMotion: () => motionPreference.matches,
    onRelease,
  });
  const leaves = driftingLeaves(form, rng);
  leaves.update(0);
  const shadows = lightField(renderer, [cloud, foliage], water);
  const garden = new THREE.Group();
  garden.add(water, cloud, foliage, pond.group, leaves.mesh);
  scene.add(garden);
  for (const design of savedDesigns) pond.putDesign(design, false);
  pond.update(0, 0);
  const stage = canvas.parentElement;
  const bucketCenter = new THREE.Vector3();
  let parkedBucket;
  function positionBucketButton() {
    parkedBucket = pond.parkedBucket;
    if (!parkedBucket) {
      onBucketPosition(null);
      return;
    }
    bucketCenter.set(0, 0.5, 0);
    parkedBucket.localToWorld(bucketCenter).project(camera);
    const diameter = 1.48 * parkedBucket.scale.x;
    onBucketPosition({
      x: (1 + bucketCenter.x) * 50,
      y: (1 - bucketCenter.y) * 50,
      width: (diameter / (camera.right - camera.left)) * 100,
    });
  }
  function size() {
    const { width, height } = stage.getBoundingClientRect();
    if (!width || !height) return;
    const aspect = width / height;
    const span = footprint.getSize(new THREE.Vector2());
    const halfHeight = (Math.max(span.y, span.x / aspect) * 1.045) / 2;
    camera.left = -halfHeight * aspect;
    camera.right = halfHeight * aspect;
    camera.top = halfHeight;
    camera.bottom = -halfHeight;
    camera.updateProjectionMatrix();
    positionBucketButton();
    // Render directly on a small integer pixel grid; CSS scales the canvas with nearest-neighbour sampling.
    const scale = Math.max(1.0, Math.min(2.15, width / 540));
    renderer.setSize(
      Math.round(width / scale),
      Math.round(height / scale),
      false,
    );
  }
  const resize = new ResizeObserver(size);
  resize.observe(stage);
  size();
  let worldTime = 0,
    breezeTime = 0,
    lastTime = 0,
    animation;
  function frame(now) {
    const dt = lastTime ? Math.min((now - lastTime) / 1000, 0.065) : 0;
    lastTime = now;
    worldTime += dt;
    water.material.uniforms.time.value = worldTime;
    if (!motionPreference.matches) {
      breezeTime += dt;
      foliage.material.uniforms.breezeTime.value = breezeTime;
      leaves.update(breezeTime);
    }
    pond.update(worldTime, dt);
    if (parkedBucket !== pond.parkedBucket) positionBucketButton();
    renderer.render(scene, camera);
    animation = requestAnimationFrame(frame);
  }
  const visibility = new IntersectionObserver(([entry]) => {
    cancelAnimationFrame(animation);
    lastTime = 0;
    if (entry.isIntersecting) animation = requestAnimationFrame(frame);
  });
  visibility.observe(stage);
  const ray = new THREE.Raycaster(),
    plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -WATER);
  let down;
  const events = new AbortController();
  canvas.addEventListener(
    "pointerdown",
    (event) => {
      down =
        event.isPrimary && event.button === 0
          ? [event.clientX, event.clientY]
          : null;
    },
    { signal: events.signal },
  );
  canvas.addEventListener(
    "pointercancel",
    () => {
      down = null;
    },
    { signal: events.signal },
  );
  canvas.addEventListener(
    "pointerup",
    (e) => {
      if (
        e.isPrimary &&
        down &&
        Math.hypot(e.clientX - down[0], e.clientY - down[1]) < 5
      ) {
        const r = canvas.getBoundingClientRect(),
          v = new THREE.Vector2(
            ((e.clientX - r.left) / r.width) * 2 - 1,
            1 - ((e.clientY - r.top) / r.height) * 2,
          );
        ray.setFromCamera(v, camera);
        const p = ray.ray.intersectPlane(plane, new THREE.Vector3());
        if (p && form.dist(p.x, p.z) < -0.63) {
          pond.feed(p.x, p.z);
          onFeed();
        }
      }
      down = null;
    },
    { signal: events.signal },
  );
  return {
    templates: pond.templates,
    get bucketParked() {
      return Boolean(pond.parkedBucket);
    },
    release(design) {
      pond.putDesign(design, true);
      if (parkedBucket !== pond.parkedBucket) positionBucketButton();
    },
    dispose() {
      events.abort();
      visibility.disconnect();
      resize.disconnect();
      cancelAnimationFrame(animation);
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
      pond.dispose();
      renderer.dispose();
    },
  };
}
