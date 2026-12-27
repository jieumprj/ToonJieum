// Run with node tests/bubble.cjs. No DOM or network needed.
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
const path = require('node:path');
const sandbox = {};
vm.runInNewContext(fs.readFileSync(path.join(__dirname, '../web/bubble.js'), 'utf8'), sandbox);
const { boundBubble, bubbleLayout } = sandbox;
const pos = boundBubble({ x: 0.32, y: 0.68 });
assert.equal(pos.x, 0.32);
assert.equal(pos.y, 0.68);
sandbox.linesOf = () => ['첫 줄', '둘째 줄', '셋째 줄'];
const ctx = {
  save() {},
  restore() {},
  measureText() {
    return { width: 500 };
  },
};
const r = bubbleLayout(ctx, '대사');
assert.equal(r.left + r.width, 762);
assert.equal(r.top, 45);
const bottom = bubbleLayout(ctx, '대사', { x: -1, y: 100 });
assert.equal(bottom.left, 38);
assert.equal(bottom.top + bottom.height, 755);
const placed = bubbleLayout(ctx, '대사', pos);
assert.equal(placed.left, 38 + 0.32 * placed.dx);
assert.equal(placed.top, 45 + 0.68 * placed.dy);
console.log('Speech bubble placement and bounds passed');
const { tailGeometry, moveTail, saveBubbles, panelBubbles, dialogue } = sandbox;
const legacy = { line: '안녕', bubble: { x: 0.25, y: 0.6 } };
const first = panelBubbles(legacy)[0];
assert.equal(first.text, legacy.line);
assert.equal(first.y, 0.6);
const panel = saveBubbles({}, [
  first,
  { text: '  ' },
  { text: '반가워!', x: 0.5, y: 0.4, tail: { side: 'none' } },
]);
assert.equal(dialogue(panel), '안녕\n반가워!');
assert.equal(panel.bubbles.length, 2);
assert.equal(panel.bubbles[0].x, 0.25);
const only = saveBubbles({ ...panel }, [panel.bubbles[1]]);
assert.equal(only.line, '반가워!');
assert.equal(panelBubbles(only)[0].tail.side, 'none');
assert.equal(dialogue(saveBubbles({ ...panel }, [])), '');
const box = { left: 200, top: 150, width: 315, height: 86 };
const tail = tailGeometry(box, { side: 'bottom', at: 0.5, length: 80, offset: 0 });
assert.equal(tail.anchor.y, 236);
assert.equal(tail.tip.y, 316);
const moved = tailGeometry(box, moveTail(box, tail, 'anchor', { x: 250, y: 236 }));
assert(moved.anchor.x < tail.anchor.x);
assert.equal(moved.tip.x, tail.tip.x);
assert.equal(moved.tip.y, tail.tip.y);
assert.equal(tailGeometry(box, { side: 'none' }), null);
for (const [side, x, y] of [
  ['left', 70, 190],
  ['right', 730, 190],
  ['top', 284, 10],
  ['bottom', 230, 720],
]) {
  const next = tailGeometry(box, moveTail(box, tail, 'tip', { x, y }));
  assert.equal(next.side, side);
  assert.equal(next.tip.x, x);
  assert.equal(next.tip.y, y);
  for (const edge of [r, bottom]) {
    const clamped = tailGeometry(edge, { side, at: 1, length: 2000, offset: -3000 });
    assert(clamped.tip.x >= 9 && clamped.tip.x <= 791 && clamped.tip.y >= 9 && clamped.tip.y <= 791);
  }
}
console.log('Multiple lines, custom tails and compatibility passed');
