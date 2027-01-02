'use strict';

// Keep drafts and the last successful design separate. Only active designs
// (never original photographs) can be referenced outside the editor.
const nameKey = (s) => s.normalize('NFC').trim().toLowerCase().replace(/\s+/gu, ' ');
// Korean postpositions attach directly to a name. Require a word boundary
// after the whole suffix so that 유나가 matches 유나 but 유나영 does not.
const nameEnding =
  /^(?:(?:이|씨|님)?(?:은|는|가|이|을|를|와|과|의|에|에서|에게|에게서|한테|한테서|하고|랑|으로|로|처럼|보다|아|야|까지|부터|께서|도|만|라|라고|라는|라며|라서|다|죠|인데|입니다|였다|었어|인)?(?:은|는|도|만|의)?)(?![\p{L}\p{N}_])/u;
function mentioned(cast, text) {
  const source = nameKey(text);
  const hits = [];
  for (const c of cast) {
    const name = nameKey(c.name);
    if (!name) continue;
    for (let i = source.indexOf(name); i >= 0; i = source.indexOf(name, i + 1)) {
      if (/[\p{L}\p{N}_]$/u.test(source.slice(0, i))) continue;
      const end = i + name.length;
      if (nameEnding.test(source.slice(end))) hits.push({ i, end, c });
    }
  }
  // Prefer a full name to a shorter alias at the same position.
  const selected = new Set();
  let until = 0;
  for (const hit of hits.sort((a, b) => a.i - b.i || b.end - a.end)) {
    if (hit.i < until) continue;
    selected.add(hit.c);
    until = hit.end;
  }
  return [...selected];
}
function storyCast(people, story) {
  return mentioned(
    people.map((p) => p.active).filter((c) => c && hasImage(c.sheet)),
    story,
  );
}
function castForStory(people, story, local, scene) {
  const linked = storyCast(people, story).map(({ name, description, sheet }) => {
    const match = local.find((c) => nameKey(c.name) === nameKey(name));
    // Specific wardrobe choices are still editable in the art director.
    return { name, description, sheet, clothes: match?.clothes, color: match?.color };
  });
  const all = [
    ...linked,
    ...local.filter((c) => !linked.some((l) => nameKey(l.name) === nameKey(c.name))),
  ];
  if (scene === undefined) return all;
  return [...new Set([...mentioned(all, scene), ...all])].slice(0, 4);
}
function showStoryPeople() {
  const bar = $('storyPeople');
  const cast = storyCast(db.people, w.story);
  bar.hidden = !cast.length;
  bar.replaceChildren();
  if (!cast.length) return;
  const limited = direction().characters.length > 4;
  bar.append(limited ? '내 인물 · 컷별 최대 4명' : '내 인물');
  for (const c of cast) {
    const b = document.createElement('button');
    b.className = 'tag';
    b.textContent = c.name;
    b.title = c.name + ' 기준표 보기';
    b.onclick = () => openPeople(db.people.find((p) => p.active === c));
    bar.append(b);
  }
}
let editingPerson;
function newPerson() {
  return { id: crypto.randomUUID(), draft: { name: '', description: '', style: w.style || styles[0] } };
}
function savePerson(immediate = false) {
  if (!db.people.includes(editingPerson)) db.people.unshift(editingPerson);
  return save(immediate);
}
function openPeople(person = editingPerson || db.people[0] || newPerson()) {
  editingPerson = person;
  showPage('people');
  const { draft, active, photo, previous } = person;
  $('personName').value = draft.name;
  $('personDescription').value = draft.description;
  $('personStyle').value = draft.style;
  $('personUpload').innerHTML = photo
    ? artImg(photo, '참고 사진') + '사진 변경'
    : icon('photo') + '<span>사진 올리기<small>JPG · PNG · WebP &nbsp; 최대 30MB</small></span>';
  $('personRemove').hidden = !photo;
  $('photoInfo').textContent = photo
    ? '생성할 때 이 사진과 인물 설명을 OpenAI에 보내요. 웹툰에는 완성된 기준표를 사용해요.'
    : '사진 한 장만으로도 만들 수 있어요. 한 사람의 얼굴이 잘 보이는 사진을 골라 주세요.';
  $('personSheet').innerHTML = active
    ? artImg(active.sheet, active.name + '의 정면, 측면, 후면')
    : '<img src="turnaround.svg" alt="인물 기준표 예시 윤곽">';
  $('personZoom').hidden = $('personDownload').hidden = !active;
  $('personUndo').hidden = !previous;
  updatePeople();
}
function personIssue(name) {
  if (!name) return '이름을 입력해 주세요.';
  if (
    db.people.some(
      (p) =>
        p !== editingPerson &&
        [p.active?.name, p.draft.name].some((n) => n && nameKey(n) === nameKey(name)),
    )
  )
    return '이미 쓰고 있는 이름이에요. 다른 이름을 입력해 주세요.';
  return '';
}
function renameOnly(p) {
  return (
    p.active &&
    p.active.name !== p.draft.name.trim() &&
    p.draft.description.trim() === p.active.description &&
    p.draft.style === p.active.style &&
    !p.newPhoto
  );
}
function updatePeople(refreshList = true) {
  const { draft, active, photo, newPhoto } = editingPerson;
  const name = draft.name.trim();
  const issue = personIssue(name);
  const dirty =
    active &&
    (newPhoto ||
      active.name !== name ||
      active.description !== draft.description.trim() ||
      active.style !== draft.style);
  if (refreshList) {
    $('peopleCount').textContent = db.people.filter((p) => p.active).length;
    $('peopleList').innerHTML =
      db.people
        .map(
          (p, i) => `
    <button data-person="${i}" aria-pressed="${p === editingPerson}">
      <span class="personThumb">${p.active ? artImg(p.active.sheet, '') : icon('user')}</span>
      <span><b>${esc(p.active?.name || p.draft.name.trim() || '이름 없는 인물')}</b><small>${esc(p.active?.style || '작성 중')}</small></span>
    </button>`,
        )
        .join('') ||
      '<div class="peopleEmpty">' +
        icon('people') +
        '<strong>첫 인물을 만들어 보세요</strong><p>이름과 설명을 적거나<br>참고 사진을 올려 주세요.</p></div>';
  } else if (!active) {
    $('peopleList').querySelector('[aria-pressed=true] b').textContent = name || '이름 없는 인물';
  }
  $('personState').textContent = active ? (dirty ? '수정 중' : '사용 가능') : '미리보기';
  $('personDelete').hidden = !db.people.includes(editingPerson);
  const example = active?.name || name || '유나';
  $('personLine').innerHTML =
    '“<strong>' + esc(example) + '</strong>, 저기 봐!” 비가 그친 하늘에 무지개가 떠올랐다.';
  $('personHow').textContent = dirty
    ? '수정 내용을 반영하기 전까지는 기존 이름과 그림을 사용해요.'
    : '작업실에서 완성한 인물의 이름을 쓰면 AI가 이 기준표를 참고해 웹툰을 그려요.';
  $('personValidation').textContent = name ? issue : '';
  $('personGenerate').disabled = !!issue || (!active && !photo && !draft.description.trim());
  $('personGenerate').innerHTML = renameOnly(editingPerson)
    ? icon('check') + '이름 저장'
    : icon('spark') + (!active ? '인물 생성' : dirty ? '수정 반영' : '다시 그리기');
}
function generatePerson() {
  const p = editingPerson;
  const { style } = p.draft;
  const name = p.draft.name.trim(),
    description = p.draft.description.trim();
  const issue = personIssue(name);
  if (issue) return toast(issue);
  if (renameOnly(p)) {
    p.active.name = name;
    savePerson(true);
    openPeople(p);
    return;
  }
  if (!connected) return settings(() => toast('연결됐어요. 인물 생성 버튼을 다시 눌러 주세요.'));
  drawingTask({
    kind: 'turnaround',
    title: name,
    indices: [0],
    scene: () => '정면 · 측면 · 후면 기준표',
    generate: async (_, signal, onStage) => {
      const prior = p.newPhoto ? '' : p.active?.sheet;
      const sheet = await api(
        'turnaround',
        {
          style: stylePrompt(style),
          reference: p.photo || '',
          direction: { characters: [{ name, description, sheet: prior }] },
        },
        signal,
        onStage,
      );
      signal.throwIfAborted();
      if (!hasImage(sheet)) throw Error('완성된 인물 그림을 받지 못했어요. 다시 시도해 주세요.');
      p.previous = p.active;
      p.active = { name, description, style, sheet };
      p.newPhoto = false;
      if (!db.people.includes(p)) db.people.unshift(p);
      return sheet;
    },
    complete: () => toast('인물을 저장했어요. 시나리오에 이름을 적어 보세요.'),
    resume: () => openPeople(p),
  });
}
function initPeople() {
  db.people ||= [];
  $('personStyle').innerHTML = styles.map((s) => '<option>' + esc(s) + '</option>').join('');
  $('peopleList').onclick = (e) => {
    const btn = e.target.closest('[data-person]');
    if (btn) openPeople(db.people[+btn.dataset.person]);
  };
  $('personNew').onclick = () => {
    const empty = db.people.find(
      (p) => !p.active && !p.photo && !p.draft.name.trim() && !p.draft.description.trim(),
    );
    openPeople(empty || newPerson());
    $('personName').focus();
  };
  for (const [field, key] of Object.entries({
    personName: 'name',
    personDescription: 'description',
    personStyle: 'style',
  })) {
    $(field).oninput = () => {
      editingPerson.draft[key] = $(field).value;
      const firstSave = !db.people.includes(editingPerson);
      savePerson();
      updatePeople(firstSave);
    };
  }
  bindReferencePicker('personUpload', 'personFile', (file) => {
    task('사진을 준비하고 있어요…', async (signal) => {
      const photo = await importReferenceFile(file, signal);
      signal.throwIfAborted();
      if (!photo) return;
      editingPerson.photo = photo;
      editingPerson.newPhoto = true;
      await savePerson(true);
      openPeople();
    });
  });
  $('personRemove').onclick = () => {
    delete editingPerson.photo;
    editingPerson.newPhoto = false;
    savePerson(true);
    openPeople();
  };
  $('personDelete').onclick = () => {
    if (!confirm('이 인물을 내 인물에서 삭제할까요? 이미 그린 웹툰은 그대로 남아요.')) return;
    db.people = db.people.filter((p) => p !== editingPerson);
    editingPerson = null;
    save(true);
    openPeople();
  };
  $('personGenerate').onclick = generatePerson;
  $('personZoom').onclick = () => {
    const { name, sheet } = editingPerson.active;
    show(name, '<div class="personLarge">' + artImg(sheet, name) + '</div>', 1280);
  };
  $('personDownload').onclick = async () => {
    const { name, sheet } = editingPerson.active;
    try {
      const response = await fetch(artURL(sheet));
      if (!response.ok) throw Error();
      await download(await response.blob(), 'png', name + '-인물');
    } catch {
      error(Error('인물 그림을 불러오지 못했어요. 저장된 파일을 확인해 주세요.'));
    }
  };
  $('personUndo').onclick = () => {
    const p = editingPerson;
    const { style, description, sheet } = p.previous;
    show(
      '이전 그림',
      '<div class="personLarge">' +
        artImg(sheet, '이전 그림') +
        '</div><p>' +
        esc(description || '사진을 참고해 만든 인물이에요.') +
        '</p><p>현재 이름은 유지돼요. 작성 중인 설명과 첨부한 사진은 초기화돼요.</p><div class="actions"><button class="primary" id="recoverPerson">이 그림과 설명으로 복원</button></div>',
      840,
    );
    $('recoverPerson').onclick = () => {
      const name = p.active.name;
      p.previous = p.active;
      p.active = { name, style, description, sheet };
      p.draft = { name, style, description };
      delete p.photo;
      p.newPhoto = false;
      close();
      savePerson(true);
      openPeople();
    };
  };
}
