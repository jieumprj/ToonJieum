'use strict';
// Only the direction and selected sheets go to the model. Presets, alternative
// images and revision history are local library data.
const lookFields = [
  ['tone', '색감', '차분한 남색 바탕에 노란색만 선명하게'],
  ['line', '선화', '가늘고 끊김 없는 펜 선, 외곽은 조금 두껍게'],
  ['paint', '채색', '부드러운 수채화 질감, 옷은 두 단계 명암'],
  ['light', '조명', '따뜻한 가로등과 차가운 달빛의 대비'],
  ['mood', '분위기', '비가 그친 새벽의 고요함, 여백이 넓은 구도'],
];
const characterFields = [
  ['name', '이름', '유나'],
  ['face', '얼굴', '둥근 눈과 왼쪽 눈 아래 점'],
  ['hair', '머리', '앞머리가 있는 검은 단발'],
  ['body', '체형', '어깨가 좁고 키가 큰 편'],
  ['clothes', '의상과 소품', '후드 재킷, 흰 운동화, 노란 우산'],
];
const validColor = (x) => /^#[a-f0-9]{6}$/i.test(x);
const hasImage = (x) => /^[0-9a-f]{32}$/.test(x);
const artURL = (id) => (hasImage(id) ? '/art/' + id : '');
function direction(scene) {
  const local = (w.art?.characters || [])
    .filter((c) => c.name.trim())
    .map(({ name, face, hair, body, clothes, color, sheet }) => ({
      name,
      face,
      hair,
      body,
      clothes,
      color,
      sheet,
    }));
  return {
    look: w.art?.look || {},
    characters: castForStory(db.people, w.story, local, scene),
  };
}
function directionText() {
  const d = direction();
  return [
    ...Object.values(d.look),
    ...d.characters.map((c) =>
      [...characterFields.map(([k]) => c[k]), c.description, c.color].filter(Boolean).join(' '),
    ),
  ]
    .filter(Boolean)
    .join('\n');
}
function artBadge() {
  const n = w.plan?.panels.filter((p) => p.proposal).length || 0;
  $('adCount').hidden = !n;
  $('adCount').textContent = n;
  $('director').classList.toggle('configured', !!directionText());
}
function rememberPanel(p) {
  if (p.image) {
    p.versions = [
      { image: p.image, imported: p.imported, outdated: p.outdated, time: now() },
      ...(p.versions || []).filter((v) => v.image !== p.image),
    ].slice(0, 10);
  }
  delete p.proposal;
}
function updateArt(mode = false) {
  w.time = now();
  if (mode) {
    w.mode = '편집본';
    renderComic();
  } else artBadge();
  return save(mode);
}
function artImg(id, alt) {
  return hasImage(id) ? '<img src="' + artURL(id) + '" alt="' + esc(alt) + '">' : '';
}
function inputArt(key, label, value, hint, area = false) {
  const spec =
    ' id="ad-' + key + '" maxlength="' + (area ? 500 : 100) + '" placeholder="' + esc(hint) + '"';
  return (
    '<label>' +
    label +
    (area
      ? '<textarea rows="2"' + spec + '>' + esc(value) + '</textarea>'
      : '<input' + spec + ' value="' + esc(value) + '">') +
    '</label>'
  );
}
function artNote(text) {
  const el = $('artNote');
  if (el) el.textContent = text;
}
function artTask(label, fn, resume, local = false) {
  if (!local && !connected) {
    settings(resume);
    return;
  }
  return task(label, async (signal) => {
    try {
      await fn(signal);
      signal.throwIfAborted();
      await save(true);
      if (pendingSave) throw Error('변경 사항을 저장하지 못했어요. 디스크 공간을 확인해 주세요.');
      resume();
    } catch (e) {
      error(e);
      $('ok').onclick = resume;
    }
  });
}
async function importCanvas(c, signal) {
  return api('import', { image: c.toDataURL('image/png').split(',')[1] }, signal);
}
async function sourceID(index, signal) {
  const p = w.plan.panels[index];
  if (hasImage(p.image)) return p.image;
  return importCanvas(await picture(w, index, false), signal);
}
function bindReferencePicker(button, inputID, select) {
  if (desktop) {
    $(button).onclick = () => select();
    return;
  }
  // The non-Windows test host has no native file dialog.
  const input = $(inputID);
  $(button).onclick = () => input.click();
  input.onchange = () => {
    const file = input.files[0];
    input.value = '';
    if (file) select(file);
  };
}
async function importReferenceFile(f, signal) {
  if (desktop) return api('pickReference', {}, signal);
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(f.type) || f.size > 30000000)
    throw Error('30MB 이하 PNG, JPG 또는 WebP 파일을 골라 주세요.');
  const b = await createImageBitmap(f);
  try {
    const scale = Math.min(1, 1280 / Math.max(b.width, b.height));
    const c = canvasOf(
      Math.max(1, Math.round(scale * b.width)),
      Math.max(1, Math.round(scale * b.height)),
    );
    c.getContext('2d').drawImage(b, 0, 0, c.width, c.height);
    return await importCanvas(c, signal);
  } finally {
    b.close();
  }
}
function filePicker(button, onUpload, resume) {
  bindReferencePicker(button, 'artFile', (f) => {
    artTask(
      '그림을 준비하고 있어요…',
      async (signal) => {
        const ref = await importReferenceFile(f, signal);
        signal.throwIfAborted();
        if (!ref) return;
        onUpload(ref);
        w.time = now();
      },
      resume,
      true,
    );
  });
}
function director(tab = 'style', i = 0) {
  w.art ??= { look: {}, characters: [] };
  db.presets ??= [];
  const a = w.art;
  const pending = w.plan?.panels.filter((p) => p.proposal).length || 0;
  show(
    '아트 디렉터',
    '<div id="ad"><div class="adTabs">' +
      [
        ['style', '작품 스타일'],
        ['cast', '등장인물'],
        ['edit', '컷 수정' + (pending ? ' · ' + pending : '')],
      ]
        .map(
          ([key, label]) =>
            '<button id="tab-' + key + '" aria-pressed="' + (key === tab) + '">' + label + '</button>',
        )
        .join('') +
      '<span class="spacer"></span><span class="adWork">' +
      esc(w.title || '제목 없음') +
      '</span></div><div id="adContent"></div>' +
      '<input hidden type="file" id="artFile" accept="image/png,image/jpeg,image/webp"><div class="adFoot"><p id="artNote" role="status"></p><div class="spacer"></div><button class="outlined small" id="adDone">작업실로</button></div></div>',
    940,
  );
  $('tab-style').onclick = () => director();
  $('tab-cast').onclick = () => director('cast');
  $('tab-edit').onclick = () =>
    director('edit', Math.max(0, w.plan?.panels.findIndex((p) => p.proposal) ?? 0));
  $('adDone').onclick = () => {
    close();
    save(true);
  };
  if (tab === 'style') styleStudio(a);
  else if (tab === 'cast') castStudio(a, i);
  else editStudio(i);
}
function applyToPanels() {
  const idx = w.plan.panels.findIndex((p) => !p.proposal);
  director('edit', Math.max(0, idx));
  if (idx < 0) return;
  if (!$('adRequest').value.trim()) $('useGuide').click();
  artNote('먼저 한 컷으로 확인하거나 전체 컷을 선택하세요. 원본과 기준표를 OpenAI에 보내요.');
}
function styleStudio(a) {
  const reopen = () => director();
  $('adContent').innerHTML =
    '<div class="adColumns"><div class="adSide"><h3>참고 그림</h3><button class="adDrop" id="addRef">' +
    (artImg(a.sample, '스타일 참고 그림') ||
      '<span>' + icon('palette') + '그림 파일 선택<small>PNG · JPG · WebP</small></span>') +
    '</button>' +
    '<div class="row">' +
    (a.sample ? '<button class="link" id="removeRef">그림 제거</button>' : '') +
    (w.plan ? '<button class="link" id="samplePanel">첫 컷 사용</button>' : '') +
    '</div>' +
    '<button class="primary full" id="analyze" ' +
    (!a.sample ? 'disabled' : '') +
    '>' +
    icon('spark') +
    'AI 스타일 분석</button>' +
    '<p>참고 그림을 OpenAI에 보내 다섯 항목을 새로 채워요. 다른 컷에는 분석한 설명만 사용해요.</p></div>' +
    '<div class="adForm"><div class="row"><h3>작품 전체에 쓸 지침</h3><div class="spacer"></div><button class="link" id="sampleLook">예시 채우기</button></div>' +
    lookFields.map(([k, t, h]) => inputArt(k, t, a.look[k], h, true)).join('') +
    '</div></div><div class="adPresets"><div class="row"><h3>내 프리셋</h3><select aria-label="내 프리셋" id="adPreset"><option value="">불러올 스타일 선택</option>' +
    db.presets.map((p, j) => '<option value="' + j + '">' + esc(p.name) + '</option>').join('') +
    '</select><button id="loadLook" class="outlined small">불러오기</button><button class="small danger" id="deleteLook">삭제</button><span class="spacer"></span><input aria-label="프리셋 이름" maxlength="36" placeholder="새 프리셋 이름" id="presetName"><button class="small outlined" id="saveLook">저장</button></div></div>' +
    '<div class="actions"><button id="styleCast" class="outlined">인물 설정</button>' +
    (w.plan ? '<button id="styleApply" class="primary">기존 컷에 적용…</button>' : '') +
    '</div>';
  artNote('설정은 자동 저장되고 다음 작화부터 반영돼요. AI 작업에는 계정 사용량이 적용돼요.');
  let started = false;
  for (const [k] of lookFields)
    $('ad-' + k).oninput = (e) => {
      if (!started) {
        checkpoint();
        started = true;
      }
      a.look[k] = e.target.value;
      updateArt();
    };
  $('sampleLook').onclick = () => {
    checkpoint();
    a.look = Object.fromEntries(lookFields.map(([k, , h]) => [k, h]));
    updateArt();
    reopen();
  };
  $('styleCast').onclick = () => director('cast');
  if (w.plan) {
    $('styleApply').onclick = applyToPanels;
    $('samplePanel').onclick = () =>
      artTask(
        '첫 컷을 준비하고 있어요…',
        async (s) => {
          a.sample = await sourceID(0, s);
        },
        reopen,
        true,
      );
  }
  filePicker(
    'addRef',
    (id) => {
      a.sample = id;
    },
    reopen,
  );
  if (a.sample)
    $('removeRef').onclick = () => {
      delete a.sample;
      updateArt();
      reopen();
    };
  $('analyze').onclick = () =>
    artTask(
      '색감과 선화, 빛을 분석하고 있어요…',
      async (s) => {
        const result = await api('analyze', { reference: a.sample }, s);
        checkpoint();
        a.look = result;
        updateArt();
      },
      reopen,
    );
  $('saveLook').onclick = () => {
    const name = $('presetName').value.trim();
    if (!name || !Object.values(a.look).some((x) => x.trim()))
      return artNote('스타일 설명과 프리셋 이름을 입력하세요.');
    if (db.presets.some((p) => p.name === name))
      return artNote('이미 등록한 이름이에요. 다른 이름을 입력하세요.');
    db.presets.push({ name, look: structuredClone(a.look), base: w.style });
    updateArt();
    reopen();
    $('adPreset').value = db.presets.length - 1;
    artNote('다른 작품에서도 이 프리셋을 불러올 수 있어요.');
  };
  $('loadLook').onclick = () => {
    const p = db.presets[$('adPreset').value];
    if (!p) return artNote('불러올 프리셋을 선택하세요.');
    checkpoint();
    a.look = structuredClone(p.look);
    w.style = p.base;
    delete a.sample;
    choices();
    meta();
    updateArt();
    reopen();
    artNote(p.name + ' 프리셋을 불러왔어요.');
  };
  $('deleteLook').onclick = () => {
    const idx = $('adPreset').value;
    if (idx === '') return artNote('삭제할 프리셋을 선택하세요.');
    if (confirm('“' + db.presets[idx].name + '” 프리셋을 삭제할까요? 작품의 설정은 유지돼요.')) {
      db.presets.splice(+idx, 1);
      save(true);
      reopen();
    }
  };
}
function castStudio(a, i) {
  const cast = a.characters;
  i = Math.min(i, Math.max(0, cast.length - 1));
  const ch = cast[i],
    reopen = () => director('cast', i);
  const swatches = [
    '#F3E2C9',
    '#F9B632',
    '#D74751',
    '#C55D94',
    '#8765CB',
    '#385FE5',
    '#82CBEE',
    '#168679',
    '#384158',
    '#171923',
  ];
  $('adContent').innerHTML =
    '<div class="row castNav">' +
    cast
      .map(
        (c, j) =>
          '<button data-cast="' +
          j +
          '" aria-pressed="' +
          (i === j) +
          '">' +
          artImg(c.sheet, '') +
          '<span>' +
          esc(c.name || '인물 ' + (j + 1)) +
          '</span></button>',
      )
      .join('') +
    '<button id="addCast" class="small outlined" ' +
    (cast.length === 4 ? 'disabled' : '') +
    '>' +
    icon('plus') +
    '인물 추가</button><span class="spacer"></span><button id="findCast" class="link" ' +
    (cast.length === 4 || !w.story.trim() ? 'disabled' : '') +
    '>' +
    icon('spark') +
    '원고에서 인물 찾기</button></div>' +
    (!ch
      ? '<div class="adEmpty"><img src="coach.svg" alt=""><h3>주인공은 어떤 모습인가요?</h3><p>인물을 추가하거나 원고를 바탕으로 AI의 제안을 받아 보세요.<br>얼굴과 전신을 담은 기준표를 만들어 컷마다 참고할 수 있어요.</p></div>'
      : '<div class="adColumns"><div class="adSide"><div class="row"><h3>얼굴 · 전신 기준표</h3><span class="spacer"></span><span class="tag">' +
        (ch.candidate ? '선택 대기' : ch.sheet ? '사용 중' : '미등록') +
        '</span></div>' +
        '<div class="adSheet">' +
        (artImg(ch.candidate || ch.sheet, '인물 기준표') ||
          '<span>' + icon('user') + '얼굴과 전신을 한 장에 담아요.</span>') +
        '</div>' +
        (ch.candidate
          ? '<div class="row">' +
            artImg(ch.sheet, '현재 기준표') +
            '<button class="outlined small" id="noSheet">취소</button><button class="primary small" id="yesSheet">기준표로 사용</button></div>'
          : '<button class="primary full" id="drawSheet">' +
            icon('spark') +
            (ch.sheet ? '기준표 다시 그리기' : '기준표 그리기') +
            '</button><div class="row"><button id="addSheet" class="link">파일로 등록</button>' +
            (ch.sheet ? '<button class="small danger" id="dropSheet">기준표 제거</button>' : '') +
            '</div>') +
        '</div><div class="adForm"><div class="row"><h3>인물 디자인</h3><span class="spacer"></span><button class="small danger" id="removeCast">인물 삭제</button></div>' +
        characterFields.map(([k, t, h]) => inputArt(k, t, ch[k], h)).join('') +
        '<div class="adColor"><label for="ad-color">의상 색상</label><div class="row"><input type="color" id="ad-color" value="' +
        (validColor(ch.color) ? ch.color : '#385fe5') +
        '"><span id="colorCode">' +
        esc(ch.color || '자유') +
        '</span>' +
        swatches
          .map(
            (c) =>
              '<button aria-label="' +
              c +
              '" data-color="' +
              c +
              '" style="background:' +
              c +
              '"></button>',
          )
          .join('') +
        '<button class="link" id="noColor">해제</button></div></div></div></div>' +
        '<div class="actions"><p>설정은 자동 저장돼요. 의상 색상은 기준표와 설명보다 우선해요.</p><span class="spacer"></span>' +
        (w.plan ? '<button class="primary" id="applyCast">기존 컷에 적용…</button>' : '') +
        '</div>');
  artNote(
    '작품별 인물은 최대 4명이에요. 원고에 ‘내 인물’ 이름을 쓰면 그 기준표를 우선 사용해요. AI 작업 시 원고 또는 인물 설정과 선택한 기준표를 OpenAI에 보내며 계정 사용량이 적용돼요.',
  );
  $('addCast').onclick = () => {
    checkpoint();
    cast.push({
      name: '인물 ' + (cast.length + 1),
      face: '',
      hair: '',
      body: '',
      clothes: '',
      color: '',
    });
    updateArt();
    director('cast', cast.length - 1);
    $('ad-name').select();
  };
  $('findCast').onclick = () =>
    artTask(
      '원고를 읽고 등장인물을 정리하고 있어요…',
      async (s) => {
        const people = await api(
          'cast',
          { story: w.story, count: 4 - cast.length, direction: direction() },
          s,
        );
        checkpoint();
        i = cast.length;
        for (const person of people) {
          if (
            cast.length < 4 &&
            person.name.trim() &&
            !direction().characters.some((c) => nameKey(c.name) === nameKey(person.name))
          )
            cast.push({ ...person, color: validColor(person.color) ? person.color : '' });
        }
        if (i === cast.length) throw Error('추가할 새 인물을 찾지 못했어요. 직접 인물을 추가해 보세요.');
        updateArt();
      },
      reopen,
    );
  for (const btn of document.querySelectorAll('[data-cast]'))
    btn.onclick = () => director('cast', +btn.dataset.cast);
  if (!ch) return;
  let started = false;
  function change(key, value) {
    if (!started) {
      checkpoint();
      started = true;
    }
    ch[key] = value;
    updateArt();
  }
  for (const [k] of characterFields)
    $('ad-' + k).oninput = (e) => {
      change(k, e.target.value);
      if (k === 'name')
        document.querySelector('[data-cast="' + i + '"] span').textContent = ch.name || '이름 입력';
    };
  function choose(color) {
    change('color', color);
    $('ad-color').value = color || '#385fe5';
    $('colorCode').textContent = color || '자유';
  }
  $('ad-color').oninput = (e) => choose(e.target.value);
  $('noColor').onclick = () => choose('');
  for (const b of document.querySelectorAll('[data-color]')) b.onclick = () => choose(b.dataset.color);
  $('removeCast').onclick = () => {
    if (!confirm('이 인물과 연결된 기준표를 작품에서 빼시겠어요? 완성된 컷은 유지돼요.')) return;
    checkpoint();
    cast.splice(i, 1);
    updateArt();
    reopen();
  };
  if (ch.candidate) {
    $('yesSheet').onclick = () => {
      checkpoint();
      ch.sheet = ch.candidate;
      delete ch.candidate;
      updateArt();
      reopen();
    };
    $('noSheet').onclick = () => {
      delete ch.candidate;
      updateArt();
      reopen();
    };
  } else {
    filePicker(
      'addSheet',
      (id) => {
        ch.candidate = id;
      },
      reopen,
    );
    if (ch.sheet)
      $('dropSheet').onclick = () => {
        checkpoint();
        delete ch.sheet;
        updateArt();
        reopen();
      };
    $('drawSheet').onclick = () => {
      if (!ch.name.trim()) return artNote('이름을 입력해 주세요.');
      drawingTask({
        kind: 'sheet',
        title: ch.name,
        indices: [0],
        scene: () => '얼굴과 전신 기준표',
        generate: async (_, signal, onStage) => {
          const image = await api(
            'sheet',
            { style: stylePrompt(w.style), direction: { look: a.look, characters: [ch] } },
            signal,
            onStage,
          );
          signal.throwIfAborted();
          if (!hasImage(image)) throw Error('완성된 기준표를 받지 못했어요.');
          ch.candidate = image;
          w.time = now();
          artBadge();
          return image;
        },
        resume: reopen,
      });
    };
  }
  if (w.plan) $('applyCast').onclick = applyToPanels;
}
function panelPreview(i, element, image = w.plan.panels[i].image) {
  const panels = w.plan.panels.slice();
  panels[i] = { ...panels[i], image };
  picture({ ...w, plan: { ...w.plan, panels } }, i, false)
    .then((c) => element.prepend(c))
    .catch(() => (element.textContent = '그림을 열 수 없어요.'));
}
function selectArea(el, changed) {
  let start;
  const frame = document.createElement('div');
  frame.hidden = true;
  frame.className = 'adRegion';
  el.append(frame);
  function point(e) {
    const r = el.getBoundingClientRect();
    return [
      Math.max(0, Math.min(1024, Math.round(((e.clientX - r.left) * 1024) / r.width))),
      Math.max(0, Math.min(1024, Math.round(((e.clientY - r.top) * 1024) / r.height))),
    ];
  }
  function clear() {
    frame.hidden = true;
    start = null;
    changed(null);
  }
  el.onpointerdown = (e) => {
    if (e.button !== 0 || !e.isPrimary || $('adAll').checked) return;
    clear();
    el.setPointerCapture(e.pointerId);
    start = point(e);
  };
  el.onpointermove = (e) => {
    if (!start || !e.isPrimary) return;
    const [x, y] = point(e),
      box = [
        Math.min(start[0], x),
        Math.min(start[1], y),
        Math.abs(start[0] - x),
        Math.abs(start[1] - y),
      ];
    ['left', 'top', 'width', 'height'].forEach((k, j) => (frame.style[k] = box[j] / 10.24 + '%'));
    frame.hidden = false;
    changed(box);
  };
  el.onpointerup = (e) => {
    if (!start || !e.isPrimary) return;
    el.onpointermove(e);
    if (frame.clientWidth < 6 || frame.clientHeight < 6) clear();
    start = null;
  };
  el.onpointercancel = clear;
  return clear;
}
async function localized(i, image, box, signal) {
  // Composite in the same 1024x1024 coordinate space used by the PNG exporter.
  const c = await picture(w, i, false);
  const patch = new Image();
  patch.src = artURL(image);
  await patch.decode();
  const [x, y, width, height] = box;
  const ctx = c.getContext('2d');
  ctx.beginPath();
  ctx.rect(x, y, width, height);
  ctx.clip();
  ctx.drawImage(patch, 0, 0, 1024, 1024);
  return importCanvas(c, signal);
}
function editStudio(i) {
  if (!w.plan) {
    $('adContent').innerHTML =
      '<div class="adEmpty"><img src="coach.svg" alt=""><h3>콘티를 만든 뒤 컷을 수정할 수 있어요.</h3><p>작업실에서 원고를 쓰고 웹툰 만들기를 눌러 보세요.</p></div>';
    artNote('설정한 스타일과 인물은 AI 콘티와 작화에 자동으로 전달돼요.');
    return;
  }
  const panels = w.plan.panels,
    p = panels[i],
    reopen = () => director('edit', i);
  const pending = panels.filter((x) => x.proposal);
  const candidate = p.proposal;
  const selectable = panels.flatMap((x, j) => (x.proposal ? [] : [j]));
  const changes = p.versions || [];
  $('adContent').innerHTML =
    '<div class="adStrip">' +
    panels
      .map(
        (item, j) =>
          '<button data-panel="' +
          j +
          '" aria-pressed="' +
          (j === i) +
          '"><span class="adMini"></span>' +
          (j + 1) +
          '컷' +
          (item.proposal ? '<b>비교</b>' : '') +
          '</button>',
      )
      .join('') +
    '</div>' +
    (candidate
      ? '<div class="adCompare"><figure><figcaption>원본</figcaption><div class="adStage" id="adSource"></div></figure><figure><figcaption>수정안</figcaption><div class="adStage">' +
        artImg(candidate.image, '수정안') +
        '</div></figure></div>' +
        '<p class="adRequest">' +
        esc(candidate.request) +
        '</p><div class="actions">' +
        (pending.length > 1
          ? '<button class="outlined" id="acceptAll">남은 ' +
            pending.length +
            '컷 모두 적용</button><span class="spacer"></span>'
          : '') +
        '<button class="outlined" id="rejectEdit">원본 유지</button><button class="primary" id="acceptEdit">수정안 적용</button></div>'
      : '<div class="adColumns"><div><div class="row"><h3>' +
        (i + 1) +
        '컷 원본</h3><div class="spacer"></div><button class="link" id="clearArea" disabled>선택 해제</button></div>' +
        '<div id="adSource" class="adStage adSelectable"></div><p id="areaHint">그림 위를 드래그하면 사각형 안만 바꿀 수 있어요.</p></div>' +
        '<div class="adForm"><h3>수정 범위</h3><div class="adScope"><label><input type="radio" checked name="scope" id="adSingle">이 컷만</label><label><input type="radio" name="scope" id="adAll">전체 컷' +
        (pending.length ? ' (미검토 제외)' : '') +
        '</label></div>' +
        '<label>어떻게 바꿀까요?<textarea rows="4" maxlength="1000" id="adRequest" placeholder="예) 유나의 재킷만 빨간색으로 바꾸고 머리와 표정은 그대로 둬.">' +
        esc(p.editDraft || '') +
        '</textarea></label>' +
        '<div class="adChips"><button id="useGuide">스타일 · 인물 반영</button><button id="useClothes">의상 색상만 반영</button><button id="useNight">밤 배경</button><button id="useFace">표정 변경</button></div>' +
        '<p id="adUsage"></p><button id="makeEdit" class="primary full">' +
        icon('spark') +
        '수정안 만들기</button></div></div>') +
    (changes.length
      ? '<details class="adHistory"><summary>이전 그림 복원 · ' +
        changes.length +
        '개</summary><div class="adStrip">' +
        changes
          .map(
            (v, j) =>
              '<button data-version="' +
              j +
              '" title="' +
              esc(date(v.time)) +
              '"><span class="adMini"></span>' +
              (j + 1) +
              '단계 전</button>',
          )
          .join('') +
        '</div></details>'
      : '');
  for (const b of document.querySelectorAll('[data-panel]')) {
    const j = +b.dataset.panel;
    panelPreview(j, b.firstElementChild);
    b.onclick = () => director('edit', j);
  }
  panelPreview(i, $('adSource'), p.image || candidate?.reference);
  for (const b of document.querySelectorAll('[data-version]')) {
    const v = changes[b.dataset.version];
    panelPreview(i, b.firstElementChild, v.image);
    b.onclick = () => {
      if (
        !confirm(
          '이전 그림으로 복원할까요? 현재 그림도 기록에 남고 이 컷의 대기 중인 수정안은 사라져요.',
        )
      )
        return;
      checkpoint();
      rememberPanel(p);
      Object.assign(p, { image: v.image, imported: v.imported, outdated: v.outdated });
      p.versions = p.versions.filter((x) => x.image !== v.image);
      updateArt(true);
      reopen();
    };
  }
  if (candidate) {
    artNote('수정안은 따로 저장돼요. 적용하기 전에는 작업실과 내보내기에 원본이 유지돼요.');
    function decide(list, accept) {
      checkpoint();
      for (const item of list) {
        const result = item.proposal;
        if (accept) {
          item.image ||= result.reference;
          rememberPanel(item);
          item.image = result.image;
          delete item.imported;
          delete item.editDraft;
        } else delete item.proposal;
      }
      updateArt(accept);
      const next = panels.findIndex((x) => x.proposal);
      director('edit', next < 0 ? i : next);
    }
    $('acceptEdit').onclick = () => decide([p], true);
    $('rejectEdit').onclick = () => decide([p], false);
    if ($('acceptAll')) $('acceptAll').onclick = () => decide(pending, true);
    return;
  }
  artNote('원본과 등록한 인물 기준표를 OpenAI에 보내요. 말풍선과 내레이션은 그대로 유지돼요.');
  let region = null;
  const clear = selectArea($('adSource'), (box) => {
    region = box;
    $('clearArea').disabled = !box;
    $('areaHint').textContent = box
      ? '선택 영역 바깥은 원본을 그대로 사용해요.'
      : '그림 위를 드래그하면 사각형 안만 바꿀 수 있어요.';
  });
  $('clearArea').onclick = clear;
  function usage() {
    const all = $('adAll').checked;
    clear();
    $('adSource').classList.toggle('adSelectable', !all);
    $('areaHint').hidden = all;
    $('adUsage').textContent =
      (all ? selectable.length : 1) + '컷에 계정 사용량이 적용돼요. 결과를 비교한 후 선택하세요.';
  }
  $('adSingle').onchange = $('adAll').onchange = usage;
  usage();
  const field = $('adRequest');
  function record() {
    p.editDraft = field.value;
    save();
  }
  field.oninput = record;
  function fill(t) {
    field.value = t;
    record();
    field.focus();
  }
  $('useGuide').onclick = () =>
    fill(
      '장면의 구도와 인물의 행동을 유지하고, 작품 스타일과 등록한 인물의 외모, 의상과 색상 설정을 반영해 줘.',
    );
  $('useClothes').onclick = () => {
    const colors = direction()
      .characters.filter((c) => validColor(c.color))
      .map((c) => c.name + '의 ' + (c.clothes || '대표 의상') + ' 색상을 ' + c.color + '로');
    fill(
      colors.length
        ? '화면에 등장한 인물만 대상으로 ' + colors.join(', ') + ' 변경해 줘. 나머지는 그대로 유지해 줘.'
        : '주인공의 재킷 색상만 빨간색으로 바꿔 줘.',
    );
  };
  $('useNight').onclick = () =>
    fill('같은 장소를 달빛이 비치는 밤으로 바꾸고, 인물과 구도는 유지해 줘.');
  $('useFace').onclick = () => fill('주인공의 표정만 눈물을 꾹 참고 있는 모습으로 바꿔 줘.');
  $('makeEdit').onclick = () => {
    const request = field.value.trim();
    if (!request) {
      field.focus();
      return artNote('바꾸고 싶은 부분과 원하는 모습을 적어 주세요.');
    }
    const ids = $('adAll').checked ? selectable : [i];
    const box = region;
    drawingTask({
      kind: 'edit',
      title: w.title,
      indices: ids,
      scene: (j) => panels[j].scene,
      generate: async (j, signal, onStage) => {
        const reference = await sourceID(j, signal);
        const edit =
          request +
          (box
            ? ' Only edit this rectangle on a 1024 × 1024 canvas (x,y,width,height from top left) [' +
              box.join(',') +
              ']. Keep full canvas and alignment.'
            : '');
        let image = await api(
          'edit',
          {
            reference,
            edit,
            index: j,
            style: stylePrompt(w.style),
            direction: direction(w.plan.panels[j].scene),
            plan: planForRequest(),
          },
          signal,
          onStage,
        );
        if (!hasImage(image)) throw Error('완성된 수정안을 받지 못했어요.');
        if (box) image = await localized(j, image, box, signal);
        signal.throwIfAborted();
        panels[j].proposal = { image, request, reference };
        w.time = now();
        artBadge();
        return image;
      },
      resume: reopen,
    });
  };
}
