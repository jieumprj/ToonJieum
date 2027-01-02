const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
const path = require('node:path');
const context = vm.createContext({});
for (const file of ['director', 'people', 'backup']) {
  vm.runInContext(fs.readFileSync(path.join(__dirname, '../web/' + file + '.js'), 'utf8'), context);
}
const { storyCast, castForStory } = context;
const people = ['유나', '유나이', '준호', '민', '민수', 'Alex', '나비(봄)', '이 서윤'].map(
  (name, i) => ({
    active: { name, sheet: String(i).repeat(32), description: '대표 설정', style: '수채화' },
    draft: { name: '새 이름', description: '미완성 설정' },
    photo: 'private-photo',
    previous: { sheet: 'old-id' },
  }),
);
people.push({ draft: { name: '새봄' } });
const castBackup = context.linkedPeople([
  { story: '유나가 걷는다.', history: [{ story: '준호를 만났다.' }] },
  { story: '유나', plan: { panels: [{ scene: '민수가 웃는다.' }] }, history: [] },
], people);
assert.deepEqual(castBackup, [people[0], people[2], people[4]]);
const names = (text) => Array.from(storyCast(people, text), (c) => c.name);
assert.deepEqual(names('유나는 준호에게 말했다. “민수야, 유나가 여기 있어!”'), ['유나', '준호', '민수']);
assert.deepEqual(names('유나영과 김준호. 민수정. Alexei. 새봄. 새 이름.'), []);
assert.deepEqual(names('유나이가 주인공이다.'), ['유나이']);
assert.deepEqual(names('나비(봄)와 이  서윤, ALEX의 만남.'.normalize('NFD')), [
  '나비(봄)',
  '이 서윤',
  'Alex',
]);
assert.deepEqual(names('유나에게서도 준호한테서도 연락이 없다.'), ['유나', '준호']);
const local = [{ name: '유나', color: '#aabbcc', sheet: 'local' }, { name: '단역' }];
const story = '유나, 민, 준호, 민수, Alex';
const plan = castForStory(people, story, local);
assert.equal(plan.length, 6);
assert.equal(plan[0].sheet, people[0].active.sheet);
assert.equal(plan[0].color, local[0].color);
assert.doesNotMatch(JSON.stringify(plan), /private-photo|미완성|old-id|local/);
const panel = castForStory(people, story, local, 'Alex와 단역이 걸어간다.');
assert.deepEqual(
  Array.from(panel, (c) => c.name),
  ['Alex', '단역', '유나', '민'],
);
assert.equal(castForStory(people, '', local, '')[0].sheet, 'local');
console.log('Korean name matching, draft isolation, reference selection and privacy passed');

async function testDesktopPhoto() {
  const person = { photo: 'a'.repeat(32), draft: { description: '빨간 스카프' } };
  const elements = {};
  let pending, result, saves = 0;
  Object.assign(context, {
    desktop: {}, db: { people: [person] }, styles: [],
    $: (id) => (elements[id] ??= {}),
    task: (_, fn) => (pending = fn(new AbortController().signal)),
    openPeople() {},
    save() { saves++; },
    api: async (path, body) => {
      assert.equal(path, 'pickReference');
      assert.equal(JSON.stringify(body), '{}');
      if (result instanceof Error) throw result;
      return result;
    },
  });
  vm.runInContext('editingPerson = db.people[0]; initPeople();', context);
  const upload = (value) => {
    result = value;
    elements.personUpload.onclick();
    return pending;
  };
  await upload('');
  await assert.rejects(upload(Error('damaged file')), /damaged file/);
  assert.equal(person.photo, 'a'.repeat(32));
  assert.equal(person.draft.description, '빨간 스카프');
  assert.equal(saves, 0);
  await upload('b'.repeat(32));
  assert.equal(person.photo, result);
  assert.equal(person.newPhoto, true);
  assert.equal(saves, 1);
  console.log('Native photo selection, cancellation, failure and retry passed');
}
testDesktopPhoto().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
