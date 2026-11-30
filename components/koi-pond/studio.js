import * as THREE from "three";
import { uniqueNamesGenerator } from "unique-names-generator";
import { koiBody } from "./scene/koi-body.js";
import { coatGrid, templateNames } from "../../lib/koi-coat.js";

const palette = [
  ["Vermilion", "#e45b31"],
  ["Pearl", "#f4e7c9"],
  ["Ink", "#343d38"],
  ["Marigold", "#ecb452"],
  ["Indigo", "#6678af"],
  ["Jade", "#65a48b"],
  ["Peony", "#cd8195"],
];

const koiNamePrefixes = [
  "Amber",
  "Cloud",
  "Dawn",
  "Ember",
  "Fern",
  "Honey",
  "Jade",
  "Lotus",
  "Maple",
  "Moon",
  "Moss",
  "Pearl",
  "Rain",
  "River",
  "Snow",
  "Sun",
  "Willow",
];
const koiNameEndings = [
  "bell",
  "bloom",
  "drop",
  "fin",
  "glow",
  "petal",
  "song",
  "stone",
  "tail",
];

export function initStudio(dialog, templates, release, dismiss) {
  const events = new AbortController();
  function listen(target, event, handler) {
    target.addEventListener(event, handler, { signal: events.signal });
  }
  const $ = (selector) => dialog.querySelector(selector);
  const canvas = $("#paint-canvas"),
    source = $("#koi-source"),
    nameInput = $("#koi-name"),
    cursor = $("#brush-cursor");
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 10);
  camera.up.set(0, 0, -1);
  camera.position.set(0.14, 2, 0);
  camera.lookAt(0.14, 0, 0);
  const scene = new THREE.Scene(),
    drafts = new Map();
  let renderer, model, draft, animation, dirty;
  let swimming = false,
    erasing = false,
    radius = 1,
    ink = 0xe45b31;
  let pointer = null,
    previousCell,
    beforeStroke,
    hover = null;
  const swatches = $("#pigments"),
    picker = $("#custom-ink");
  const customLabel = picker.parentElement;

  function chooseInk(value, label, active) {
    ink = Number.parseInt(value.slice(1), 16);
    $("#pigment-name").textContent = label;
    for (const b of swatches.querySelectorAll("button"))
      b.setAttribute("aria-pressed", String(b === active));
    customLabel.classList.toggle("selected", active === picker);
    if (active === picker) customLabel.style.setProperty("--pigment", value);
    chooseTool(false);
  }
  const pigments = [];
  for (const [label, value] of palette) {
    const b = document.createElement("button");
    b.type = "button";
    b.title = label;
    b.setAttribute("aria-label", label);
    b.setAttribute("aria-pressed", String(label === palette[0][0]));
    b.style.setProperty("--pigment", value);
    listen(b, "click", () => chooseInk(value, label, b));
    swatches.insertBefore(b, customLabel);
    pigments.push(b);
  }
  $("#pigment-name").textContent = palette[0][0];
  listen(picker, "input", () =>
    chooseInk(picker.value, picker.value.toUpperCase(), picker),
  );
  listen(picker, "click", () =>
    chooseInk(picker.value, picker.value.toUpperCase(), picker),
  );

  function chooseTool(useEraser) {
    erasing = useEraser;
    $("#brush").setAttribute("aria-pressed", String(!erasing));
    $("#eraser").setAttribute("aria-pressed", String(erasing));
    if (swimming) setMode(false);
    cursor.classList.toggle("erasing", erasing);
  }
  $("#brush").onclick = () => chooseTool(false);
  $("#eraser").onclick = () => chooseTool(true);
  $("#fill").onclick = () => {
    setMode(false);
    if ([...model.occupied].every((cell) => draft.marks[cell] === ink)) return;
    beforeStroke = { ...draft.marks };
    draft.marks = Object.fromEntries(
      [...model.occupied].map((cell) => [cell, ink]),
    );
    finishStroke();
    syncPaint();
  };
  for (const b of dialog.querySelectorAll("[data-radius]"))
    b.onclick = () => {
      radius = Number(b.dataset.radius);
      for (const other of dialog.querySelectorAll("[data-radius]"))
        other.setAttribute("aria-pressed", String(other === b));
      setMode(false);
    };
  function updateTip() {
    $("#paint-tip").textContent = swimming
      ? "Swimming with your current markings."
      : canvas.matches(":focus-visible")
      ? "Use arrow keys to move and Space to paint."
      : "Drag on the koi to paint.";
  }
  listen(canvas, "focus", updateTip);
  function setMode(swim) {
    finishStroke();
    swimming = swim;
    $("#paint-view").setAttribute("aria-pressed", String(!swim));
    $("#swim-view").setAttribute("aria-pressed", String(swim));
    updateTip();
    canvas.style.cursor = swim ? "default" : "crosshair";
    cursor.hidden = true;
    hover = null;
    if (model) {
      model.fish.position.set(0, 0, 0);
      model.fish.rotation.y = 0;
      model.fish.material.uniforms.tailMotion.value = swim ? 1 : 0;
    }
    dirty = true;
  }
  $("#paint-view").onclick = () => setMode(false);
  $("#swim-view").onclick = () => setMode(true);
  function syncHistory() {
    $("#undo").disabled = !draft?.past.length;
    $("#redo").disabled = !draft?.future.length;
  }
  function syncPaint() {
    model.paint(draft.marks);
    dirty = true;
    syncHistory();
  }
  function travel(redo) {
    finishStroke();
    if (!draft) return;
    const from = redo ? draft.future : draft.past,
      to = redo ? draft.past : draft.future;
    if (!from.length) return;
    to.push(draft.marks);
    draft.marks = from.pop();
    syncPaint();
  }
  $("#undo").onclick = () => travel(false);
  $("#redo").onclick = () => travel(true);
  function destroyModel() {
    if (!model) return;
    scene.remove(model.fish);
    model.fish.geometry.dispose();
    model.fish.material.dispose();
    model = null;
  }
  function select(key) {
    finishStroke();
    source.value = key;
    draft = drafts.get(key);
    nameInput.setCustomValidity("");
    destroyModel();
    model = koiBody(draft.template);
    scene.add(model.fish);
    nameInput.value = draft.name;
    $("#name-suggestion").textContent = "";
    $("#studio-error").hidden = true;
    setMode(false);
    syncPaint();
  }
  function fillSources() {
    source.replaceChildren();
    templates.forEach((template, i) => {
      const key = String(i);
      source.add(new Option(templateNames[template.coatIndex], key));
      drafts.set(key, { template, name: "", marks: {}, past: [], future: [] });
    });
    select(source.options[0].value);
  }
  source.onchange = () => select(source.value);
  function syncName() {
    draft.name = nameInput.value;
    nameInput.setCustomValidity("");
  }
  listen(nameInput, "input", syncName);
  listen($("#random-name"), "click", () => {
    const prefixes = koiNamePrefixes.filter(
      (prefix) => !nameInput.value.startsWith(prefix),
    );
    nameInput.value = uniqueNamesGenerator({
      dictionaries: [prefixes, koiNameEndings],
      separator: "",
    });
    syncName();
    $("#name-suggestion").textContent = `Suggested name: ${draft.name}.`;
  });

  function size() {
    if (!renderer || !dialog.open) return;
    const { width, height } = canvas.getBoundingClientRect();
    if (!width || !height) return;
    const aspect = width / height,
      span = Math.max(1.62, 0.71 * aspect);
    camera.left = -span / 2;
    camera.right = span / 2;
    camera.top = span / (2 * aspect);
    camera.bottom = -camera.top;
    camera.updateProjectionMatrix();
    // Use the same crisp splat coverage as the pond, with room to inspect a brush stroke.
    renderer.setSize(Math.round(width / 2), Math.round(height / 2), false);
    dirty = true;
  }
  const resize = new ResizeObserver(size);
  resize.observe(canvas);
  function frame(now) {
    if (!dialog.open) return;
    if (swimming) {
      const t = now / 1000;
      model.bend(t * 6);
      model.fish.position.set(
        Math.sin(t * 0.8) * 0.045,
        0,
        Math.cos(t) * 0.027,
      );
      model.fish.rotation.y = Math.sin(t * 0.8) * 0.09;
    }
    if (dirty || swimming) {
      renderer.render(scene, camera);
      dirty = false;
    }
    animation = requestAnimationFrame(frame);
  }

  function pointCell(clientX, clientY) {
    const r = canvas.getBoundingClientRect();
    const x =
      camera.position.x +
      camera.left +
      ((clientX - r.left) / r.width) * (camera.right - camera.left);
    const z =
      camera.position.z -
      camera.top +
      ((clientY - r.top) / r.height) * (camera.top - camera.bottom);
    return [
      Math.floor((x - coatGrid.left) / coatGrid.step),
      Math.floor((z - coatGrid.top) / coatGrid.step),
    ];
  }
  function showCursor(cell) {
    const [col, row] = cell,
      r = canvas.getBoundingClientRect(),
      units = r.width / (camera.right - camera.left);
    const x = coatGrid.left + (col + 0.5) * coatGrid.step,
      z = coatGrid.top + (row + 0.5) * coatGrid.step;
    cursor.style.left = (x - camera.position.x - camera.left) * units + "px";
    cursor.style.top = (z - camera.position.z + camera.top) * units + "px";
    cursor.style.width = cursor.style.height =
      (2 * radius + 1) * coatGrid.step * units + "px";
    cursor.hidden = swimming;
    hover = cell;
  }
  function stamp(col, row) {
    let changed = false;
    for (let dy = -radius; dy <= radius; dy++)
      for (let dx = -radius; dx <= radius; dx++) {
        if (dx * dx + dy * dy > (radius + 0.35) ** 2) continue;
        const x = col + dx,
          y = row + dy;
        if (x < 0 || x >= coatGrid.columns || y < 0 || y >= coatGrid.rows)
          continue;
        const cell = y * coatGrid.columns + x;
        if (!model.occupied.has(cell)) continue;
        if (
          erasing ? draft.marks[cell] === undefined : draft.marks[cell] === ink
        )
          continue;
        if (!beforeStroke) beforeStroke = { ...draft.marks };
        if (erasing) delete draft.marks[cell];
        else draft.marks[cell] = ink;
        changed = true;
      }
    return changed;
  }
  function drawTo(cell) {
    const [x, y] = cell,
      [startX, startY] = previousCell ?? cell;
    const steps = Math.max(1, Math.abs(x - startX), Math.abs(y - startY));
    let changed = false;
    for (let i = 1; i <= steps; i++) {
      const edited = stamp(
        Math.round(startX + ((x - startX) * i) / steps),
        Math.round(startY + ((y - startY) * i) / steps),
      );
      changed ||= edited;
    }
    previousCell = cell;
    if (changed) syncPaint();
  }
  function finishStroke() {
    if (beforeStroke) {
      draft.past.push(beforeStroke);
      if (draft.past.length > 60) draft.past.shift();
      draft.future = [];
      beforeStroke = null;
      syncHistory();
    }
    pointer = null;
    previousCell = null;
  }
  listen(canvas, "pointerdown", (e) => {
    if (swimming || e.button !== 0 || pointer !== null) return;
    e.preventDefault();
    canvas.focus({ preventScroll: true });
    pointer = e.pointerId;
    canvas.setPointerCapture(pointer);
    const cell = pointCell(e.clientX, e.clientY);
    showCursor(cell);
    drawTo(cell);
  });
  listen(canvas, "pointermove", (e) => {
    if (swimming || (pointer !== null && pointer !== e.pointerId)) return;
    const cell = pointCell(e.clientX, e.clientY);
    showCursor(cell);
    if (pointer === e.pointerId) drawTo(cell);
  });
  for (const type of ["pointerup", "pointercancel", "lostpointercapture"])
    listen(canvas, type, (e) => {
      if (pointer === e.pointerId) finishStroke();
      if (e.pointerType === "touch") cursor.hidden = true;
    });
  listen(canvas, "pointerleave", () => {
    cursor.hidden = true;
  });
  listen(canvas, "blur", () => {
    updateTip();
    cursor.hidden = true;
  });
  listen(canvas, "keydown", (e) => {
    if (swimming) return;
    const [col, row] = hover ?? [12, 8];
    const offsets = {
      ArrowLeft: [-1, 0],
      ArrowRight: [1, 0],
      ArrowUp: [0, -1],
      ArrowDown: [0, 1],
    };
    if (offsets[e.key]) {
      e.preventDefault();
      const [dx, dy] = offsets[e.key];
      showCursor([
        Math.max(0, Math.min(coatGrid.columns - 1, col + dx)),
        Math.max(0, Math.min(coatGrid.rows - 1, row + dy)),
      ]);
    } else if (e.key === " ") {
      e.preventDefault();
      showCursor([col, row]);
      drawTo([col, row]);
      finishStroke();
    }
  });
  listen(dialog, "keydown", (e) => {
    if (
      (e.metaKey || e.ctrlKey) &&
      e.key.toLowerCase() === "z" &&
      !(
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement
      )
    ) {
      e.preventDefault();
      travel(e.shiftKey);
    }
  });
  function open() {
    if (dialog.open) return;
    dialog.showModal();
    if (!renderer) {
      try {
        renderer = new THREE.WebGLRenderer({
          canvas,
          alpha: true,
          antialias: false,
        });
        renderer.setClearColor(0, 0);
      } catch {
        $("#studio-error").textContent =
          "The koi preview could not start. Reload the garden to try again.";
        $("#studio-error").hidden = false;
        fields.disabled = fields.inert = true;
        return;
      }
    }
    $("#release").disabled = false;
    fillSources();
    size();
    animation = requestAnimationFrame(frame);
  }
  const fields = $("fieldset");
  let lastSubmission,
    releaseId,
    saving = false;
  function closeStudio() {
    if (saving) return;
    dialog.close();
    dismiss();
  }
  $("#close-studio").onclick = closeStudio;
  listen(dialog, "cancel", (event) => {
    event.preventDefault();
    closeStudio();
  });
  $("form").onsubmit = async (event) => {
    event.preventDefault();
    if (fields.disabled || !model) return;
    finishStroke();
    const name = draft.name.trim();
    if (!name) {
      nameInput.setCustomValidity("Give your koi a name.");
      nameInput.reportValidity();
      return;
    }
    const design = {
      name,
      creator: $("#guestbook-creator").value.trim() || null,
      message: $("#guestbook-message").value.trim() || null,
      template: { ...draft.template },
      marks: { ...draft.marks },
    };
    // A retry of the same painting reuses its release ID.
    const submission = JSON.stringify(design);
    if (submission !== lastSubmission) releaseId = crypto.randomUUID();
    lastSubmission = submission;
    saving = fields.disabled = fields.inert = true;
    $("#close-studio").disabled = true;
    $("#release-label").textContent = "Releasing…";
    $("#studio-error").hidden = true;
    try {
      await release({ ...design, id: releaseId });
      if (!events.signal.aborted) {
        dialog.close();
        dismiss();
      }
    } catch {
      $("#studio-error").textContent =
        "Your koi couldn’t be released. Your painting is here. Try again.";
      $("#studio-error").hidden = false;
    } finally {
      saving = fields.disabled = fields.inert = false;
      $("#close-studio").disabled = false;
      $("#release-label").textContent = "Release into pond";
    }
  };
  fields.disabled = fields.inert = false;
  open();
  return () => {
    events.abort();
    resize.disconnect();
    cancelAnimationFrame(animation);
    destroyModel();
    renderer?.dispose();
    pigments.forEach((button) => button.remove());
    dialog.close();
  };
}
