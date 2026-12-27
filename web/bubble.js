'use strict';

// Coordinates are fractions of the free space around the measured balloon.
// This keeps an edge-aligned balloon on that edge when the dialogue wraps.
const defaultBubble = Object.freeze({ x: 1, y: 0 });
function boundBubble(position) {
  const { x, y } = position || defaultBubble;
  const clamp = (v, fallback) => (Number.isFinite(v) ? Math.max(0, Math.min(1, v)) : fallback);
  return { x: clamp(x, 1), y: clamp(y, 0) };
}
function bubbleLayout(c, line, position) {
  const pos = boundBubble(position);
  c.save();
  c.font = '650 35px Pretendard, sans-serif';
  const lines = linesOf(c, line, 500);
  const width = Math.max(0, ...lines.map((x) => c.measureText(x).width)) + 72;
  const height = lines.length * 46 + 40;
  c.restore();
  const dx = 800 - 76 - width,
    dy = 800 - 90 - height;
  return { lines, width, height, dx, dy, left: 38 + pos.x * dx, top: 45 + pos.y * dy };
}

// Old projects store a single line and position. Edits work on copies so
// closing either dialog has no side effects.
function panelBubbles(p) {
  return p.bubbles?.length ? p.bubbles : [{ text: p.line || '', ...boundBubble(p.bubble) }];
}
function dialogue(p) {
  return panelBubbles(p)
    .map((b) => b.text)
    .filter(Boolean)
    .join('\n');
}
function saveBubbles(panel, items) {
  const bubbles = items.map((b) => ({ ...b, text: b.text.trim() })).filter((b) => b.text);
  // Mirror the first line for readers from before multi-balloon editing.
  panel.line = bubbles[0]?.text || '';
  if (bubbles.length) panel.bubble = boundBubble(bubbles[0]);
  if (bubbles.length > 1 || bubbles[0]?.tail) panel.bubbles = bubbles;
  else delete panel.bubbles;
  return panel;
}
const clampTo = (v, min, max) => Math.min(max, Math.max(min, v));
const sides = {
  top: { x: 0, y: -1 },
  bottom: { x: 0, y: 1 },
  left: { x: -1, y: 0 },
  right: { x: 1, y: 0 },
};
function tailEdge(box, side) {
  const { left, top, width, height } = box;
  const normal = sides[side];
  const horizontal = normal.y !== 0;
  const size = horizontal ? width : height;
  const radius = Math.min(36, width * 0.27, height * 0.27);
  const half = Math.min(22, size * 0.1);
  const margin = radius + half;
  return {
    normal,
    horizontal,
    half,
    margin,
    size,
    start: horizontal ? left : top,
    edge: horizontal ? (side === 'top' ? top : top + height) : side === 'left' ? left : left + width,
  };
}
function tailGeometry(box, tail) {
  if (tail?.side === 'none') return null;
  const { left, top, width, height } = box;
  const side = tail?.side || (top + height / 2 > 400 ? 'top' : 'bottom');
  const { horizontal, half, size, margin, start, edge, normal } = tailEdge(box, side);
  const at = clampTo(tail?.at ?? 0.5, 0, 1);
  const along = start + margin + at * (size - 2 * margin);
  const length = clampTo(tail?.length ?? 38, 24, normal.x + normal.y < 0 ? edge - 9 : 791 - edge);
  const offset =
    tail?.offset ?? (horizontal ? (left + width / 2 < 400 ? 1 : -1) * Math.min(width * 0.15, 54) : 0);
  const xy = (a, b) => (horizontal ? { x: a, y: b } : { x: b, y: a });
  const sign = normal.x + normal.y;
  return {
    side,
    at,
    anchor: xy(along, edge),
    tip: xy(clampTo(along + offset, 9, 791), edge + sign * length),
    first: xy(along - half, edge - sign * 3),
    last: xy(along + half, edge - sign * 3),
  };
}
function closestEdge(box, point) {
  const { left, top, width, height } = box;
  const distances = {
    left: left - point.x,
    right: point.x - left - width,
    top: top - point.y,
    bottom: point.y - top - height,
  };
  return Object.keys(distances).reduce((a, b) => (distances[a] > distances[b] ? a : b));
}
function moveTail(box, original, part, point) {
  // Snap the root to the rim. Crossing the body with the tip can flip
  // the tail, but a diagonal tip keeps the current edge when possible.
  const n = sides[original.side];
  const projection = (point.x - original.anchor.x) * n.x + (point.y - original.anchor.y) * n.y;
  const side = part === 'tip' && projection > 0 ? original.side : closestEdge(box, point);
  const { horizontal, margin, size, start, normal } = tailEdge(box, side);
  const span = size - 2 * margin;
  const at =
    part === 'tip' && side === original.side
      ? original.at
      : clampTo(((horizontal ? point.x : point.y) - start - margin) / span, 0, 1);
  const { anchor } = tailGeometry(box, { side, at });
  if (part === 'anchor' && side !== original.side) {
    return {
      side,
      at,
      offset: 0,
      length: Math.hypot(original.tip.x - original.anchor.x, original.tip.y - original.anchor.y),
    };
  }
  const target = part === 'tip' ? point : original.tip;
  const dx = target.x - anchor.x,
    dy = target.y - anchor.y;
  return { side, at, length: Math.max(24, dx * normal.x + dy * normal.y), offset: horizontal ? dx : dy };
}
function bubble(c, item) {
  const box = bubbleLayout(c, item.text, item);
  const { lines, width, height, left, top } = box;
  const tail = tailGeometry(box, item.tail);
  c.save();
  c.scale(c.canvas.width / 800, c.canvas.height / 800);
  c.font = '650 35px Pretendard, sans-serif';
  c.lineWidth = 5;
  c.strokeStyle = '#232533';
  c.lineJoin = 'round';
  c.fillStyle = 'white';
  const body = new Path2D();
  body.roundRect(left, top, width, height, Math.min(36, width * 0.27, height * 0.27));
  c.stroke(body);
  if (tail) {
    const triangle = new Path2D();
    triangle.moveTo(tail.first.x, tail.first.y);
    triangle.lineTo(tail.tip.x, tail.tip.y);
    triangle.lineTo(tail.last.x, tail.last.y);
    c.stroke(triangle);
    c.fill(triangle);
  }
  c.fill(body);
  c.fillStyle = '#202236';
  c.textAlign = 'center';
  lines.forEach((v, j) => c.fillText(v, left + width / 2, top + 55 + j * 46));
  c.restore();
  return { ...box, tail };
}
function paintBubbles(c, items) {
  return items.map((item) => (item.text.trim() ? bubble(c, item) : null));
}
function nextBubblePosition(items) {
  const points = [
    [1, 0],
    [0, 0],
    [1, 1],
    [0, 1],
    [0, 0.5],
    [1, 0.5],
    [0.5, 0.25],
    [0.5, 0.75],
  ];
  const scores = points.map(([x, y]) => Math.min(...items.map((b) => Math.hypot(b.x - x, b.y - y))));
  const [x, y] = points[scores.indexOf(Math.max(...scores))];
  return { x, y };
}
function bubbleFields(i) {
  return `<div class="dialogueList" id="dialogues${i}"><div class="row"><strong>말풍선</strong><div class="spacer"></div><button class="link addBubble">${icon('plus')}말풍선 추가</button></div><div class="lineRows"></div></div>`;
}
function tailControls() {
  return `<div class="tailBar"><span>꼬리</span>${[
    ['auto', '자동'],
    ['top', '↑'],
    ['bottom', '↓'],
    ['left', '←'],
    ['right', '→'],
    ['none', '없음'],
  ]
    .map(
      ([side, label], idx) =>
        '<button data-side="' +
        side +
        '" aria-label="꼬리 ' +
        ['자동', '위', '아래', '왼쪽', '오른쪽', '없음'][idx] +
        '">' +
        label +
        '</button>',
    )
    .join('')}</div>`;
}

