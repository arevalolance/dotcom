import * as THREE from "three";

// A shared height field keeps the wake at the spot where the tail displaced
// the water. New strokes can cut across older ones as a koi turns.
export function swimWaves(bounds) {
  const cell = 0.065;
  const left = bounds.min.x - 3 * cell,
    top = bounds.min.z - 3 * cell;
  const width = Math.ceil((bounds.max.x - left) / cell) + 4;
  const height = Math.ceil((bounds.max.z - top) / cell) + 4;
  let current = new Float32Array(width * height);
  let previous = new Float32Array(current.length);
  const pixels = new Uint8Array(current.length).fill(128);
  const texture = new THREE.DataTexture(pixels, width, height, THREE.RedFormat);
  texture.minFilter = texture.magFilter = THREE.LinearFilter;
  texture.needsUpdate = true;
  let elapsed = 0;
  let resting = true;

  function push(x, z, force) {
    const u = (x - left) / cell,
      v = (z - top) / cell;
    const col = Math.round(u),
      row = Math.round(v);
    if (col < 2 || col >= width - 2 || row < 2 || row >= height - 2) return;
    for (let j = -1; j <= 1; j++) {
      for (let i = -1; i <= 1; i++) {
        const dx = col + i - u,
          dz = row + j - v;
        previous[(row + j) * width + col + i] -=
          force * Math.max(0, 1 - (dx * dx + dz * dz) / 2.5);
      }
    }
  }

  function disturb(fish, speed, depth, dt) {
    resting = false;
    const x = Math.cos(fish.heading),
      z = Math.sin(fish.heading);
    const strength = speed * Math.exp(-1.9 * depth) * dt * 30;
    const bow = 0.4 * fish.scale,
      stern = -0.69 * fish.scale;
    push(fish.x + x * bow, fish.z + z * bow, 0.078 * strength);
    push(
      fish.x + x * (bow - 0.16),
      fish.z + z * (bow - 0.16),
      -0.078 * strength,
    );

    const beat = Math.sin(fish.tail - 4);
    const tailX = fish.x + x * stern - z * beat * 0.1 * fish.scale;
    const tailZ = fish.z + z * stern + x * beat * 0.1 * fish.scale;
    const side = 0.12 * fish.scale;
    push(tailX - z * side, tailZ + x * side, beat * strength * 0.13);
    push(tailX + z * side, tailZ - x * side, -beat * strength * 0.13);
  }

  function update(dt) {
    if (resting) return;
    elapsed += dt;
    if (elapsed < 1 / 30) return;
    while (elapsed >= 1 / 30) {
      elapsed -= 1 / 30;
      for (let row = 1; row < height - 1; row++) {
        const end = (row + 1) * width - 1;
        for (let k = row * width + 1; k < end; k++) {
          const h = current[k];
          const laplacian =
            current[k - 1] +
            current[k + 1] +
            current[k - width] +
            current[k + width] -
            4 * h;
          previous[k] =
            h + 0.97 * (h - previous[k]) + 0.069 * laplacian - 0.002 * h;
        }
      }
      [current, previous] = [previous, current];
    }
    resting = true;
    for (let k = 0; k < pixels.length; k++) {
      pixels[k] = Math.max(0, Math.min(255, Math.round(128 + current[k] * 85)));
      if (Math.abs(current[k]) + Math.abs(previous[k]) > 0.001) resting = false;
    }
    texture.needsUpdate = true;
  }

  return {
    texture,
    disturb,
    update,
    // The first sample sits at the centre of the first texel.
    mapping: new THREE.Vector4(
      left - cell / 2,
      top - cell / 2,
      1 / (width * cell),
      1 / (height * cell),
    ),
    texel: new THREE.Vector2(1 / width, 1 / height),
  };
}
