// A few worker threads for the parts of the build that need nothing but their own input:
// sorting names into families, and compressing (to measure) and writing files.
import { availableParallelism } from 'node:os';
import { Worker, isMainThread, parentPort } from 'node:worker_threads';
import { writeFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { families } from './families.mjs';

const JOBS = {
  write: ({ path, text }) => { writeFileSync(path, text); return gzipSync(text, { level: 6 }).length; },
  families: ({ list }) => list.map(({ names, land }) => JSON.stringify(families(names, { land }).map((f) => f.map((x) => [x.name, x.langs.join(' ')])))),
};
if (!isMainThread && parentPort) parentPort.on('message', ({ n, job, input }) => { try { parentPort.postMessage({ n, out: JOBS[job](input) }); } catch (e) { parentPort.postMessage({ n, error: String(e?.stack ?? e) }); } });

/** pool().run('families', { list }) → a promise; end() when the last one is in. */
export function pool(size = Math.max(1, Math.min(8, availableParallelism() - 2))) {
  const waiting = new Map(); let n = 0;
  const workers = Array.from({ length: size }, () => {
    const w = new Worker(new URL(import.meta.url));
    w.on('message', (m) => { const [ok, no] = waiting.get(m.n); waiting.delete(m.n); if (m.error) no(new Error(m.error)); else ok(m.out); });
    w.on('error', (e) => { throw e; });
    return w;
  });
  return { run: (job, input) => new Promise((ok, no) => { waiting.set(++n, [ok, no]); workers[n % size].postMessage({ n, job, input }); }), end: () => Promise.all(workers.map((w) => w.terminate())) };
}
