import { Vector3 } from "three";
import { clamp, mix } from "./art.js";

const smooth = (u) => u * u * (3 - 2 * u);
const stance = 0.168;

// Footprints are in garden coordinates. A step moves one sandal between two
// prints; the other stays on its board, including during the quarter-turns.
export function bridgeWalk(bridgePosition) {
  const start = 0.035,
    stop = 0.75;
  const origin = new Vector3(...bridgePosition(0));
  const axis = new Vector3(...bridgePosition(1)).sub(origin);
  axis.y = 0;
  const length = axis.length();
  axis.normalize();
  const heading = Math.atan2(axis.x, axis.z);
  const facePond = heading - Math.PI / 2;
  const homeward = heading - Math.PI;
  const forward = new Vector3(Math.sin(facePond), 0, Math.cos(facePond));
  function footprint(t, yaw, side) {
    const point = new Vector3(...bridgePosition(t));
    point.x += side * stance * Math.cos(yaw);
    point.z -= side * stance * Math.sin(yaw);
    const deckT =
      ((point.x - origin.x) * axis.x + (point.z - origin.z) * axis.z) / length;
    point.y = bridgePosition(deckT)[1];
    return { point, yaw };
  }
  const first = [-1, 1].map((side) => footprint(start, heading, side));
  let prints = first,
    moving = 0,
    clock = 0;
  const steps = [];
  function record(next, swing, duration) {
    const end = clock + duration;
    steps.push({ from: prints, to: next, swing, start: clock, end });
    clock = end;
    prints = next;
  }
  function step(t, yaw, duration) {
    const next = prints.slice();
    next[moving] = footprint(t, yaw, moving ? 1 : -1);
    record(next, moving, duration);
    moving = 1 - moving;
  }
  function cross(from, to, yaw, beat) {
    const count = Math.max(1, Math.ceil((length * Math.abs(to - from)) / 0.46));
    for (let i = 1; i <= count; i++) step(mix(from, to, i / count), yaw, beat);
    step(to, yaw, beat * 0.8);
  }
  function turn(from, to) {
    for (const fraction of [0.5, 0.85, 1, 1]) {
      step(stop, mix(from, to, fraction), 0.26);
    }
  }
  // Start taking the first step while the entrance is still fading in.
  cross(start, stop, heading, 0.41);
  turn(heading, facePond);
  const pourStart = clock;
  record(prints, -1, 2.94);
  turn(facePond, homeward);
  cross(stop, start, homeward, 0.38);
  const finish = clock + 0.18;

  const feet = first.map(() => ({ point: new Vector3(), yaw: 0, roll: 0 }));
  const pose = {
    feet,
    center: new Vector3(),
    yaw: heading,
    sway: 0,
    rise: 0,
    twist: 0,
  };
  function sample(time) {
    const phase = steps.find((s) => time < s.end) ?? steps[steps.length - 1];
    const u = clamp((time - phase.start) / (phase.end - phase.start));
    const arc = Math.sin(Math.PI * u);
    pose.center.set(0, 0, 0);
    pose.yaw = 0;
    for (let i = 0; i < 2; i++) {
      const a = phase.from[i],
        b = phase.to[i],
        foot = feet[i];
      // The pelvis travels through contact, while the swing foot eases into
      // its next print with a brief double-support interval at each end.
      pose.center.addScaledVector(a.point, (1 - u) * 0.5);
      pose.center.addScaledVector(b.point, u * 0.5);
      pose.yaw += mix(a.yaw, b.yaw, smooth(u)) * 0.5;
      const swing = i === phase.swing ? clamp((u - 0.055) / 0.89) : 0;
      const lift = Math.sin(Math.PI * swing);
      const reach = a.point.distanceTo(b.point);
      foot.point.lerpVectors(a.point, b.point, smooth(swing));
      foot.point.y += lift * (0.055 + 0.12 * Math.min(1, reach));
      foot.yaw = mix(a.yaw, b.yaw, smooth(swing));
      foot.roll = lift * (0.28 - 0.54 * swing);
    }
    const load = phase.swing < 0 ? 0 : arc * (phase.swing === 0 ? 1 : -1);
    pose.sway = 0.054 * load;
    pose.rise = 0.032 * Math.abs(load);
    pose.twist = 0.1 * load;
    return pose;
  }
  return { sample, facePond, forward, along: axis, pourStart, finish };
}
