import * as THREE from "three";
import { skies } from "../viewer-skies";

export function createViewerSky(scene, initial) {
  const textures = new Map();
  const loader = new THREE.TextureLoader();
  const clear = new THREE.Color();
  let selected = initial;
  let disposed = false;

  // The far-plane wash only passes over pixels with garden geometry in the depth buffer.
  // The illustrated sky keeps its own palette; the pond picks up evening light.
  const wash = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
    uniforms: { tint: { value: new THREE.Color() }, strength: { value: 0 } },
    vertexShader: 'void main() { gl_Position = vec4(position.xy, 1., 1.); }',
    fragmentShader: `
      uniform vec3 tint;
      uniform float strength;
      void main() {
        gl_FragColor = vec4(tint, strength);
        #include <colorspace_fragment>
      }`,
    transparent: true,
    depthWrite: false,
    depthFunc: THREE.GreaterDepth,
  }));
  wash.frustumCulled = false;
  wash.renderOrder = 100;
  scene.add(wash);

  for (const sky of skies) {
    if (!sky.panorama) continue;
    const texture = loader.load(sky.panorama, (loaded) => {
      if (!disposed && selected === sky) scene.background = loaded;
    });
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.wrapS = THREE.RepeatWrapping;
    texture.minFilter = texture.magFilter = THREE.NearestFilter;
    texture.generateMipmaps = false;
    textures.set(sky, texture);
  }

  function select(sky) {
    selected = sky;
    const texture = textures.get(sky);
    scene.background = texture?.image ? texture : clear.setHex(sky.base);
    wash.visible = sky.strength > 0;
    wash.material.uniforms.tint.value.setHex(sky.tint);
    wash.material.uniforms.strength.value = sky.strength;
  }
  select(initial);

  return {
    select,
    frame(azimuth, polar, aspect) {
      const texture = textures.get(selected);
      if (!texture?.image) return;
      const height = THREE.MathUtils.lerp(0.96, 0.74, THREE.MathUtils.smoothstep(aspect, 0.65, 1.4));
      const width = height * aspect * texture.image.height / texture.image.width;
      const elevation = 1 - polar / (Math.PI / 2);
      // Pan one seamless revolution with the camera. Looking down raises the distant ridge.
      const center = 0.54 - azimuth / (Math.PI * 2);
      texture.repeat.set(width, height);
      texture.offset.set(center - width / 2, (1 - height) * (0.92 - 0.89 * elevation));
    },
    dispose() {
      disposed = true;
      scene.background = null;
      for (const texture of textures.values()) texture.dispose();
      // The garden disposes the wash mesh with the rest of the scene.
    },
  };
}
