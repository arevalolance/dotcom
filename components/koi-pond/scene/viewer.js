import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { createGarden } from "./garden.js";
import { createViewerSky } from "./viewer-sky.js";

import { shots } from "../viewer-shots";

export function createViewer(canvas, fish, onManual, initialSky) {
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 100);
  const garden = createGarden(canvas, fish);
  const sky = createViewerSky(garden.scene, initialSky);
  const controls = new OrbitControls(camera, canvas);
  controls.maxPolarAngle = THREE.MathUtils.degToRad(75);
  controls.minZoom = 0.65;
  controls.maxZoom = 4;
  controls.enablePan = false;
  controls.rotateSpeed = 0.6;
  controls.autoRotateSpeed = 0.55;
  const radius = 26;
  const offset = new THREE.Vector3();
  const angles = new THREE.Spherical();
  const target = new THREE.Vector3();
  let moving, orbiting = false;
  let width = 1, aspect = 1;
  function pose(center, theta, phi, zoom) {
    controls.target.copy(center);
    offset.setFromSphericalCoords(radius, phi, theta);
    camera.position.copy(center).add(offset);
    camera.zoom = zoom;
    camera.updateProjectionMatrix();
  }
  function selectShot(shot, immediate = false) {
    const theta = THREE.MathUtils.degToRad(shot.azimuth);
    const phi = Math.max(0.00001, THREE.MathUtils.degToRad(90 - shot.elevation));
    const center = new THREE.Vector3(...shot.target);
    if (immediate || garden.motionPreference.matches) {
      moving = null;
      pose(center, theta, phi, shot.zoom);
      controls.update(0);
      return;
    }
    angles.setFromVector3(offset.copy(camera.position).sub(controls.target));
    const turn = THREE.MathUtils.euclideanModulo(theta - angles.theta + Math.PI, 2 * Math.PI) - Math.PI;
    moving = {
      elapsed: 0, from: controls.target.clone(), center,
      theta: angles.theta, turn, fromPhi: angles.phi, phi, fromZoom: camera.zoom, zoom: shot.zoom,
    };
  }
  function manual() {
    moving = null;
    onManual();
  }
  controls.addEventListener("start", manual);
  function key(event) {
    if (event.altKey || event.metaKey || event.ctrlKey) return;
    const step = Math.PI / 24;
    switch (event.key) {
      case "ArrowLeft": controls.rotateLeft(step); break;
      case "ArrowRight": controls.rotateLeft(-step); break;
      case "ArrowUp": controls.rotateUp(step); break;
      case "ArrowDown": controls.rotateUp(-step); break;
      case "+": case "=": controls.dollyIn(0.88); break;
      case "-": controls.dollyOut(0.88); break;
      default: return;
    }
    event.preventDefault();
    manual();
  }
  canvas.addEventListener("keydown", key);
  selectShot(shots[0], true);
  const stop = garden.start(camera, {
    pixelWidth: 900,
    resize(w, h) {
      width = w;
      aspect = w / h;
      const height = Math.max(13.6, 18.8 / aspect);
      camera.top = height / 2;
      camera.bottom = -height / 2;
      camera.right = height * aspect / 2;
      camera.left = -camera.right;
      camera.updateProjectionMatrix();
    },
    frame(dt) {
      garden.update(dt);
      if (moving) {
        const m = moving;
        m.elapsed += dt;
        const t = garden.motionPreference.matches ? 1 : Math.min(1, m.elapsed / 1.35);
        const u = t * t * (3 - 2 * t);
        pose(target.lerpVectors(m.from, m.center, u), m.theta + m.turn * u,
          THREE.MathUtils.lerp(m.fromPhi, m.phi, u), THREE.MathUtils.lerp(m.fromZoom, m.zoom, u));
        if (t === 1) moving = null;
      }
      controls.autoRotate = orbiting && !moving;
      controls.update(dt);
      sky.frame(controls.getAzimuthalAngle(), controls.getPolarAngle(), aspect);
      garden.sizeWildlife((camera.right - camera.left) / (width * camera.zoom));
    },
  });
  return {
    selectShot,
    setSky(choice) {
      sky.select(choice);
    },
    setOrbit(enabled) { orbiting = enabled; },
    dispose() {
      stop();
      canvas.removeEventListener("keydown", key);
      controls.dispose();
      sky.dispose();
      garden.dispose();
    },
  };
}
