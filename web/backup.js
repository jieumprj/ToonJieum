'use strict';

let backupRunning = false;

function linkedPeople(works, people) {
  const linked = new Set();
  for (const work of works) {
    for (const revision of [work, ...work.history]) {
      const text = [revision.story, revision.source, revision.plan?.cast,
        ...(revision.plan?.panels || []).map((p) => p.scene)].join('\n');
      for (const actor of storyCast(people, text)) linked.add(actor);
    }
  }
  return people.filter((p) => linked.has(p.active));
}

async function openBackups() {
  if (backupRunning || controller) return;
  let prefs, tab = 'make', scope = 'all', preview;
  const works = new Set([w.id]);
  const people = new Set(db.people.map((p) => p.id));
  let includeCast = true;
  const scopes = { all: '전체 작업실', works: '작품 선택', people: '내 인물' };
  const personName = (p) => p.active?.name || p.draft.name || '이름 없는 인물';
  const ask = (action, args = {}) => api('backup', { action, ...args });

  async function run(message, fn) {
    if (backupRunning) return;
    backupRunning = true;
    show('백업 및 복원', '<p role="status">' + esc(message) + '</p>');
    $('x').hidden = true;
    const blockClose = (event) => event.preventDefault();
    modal.addEventListener('cancel', blockClose);
    try {
      await fn();
    } catch (e) {
      error(e);
      if (prefs) $('ok').onclick = renderBackup;
    } finally {
      modal.removeEventListener('cancel', blockClose);
      backupRunning = false;
    }
  }

  function renderBackup() {
    show('백업 및 복원', `
      <div class="backupTabs">${Object.entries({ make: '백업 만들기', restore: '검사 및 복원', auto: '자동 백업' })
        .map(([key, label]) => `<button data-tab="${key}" aria-pressed="${tab === key}">${label}</button>`).join('')}</div>
      <div class="backupFolder">
        <div><strong>백업 폴더</strong><p>${esc(prefs.folder)}</p></div>
        <button class="outlined small" id="backupFolder">폴더 변경</button>
      </div>
      ${prefs.failure ? '<p class="backupWarn">' + esc(prefs.failure) + '</p>' : ''}
      <div id="backupPanel"></div>`, 620);
    for (const button of document.querySelectorAll('.backupTabs button')) {
      button.onclick = () => { tab = button.dataset.tab; renderBackup(); };
    }
    $('backupFolder').onclick = () => run('백업을 저장할 폴더를 선택해 주세요.', async () => {
      const next = await ask('folder');
      if (!next.cancelled) prefs = next;
      renderBackup();
    });
    if (tab === 'make') makePanel();
    if (tab === 'restore') restorePanel();
    if (tab === 'auto') autoPanel();
  }

  function makePanel() {
    $('backupPanel').innerHTML = `
      <h3>백업할 자료</h3>
      <div class="backupScopes">${Object.entries(scopes).map(([key, label], i) =>
        `<button data-scope="${key}" aria-pressed="${scope === key}">${icon(['folder','comic','people'][i])}${label}</button>`).join('')}</div>
      <div id="backupItems"></div>
      <p id="backupSummary"></p>
      <p>인물에 첨부한 사진도 포함돼요. ZIP은 암호화되지 않으니 안전한 곳에 보관하세요.</p>
      <div class="actions"><button class="primary" id="createBackup">${icon('download')}ZIP 백업 만들기</button></div>`;
    for (const button of document.querySelectorAll('[data-scope]')) {
      button.onclick = () => { scope = button.dataset.scope; makePanel(); };
    }
    const isWork = scope === 'works';
    const list = isWork ? db.works : db.people;
    const selected = isWork ? works : people;
    if (scope !== 'all' && list.length) {
      $('backupItems').innerHTML = `<div class="backupList">${list.map((item, i) =>
        `<label><input type="checkbox" value="${i}" ${selected.has(item.id) ? 'checked' : ''}>
        ${esc(isWork ? item.title || '제목 없는 작품' : personName(item))}</label>`).join('')}</div>
        ${isWork ? `<label class="backupCheck"><input type="checkbox" id="includeCast" ${includeCast ? 'checked' : ''}>작품과 이전 원고에 등장하는 내 인물도 포함</label>` : ''}`;
      $('backupItems').onchange = ({target}) => {
        if (target.id === 'includeCast') includeCast = target.checked;
        else selected[target.checked ? 'add' : 'delete'](list[target.value].id);
        summarize();
      };
    }
    function summarize() {
      const cast = isWork && includeCast ? linkedPeople(db.works.filter((x) => works.has(x.id)), db.people) : [];
      $('backupSummary').textContent = scope === 'all'
        ? `작품 ${db.works.length}개와 인물 ${db.people.length}명, 그림, 말풍선, 수정 기록, 스타일 프리셋과 작업실 이름을 저장해요.`
        : isWork ? `작품 ${works.size}개 · 내 인물 ${cast.length}명` + (cast.length ? ' (' + cast.map(personName).join(', ') + ')' : '')
        : list.length ? `인물 ${people.size}명 · 설명과 기준표, 이전 그림을 저장해요.` : '아직 저장한 인물이 없어요.';
      $('createBackup').disabled = scope !== 'all' && !selected.size;
      $('createBackup').onclick = () => run('ZIP을 만들고 원고와 그림을 검사하고 있어요…', async () => {
        const result = await ask('create', {
          scope, workIDs: isWork ? [...works] : [],
          personIDs: scope === 'people' ? [...people] : cast.map((p) => p.id),
        });
        success('백업과 무결성 검사를 마쳤어요', '저장한 ZIP 파일', result.path);
      });
    }
    summarize();
  }

  function success(title, label, path) {
    show(title, `<div class="backupFolder"><div><strong>${label}</strong><p>${esc(path)}</p></div></div>
      <div class="actions"><button class="outlined" id="copyBackup">경로 복사</button>
      <button class="primary" id="backupOK">확인</button></div>`);
    $('backupOK').onclick = close;
    $('copyBackup').onclick = async () => {
      try { await copyText(path); $('copyBackup').textContent = '복사했어요'; }
      catch { $('copyBackup').textContent = '경로를 직접 선택해 주세요'; }
    };
  }

  function restorePanel() {
    const info = preview?.info;
    $('backupPanel').innerHTML = `
      <p>직접 만든 툰지음 ZIP을 선택하세요. 검사만으로 작업실이 바뀌지 않아요.</p>
      <button class="outlined" id="inspectBackup">${icon('folder')}ZIP 선택 및 검사</button>
      ${!info ? '' : `<div class="backupReport"><strong>${icon('check')}무결성 검사 통과</strong>
        <p>${esc(preview.file)} · ${date(info.created)}</p>
        <b>${scopes[info.scope]} · 작품 ${info.works}개 · 인물 ${info.people}명 · 그림 ${info.pictures}개</b></div>
        <p>복원 직전에 현재 작업실 전체를 위 폴더에 별도 ZIP으로 저장해요.</p>
        <label class="backupCheck"><input type="checkbox" id="agreeRestore">${info.scope === 'all'
          ? '현재 작업실 전체를 백업 시점으로 되돌립니다. 이후에 추가한 자료는 현재 목록에서 사라집니다.'
          : '같은 작품과 인물은 백업 시점으로 되돌리고, 없는 항목은 추가합니다. 나머지 자료는 유지합니다.'}</label>
        <div class="actions"><button class="primary" id="restoreBackup" disabled>복원하기</button></div>`}`;
    $('inspectBackup').onclick = () => run('ZIP에 담긴 원고와 그림을 검사하고 있어요…', async () => {
      preview = null;
      const result = await ask('inspect');
      if (!result.cancelled) preview = result;
      renderBackup();
    });
    if (!info) return;
    $('agreeRestore').onchange = () => { $('restoreBackup').disabled = !$('agreeRestore').checked; };
    $('restoreBackup').onclick = () => run('현재 자료를 안전하게 백업한 뒤 복원하고 있어요…', async () => {
      const token = preview.token;
      preview = null;
      const result = await ask('restore', { token });
      try {
        db = (await api('load')).data;
        w = db.works.find((x) => x.id === db.active) || db.works[0];
        db.active = w.id;
        editingPerson = null;
        db.people ||= [];
        renderWorkspaceName();
        showPage('studio');
        render();
        if (info.scope === 'people') openPeople();
        success('복원을 마쳤어요', '복원 전 작업실 전체 백업', result.safety);
      } catch {
        location.reload();
      }
    });
  }

  function autoPanel() {
    $('backupPanel').innerHTML = `
      <label for="autoHours">전체 작업실 백업 주기</label>
      <select id="autoHours">${[[0,'사용 안 함'],[1,'매시간'],[24,'매일'],[168,'매주']].map(([h,label]) =>
        `<option value="${h}" ${h === prefs.hours ? 'selected' : ''}>${label}</option>`).join('')}</select>
      <p>처음 켜면 전체 백업을 만들어요. 이후에는 앱을 실행하는 동안 변경된 내용이 있을 때만 백업해요. 놓친 백업은 다음 실행 때 확인해요.</p>
      <p>인물 사진을 포함한 ZIP은 암호화되지 않아요. 오래된 백업은 자동 삭제하지 않으니 여유 공간을 확인해 주세요.</p>
      <p id="lastAuto">${prefs.lastAuto ? '마지막 자동 백업 · ' + date(prefs.lastAuto) + '<br>' + esc(prefs.lastFile) : '아직 자동 백업 기록이 없어요.'}</p>
      <div class="actions"><button class="primary" id="applySchedule">설정 저장</button></div>`;
    $('applySchedule').onclick = () => {
      const hours = Number($('autoHours').value);
      run('설정을 저장하고 백업 주기를 확인하고 있어요…', async () => {
        prefs = await ask('schedule', { hours });
        renderBackup();
        $('applySchedule').textContent = '저장했어요';
        $('autoHours').onchange = () => { $('applySchedule').textContent = '설정 저장'; };
      });
    };
  }

  await run('작업실을 저장하고 있어요…', async () => {
    const err = await save(true, true);
    if (err) throw err;
    prefs = await ask('status');
    renderBackup();
  });
}
