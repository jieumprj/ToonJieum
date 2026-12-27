const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
const path = require('node:path');
const context = vm.createContext({});
for (const file of ['director', 'people']) {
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
