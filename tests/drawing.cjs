const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
const path = require('node:path');
const source = fs.readFileSync(path.join(__dirname, '../web/drawing.js'), 'utf8');

async function check() {
  const saved = [], attempts = [], retries = [];
  const ctx = vm.createContext({ connected: true });
  vm.runInContext(source, ctx);
  assert.equal(ctx.drawTime(3607000), '01:00:07');
  assert.equal(ctx.drawEstimate([], 1, 1000), '');
  assert.match(ctx.drawEstimate([], 4, 0), /첫 컷/);
  assert.equal(ctx.drawEstimate([40000, 60000], 2, 10000), '약 01:30 남음');
  assert.match(ctx.drawEstimate([10000], 2, 11000), /오래/);
  let writes = 0, disposed = false;
  Object.assign(ctx, {
    task: (_, fn) => fn(new AbortController().signal),
    save: async () => (++writes === 2 ? Error('disk') : undefined),
    drawingView: () => ({
      start() {}, advance() {},
      saved: (id) => saved.push(id),
      askRetry: async (e, onlySave) => { retries.push([e.message, onlySave]); return true; },
      dispose: () => { disposed = true; },
    }),
    pendingSave: false,
  });
  await ctx.drawingTask({
    indices: [0, 2, 5],
    generate: async (i) => {
      attempts.push(i);
      if (attempts.length === 2) throw Error('generation');
      return 'image' + i;
    },
  });
  assert.deepEqual(attempts, [0, 2, 2, 5]);
  assert.deepEqual(retries, [['generation', false], ['disk', true]]);
  assert.deepEqual(saved, ['image0', 'image2', 'image5']);
  assert.equal(writes, 4);
  assert(disposed);
  console.log('Drawing timers, batch estimate, partial redrawing, generation retry, and save-only retry passed');
}
check().catch((e) => { console.error(e); process.exitCode = 1; });
