'use strict';

// Elapsed times come from the monotonic clock. Only completed, saved images
// count towards the bar and the per-batch time estimate.
const drawingStages = [
  ['preparing', '장면과 참고 그림 준비'],
  ['accepted', 'Codex 요청 접수'],
  ['generating', '이미지 생성 중'],
  ['received', '완성된 그림 수신'],
  ['saving', '그림 확인 및 저장'],
];
function drawTime(ms) {
  const sec = Math.max(0, Math.floor(ms / 1000));
  const parts = [Math.floor(sec / 60) % 60, sec % 60];
  if (sec >= 3600) parts.unshift(Math.floor(sec / 3600));
  return parts.map((v) => String(v).padStart(2, '0')).join(':');
}
function drawEstimate(samples, remaining, elapsed) {
  if (!samples.length) return remaining > 1 ? '첫 컷 완료 후 남은 시간 표시' : '';
  const avg = samples.reduce((a, b) => a + b, 0) / samples.length;
  if (elapsed >= avg) return '평균보다 오래 걸리고 있어요';
  return '약 ' + drawTime(Math.ceil((avg * remaining - elapsed) / 1000) * 1000) + ' 남음';
}

function drawingView({ title, indices, kind, scene }, signal) {
  const panel = $('drawing');
  const sheet = kind === 'sheet' || kind === 'turnaround';
  const unit = sheet ? '장' : '컷';
  const labels = indices.map((i) => (sheet ? '기준표' : i + 1 + '컷'));
  const total = indices.length;
  const samples = [];
  const started = performance.now();
  let current, attempt, stage, times, failure, pause;
  panel.innerHTML = `
    <div class="drawing-body">
      <div class="draw-top">
        <img width="24" src="logo.svg" alt=""><b id="drawingTitle"></b>
        <span id="drawElapsed"></span>
      </div>
      <div class="draw-row">
        <h2 id="drawHeading" aria-live="polite"></h2>
        <b class="draw-count"><span id="drawCount"></span> / ${total}${unit}</b>
      </div>
      <progress id="drawBar" aria-label="저장 완료" max="${total}" value="0"></progress>
      <div id="drawCards"></div>
      <div class="draw-scene"><b>${sheet ? '작업 내용' : '현재 장면'}</b><span id="drawScene"></span></div>
      <div class="draw-row draw-detail"><b id="drawLabel"></b><span id="drawItemTime"></span></div>
      <ol id="drawSteps">${drawingStages.map(([, label]) =>
        '<li><i></i><span>' + label + '</span><em></em><time></time></li>').join('')}</ol>
      <div id="drawMessage" role="status" hidden></div>
    </div>
    <div class="draw-foot">
      <div><b id="drawETA"></b><span id="drawNote"></span></div>
      <button class="outlined small" id="drawStop">중단</button>
      <button class="primary small" id="drawRetry" hidden>다시 시도</button>
    </div>`;
  $('drawingTitle').textContent = title || '제목 없음';
  const cards = $('drawCards');
  cards.hidden = sheet;
  cards.style.setProperty('--count', total);
  cards.innerHTML = labels.map((label) =>
    '<div class="draw-cell"><div class="draw-shot"><b>' + label +
    '</b><span></span></div><div class="draw-status">대기 중</div></div>').join('');
  const steps = Array.from($('drawSteps').children);
  const stop = $('drawStop'), retry = $('drawRetry');
  const cancel = () => controller.abort();
  stop.onclick = cancel;
  $('basicProgress').hidden = true;
  panel.hidden = false;
  stop.focus();

  function tick() {
    if (failure) return;
    const now = performance.now();
    const since = now - times[stage];
    $('drawElapsed').textContent = '전체 경과 ' + drawTime(now - started);
    $('drawItemTime').textContent = (sheet ? '경과 ' : '이 컷 경과 ') + drawTime(now - attempt);
    steps[stage].querySelector('em').textContent = '시작 후 ' + drawTime(since);
    $('drawETA').textContent = drawEstimate(samples, total - current, now - attempt - pause.total);
    const msg = $('drawMessage');
    const firstWarning = msg.hidden && since >= 90000;
    msg.hidden = since < 90000;
    if (firstWarning) {
      msg.textContent = stage < 4
        ? '마지막 응답 후 1분 30초 이상 지났어요. 조금 더 기다리거나 중단할 수 있어요. 저장한 그림은 유지돼요.'
        : '저장이 평소보다 오래 걸리고 있어요. 저장 공간을 확인해 주세요.';
      msg.scrollIntoView({ block: 'nearest' });
    }
  }
  function advance(name) {
    const next = drawingStages.findIndex(([s]) => s === name);
    if (next < 0 || next <= stage || failure || signal.aborted) return;
    stage = next;
    times[stage] = performance.now();
    steps.forEach((row, i) => {
      row.className = i === stage ? 'active' : i < stage ? 'done' : '';
      row.querySelector('time').textContent =
        times[i] != null ? drawTime(times[i] - attempt) : i < stage ? '—' : '대기';
      row.querySelector('span').textContent = i === 2 && stage > 2 ? '이미지 생성' : drawingStages[i][1];
      row.querySelector('em').textContent = '';
    });
    tick();
  }
  function start(j, saveOnly) {
    current = j;
    failure = false;
    if (saveOnly) {
      pause.total += performance.now() - pause.start;
    } else {
      pause = { total: 0 };
      attempt = performance.now();
      times = [];
    }
    stage = -1;
    const card = cards.children[j];
    card.className = 'draw-cell active';
    card.lastChild.textContent = saveOnly ? '저장 중' : '그리는 중';
    cards.scrollLeft = Math.max(0, card.offsetLeft - cards.clientWidth + card.offsetWidth);
    $('drawScene').textContent = scene(indices[j]) || '장면 설명 없음';
    $('drawScene').scrollTop = 0;
    panel.firstElementChild.scrollTop = 0;
    $('drawLabel').textContent = labels[j] + ' 작업 상세';
    $('drawHeading').textContent = labels[j] + (saveOnly ? ' 저장 중' :
      kind === 'edit' ? ' 수정안을 만들고 있어요' : sheet ? '를 그리고 있어요' : '을 그리고 있어요');
    $('drawCount').textContent = j + unit + ' 완료';
    $('drawNote').textContent = sheet ? '완성된 기준표는 자동 저장돼요.' : '완성된 컷은 자동으로 저장돼요.';
    $('drawMessage').className = '';
    advance(saveOnly ? 'saving' : 'preparing');
  }
  function saved(image) {
    const card = cards.children[current];
    samples.push(performance.now() - attempt - pause.total);
    card.className = 'draw-cell done';
    card.lastChild.textContent = '저장 완료';
    const img = new Image();
    img.alt = labels[current] + ' 완성본';
    img.onerror = () => { img.replaceWith('저장됨'); };
    img.src = artURL(image);
    card.firstChild.lastChild.replaceWith(img);
    $('drawBar').value = current + 1;
    $('drawCount').textContent = current + 1 + unit + ' 완료';
  }
  function askRetry(err, saveOnly) {
    failure = true;
    pause.start = performance.now();
    const card = cards.children[current];
    card.className = 'draw-cell failed';
    card.lastChild.textContent = '확인 필요';
    steps[stage].className = 'failed';
    steps[stage].querySelector('em').textContent = '';
    $('drawHeading').textContent = labels[current] + (saveOnly ? ' 저장 실패' : ' 작업을 마치지 못했어요');
    $('drawETA').textContent = '';
    const msg = $('drawMessage');
    msg.className = 'failed';
    msg.textContent = err.message || '연결을 확인한 뒤 다시 시도해 주세요.';
    msg.hidden = false;
    $('drawNote').textContent = saveOnly ? '그림을 다시 그리지 않고 저장만 시도해요.'
      : (sheet ? '기준표' : labels[current]) + '부터 다시 시도하면 계정 사용량이 차감될 수 있어요.';
    retry.hidden = false;
    retry.textContent = saveOnly ? '저장 다시 시도' : '다시 시도';
    stop.textContent = '닫기';
    msg.scrollIntoView({ block: 'nearest' });
    retry.focus();
    return new Promise((resolve) => {
      const finish = (again) => {
        signal.removeEventListener('abort', abort);
        retry.hidden = true;
        retry.onclick = null;
        stop.textContent = '중단';
        stop.onclick = cancel;
        if (again) stop.focus();
        resolve(again);
      };
      const abort = () => finish(false);
      signal.addEventListener('abort', abort, { once: true });
      retry.onclick = () => finish(true);
      stop.onclick = abort;
    });
  }
  const timer = setInterval(tick, 1000);
  function dispose() {
    clearInterval(timer);
    panel.hidden = true;
    panel.replaceChildren();
    $('basicProgress').hidden = false;
  }
  return { start, advance, saved, askRetry, dispose };
}

// Retry only the unfinished unit. A failed library write keeps its in-memory
// result, so saving again never spends account usage on another generation.
function drawingTask(options) {
  const { indices, generate, complete, resume } = options;
  if (!connected) return settings(resume);
  return task('그림을 준비하고 있어요…', async (signal) => {
    const view = drawingView(options, signal);
    try {
      for (const [j, i] of indices.entries()) {
        let image;
        while (true) {
          signal.throwIfAborted();
          view.start(j, !!image);
          try {
            if (!image) {
              image = await generate(i, signal, view.advance);
              view.advance('saving');
            }
            const saveFailure = await save(true, true);
            if (saveFailure) throw saveFailure;
            if (pendingSave) throw Error('작품을 저장하지 못했어요. 디스크 공간과 폴더 권한을 확인해 주세요.');
            view.saved(image);
            break;
          } catch (err) {
            signal.throwIfAborted();
            if (!(await view.askRetry(err, !!image))) return;
          }
        }
      }
      complete?.();
    } catch (err) {
      if (err.name !== 'AbortError') throw err;
      toast('작업을 중단했어요. 저장된 그림은 남아 있어요.');
    } finally {
      view.dispose();
      resume?.();
    }
  });
}
