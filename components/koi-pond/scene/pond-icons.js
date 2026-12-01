import { Splats } from "./art.js";

const palette = {
  "#": 0x65503b,
  d: 0x9a7955,
  f: 0xb9956d,
  e: 0xe9cfa6,
  p: 0xf9e7c1,
  L: 0xfff6d9,
  r: 0xc64b34,
  R: 0x98442e,
};

function pixelIcon(rows, options) {
  const splats = new Splats();
  const unit = 1 / rows[0].length;
  rows.forEach((row, z) => {
    Array.from(row).forEach((cell, x) => {
      if (cell === ".") return;
      splats.add(
        (x - (row.length - 1) / 2) * unit,
        0,
        (z - (rows.length - 1) / 2) * unit,
        0.85 * unit, 0.15 * unit, 0.85 * unit,
        palette[cell],
      );
    });
  });
  return splats.mesh(options);
}

export function guestLetter() {
  const mesh = pixelIcon([
    ".#######.",
    "#LpppppL#",
    "#efLpLfe#",
    "#eefrfee#",
    "#eppRppe#",
    ".ddddddd.",
  ], { fade: true });
  mesh.rotation.y = 0.13;
  mesh.material.depthTest = false;
  // Keep the letter readable when its koi passes beneath the bridge.
  mesh.renderOrder = 5;
  mesh.visible = false;
  return mesh;
}

export function studioBrush() {
  return pixelIcon([
    ".......e#",
    "......ep#",
    ".....ep#.",
    "....ep#..",
    "...LL#...",
    "..rpf....",
    ".Rrr#....",
    ".rr#.....",
    "R##......",
  ]);
}
