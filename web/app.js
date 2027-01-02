'use strict';
const $ = (id) => document.getElementById(id);
const icons = {
  people: 'M14 8a4 4 0 1 1-8 0 4 4 0 1 1 8 0M2 21c0-8 16-8 16 0M17 4a4 4 0 0 1 0 8m2 4q3 1 3 5',
  photo:
    'M3 5q0-2 2-2h14q2 0 2 2v14q0 2-2 2H5q-2 0-2-2zM3 17l5-5 4 4 4-5 5 6M12 8a1.5 1.5 0 1 1-3 0 1.5 1.5 0 1 1 3 0',
  palette:
    'M12 3a9 9 0 0 0 0 18h1a2 2 0 0 0 1.5-3.4A2.2 2.2 0 0 1 16 14h2.5A3 3 0 0 0 21 11a9 9 0 0 0-9-8ZM7 11h.6M10 7.5h.6M15 8h.6M7.8 15h.6',
  user: 'M16 8a4 4 0 1 1-8 0 4 4 0 1 1 8 0M4 21c0-8 16-8 16 0',

  desk: 'M3 20h18M5 16l1-4L17 1l5 5-11 11-5 1zM14 5l5 5M3 5v11M3 5h6',
  folder: 'M2 7V5q0-2 2-2h6l3 3h7q2 0 2 2v10q0 2-2 2H4q-2 0-2-2V7zM3 10h18',
  cloud: 'M6 18a5 5 0 0 1-1-10 7 7 0 0 1 13 1 4.5 4.5 0 0 1 0 9M8 14l3 3 5-6',
  gear: 'M10 2h4l.7 2.6 2.2 1.2 2.6-.6 2 3.6-1.9 2v2.5l1.9 2-2 3.5-2.7-.6-2.1 1.2L14 22h-4l-.7-2.6-2.1-1.2-2.7.6-2-3.5 1.9-2v-2.5l-1.9-2 2-3.6 2.6.6 2.2-1.2ZM16 12a4 4 0 1 1-8 0 4 4 0 1 1 8 0',
  archive: 'M3 4h18v5H3zM5 9v11h14V9m-9 4h4',
  download: 'M12 3v12m-5-5 5 5 5-5M3 15v4q0 2 2 2h14q2 0 2-2v-4',
  pen: 'M12 4H5a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2h13a2 2 0 0 0 2-2v-7M17 3a2.8 2.8 0 0 1 4 4L11 17l-5 1 1-5zM15 5l4 4',
  plus: 'M12 4v16M4 12h16',
  dice: 'M10 3a3 3 0 0 1 4 0l7 7a3 3 0 0 1 0 4l-7 7a3 3 0 0 1-4 0l-7-7a3 3 0 0 1 0-4zM12 7v1m0 4v.5m0 4v1',
  spark: 'M10 4q0 9 9 9-9 0-9 9 0-9-9-9 9 0 9-9ZM19 2v6M16 5h6M19 17v4m-2-2h4',
  comic: 'M5 3h14q2 0 2 2v14q0 2-2 2H5q-2 0-2-2V5q0-2 2-2zM12 3v18m0-11h9M3 15h9',
  grid: 'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
  vertical: 'M4 3h16v7H4zM4 14h16v7H4z',
  expand: 'M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6',
  film: 'M3 4h18v16H3zM7 4v16M17 4v16M3 9h4m-4 6h4m10-6h4m-4 6h4M7 12h10',
  bulb: 'M9 18h6M10 22h4M9 15c0-2-4-3-4-7a7 7 0 0 1 14 0c0 4-4 5-4 7zM12 15v-5',
  refresh: 'M3 11a9 9 0 0 1 16-5l2 3m0-6v6h-6M21 13a9 9 0 0 1-16 5l-2-3m0 6v-6h6',
  history: 'M3 11a9 9 0 1 1 2 7M3 5v6h6m3-4v6l4 2',
  check: 'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M8 12l3 3 5-6',
  arrow: 'M4 12h16m-6-6 6 6-6 6',
  close: 'M5 5l14 14M19 5 5 19',
};
const icon = (name) =>
  '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round"><path d="' +
  icons[name] +
  '"/></svg>';
