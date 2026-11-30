import * as THREE from "three";
import { Shapes, Splats, randomFrom } from "./art.js";
import { landform, buildTerrain, createWater, WATER } from "./terrain.js";
import { plantGarden, bridgeAndPath, driftingLeaves } from "./planting.js";
import { pondLife } from "./koi.js";
import { guestLetter, studioBrush } from "./pond-icons.js";
import { pondInsects } from "./pond-insects.js";
import { pondBirds } from "./pond-birds.js";
import { isDecemberInManila, snowfall } from "./winter.js";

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
  const winter = isDecemberInManila() || (
    process.env.NODE_ENV === "development" &&
    new URLSearchParams(window.location.search).get("season") === "winter"
  );
  const form = landform(seed, winter);
  buildTerrain(form, shapes, splats, rng);
  const { foliage, perches } = plantGarden(form, shapes, splats, rng);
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
  camera.updateMatrixWorld();
  const water = createWater(form);
  const pond = pondLife(form, rng, {
    bridgePosition,
    savedDesigns,
    reducedMotion: () => motionPreference.matches,
    onRelease,
    onSwim: water.waves.disturb,
  });
  const air = winter ? snowfall(form) : driftingLeaves(form, rng);
  air.update(0);
  const insects = winter ? null : pondInsects(form);
  const birds = pondBirds(form, perches);
  const shadows = lightField(renderer, [cloud, foliage], water.bed);
  const garden = new THREE.Group();
  garden.add(water.bed, water.surface, cloud, foliage, pond.group, air.mesh, birds.group);
  if (insects) garden.add(insects.group);
  scene.add(garden);
  pond.update(0, 0);
  const stage = canvas.parentElement;
  const bucketCenter = new THREE.Vector3();
  const brush = studioBrush();
  garden.add(brush);
  const entryButtons = new Map();
  const letterArt = guestLetter();
  const fishPoint = new THREE.Vector3();
  let stageWidth = 0;
  let stageHeight = 0;
  let unitsPerPixel = 0;
  let letterWidth = 0;
  let readingId = null;
  let touchRevealUntil = 0;
  let pointerInPond = null;
  const previewEntry = { hover: null, focus: null };
  function pondPoint(event) {
    const rect = stage.getBoundingClientRect();
    return {
      x: camera.position.x + (event.clientX - rect.left - rect.width / 2) * unitsPerPixel,
      z: camera.position.z + (event.clientY - rect.top - rect.height / 2) * unitsPerPixel,
    };
  }
  function nearestEntry(point, radius, candidates) {
    let closest;
    let distance = radius * unitsPerPixel;
    for (const [fish, { button, letter }] of entryButtons) {
      if (fish.carried || (candidates && !candidates.has(button))) continue;
      const body = fish.mesh.position;
      let gap = Math.hypot(point.x - body.x, point.z - body.z);
      if (candidates && letter.visible) {
        gap = Math.min(gap, Math.hypot(point.x - letter.position.x, point.z - letter.position.z));
      }
      if (gap < distance) {
        closest = fish;
        distance = gap;
      }
    }
    return closest;
  }
  function positionEntry(fish, { button, letter }) {
    button.hidden = fish.carried || !unitsPerPixel;
    if (button.hidden) return;
    fishPoint.copy(fish.mesh.position).project(camera);
    const x = ((fishPoint.x + 1) * stageWidth) / 2;
    const y = ((1 - fishPoint.y) * stageHeight) / 2;
    button.style.translate = `${x.toFixed(1)}px ${y.toFixed(1)}px`;
    button.style.setProperty("--heading", `${fish.heading.toFixed(3)}rad`);
    if (!letter.visible) return;
    // Float the letter just outside the same shoulder throughout a turn.
    const forwardX = Math.cos(fish.heading), forwardZ = Math.sin(fish.heading);
    const shoulder = 0.12 * fish.scale;
    const clearance = 0.17 * fish.scale + letterWidth * 0.53;
    const dx = shoulder * forwardX + clearance * forwardZ;
    const dz = shoulder * forwardZ - clearance * forwardX;
    letter.position.copy(fish.mesh.position);
    letter.position.x += dx;
    letter.position.z += dz;
    button.style.setProperty("--letter-x", `${(dx / unitsPerPixel).toFixed(1)}px`);
    button.style.setProperty("--letter-y", `${(dz / unitsPerPixel).toFixed(1)}px`);
  }
  function sizeEntry(fish, entry) {
    if (!unitsPerPixel) return;
    entry.button.style.setProperty("--fish-length", `${1.55 * fish.scale / unitsPerPixel}px`);
    entry.letter.scale.setScalar(letterWidth);
    positionEntry(fish, entry);
  }
  function fadeLetter(entry, show, dt) {
    const target = show ? 1 : 0;
    if (entry.reveal === target) return;
    if (motionPreference.matches) entry.reveal = target;
    else if (show) entry.reveal = Math.min(1, entry.reveal + dt / 0.24);
    else entry.reveal = Math.max(0, entry.reveal - dt / 0.32);
    entry.letter.material.uniforms.splatOpacity.value = THREE.MathUtils.smoothstep(entry.reveal, 0, 1);
    entry.letter.visible = entry.reveal > 0;
    entry.button.toggleAttribute("data-letter-visible", entry.letter.visible);
  }
  let parkedBucket;
  function positionBucketButton() {
    parkedBucket = pond.parkedBucket;
    brush.visible = Boolean(parkedBucket);
    if (!parkedBucket) {
      onBucketPosition(null);
      return;
    }
    bucketCenter.set(0, 0.5, 0);
    parkedBucket.localToWorld(bucketCenter);
    const diameter = 1.48 * parkedBucket.scale.x;
    // Rest the brush across the outer lip, clear of the handle.
    brush.position.copy(bucketCenter);
    brush.position.x += diameter * 0.4;
    brush.position.y += diameter * 0.25;
    brush.scale.setScalar(letterWidth);
    bucketCenter.project(camera);
    onBucketPosition({
      x: (1 + bucketCenter.x) * 50,
      y: (1 - bucketCenter.y) * 50,
      width: (diameter / (camera.right - camera.left)) * 100,
    });
  }
  function size() {
    const { width, height } = stage.getBoundingClientRect();
    if (!width || !height) return;
    stageWidth = width;
    stageHeight = height;
    const aspect = width / height;
    const span = footprint.getSize(new THREE.Vector2());
    const halfHeight = Math.max(span.y, span.x / aspect) / 2;
    camera.left = -halfHeight * aspect;
    camera.right = halfHeight * aspect;
    camera.top = halfHeight;
    camera.bottom = -halfHeight;
    camera.updateProjectionMatrix();
    unitsPerPixel = (camera.right - camera.left) / width;
    insects?.size(unitsPerPixel);
    birds.size(unitsPerPixel);
    letterWidth = Math.min(16, Math.max(11, width * 0.017)) * unitsPerPixel;
    positionBucketButton();
    for (const [fish, entry] of entryButtons) sizeEntry(fish, entry);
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
    birds.update(dt, motionPreference.matches);
    air.mesh.visible = !winter || !motionPreference.matches;
    if (!motionPreference.matches) {
      breezeTime += dt;
      water.bed.material.uniforms.time.value = breezeTime;
      foliage.material.uniforms.breezeTime.value = breezeTime;
      air.update(breezeTime);
      insects?.update(breezeTime);
    }
    pond.update(worldTime, dt, readingId);
    water.waves.update(dt);
    pond.highlight(
      readingId ?? previewEntry.focus ?? previewEntry.hover,
      breezeTime,
    );
    const nearby = pointerInPond && nearestEntry(pointerInPond, 84);
    const hoverId = previewEntry.hover ?? nearby?.id;
    for (const [fish, entry] of entryButtons) {
      const show = !fish.carried && readingId === null &&
        (fish.id === hoverId || fish.id === previewEntry.focus || now < touchRevealUntil);
      fadeLetter(entry, show, dt);
      positionEntry(fish, entry);
    }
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
  function trackPointer(event) {
    pointerInPond = event.pointerType === "touch" || event.target.closest("button:not([data-koi-entry])")
      ? null
      : pondPoint(event);
  }
  stage.addEventListener("pointermove", trackPointer, { signal: events.signal });
  stage.addEventListener("pointerdown", trackPointer, { signal: events.signal });
  stage.addEventListener("pointerleave", () => { pointerInPond = null; }, { signal: events.signal });
  // Feeding draws koi together. Resolve overlapping touch targets by their
  // painted positions so the note belongs to the fish or letter under the finger.
  stage.addEventListener("click", (event) => {
    const trigger = event.target.closest("button[data-koi-entry]");
    if (!trigger || event.detail === 0) return;
    const candidates = new Set(document.elementsFromPoint(event.clientX, event.clientY)
      .map((element) => element.closest("button[data-koi-entry]")).filter(Boolean));
    if (candidates.size < 2) return;
    const fish = nearestEntry(pondPoint(event), Infinity, candidates);
    const button = entryButtons.get(fish)?.button;
    if (button && button !== trigger) {
      event.preventDefault();
      event.stopPropagation();
      button.click();
    }
  }, { capture: true, signal: events.signal });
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
          if (e.pointerType === "touch") touchRevealUntil = performance.now() + 4000;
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
    bindEntryButton(id, button) {
      const fish = pond.findGuestKoi(id);
      if (!fish) return;
      const letter = letterArt.clone();
      letter.material = letterArt.material.clone();
      garden.add(letter);
      const entry = { button, letter, reveal: 0 };
      entryButtons.set(fish, entry);
      sizeEntry(fish, entry);
      return () => {
        button.removeAttribute("data-letter-visible");
        garden.remove(letter);
        letter.material.dispose();
        entryButtons.delete(fish);
        if (readingId === id) readingId = null;
        if (previewEntry.hover === id) previewEntry.hover = null;
        if (previewEntry.focus === id) previewEntry.focus = null;
      };
    },
    hoverEntry(id) {
      previewEntry.hover = id;
    },
    focusEntry(id) {
      previewEntry.focus = id;
    },
    readEntry(id, open) {
      if (open) {
        readingId = id;
        touchRevealUntil = 0;
      } else if (readingId === id) readingId = null;
    },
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
      const geometries = new Set([letterArt.geometry]),
        materials = new Set([letterArt.material]);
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
