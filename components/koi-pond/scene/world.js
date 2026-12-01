import * as THREE from "three";
import { createGarden } from "./garden.js";
import { BUCKET_AURA_LAYER } from "./keeper.js";
import { guestLetter, studioBrush } from "./pond-icons.js";

export function createWorld(
  canvas,
  savedDesigns,
  onFeed,
  onRelease,
  onBucketPosition,
) {
  const livingGarden = createGarden(canvas, savedDesigns, { onRelease });
  const { garden, footprint, motionPreference, form, pond } = livingGarden;
  const camera = new THREE.OrthographicCamera(-10, 10, 7, -7, 0.1, 100);
  camera.layers.enable(BUCKET_AURA_LAYER);
  camera.up.set(0, 0, -1);
  const center = footprint.getCenter(new THREE.Vector2());
  camera.position.set(center.x, 20, center.y);
  camera.lookAt(center.x, 0, center.y);
  camera.updateMatrixWorld();
  const stage = canvas.parentElement;
  const bucketCenter = new THREE.Vector3();
  const brush = studioBrush();
  garden.add(brush);
  const entryButtons = new Map();
  const letterArt = guestLetter();
  garden.add(letterArt);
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
    parkedBucket.getWorldPosition(bucketCenter);
    bucketCenter.y += 0.5 * parkedBucket.scale.y;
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
  function size(width, height) {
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
    livingGarden.sizeWildlife(unitsPerPixel);
    letterWidth = Math.min(16, Math.max(11, width * 0.017)) * unitsPerPixel;
    positionBucketButton();
    for (const [fish, entry] of entryButtons) sizeEntry(fish, entry);
  }
  function frame(dt, now) {
    const breezeTime = livingGarden.update(dt, readingId);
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
  }
  const stop = livingGarden.start(camera, { resize: size, frame });
  const events = new AbortController();
  let press = null;
  const cancelPress = () => { press = null; };
  canvas.addEventListener("pointerdown", (event) => {
    press = event.isPrimary && event.button === 0
      ? { id: event.pointerId, x: event.clientX, y: event.clientY } : null;
  }, { signal: events.signal });
  canvas.addEventListener("pointermove", (event) => {
    if (press && Math.hypot(event.clientX - press.x, event.clientY - press.y) >= 5) cancelPress();
  }, { signal: events.signal });
  canvas.addEventListener("pointerleave", cancelPress, { signal: events.signal });
  canvas.addEventListener("pointercancel", cancelPress, { signal: events.signal });
  canvas.addEventListener("pointerup", (event) => {
    const tap = press?.id === event.pointerId && Math.hypot(event.clientX - press.x, event.clientY - press.y) < 5;
    cancelPress();
    if (!tap) return;
    const { x, z } = pondPoint(event);
    if (form.dist(x, z) >= -0.63) return;
    if (event.pointerType === "touch") touchRevealUntil = performance.now() + 4000;
    pond.feed(x, z);
    onFeed();
  }, { signal: events.signal });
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
      stop();
      livingGarden.dispose();
    },
  };
}
