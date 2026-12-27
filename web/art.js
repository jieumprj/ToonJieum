'use strict';
const styleBook = {
  '컬러 웹툰': { guide: '깔끔한 외곽선과 선명한 색, 부드러운 그라데이션', shirt: '#6275df' },
  '흑백 만화': { guide: '흑백 잉크 선과 촘촘한 스크린톤, 강한 명암 대비', shirt: '#eee', night: true },
  수채화: {
    guide: '종이 위로 물감이 번지는 투명한 채색과 부드러운 윤곽',
    shirt: '#ee8876',
    scene: 'sea',
  },
  파스텔: {
    guide: '포근한 솜사탕 색조와 색연필 결, 옅은 그림자',
    shirt: '#cc9eea',
    ink: '#735776',
    hair: '#ab7888',
    sky: ['#b5d5ff', '#ffe0ea', '#fffbd3'],
    city: ['#d6bbf4', '#8bb9d7'],
  },
  '셀 애니': {
    guide: '또렷한 펜 선과 선명한 원색, 경계가 분명한 셀 음영',
    shirt: '#ee4237',
    ink: '#121731',
    hair: '#192746',
    sky: ['#1074ef', '#27dafa', '#f8fadb'],
    city: ['#5878cf', '#2c4893'],
  },
  느와르: {
    guide: '짙은 먹빛 그림자, 비스듬한 역광, 절제된 붉은 포인트',
    shirt: '#a92337',
    night: true,
    ink: '#0f0e1a',
    hair: '#191826',
    skin: '#d7b6ac',
    sky: ['#180f20', '#922639', '#e09774'],
    city: ['#441c34', '#140f20'],
    window: '#ed7059',
  },
  '로맨스 판타지': {
    guide: '장미빛 광채와 금빛 장식, 섬세한 눈매와 반짝이는 역광',
    shirt: '#994887',
    hair: '#6d395a',
    ink: '#572650',
    sky: ['#754c96', '#fd9cc3', '#ffdc99'],
    city: ['#c37baf', '#835698'],
  },
  '펜 스케치': {
    guide: '미색 종이 위에 가는 펜으로 그린 자유로운 선과 빗금 음영',
    shirt: '#dad2bb',
    ink: '#493c32',
    hair: '#806854',
    sky: ['#eee4d3', '#f8f0de', '#fefaf0'],
    city: ['#dfd4bc', '#cab999'],
  },
  '네온 SF': {
    guide: '남보라 바탕 위에 청록과 자홍 네온이 번지는 강렬한 조명',
    shirt: '#14d5ed',
    night: true,
    ink: '#141041',
    hair: '#422697',
    skin: '#f9b4d2',
    sky: ['#10083e', '#6928d4', '#ff2aac'],
    city: ['#4115a7', '#170e57'],
    window: '#3dfaf1',
  },
  수묵화: {
    guide: '한지에 먹이 스며든 농담, 여백을 살린 힘 있는 붓질',
    shirt: '#a2b8ab',
    scene: 'forest',
    ink: '#222d2e',
    hair: '#2c3636',
    sky: ['#b8c8c0', '#f0efe4', '#fffdf4'],
    city: ['#91a9a0', '#455959'],
  },
  '레트로 만화': {
    guide: '빈티지 인쇄물의 굵은 외곽선, 망점과 바랜 원색',
    shirt: '#f94a37',
    hair: '#203953',
    ink: '#132337',
    sky: ['#ff9258', '#ffde6e', '#fce6ad'],
    city: ['#46a2ac', '#216578'],
  },
  '픽셀 아트': {
    guide: '정교한 도트와 제한된 팔레트, 계단식 윤곽과 디더링 음영',
    shirt: '#56e5ba',
    night: true,
    hair: '#342349',
    sky: ['#1f226b', '#a858c0', '#ffae84'],
    city: ['#633c95', '#27234d'],
  },
};
const styles = Object.keys(styleBook);
function stylePrompt(name) {
  const entry = styleBook[name];
  return entry ? name + ' · ' + entry.guide : name;
}

