import { makeKernel } from './kernel.js';
import { addImage } from './image.js';
import { addMesh, meshReady } from './meshops.js';
import { addSplit } from './split.js';
export async function createCore(wasm, fonts) { await meshReady; const K = makeKernel(wasm, fonts); addImage(K); addMesh(K); addSplit(K); return K; }
export const defaults = tool => { const o = {}; for (const u of tool.ui) if (u.k) o[u.k] = structuredClone(u.def); return o; };
