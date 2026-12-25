import { bakeLayers, readBrain } from './shapes';

/** Downloads and shapes the dots away from the page, so the opening never stutters. */
self.onmessage = async ({ data: count }: MessageEvent<number>) => {
  try {
    const res = await fetch('/brain.bin');
    if (!res.ok) throw new Error(`brain.bin: ${res.status}`);
    const buf = await res.arrayBuffer();
    self.postMessage({ progress: 0.4 });
    const brain = readBrain(buf, count);
    const layers = bakeLayers(brain, (share) => self.postMessage({ progress: 0.4 + share * 0.6 }));
    self.postMessage({ ...brain, layers }, { transfer: [brain.position.buffer, brain.surface.buffer, layers.buffer] });
  } catch (e) {
    self.postMessage({ error: String(e) });
  }
};