const canvasOf = (width, height = width) =>
  Object.assign(document.createElement('canvas'), { width, height });
const rain = new Image();
rain.src = 'rain.png';
function landscape(ctx, kind, night, style) {
  const c = ctx,
    g = c.createLinearGradient(0, 0, 0, 750);
  const spec = styleBook[style] || styleBook[styles[0]];
  let palette =
    spec.sky && (!night || spec.night)
      ? spec.sky
      : night
        ? ['#171945', '#615b98', '#ffc79c']
        : style === '수채화'
          ? ['#f89994', '#ffd4b5', '#fff6c9']
          : ['#478bf3', '#9adeff', '#fff3c8'];
  palette.forEach((p, i) => g.addColorStop(i / 2, p));
  c.fillStyle = g;
  c.fillRect(0, 0, 800, 800);
  const rect = (x, y, w, h, color) => {
    c.fillStyle = color;
    c.fillRect(x, y, w, h);
  };
  const disk = (x, y, r, color) => {
    c.fillStyle = color;
    c.beginPath();
    c.arc(x, y, r, 0, 7);
    c.fill();
  };
  disk(562, 164, 75, night ? '#fff3bd' : '#fff9df');
  for (let j = 0; j < 60; j++) {
    let x = (j * 151) % 800,
      y = (j * j * 91) % 420;
    if (night) disk(x, y, j % 3, '#fff8da');
    else if (j < 8)
      for (let k = 0; k < 5; k++) disk(x + 38 * k, y + 25 * Math.cos(k * 1.5), 50, '#fff7');
  }
  if (kind === 'inside') {
    rect(0, 0, 800, 65, '#e4d2b6');
    rect(0, 425, 800, 400, '#dfc4a6');
    for (let i = 0; i < 4; i++) rect(i * 260, 0, 16, 480, '#fff3d9');
    rect(0, 409, 800, 24, '#fff5e5');
    rect(595, 450, 187, 201, '#99766b');
    for (let j = 0; j < 16; j++)
      rect(
        605 + (j % 8) * 21,
        468 + Math.floor(j / 8) * 87,
        16,
        70,
        ['#958fa8', '#759d91', '#fcdfaf'][j % 3],
      );
  } else if (kind === 'sea') {
    rect(0, 395, 800, 405, night ? '#364885' : '#5bbcd2');
    for (let j = 0; j < 100; j++)
      rect((j * 211) % 800, 405 + ((j * j * 59) % 400), 10 + (j % 65), 3, '#ffffff80');
  } else if (kind !== 'space') {
    for (let j = 0; j < 2; j++)
      for (let i = -1; i < 18; i++) {
        let x = i * 75 + j * 35,
          y = 370 + j * 125 + 100 * Math.sin(i * 12.1 + j);
        let ink = night
          ? ['#4b4881', '#29294e'][j]
          : style === '수채화'
            ? ['#d09099', '#866a85'][j]
            : ['#75aacd', '#49749f'][j];
        if (spec.city && (!night || spec.night)) ink = spec.city[j];
        if (kind === 'forest') {
          rect(x, y, 21, 420, '#705454');
          for (let k = 0; k < 3; k++)
            disk(
              x + 21 * Math.sin(k * 3),
              y - 70 * k,
              85,
              night || style === '수묵화' ? ink : ['#8ec381', '#358b7f'][j],
            );
        } else {
          rect(x, y, 76, 530, ink);
          for (let k = 0; k < 10; k++)
            rect(
              x + 10 + (k % 2) * 29,
              y + 10 + Math.floor(k / 2) * 37,
              17,
              23,
              spec.window || (night ? '#ffe69d' : '#e2fcff82'),
            );
        }
      }
    rect(0, 675, 800, 125, night ? '#262839' : '#747f99');
  }
  if (style === '수채화') {
    for (let i = 0; i < 1200; i++) disk((i * 337) % 800, (i * i * 97) % 803, i % 22, '#ffffff0d');
  }
}
// Use the same local renderer for the picker and offline practice panels.
function finishStyle(c, name) {
  const n = c.canvas.width;
  c.save();
  if (name === '흑백 만화' || name === '픽셀 아트' || name === '수묵화' || name === '펜 스케치') {
    const tmp = canvasOf(name === '픽셀 아트' ? 96 : n);
    tmp.getContext('2d').drawImage(c.canvas, 0, 0, tmp.width, tmp.height);
    c.imageSmoothingEnabled = false;
    if (name === '흑백 만화') c.filter = 'grayscale(1) contrast(1.25)';
    if (name === '수묵화') c.filter = 'saturate(.2) contrast(1.1)';
    if (name === '펜 스케치') c.filter = 'sepia(.85) saturate(.6)';
    c.drawImage(tmp, 0, 0, n, n);
  }
  c.scale(n / 800, n / 800);
  if (name === '느와르') {
    c.fillStyle = '#09061780';
    c.fill(new Path2D('M0 0H800V130L0 600Z M0 720L800 250V800H0Z'));
  }
  if (name === '레트로 만화' || name === '흑백 만화') {
    c.fillStyle = '#1717283b';
    const step = name === '레트로 만화' ? 12 : 7;
    const dots = new Path2D();
    for (let y = 0; y < 800; y += step)
      for (let x = (((y / step) % 2) * step) / 2; x < 800; x += step) {
        dots.moveTo(x + step * 0.24, y);
        dots.arc(x, y, step * 0.24, 0, Math.PI * 2);
      }
    c.fill(dots);
  }
  if (name === '펜 스케치' || name === '파스텔' || name === '수묵화') {
    c.strokeStyle = name === '펜 스케치' ? '#59382244' : '#ffffff49';
    c.lineWidth = name === '펜 스케치' ? 1.6 : 3;
    c.beginPath();
    for (let j = 1; j < 4400; j++) {
      const x = (j * 317) % 811,
        y = (j * j * 181) % 809;
      c.moveTo(x, y);
      c.lineTo(x - 6, y + (name === '펜 스케치' ? 12 : 3));
    }
    c.stroke();
  }
  if (name === '로맨스 판타지') {
    c.fillStyle = '#fff7c9';
    for (let j = 0; j < 40; j++) {
      const x = (j * 163) % 800,
        y = (j * j * 103) % 797,
        r = 6 + (j % 12);
      if (x > 206 && x < 530 && y > 240 && y < 580) continue;
      c.save();
      c.translate(x, y);
      c.scale(r, r);
      c.fill(new Path2D('M0 -1Q0 0 .65 0Q0 0 0 1Q0 0 -.65 0Q0 0 0 -1'));
      c.restore();
    }
  }
  c.restore();
}
const thumbCache = new Map();
function thumbnail(name) {
  if (!thumbCache.has(name)) {
    const panel = canvasOf(480);
    sketch(panel.getContext('2d'), { scene: '주인공' }, 1, {
      story: styleBook[name].night ? '밤' : '낮',
      style: name,
      previewScene: styleBook[name].scene,
    });
    thumbCache.set(name, panel);
  }
  const el = canvasOf(480, 240);
  el.getContext('2d').drawImage(thumbCache.get(name), 0, -124);
  return el;
}
function sketch(c, p, i, w) {
  const s = p.scene,
    t = w.source || w.story,
    all = s + ' ' + t;
  const night = /밤|새벽|달빛|별빛|우주|어둠|저녁/.test(all);
  const kind = /바다|해변|항구|수평선/.test(all)
    ? 'sea'
    : /숲|산속|나무|정원|공원|꽃밭/.test(all)
      ? 'forest'
      : /교실|도서관|학교|거실|방에|방 안|카페|식당|집에|책상/.test(all)
        ? 'inside'
        : /우주|행성/.test(all)
          ? 'space'
          : 'city';
  const style = w.madeStyle ?? w.style;
  const spec = styleBook[style] || styleBook[styles[0]];
  c.save();
  c.scale(c.canvas.width / 800, c.canvas.height / 800);
  landscape(c, w.previewScene || kind, night, style);
  const ink = spec.ink || '#2c263c',
    skin = spec.skin || '#ffe0c4';
  function shape(path, color, stroke = ink, n = 7) {
    const a = typeof path === 'string' ? new Path2D(path) : path;
    c.lineWidth =
      n === 7
        ? { '펜 스케치': 3, 파스텔: 4, 수채화: 4, '레트로 만화': 10, '셀 애니': 9 }[style] || n
        : n;
    c.lineCap = 'round';
    c.lineJoin = 'round';
    if (color) {
      c.fillStyle = color;
      c.fill(a);
    }
    if (stroke) {
      c.strokeStyle = stroke;
      c.stroke(a);
    }
  }
  function oval(x, y, rx, ry, fill, stroke = ink) {
    let a = new Path2D();
    a.ellipse(x, y, rx, ry, 0, 0, 7);
    shape(a, fill, stroke);
  }
  const sad = /우는|울었|운다|눈물|슬[퍼프]|무서|외로|두렵|울먹|아프/.test(s);
  const wow = /[!?？！]|놀라|깜짝|갑자기|빛나|놀랐|발견/.test(s);
  const happy = /웃|미소|행복|기뻐|기쁘|반갑|설레|좋아/.test(s);
  const run = /달리|뛰|쫓|달려|도망/.test(s);
  const rain = kind !== 'inside' && /비가|빗|장마|우산|비 내/.test(all);
  const pair = /친구|서로|둘이|두 사람|동생|엄마|아빠|소녀와|오빠|언니|형과|선생님/.test(s);
  const cat = /고양|야옹|냥이/.test(s);
  const long = /소녀|여자|소희|그녀|누나|여학생/.test(t);
  function hero(x, y, scale, other) {
    c.save();
    c.translate(x, y);
    c.scale(other ? -scale : scale, scale);
    if (run) c.rotate(0.2);
    if (style === '네온 SF') {
      c.shadowBlur = c.canvas.width * 0.016;
      c.shadowColor = '#fb51ec';
    }
    const hair = other ? '#96583e' : spec.hair || '#343451',
      shirt = other ? '#ffbd50' : spec.shirt;
    oval(8, 290, 160, 26, '#18224252', null);
    if (long && !other) oval(-14, 0, 171, 222, hair);
    if (rain) {
      shape(
        'M-225 -135 Q-205 -355 -5 -345 Q215 -332 248 -119 Q170 -167 105 -137 Q20 -182 -57 -142 Q-122 -171 -225 -135Z',
        '#ffca42',
      );
      shape('M166 -141 L166 170', null);
    }
    shape(
      run
        ? 'M-45 152 L-103 244 L-164 232 M43 161 L107 201 L70 284'
        : 'M-44 153 L-54 277 M48 153 L61 277',
      null,
      ink,
      51,
    );
    shape('M-60 55 Q-115 108 -92 200 L102 200 Q111 90 58 52Z', shirt);
    shape('M-48 81 L6 127 L53 78', '#fff');
    shape('M-86 105L-129 168M93 105L155 154', null, ink, 49);
    shape('M-86 105L-129 168M93 105L155 154', null, shirt, 36);
    oval(-132, 177, 24, 24, skin);
    oval(160, 151, 25, 24, skin);
    c.translate(0, -60);
    if (sad) c.rotate(0.1);
    else if (wow) c.rotate(-0.09);
    oval(0, -1, 162, 150, hair);
    oval(-129, 33, 30, 33, skin);
    oval(12, 17, 137, 129, skin);
    if (style === '셀 애니')
      shape(
        'M-112 71Q-78 140 17 145Q-55 148 -96 111Q-118 87 -112 71Z M-117 -7L0 -110L113 -72L135 -8L85 -43L73 2L13 -44L-70 5L-64 -21L-114 48Z',
        '#ec9679',
        null,
      );
    if (cat && !other) shape('M-149 -46L-155 -194L-69 -135M71 -135L153 -194L143 -40', hair);
    shape(
      'M-147 45 C-203 -116 -80 -194 43 -154 Q169 -144 164 11 Q109 -11 66 -85 Q77 -44 68 -16 Q35 -25 9 -71 Q-13 -29 -61 -12 L-50 -53 Q-119 4 -117 67 Z',
      hair,
    );
    shape('M-97 -94Q-60 -124 -18 -124', null, '#fff3', 14);
    [-40, 91].forEach((x, j) => {
      oval(x, 68, 26, 12, '#f79c92', null);
      if (happy) shape('M' + (x - 20) + ' 42q20 -38 40 0', null, ink, 10);
      else {
        oval(x, 30, wow ? 20 : 15, wow ? 30 : 25, ink);
        oval(x + 5, 19, 7, 9, 'white', null);
      }
      if (sad) {
        oval(x, 65, 7, 15, '#9ad8ff', null);
        shape('M' + (x - 15) + ' ' + (j ? -14 : 0) + 'l32 ' + (j ? 14 : -14), null);
      }
    });
    shape(
      sad
        ? 'M5 99q20 -21 44 0'
        : happy
          ? 'M0 80q26 69 54 0Z'
          : wow
            ? 'M10 92q20 -44 36 0q-17 21 -36 0Z'
            : 'M10 86q17 14 37 0',
      happy || wow ? '#ff827e' : null,
    );
    c.restore();
  }
  if (pair) {
    hero(590, 458, 0.8, true);
    hero(211, 460, 0.83, false);
  } else {
    const z = [0.69, 1.08, 1.86, 0.89][i % 4];
    hero([330, 343, 325, 479][i % 4], i % 4 === 2 ? 495 : 495, z, false);
  }
  if (/편지|종이|쪽지|봉투/.test(s))
    shape('M461 559L658 519L684 650L483 690Z M461 559L580 615L658 519', '#fff7df');
  if (/하트|사랑|고백/.test(s))
    shape('M609 143C582 45 441 128 619 246C781 88 644 59 609 143', '#ff6887');
  if (rain)
    for (let j = 0; j < 150; j++) {
      let x = (j * 271) % 830,
        y = (j * j * 119) % 820;
      shape('M' + x + ' ' + y + 'l-9 30', null, '#ffffff77', 3);
    }
  c.restore();
  finishStyle(c, style);
}
function linesOf(c, text, max) {
  const lines = [];
  let line = '';
  for (const ch of text) {
    if (ch === '\n' || c.measureText(line + ch).width > max) {
      lines.push(line);
      line = '';
    }
    if (ch !== '\n') line += ch;
  }
  if (line) lines.push(line);
  return lines;
}
async function picture(w, i, withLine = true) {
  const canvas = canvasOf(1024),
    c = canvas.getContext('2d'),
    p = w.plan.panels[i];
  if (p.image === 'rain') {
    await rain.decode();
    let size = rain.naturalWidth / 2;
    c.drawImage(
      rain,
      (i % 2) * size + 4,
      Math.floor(i / 2) * size + 4,
      size - 8,
      size - 8,
      0,
      0,
      1024,
      1024,
    );
  } else if (p.image) {
    const src = new Image();
    src.src = '/art/' + p.image;
    await src.decode();
    c.drawImage(src, 0, 0, 1024, 1024);
  } else sketch(c, p, i, w);
  if (withLine) paintBubbles(c, panelBubbles(p));
  return canvas;
}
