// A fetch that reads the built data from disk and counts what a browser would have downloaded.
import { readFile } from 'node:fs/promises';
import { gzipSync } from 'node:zlib';
export const DATA = new URL('../out/', import.meta.url).pathname;
export function disk() {
  const log = [];
  const get = async (path) => {
    path = path.split('?')[0];
    try { const b = await readFile(path); log.push([path.replace(DATA, ''), gzipSync(b).length]); return { ok: true, json: async () => JSON.parse(b) }; } catch { return { ok: false, status: 404 }; }
  };
  return { get, log, take() { const l = log.splice(0); return { files: l.length, kb: Math.round(l.reduce((n, x) => n + x[1], 0) / 1024), names: l.map((x) => x[0]) }; } };
}
