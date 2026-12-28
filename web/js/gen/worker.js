// Builds Endless levels off the main thread, so the race never stutters.
import { endlessLevel } from './endless.js';

onmessage = ({ data: n }) => {
  // No number has ever failed to give a level, but the race must not stop if one does.
  let level = null;
  for (let k = 0; !level; k++) level = endlessLevel(n + k * 10_000_019);
  postMessage({ n, level });
};