// Both the storyboard and the single-panel view edit the same dialogue list.
function bindBubbleEditor(i, p, preview = false) {
  const list = $('dialogues' + i),
    rows = list.querySelector('.lineRows');
  const items = structuredClone(panelBubbles(p));
  let selected = 0,
    repaint = () => {};
  function select(index) {
    selected = index;
    Array.from(rows.children).forEach((row, j) => row.classList.toggle('selected', j === index));
    repaint();
  }
  function inputAt(j) {
    return rows.children[j].querySelector('input');
  }
  function rebuild() {
    rows.replaceChildren();
    items.forEach((item, j) => {
      const row = document.createElement('div');
      row.className = 'lineRow';
      row.innerHTML = `<label for="line${i}${j ? '-' + j : ''}">${j + 1}</label><input id="line${i}${j ? '-' + j : ''}" aria-label="${j + 1}번 말풍선 대사" placeholder="대사를 입력하세요" maxlength="45"><button aria-label="${j + 1}번 말풍선 삭제" title="말풍선 삭제">${icon('close')}</button>`;
      rows.append(row);
      const field = inputAt(j);
      field.value = item.text;
      field.onfocus = field.onclick = () => select(j);
      field.oninput = () => {
        item.text = field.value;
        select(j);
      };
      row.querySelector('button').onclick = () => {
        items.splice(j, 1);
        if (!items.length) items.push({ text: '', ...defaultBubble });
        selected = Math.min(j, items.length - 1);
        rebuild();
        inputAt(selected).focus();
      };
    });
    select(selected);
  }
  list.querySelector('.addBubble').onclick = () => {
    items.push({ text: '', ...nextBubblePosition(items) });
    selected = items.length - 1;
    rebuild();
    inputAt(selected).focus();
  };
  if (preview) repaint = bindBubblePreview(i, items, () => selected, select);
  rebuild();
  return () => saveBubbles(takePanel(p, i), items);
}
function bindBubblePreview(i, items, getSelected, select) {
  const box = $('preview'),
    hint = $('dragHint'),
    canvas = canvasOf(1024),
    c = canvas.getContext('2d');
  const tools = document.querySelector('.tailBar');
  const legend = document.querySelector('.tailLegend');
  const outline = document.createElement('span');
  outline.className = 'balloonOutline';
  const handles = {};
  canvas.setAttribute('aria-describedby', 'dragHint');
  box.append(canvas, outline);
  for (const key of ['anchor', 'tip']) {
    const dot = document.createElement('span');
    dot.className = 'tailDot ' + key;
    dot.title = key === 'anchor' ? '꼬리가 시작되는 곳' : '꼬리 끝';
    box.append(dot);
    handles[key] = dot;
  }
  let layouts = [],
    base,
    drag;
  const pct = (n) => n / 8 + '%';
  function paint() {
    if (base) {
      c.clearRect(0, 0, 1024, 1024);
      c.drawImage(base, 0, 0);
      layouts = paintBubbles(c, items);
    }
    const idx = getSelected(),
      layout = layouts[idx];
    const side = items[idx].tail?.side || 'auto';
    for (const b of tools.querySelectorAll('button')) {
      b.setAttribute('aria-pressed', b.dataset.side === side);
    }
    outline.hidden = !layout;
    if (layout)
      Object.assign(outline.style, {
        left: pct(layout.left),
        top: pct(layout.top),
        width: pct(layout.width),
        height: pct(layout.height),
      });
    for (const [key, dot] of Object.entries(handles)) {
      dot.hidden = !layout?.tail;
      if (layout?.tail) {
        dot.style.left = pct(layout.tail[key].x);
        dot.style.top = pct(layout.tail[key].y);
      }
    }
    legend.hidden = !layout?.tail;
    hint.textContent = items[idx].text.trim()
      ? '말풍선을 드래그해 옮기세요.'
      : '대사를 입력하면 말풍선을 드래그할 수 있어요.';
  }
  for (const b of tools.querySelectorAll('button'))
    b.onclick = () => {
      const item = items[getSelected()];
      const side = b.dataset.side;
      if (side === 'auto') delete item.tail;
      else item.tail = { side, at: 0.5, length: 54, offset: 0 };
      paint();
    };
  function point(e) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) * 800) / rect.width,
      y: ((e.clientY - rect.top) * 800) / rect.height,
    };
  }
  function hit(pos) {
    const index = getSelected(),
      tail = layouts[index]?.tail;
    if (tail) {
      const d = (k) => Math.hypot(pos.x - tail[k].x, pos.y - tail[k].y);
      const part = d('anchor') < d('tip') ? 'anchor' : 'tip';
      if (d(part) <= (12 * 800) / canvas.clientWidth) return { index, part };
    }
    const inside = (r) =>
      r && pos.x >= r.left && pos.x <= r.left + r.width && pos.y >= r.top && pos.y <= r.top + r.height;
    // A covered balloon can be selected from its numbered text field.
    const target = inside(layouts[index]) ? index : layouts.findLastIndex(inside);
    return target === -1 ? null : { index: target, part: 'body' };
  }
  box.onpointerdown = (e) => {
    if (!e.isPrimary || e.button !== 0 || drag || !base) return;
    const start = point(e),
      target = hit(start);
    if (!target) return;
    const { index, part } = target;
    if (document.activeElement?.matches('.lineRow input')) document.activeElement.blur();
    select(index);
    const row = document.querySelector('.panelFields .lineRow.selected');
    const parent = row.parentElement;
    const delta = row.getBoundingClientRect().top - parent.getBoundingClientRect().top;
    if (delta < 0) parent.scrollTop += delta;
    else if (delta + row.offsetHeight > parent.clientHeight)
      parent.scrollTop += delta + row.offsetHeight - parent.clientHeight;
    const layout = layouts[index];
    drag = { id: e.pointerId, part, start, index, layout, position: boundBubble(items[index]) };
    box.setPointerCapture(e.pointerId);
    box.style.cursor = 'grabbing';
    e.preventDefault();
  };
  box.onpointermove = (e) => {
    const current = point(e);
    if (!drag) {
      box.style.cursor = hit(current) ? 'grab' : '';
      return;
    }
    if (e.pointerId !== drag.id) return;
    const { start, index, position, layout, part } = drag;
    const dx = current.x - start.x,
      dy = current.y - start.y;
    if (part === 'body') {
      Object.assign(
        items[index],
        boundBubble({ x: position.x + dx / layout.dx, y: position.y + dy / layout.dy }),
      );
    } else {
      const origin = layout.tail[part];
      items[index].tail = moveTail(layout, layout.tail, part, { x: origin.x + dx, y: origin.y + dy });
    }
    paint();
  };
  box.onlostpointercapture = (e) => {
    if (e.pointerId !== drag?.id) return;
    drag = null;
    box.style.cursor = '';
  };
  picture(w, i, false)
    .then((src) => {
      base = src;
      paint();
    })
    .catch(() => {
      box.textContent = '그림을 불러오지 못했어요.';
      hint.hidden = true;
    });
  return paint;
}