document.querySelectorAll('[data-i]').forEach((el) => (el.innerHTML = icon(el.dataset.i)));
const esc = (t) => String(t ?? '').replace(/[&<>"']/g, (k) => '&#' + k.charCodeAt(0) + ';');
const clip = (t, n) => (t.length > n ? t.slice(0, n - 1) + '…' : t);
const now = () => Date.now(),
  date = (t) => new Date(t).toLocaleString('ko-KR', { dateStyle: 'medium', timeStyle: 'short' });
const token = desktop ? '' : location.hash.slice(1) || sessionStorage.toonjieum;
if (!desktop && token) {
  sessionStorage.toonjieum = token;
  history.replaceState(null, '', '/');
}
let db,
  w,
  connected = false,
  planName = '',
  checking = true,
  vertical = false,
  saveTimer,
  toastTimer,
  queue = Promise.resolve(),
  controller,
  version = 0;
const modal = $('modal');
function close() {
  modal.close();
}
modal.addEventListener('close', () => {
  if (!modal.open) {
    $('modalBody').replaceChildren();
    $('modalBody').oninput = null;
  }
});
function show(title, html, width = 510) {
  $('modalBody').oninput = null;
  $('modalBody').innerHTML =
    '<div class="dialogHead"><h2>' +
    esc(title) +
    '</h2><button id="x" aria-label="닫기">' +
    icon('close') +
    '</button></div>' +
    html;
  modal.style.width = 'min(' + width + 'px,94vw)';
  $('x').onclick = close;
  if (!modal.open) modal.showModal();
  modal.scrollTop = 0;
}
function toast(t) {
  clearTimeout(toastTimer);
  $('toast').textContent = t;
  $('toast').hidden = false;
  toastTimer = setTimeout(() => ($('toast').hidden = true), 3600);
}
function error(e) {
  show(
    '확인이 필요해요',
    '<p>' +
      esc(e.name === 'AbortError' ? '작업을 중단했어요. 이미 완성된 컷은 남아 있어요.' : e.message) +
      '</p><div class="actions"><button class="primary" id="ok">확인</button></div>',
  );
  $('ok').onclick = close;
}
async function api(path, data = {}, signal, onStage) {
  if (desktop) return desktopRequest(path, data, signal, onStage);
  if (!token) throw Error('화면을 연결하지 못했어요. ToonJieum.exe를 다시 실행해 주세요.');
  let res;
  try {
    res = await fetch('/api/' + path, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-ToonJieum': token },
      body: JSON.stringify(data),
      signal,
    });
  } catch (e) {
    if (e.name === 'AbortError') throw e;
    throw Error('프로그램 연결이 끊겼어요. 글을 복사한 후 툰지음을 다시 실행해 주세요.');
  }
  if (res.status === 403) throw Error('새로 실행한 툰지음 창에서 작업해 주세요.');
  const val = await res.json();
  if (!res.ok) throw Error(val.error || '요청 실패');
  return val;
}
let pendingSave = false;
function save(immediate = false, quiet = false) {
  pendingSave = true;
  clearTimeout(saveTimer);
  const seq = ++version;
  $('saved').lastElementChild.textContent = '저장 중';
  function flush() {
    const snapshot = structuredClone(db);
    queue = queue
      .then(() => api('save', { data: snapshot }))
      .then(() => {
        if (version === seq) {
          pendingSave = false;
          $('saved').lastElementChild.textContent = '자동 저장됨';
        }
      })
      .catch((e) => {
        $('saved').lastElementChild.textContent = '저장 실패';
        if (quiet) return e;
        error(e);
      });
    return queue;
  }
  if (immediate) return flush();
  saveTimer = setTimeout(flush, 350);
}
window.addEventListener('beforeunload', (e) => {
  if (pendingSave) {
    e.preventDefault();
    e.returnValue = true;
  }
});
window.addEventListener('pagehide', () => {
  if (!desktop && db && pendingSave)
    fetch('/api/save', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-ToonJieum': token },
      body: JSON.stringify({ data: db }),
      keepalive: true,
    }).catch(() => {});
});
const blank = () => ({
  id: crypto.randomUUID(),
  title: '',
  story: '',
  style: styles[0],
  count: 4,
  history: [],
  time: now(),
});
function example() {
  const story =
    '비 오는 밤. 정류장에 노란 우산을 쓴 유나가 서 있다.\n\n벤치 위, 파랗게 빛나는 종이비행기.\n\n“이게… 왜 여기 있지?”\n유나는 종이비행기를 집어 든다.\n\n수십 개의 종이비행기가 밤하늘로 솟구친다.';
  return {
    ...blank(),
    title: '비 오는 날의 편지',
    story,
    source: story,
    madeStyle: styles[0],
    mode: '예제',
    plan: {
      cast: '유나, 검은 단발머리에 크림색 재킷과 노란 우산. 비 내리는 서울의 버스 정류장.',
      panels: [
        {
          scene: '멀리서 본 유나의 뒷모습과 텅 빈 정류장',
          caption: '비 오는 밤, 정류장엔 유나 혼자였다.',
        },
        { scene: '벤치의 파란 종이비행기와 다가오는 손', caption: '젖은 벤치 위, 낯익은 파란빛.' },
        {
          scene: '종이비행기를 집어 든 유나의 놀란 표정',
          caption: '유나의 손끝이 떨렸다.',
          line: '이게… 왜 여기 있지?',
        },
        {
          scene: '유나가 올려다보는 도시의 밤하늘 위로 빛나는 종이비행기 수십 개가 날아간다.',
          caption: '그때, 하늘 가득 편지가 날아올랐다.',
        },
      ].map((p) => ({ line: '', ...p, image: 'rain' })),
    },
    feedback: story,
    lesson: {
      praise:
        '노란 우산과 파란 종이비행기의 색이 대비돼서 유나에게서 비행기로 시선이 자연스럽게 옮겨 가요.',
      tip: '유나가 왜 놀랐을까요? 비행기에 얽힌 기억을 살짝 보여 주면 마지막 장면이 더 궁금해져요.',
      before: '유나는 종이비행기를 집어 든다.',
      after: '날개에 적힌 엄마의 글씨. 유나는 떨리는 손으로 비행기를 집어 든다.',
      exercise: '유나가 종이비행기를 알아본 이유를 한 문장으로 써 볼까요?',
    },
  };
}
function checkpoint() {
  const { history, ...rest } = w;
  if (!rest.story && !rest.plan && !rest.art) return;
  if (
    history.length &&
    JSON.stringify({ ...history[0], time: 0 }) === JSON.stringify({ ...rest, time: 0 })
  )
    return;
  history.unshift(structuredClone(rest));
  history.splice(10);
}
const defaultWorkspaceName = $('workspaceName').textContent;
function renderWorkspaceName() {
  const name = db.workspaceName || defaultWorkspaceName;
  $('workspaceName').textContent = name;
  $('brand').title = name + ' · 작업실 이름 변경';
  document.title = name + ' · 시나리오 작업실';
  if (desktop) window.runtime.WindowSetTitle(document.title);
}
function renameWorkspace() {
  show(
    '작업실 이름 변경',
    `<form id="renameForm">
      <p>모든 작품에서 상단과 창 제목에 표시할 이름이에요. 작품 제목은 그대로 유지돼요.</p>
      <label>작업실 이름<input id="workspaceNameInput" maxlength="30" required autocomplete="off" placeholder="예) 달빛 스튜디오"></label>
      <div class="actions">
        <button type="button" id="resetName" class="link">기본 이름으로</button>
        <span class="spacer"></span>
        <button type="button" id="cancelName" class="outlined">취소</button>
        <button type="submit" id="saveName" class="primary">저장</button>
      </div>
    </form>`,
    440,
  );
  const input = $('workspaceNameInput');
  input.value = $('workspaceName').textContent;
  input.focus();
  input.select();
  input.oninput = () => {
    $('saveName').disabled = !input.value.trim();
  };
  $('cancelName').onclick = close;
  $('resetName').onclick = () => {
    input.value = defaultWorkspaceName;
    $('saveName').disabled = false;
    input.focus();
    input.select();
  };
  $('renameForm').onsubmit = async (event) => {
    event.preventDefault();
    const name = input.value.trim();
    if (!name) return;
    close();
    if (name === $('workspaceName').textContent) return;
    db.workspaceName = name;
    renderWorkspaceName();
    await save(true);
    if (!pendingSave) toast('작업실 이름을 저장했어요.');
  };
}
function showPage(tab) {
  for (const [button, page] of Object.entries({
    studio: 'workspace',
    library: 'shelf',
    people: 'peoplePage',
  })) {
    $(page).hidden = tab !== button;
    $(button).classList.toggle('current', tab === button);
  }
  $('export').disabled = tab !== 'studio';
}
function switchWork(next) {
  w = next;
  db.active = w.id;
  showPage('studio');
  close();
  render();
  save(true);
}
function add(next) {
  db.works.unshift(next);
  switchWork(next);
  if (!next.story) $('story').focus();
}
function changed() {
  return w.plan && (w.story !== w.source || w.count !== w.plan.panels.length || w.style !== w.madeStyle);
}
function meta() {
  showStoryPeople();
  $('counter').textContent = w.story.length.toLocaleString() + ' / 5,000자';
  $('stale').hidden = !changed();
  $('make').disabled = !w.story.trim();
  $('review').disabled = !w.story.trim();
  $('settings').disabled = checking;
  $('settings').classList.toggle('online', connected);
  $('settings').innerHTML =
    icon(connected ? 'check' : 'user') +
    (checking ? '계정 확인 중' : connected ? 'ChatGPT 연결됨' : 'ChatGPT 로그인');
}
function render() {
  $('title').value = w.title;
  $('story').value = w.story;
  meta();
  choices();
  renderComic();
  teach();
}
function styleButton(name, expanded = false) {
  const b = document.createElement('button');
  b.title = styleBook[name].guide;
  b.textContent = name;
  b.prepend(thumbnail(name));
  if (expanded) {
    const caption = document.createElement('small');
    caption.textContent = b.title;
    b.append(caption);
  }
  b.classList.toggle('on', w.style === name);
  b.setAttribute('aria-pressed', w.style === name);
  b.onclick = () => {
    w.style = name;
    if (expanded) close();
    choices();
    meta();
    save();
    if (expanded) $('allStyles').focus();
    else $('styles').querySelector('.on').focus({ preventScroll: true });
  };
  return b;
}
function styleGallery() {
  show(
    '그림체 선택',
    '<p>같은 장면을 연습용 그림으로 비교해 보세요. 선택한 그림체는 다음 작화부터 적용돼요.</p><div class="styles" id="styleGallery"></div>',
    940,
  );
  $('styleGallery').append(...styles.map((name) => styleButton(name, true)));
}
function choices() {
  const visible = styles.slice(0, 6);
  if (styles.includes(w.style) && !visible.includes(w.style)) visible[visible.length - 1] = w.style;
  $('styles').replaceChildren(...visible.map((name) => styleButton(name)));
  $('allStyles').textContent = '전체 ' + styles.length + '종 ›';
  $('counts').replaceChildren();
  for (const n of [2, 4, 6, 8]) {
    const b = document.createElement('button');
    b.textContent = n + '컷';
    b.classList.toggle('on', w.count === n);
    b.setAttribute('aria-pressed', w.count === n);
    b.onclick = () => {
      w.count = n;
      choices();
      meta();
      save();
    };
    $('counts').append(b);
  }
}
function panelButton(work, i, action) {
  const btn = document.createElement('button'),
    p = work.plan.panels[i];
  btn.className = panelBubbles(p).some((b) => b.text && b.x < 0.5 && b.y < 0.5)
    ? 'panel lowerNumber'
    : 'panel';
  btn.setAttribute('aria-label', i + 1 + '컷 편집 ' + p.caption);
  btn.innerHTML =
    '<span class="shot"><canvas></canvas><span class="num">' +
    (i + 1) +
    '</span></span><span class="caption">' +
    esc(p.caption) +
    '</span>';
  picture(work, i)
    .then((c) => btn.querySelector('canvas').replaceWith(c))
    .catch(() => (btn.querySelector('.caption').textContent = '그림을 불러오지 못했어요.'));
  btn.onclick = action;
  return btn;
}
function renderComic() {
  artBadge();
  const el = $('comic');
  el.replaceChildren();
  $('pages').scrollTop = 0;
  $('grid').classList.toggle('on', !vertical);
  $('scroll').classList.toggle('on', vertical);
  for (const k of ['editplan', 'downloadComic', 'grid', 'scroll', 'zoom']) $(k).disabled = !w.plan;
  $('mode').hidden = !w.plan;
  $('mode').textContent = w.mode || '';
  $('readerTip').textContent = w.plan
    ? w.plan.panels.some((p) => p.outdated)
      ? '장면을 수정한 컷은 다시 그려야 반영돼요.'
      : w.mode === 'AI 콘티'
        ? '미완성 컷은 연습 그림이에요. 콘티 편집에서 이어 그리세요.'
        : '컷을 눌러 대사와 장면을 수정하세요.'
    : '';
  el.className = vertical ? 'vertical' : w.plan?.panels.length === 4 ? 'four' : '';
  if (!w.plan) {
    el.className = 'blank';
    el.innerHTML =
      '<img src="coach.svg" alt=""><h3>첫 장면을 그려 볼까요?</h3><p>원고를 쓰고 웹툰 만들기를 눌러 보세요.</p><button class="outlined" id="sample">예제 열기</button>';
    $('sample').onclick = () => add(example());
    return;
  }
  w.plan.panels.forEach((_, i) => el.append(panelButton(w, i, () => editPanel(i))));
}
function teach() {
  const el = $('lesson');
  el.scrollTop = 0;
  const l = w.story === w.feedback && w.lesson;
  const start = !w.story.trim();
  const intro = l
    ? l.exercise
    : start
      ? '처음엔 한 문장이면 충분해요. 주인공이 원하는 건 뭘까요?'
      : '지금 쓴 글에 맞춰 새로운 피드백을 받아 보세요.';
  el.innerHTML =
    '<div class="coachIntro"><img src="coach.svg" alt="고양이 코치"><span>' +
    esc(intro) +
    '</span></div>';
  const note = (cls, ic, t, body) =>
    el.insertAdjacentHTML(
      'beforeend',
      '<div class="note ' + cls + '"><h3><i>' + icon(ic) + '</i>' + t + '</h3>' + body + '</div>',
    );
  if (!l) {
    note(
      '',
      'check',
      '첫 문장 쓰기',
      '주인공이 있는 장소와 지금 하는 행동을 적어 보세요. “늦은 밤, 수아는 문 앞에서 열쇠를 만지작거린다.”',
    );
    note(
      'amber',
      'bulb',
      '다음 장면 잇기',
      '주인공이 원하는 일을 가로막는 사건을 넣어 보세요. 열쇠가 자물쇠에 맞지 않는다면 어떻게 할까요?',
    );
    if (!start) {
      el.insertAdjacentHTML(
        'beforeend',
        '<br><button class="full outlined" id="getLesson">지금 글 피드백 받기</button>',
      );
      $('getLesson').onclick = review;
    }
    return;
  }
  note('', 'check', '잘한 점', esc(l.praise));
  note('amber', 'bulb', '다듬을 점', esc(l.tip));
  const apply =
    l.before &&
    w.story.includes(l.before) &&
    l.before !== l.after &&
    w.story.length - l.before.length + l.after.length <= 5000;
  note(
    'blue',
    'pen',
    '이렇게 바꿔 볼까요?',
    '<div class="rewrite"><b>원문</b>' +
      esc(l.before) +
      '<hr><div class="better"><b>수정 예시</b>' +
      esc(l.after) +
      '</div>' +
      (apply ? '<button id="apply" class="link">원고에 적용하기 ' + icon('arrow') + '</button>' : '') +
      '</div>',
  );
  if (apply)
    $('apply').onclick = () => {
      checkpoint();
      w.story = w.story.replace(l.before, () => l.after);
      w.time = now();
      render();
      save(true);
      const pos = w.story.indexOf(l.after);
      $('story').focus();
      $('story').setSelectionRange(pos, pos + l.after.length);
      toast('원고에 적용했어요. 수정 기록에서 되돌릴 수 있어요.');
    };
}
function historyList() {
  show(
    '수정 기록',
    '<p>만들기와 예시 적용 전의 원고를 작품마다 최대 10개 보관해요. 복원하면 현재 버전도 기록에 남아요.</p>' +
      w.history
        .map(
          (v, i) =>
            '<div class="block"><div class="row"><strong>' +
            esc(v.title || '제목 없음') +
            '</strong><div class="spacer"></div><button class="small outlined" data-restore="' +
            i +
            '">복원</button></div><p>' +
            date(v.time) +
            '</p>' +
            esc(v.story) +
            '</div>',
        )
        .join('') +
      (w.history.length ? '' : '<div class="block">아직 기록이 없어요.</div>'),
  );
  document.querySelectorAll('[data-restore]').forEach(
    (btn) =>
      (btn.onclick = () => {
        const v = structuredClone(w.history[btn.dataset.restore]);
        checkpoint();
        Object.keys(w).forEach((k) => {
          if (k !== 'history') delete w[k];
        });
        Object.assign(w, v, { time: now() });
        switchWork(w);
      }),
  );
}
function shelf() {
  showPage('library');
  $('shelf').innerHTML =
    '<div class="row"><h2>내 작품</h2><span class="tag">' +
    db.works.length +
    '편</span><div class="spacer"></div><button id="openExample" class="outlined">예제 열기</button><button class="primary" id="fresh">새 글</button></div><div class="works" id="works"></div>';
  $('openExample').onclick = () => add(example());
  $('fresh').onclick = () => add(blank());
  [...db.works]
    .sort((a, b) => b.time - a.time)
    .forEach((item) => {
      const box = document.createElement('div');
      box.className = 'card work';
      box.innerHTML =
        '<button class="panel"><span class="shot"><canvas></canvas></span></button><strong>' +
        esc(item.title || '제목 없음') +
        '</strong><span class="muted">' +
        date(item.time) +
        '</span><div class="row"><button class="small outlined">열기</button>' +
        '<button class="small getComic" title="웹툰 다운로드 (.png)">' +
        icon('download') +
        '다운로드</button>' +
        '<div class="spacer"></div><button class="small">복제</button><button class="small danger">삭제</button></div>';
      const [cover, open, getComic, copy, del] = box.querySelectorAll('button');
      getComic.hidden = !item.plan;
      getComic.onclick = () => downloadComic(item);
      if (item.plan)
        picture(item, 0)
          .then((c) => cover.querySelector('canvas').replaceWith(c))
          .catch(() => (cover.textContent = '그림 없음'));
      else
        cover.innerHTML = '<span class="blank">' + esc(clip(item.story || '빈 원고', 110)) + '</span>';
      cover.onclick = open.onclick = () => switchWork(item);
      copy.onclick = () =>
        add({
          ...structuredClone(item),
          time: now(),
          id: crypto.randomUUID(),
          title: clip((item.title || '제목 없음') + ' 복사본', 50),
        });
      del.onclick = () => {
        show(
          '작품을 삭제할까요?',
          '<p>“' +
            esc(item.title || '제목 없음') +
            '”의 원고와 수정 기록이 함께 삭제돼요. 되돌릴 수 없어요.</p><div class="actions"><button id="cancel">취소</button><button id="delete" class="danger outlined">삭제</button></div>',
        );
        $('cancel').onclick = close;
        $('delete').onclick = () => {
          db.works = db.works.filter((x) => x !== item);
          if (!db.works.length) db.works.push(blank());
          if (w === item) {
            w = db.works[0];
            db.active = w.id;
          }
          save(true);
          close();
          shelf();
        };
      };
      $('works').append(box);
    });
}
function setAccount(a) {
  connected = a.type === 'chatgpt';
  planName = connected ? a.planType : '';
  checking = false;
  meta();
}
async function refreshAccount() {
  try {
    setAccount(await api('account'));
  } catch {
    setAccount({});
  }
}
function settings(resume) {
  if (checking) {
    toast('계정 상태를 확인하고 있어요. 잠시 후 다시 눌러 주세요.');
    return;
  }
  show(
    connected ? 'ChatGPT 계정' : 'ChatGPT로 로그인',
    '<div class="coachIntro"><img src="coach.svg" alt=""><span>' +
      (connected
        ? 'ChatGPT에 연결됐어요.' + (planName ? ' · ' + esc(planName) : '')
        : '내 ChatGPT 계정으로 콘티와 그림을 만들고 코칭을 받아 보세요.') +
      '</span></div><br><p>툰지음 전용 Codex가 계정 연결을 관리해요. AI 작업에 필요한 원고, 콘티, 스타일, 인물 설정 또는 참고 이미지를 OpenAI에 보냅니다.</p><p>계정의 Codex 사용 한도와 크레딧이 적용돼요. 계정에 따라 그림 생성이 제한될 수 있어요.</p>' +
      (connected
        ? '<p>로그아웃해도 이 PC에 저장한 작품은 유지돼요.</p><div class="actions"><button id="logout" class="outlined">로그아웃</button><button class="primary" id="ok">확인</button></div>'
        : '<p>휴대폰이나 PC에서 기기 코드로 인증할 수 있어요. 공용 PC에서는 사용 후 로그아웃해 주세요.</p><br><button id="login" class="dark full">ChatGPT로 로그인 ' +
          icon('arrow') +
          '</button><button id="loginLink" class="link full">이 PC에서 인증할 주소 받기</button>'),
  );
  if (connected) {
    $('ok').onclick = close;
    $('logout').onclick = () =>
      task('로그아웃 중…', async (signal) => {
        setAccount(await api('logout', {}, signal));
        toast('툰지음에서 로그아웃했어요.');
      });
  } else {
    const login = (method) =>
      task('ChatGPT 인증을 준비하고 있어요…', async (signal) => {
        try {
          const a = await api(method, {}, signal);
          if (a.type !== 'chatgpt') throw Error('로그인 상태를 확인하지 못했어요.');
          setAccount(a);
          if (typeof resume === 'function') resume();
          else toast('ChatGPT에 연결했어요.');
        } catch (e) {
          if (e.name === 'AbortError') throw Error('로그인을 중단했어요.');
          throw e;
        }
      });
    $('login').onclick = () => login('login');
    $('loginLink').onclick = () => login('loginLink');
  }
}
const ideas = [
  '막차에 올라탔는데 모든 승객이 내 이름을 알고 있다.',
  '수업이 끝난 빈 교실에서 책상 안의 편지가 말을 건다.',
  '우주 정거장에 혼자 남은 정비사에게 지구에서 택배가 온다.',
  '고양이가 물고 온 열쇠로 옆집의 닫힌 문이 열린다.',
  '바다에 떠내려간 모자가 십 년 뒤 똑같은 자리에 돌아온다.',
  '어제 다툰 친구와 도서관에서 마지막 한 권을 동시에 집는다.',
  '동생이 사라진 숲에서 나무 한 그루가 동생의 목소리로 웃는다.',
];
let ideaIndex = Math.floor(Math.random() * ideas.length);
function idea() {
  const t = ideas[ideaIndex++ % ideas.length];
  show(
    '오늘의 글감',
    '<p>이 한 줄에서 시작해 그다음 장면을 상상해 보세요.</p><div class="block">' +
      t +
      '</div><div class="actions"><button id="again">' +
      icon('dice') +
      '다른 글감</button><button id="use" class="primary">새 글로 시작</button></div>',
  );
  $('again').onclick = idea;
  $('use').onclick = () => {
    add({ ...blank(), story: t });
    $('story').focus();
  };
}
function chunks(story) {
  return story
    .trim()
    .split(/\n+|(?<=[.!?。])\s+/u)
    .map((x) => x.trim())
    .filter(Boolean);
}
// The local practice mode only segments text. It never calls the provider.
function localPlan() {
  const parts = chunks(w.story),
    panels = [];
  for (let i = 0; i < w.count; i++) {
    const a = Math.floor((i * parts.length) / w.count),
      b = Math.floor(((i + 1) * parts.length) / w.count);
    const scene = parts.slice(a, Math.max(a + 1, b)).join(' ');
    const line = scene.match(/[“"「]([^”"」]+)[”"」]/)?.[1] || '';
    const narration = scene.replace(/[“"「][^”"」]+[”"」]/g, '').trim();
    const framing = ['먼 풍경', '가까이', '표정', '다음 순간'];
    panels.push({
      scene,
      caption: clip(
        a === b ? framing[i % 4] + ' · ' + (narration || '잠시 정적이 흐른다.') : narration,
        45,
      ),
      line: a === b ? '' : clip(line, 38),
    });
  }
  return { cast: '', panels };
}
function localLesson() {
  const text = w.story,
    parts = chunks(text),
    before = clip(parts[0], 70).replace(/…$/, '');
  let l = {
    before,
    after: before + ' 그때, 뒤에서 발소리가 뚝 멎었다.',
    praise:
      '“' + clip(parts[0], 32) + '”에서 출발하는 장면이 생겼어요. 이제 그 순간의 전과 후를 이어 보세요.',
    tip: '주인공의 계획을 흔드는 사건을 한 가지 넣어 보세요. 독자는 다음에 무슨 일이 일어날지 예상하게 돼요.',
    exercise: '첫 장면 뒤에 예상 밖의 소리나 움직임을 한 줄 보태 보세요.',
  };
  const emotion = parts.find((t) => /슬펐다|무서웠다|화가 났다|기뻤다|불안했다|떨렸다/.test(t));
  if (emotion) {
    const map = {
      슬펐다: '고개를 숙이고 소매로 눈가를 훔쳤다',
      무서웠다: '한 발 뒤로 물러섰다',
      '화가 났다': '이를 악물고 두 손을 꽉 쥐었다',
      기뻤다: '입꼬리가 올라가는 걸 숨기지 못했다',
      불안했다: '손톱 끝을 만지작거렸다',
      떨렸다: '손끝을 주머니 깊숙이 감췄다',
    };
    l.before = emotion.slice(0, 160);
    l.after = l.before.replace(/슬펐다|무서웠다|화가 났다|기뻤다|불안했다|떨렸다/, (k) => map[k]);
    l.tip = '감정에 이름을 붙인 곳이 있어요. 배우가 그 감정을 어떻게 보여 줄지 행동으로 적어 보세요.';
    l.exercise = '감정을 표현한 단어 하나를 지우고 손이나 시선의 움직임으로 바꿔 보세요.';
  } else if (parts.length > 2) {
    l.before = parts.at(-1).slice(0, 110);
    l.after = '잠깐, 숨소리마저 멎는다. ' + l.before;
    l.tip =
      '마지막 장면 직전에 잠깐 멈춰 보세요. 중요한 순간 앞에 조용한 한 컷을 두면 다음 장면이 강조돼요.';
    l.exercise = '끝에서 두 번째 컷을 대사 없이 보여 준다면 무엇을 그릴까요?';
  }
  if (/[“"「]/.test(text))
    l.praise =
      '“' +
      clip(text.match(/[“"「]([^”"」]+)/)?.[1] || parts[0], 35) +
      '”처럼 대사를 넣어서 인물의 목소리를 들려줬어요. 말투를 바꾸며 인물의 성격도 실험해 보세요.';
  else if (parts.length > 1)
    l.praise =
      '첫 장면 “' +
      clip(parts[0], 25) +
      '”에서 마지막 “' +
      clip(parts.at(-1), 25) +
      '”까지 나누어 적어 컷이 바뀔 지점을 찾기 쉬워요.';
  return l;
}
function previousStory() {
  return w.history.find((x) => x.story !== w.story)?.story || '';
}
function workArgs() {
  return { story: w.story, count: w.count, previous: previousStory() };
}
function progress(t) {
  $('job').textContent = t;
}
// Only one Codex workflow may be active. Each completed image is saved separately.
async function task(text, fn) {
  if (controller) return;
  close();
  controller = new AbortController();
  for (const el of document.querySelectorAll('main,header')) el.inert = true;
  $('progress').hidden = false;
  $('stop').focus();
  progress(text);
  $('stop').onclick = () => controller.abort();
  try {
    await fn(controller.signal);
  } catch (e) {
    error(e);
  } finally {
    controller = null;
    $('loginChallenge').hidden = true;
    $('loginChallenge').replaceChildren();
    $('progress').hidden = true;
    for (const el of document.querySelectorAll('main,header')) el.inert = false;
  }
}
function setLesson(l) {
  w.feedback = w.story;
  w.lesson = l;
  w.time = now();
  save(true);
  teach();
}
function review() {
  show(
    '지금 글 피드백 받기',
    '<p>기본 코칭은 이 기기에서 문장과 대사를 살펴봐요. AI 코칭은 현재 글과 이전 원고를 비교하고, 고칠 곳을 구체적으로 짚어 줘요. ChatGPT 계정의 Codex 사용량에 포함돼요.</p><div class="actions"><button id="basic" class="outlined">기본 코칭</button><button id="smart" class="primary">' +
      (connected ? 'AI 코칭 받기' : 'ChatGPT로 로그인') +
      '</button></div>',
  );
  $('basic').onclick = () => {
    close();
    setLesson(localLesson());
    toast('기본 코칭을 갱신했어요.');
  };
  $('smart').onclick = () =>
    connected
      ? task('원고를 읽고 있어요…', async (signal) =>
          setLesson(
            await api(
              'coach',
              { ...workArgs(), plan: changed() || !w.plan ? null : planForRequest() },
              signal,
            ),
          ),
        )
      : settings(review);
}
function installPlan(plan, mode) {
  checkpoint();
  w.plan = plan;
  w.mode = mode;
  w.source = w.story;
  w.madeStyle = w.style;
  w.time = now();
  w.lesson = null;
  render();
  save(true);
}
function make() {
  if (!w.story.trim()) return;
  show(
    '웹툰 만들기',
    '<p>' +
      esc(w.style) +
      ' · ' +
      w.count +
      '컷</p><div class="block"><h3>AI 웹툰</h3><p>콘티 작가와 코치가 원고를 읽고 장면과 수정 예시를 만들어요. 콘티를 확인한 뒤에 그림 생성을 시작해요.</p><p>ChatGPT 계정의 Codex 한도가 적용돼요. 원고 분석과 코칭을 먼저 진행하고, 그림은 컷마다 따로 요청해요.</p><br><button class="primary full" id="ai">' +
      icon('spark') +
      (connected ? 'AI 콘티와 코칭 받기' : 'ChatGPT로 로그인') +
      '</button></div><div class="block"><h3>연습용 콘티</h3><p>로그인 없이 이 PC에서 사용</p><p>문장을 컷으로 나누고 일부 배경과 표정을 정해진 그림으로 조합해요. 짧은 글은 같은 장면이 반복될 수 있어요.</p><br><button class="outlined full" id="offline">연습용 콘티와 기본 코칭 받기</button></div>',
  );
  $('offline').onclick = () => {
    close();
    installPlan(localPlan(), '연습 콘티');
    setLesson(localLesson());
    toast('연습용 콘티를 만들었어요.');
  };
  $('ai').onclick = () =>
    connected
      ? task('콘티 작가가 장면을 나누고 있어요…', async (signal) => {
          const args = workArgs(),
            plan = await api(
              'plan',
              { story: args.story, count: args.count, direction: direction() },
              signal,
            );
          installPlan(plan, 'AI 콘티');
          progress('코치가 원고와 콘티를 읽고 있어요…');
          setLesson(await api('coach', { ...args, plan }, signal));
          editPlan();
        })
      : settings(make);
}
function panelFields(p, i) {
  return (
    '<label>장면 설명<textarea id="scene' +
    i +
    '" rows="3">' +
    esc(p.scene) +
    '</textarea></label><label>내레이션<input id="caption' +
    i +
    '" maxlength="90" value="' +
    esc(p.caption) +
    '"></label>' +
    bubbleFields(i)
  );
}
function takePanel(p, i) {
  const scene = $('scene' + i).value.trim() || p.scene;
  return {
    ...p,
    scene,
    caption: $('caption' + i).value.trim(),
    outdated: !!p.image && (!!p.outdated || scene !== p.scene),
  };
}
function planForRequest() {
  return {
    cast: w.plan.cast,
    panels: w.plan.panels.map((p) => ({ caption: p.caption, scene: p.scene, line: dialogue(p) })),
  };
}
function draw(indices) {
  if (
    indices.some((i) => w.plan.panels[i].proposal) &&
    !confirm('다시 그리면 해당 컷의 미검토 수정안이 사라져요. 계속할까요?')
  )
    return;
  if (!connected) {
    settings(editPlan);
    return;
  }
  return drawingTask({
    kind: 'draw',
    title: w.title,
    indices,
    scene: (i) => w.plan.panels[i].scene,
    generate: async (i, signal, onStage) => {
      const reference =
        w.plan.panels.find((p, k) => k !== i && p.image && p.image !== 'rain' && !p.outdated)?.image ||
        '';
      const image = await api(
        'draw',
        {
          plan: planForRequest(),
          style: stylePrompt(w.style),
          direction: direction(w.plan.panels[i].scene),
          index: i,
          reference,
        },
        signal,
        onStage,
      );
      signal.throwIfAborted();
      if (!hasImage(image)) throw Error('완성된 그림을 받지 못했어요.');
      const p = w.plan.panels[i];
      rememberPanel(p);
      p.image = image;
      delete p.imported;
      p.outdated = false;
      w.mode = w.plan.panels.every((p) => p.image && p.image !== 'rain')
        ? w.plan.panels.some((p) => p.imported)
          ? '편집본'
          : 'AI 웹툰'
        : 'AI 콘티';
      if (indices.length === w.plan.panels.length && i === indices.at(-1)) w.madeStyle = w.style;
      w.time = now();
      renderComic();
      meta();
      return image;
    },
    complete: () => toast('그림을 완성했어요.'),
  });
}
function editPlan() {
  const plan = w.plan;
  show(
    '콘티 편집',
    '<p>인물과 장면을 확인하고 대사를 고쳐 보세요. 저장하면 글자가 바로 반영돼요. 이미 만든 그림은 다시 그릴 때 바뀌어요.</p><label>공통 인물과 배경<textarea rows="6" id="cast" placeholder="예) 유나는 단발머리에 노란 우산을 들고 있어요.">' +
      esc(plan.cast) +
      '</textarea></label>' +
      plan.panels
        .map((p, i) => '<div class="block"><h3>' + (i + 1) + '컷</h3>' + panelFields(p, i) + '</div>')
        .join('') +
      '<br><p id="drawInfo"></p><div class="actions"><button id="savePlan" class="outlined">콘티 저장</button><button id="drawPlan" class="primary"></button></div>',
    620,
  );
  const readers = plan.panels.map((p, i) => bindBubbleEditor(i, p));
  const read = () => ({ cast: $('cast').value.trim(), panels: readers.map((read) => read()) });
  function targets(next) {
    return next.panels.flatMap((p, i) => (!p.image || p.outdated || next.cast !== plan.cast ? [i] : []));
  }
  function showUsage() {
    const n = targets(read()).length || plan.panels.length;
    $('drawInfo').textContent =
      '그리기를 누르면 콘티와 참고 그림을 Codex에 보내요. 그림 ' + n + '컷에 계정 사용량이 적용돼요.';
    $('drawPlan').textContent = connected
      ? (targets(read()).length ? '바뀐 컷과 빈 컷 그리기' : '전체 다시 그리기') + ' (' + n + '컷)'
      : 'ChatGPT로 로그인';
  }
  showUsage();
  $('modalBody').oninput = showUsage;
  function update(redraw) {
    const next = read(),
      ids = targets(next);
    checkpoint();
    if (next.cast !== plan.cast)
      next.panels.forEach((p) => {
        if (p.image) p.outdated = true;
      });
    w.plan = next;
    w.time = now();
    close();
    renderComic();
    save(true);
    if (redraw) draw(ids.length ? ids : next.panels.map((_, i) => i));
  }
  $('savePlan').onclick = () => update(false);
  $('drawPlan').onclick = () => update(true);
}
function editPanel(i) {
  const p = w.plan.panels[i];
  show(
    i + 1 + '컷 편집',
    `<div class="panelEditor">
      <div class="panelArt">
        <div class="shot" id="preview"></div>
        <p id="dragHint"></p>
        <div class="tailLegend"><span class="anchor"></span>꼬리 시작점<span class="tip"></span>꼬리 끝<span>두 점을 끌어 조절하세요.</span></div>
      </div>
      <div class="panelFields">
        ${panelFields(p, i)}${tailControls()}
        <button class="adJump full" id="retouch">${icon('palette')}${p.proposal ? '원본과 수정안 비교하기' : '아트 디렉터로 그림 수정하기'}</button>
        <div class="row"><button class="link" id="copyPrompt">그림 요청문 복사</button><div class="spacer"></div><button id="chooseImage" class="link">그림 가져오기</button><input id="importFile" type="file" accept="image/png,image/jpeg,image/webp" hidden></div>
        <p class="muted" id="importHint">다른 그림을 가져오면 정사각형으로 중앙을 잘라요.</p>
      </div>
    </div>
    <div class="actions"><p>대사와 위치만 바꿀 때는 저장을 눌러 주세요.</p><span class="spacer"></span>
    <button id="redraw" class="outlined">${connected ? '이 컷 다시 그리기' : 'ChatGPT로 로그인'}</button>
    <button id="keep" class="primary">저장</button></div>`,
    940,
  );
  const readPanel = bindBubbleEditor(i, p, true);
  function update(redraw) {
    checkpoint();
    w.plan.panels[i] = readPanel();
    w.time = now();
    close();
    renderComic();
    save(true);
    if (redraw) draw([i]);
  }
  $('copyPrompt').onclick = async () => {
    const next = readPanel();
    const prompt = [
      '정사각형 웹툰 한 컷을 그려 줘. 말풍선과 글자는 그리지 마.',
      stylePrompt(w.style),
      directionText(),
      w.plan.cast,
      next.scene,
      next.caption,
      dialogue(next),
    ]
      .filter(Boolean)
      .join('\n');
    try {
      await copyText(prompt);
      $('importHint').textContent = '복사했어요. ChatGPT에 붙여넣어 그림을 만든 뒤 가져올 수 있어요.';
    } catch {
      const text = document.createElement('textarea');
      text.value = prompt;
      $('importHint').replaceChildren(text);
      text.select();
    }
  };
  $('chooseImage').onclick = () => $('importFile').click();
  $('importFile').onchange = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    if (p.proposal && !confirm('그림을 가져오면 이 컷의 미검토 수정안이 사라져요. 계속할까요?')) return;
    const next = readPanel();
    await task('그림을 가져오고 있어요…', async (signal) => {
      if (file.size > 30000000 || !['image/png', 'image/jpeg', 'image/webp'].includes(file.type))
        throw Error('30MB 이하의 PNG, JPG, WebP를 선택해 주세요.');
      const im = await createImageBitmap(file).catch(() => {
        throw Error('선택한 그림을 열 수 없어요.');
      });
      const square = canvasOf(1024),
        side = Math.min(im.width, im.height);
      square
        .getContext('2d')
        .drawImage(im, (im.width - side) / 2, (im.height - side) / 2, side, side, 0, 0, 1024, 1024);
      im.close();
      const image = await api('import', { image: square.toDataURL('image/png').split(',')[1] }, signal);
      checkpoint();
      rememberPanel(next);
      w.plan.panels[i] = { ...next, image, outdated: false, imported: true };
      w.mode = '편집본';
      w.time = now();
      renderComic();
      await save(true);
      toast('그림을 가져왔어요.');
    });
  };
  $('retouch').onclick = () => {
    const next = readPanel();
    if (
      JSON.stringify(panelBubbles(next)) !== JSON.stringify(panelBubbles(p)) ||
      next.scene !== p.scene ||
      next.caption !== p.caption
    )
      update(false);
    director('edit', i);
  };
  $('redraw').onclick = () => update(true);
  $('keep').onclick = () => update(false);
}
function zoom() {
  show(w.title || '제목 없음', '<div class="comics vertical" id="large"></div>', 760);
  w.plan.panels.forEach((_, i) => $('large').append(panelButton(w, i, () => editPanel(i))));
}
async function download(blob, extension, title = w.title) {
  const a = document.createElement('a');
  a.download = (title.trim().replace(/[\\/:*?"<>|]/g, '_') || '툰지음') + '.' + extension;
  if (desktop) return desktopExport(blob, a.download);
  a.href = URL.createObjectURL(blob);
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 30000);
}
function downloadComic(work) {
  if (!work.plan) return;
  return task('웹툰을 PNG로 만들고 있어요…', async (signal) => {
    await document.fonts.ready;
    const blob = await comicPng(work, signal);
    if (signal.aborted) return;
    await download(blob, 'png', work.title || '제목 없음');
    if (!desktop) toast('웹툰 다운로드를 시작했어요.');
  });
}
async function comicPng(work, signal) {
  const { panels } = work.plan;
  const measure = canvasOf(1).getContext('2d');
  measure.font = '500 34px Pretendard, sans-serif';
  const captions = panels.map((p) => linesOf(measure, p.caption, 990));
  const titleLines = linesOf(
    Object.assign(measure, { font: '750 52px Pretendard, sans-serif' }),
    work.title || '제목 없음',
    1000,
  );
  const top = 100 + titleLines.length * 72;
  const target = canvasOf(1120, top + captions.reduce((h, lines) => h + 1120 + lines.length * 52, 0)),
    c = target.getContext('2d');
  c.fillStyle = 'white';
  c.fillRect(0, 0, 1120, target.height);
  c.fillStyle = '#1b2034';
  c.textAlign = 'center';
  c.font = measure.font;
  titleLines.forEach((line, i) => c.fillText(line, 560, 95 + 72 * i));
  let y = top;
  c.font = '500 34px Pretendard, sans-serif';
  // Render one panel at a time so longer strips need only one temporary canvas.
  for (let i = 0; i < panels.length; i++) {
    if (signal.aborted) return;
    progress('웹툰을 PNG로 만들고 있어요 (' + (i + 1) + ' / ' + panels.length + ')');
    const pic = await picture(work, i).catch(() => {
      throw Error(i + 1 + '컷의 그림을 불러오지 못했어요. 해당 컷을 확인한 뒤 다시 다운로드해 주세요.');
    });
    c.drawImage(pic, 48, y);
    pic.width = 0;
    y += 1048;
    captions[i].forEach((line) => {
      y += 52;
      c.fillText(line, 560, y);
    });
    y += 72;
  }
  if (signal.aborted) return;
  progress('다운로드 파일을 준비하고 있어요…');
  const blob = await new Promise((resolve) => target.toBlob(resolve));
  if (!blob) throw Error('이미지를 저장할 수 없어요.');
  return blob;
}
function exportWork() {
  show(
    '내보내기',
    '<p>' +
      (changed()
        ? '그림은 마지막으로 만든 버전이에요. 원고는 현재 편집한 내용으로 저장해요.'
        : '웹툰은 말풍선과 내레이션이 포함된 세로형 이미지로 저장해요.') +
      '</p><div class="actions"><button class="outlined" id="txt">원고 저장 (.txt)</button><button id="png" class="primary" ' +
      (w.plan ? '' : 'disabled') +
      '>웹툰 저장 (.png)</button></div>',
  );
  $('txt').onclick = () => {
    close();
    download(
      new Blob(['\uFEFF' + w.title + '\n\n' + w.story], { type: 'text/plain;charset=utf-8' }),
      'txt',
    ).catch(error);
  };
  $('png').onclick = () => downloadComic(w);
}
async function init() {
  const initData = await api('load');

  db = initData.data || { works: [example()] };
  w = db.works.find((x) => x.id === db.active) || db.works[0];
  db.active = w.id;
  initPeople();
  renderWorkspaceName();
  const binds = {
    brand: renameWorkspace,
    renameWorkspace,
    new: () => add(blank()),
    settings,
    make,
    review,
    history: historyList,
    studio: () => switchWork(w),
    library: shelf,
    people: () => openPeople(),
    grid: () => {
      vertical = false;
      renderComic();
    },
    scroll: () => {
      vertical = true;
      renderComic();
    },
    zoom,
    director: () => director(),
    allStyles: styleGallery,
    editplan: editPlan,
    backup: openBackups,
    export: exportWork,
    downloadComic: () => downloadComic(w),
    idea,
  };
  Object.entries(binds).forEach(([id, fn]) => ($(id).onclick = fn));
  for (const field of ['title', 'story']) {
    let writing = false;
    $(field).oninput = () => {
      if (!writing) {
        checkpoint();
        writing = true;
      }
      w[field] = $(field).value;
      w.time = now();
      meta();
      if (field === 'story') teach();
      save();
    };
    $(field).onblur = () => {
      writing = false;
    };
  }
  await document.fonts.ready;
  render();
  if (!initData.data) save(true);
  async function hold() {
    try {
      await api('session');
      setTimeout(hold, 100);
    } catch {
      $('saved').lastElementChild.textContent = '연결 확인 중';
      setTimeout(hold, 1500);
    }
  }
  if (!desktop) hold();
  refreshAccount();
}
if (desktop) connectDesktop();
init().catch(error);
