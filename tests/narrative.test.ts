import assert from 'node:assert/strict';
import test from 'node:test';
import { compose, createMemory, Fragment, Grammar, MEMORY_LIMIT } from '../src/lib/narrative/engine';
import { extractSpins, extractVars, fillTemplate, josa } from '../src/lib/narrative/korean';
import { createRng, hashSeed } from '../src/lib/random';
import { dialogueTags, intentOf, opinionBand, registerOf, traitTags } from '../src/lib/narrative/tags';
import {
  composeBattleDispatch, composeDialogue, composeDialogueResult, composeLetter,
  createMemory as createNarrativeMemory, exportNarrativeMemory, importNarrativeMemory,
} from '../src/lib/narrative';
import { BATTLE_GRAMMAR, BATTLE_VARS } from '../src/lib/narrative/content/battle';
import { DIALOGUE_GRAMMAR, DIALOGUE_VARS } from '../src/lib/narrative/content/dialogue';
import { LETTER_GRAMMAR, LETTER_VARS } from '../src/lib/narrative/content/letter';

const bandSentiment: Record<string, 'positive' | 'negative' | 'neutral'> = {
  devoted: 'positive', warm: 'positive', neutral: 'neutral', cold: 'negative', hostile: 'negative',
};

// ── 한국어 조사 ──

test('josa picks particles by final consonant', () => {
  assert.equal(josa('윌리엄', '이/가'), '이');
  assert.equal(josa('마리아', '이/가'), '가');
  assert.equal(josa('마리아', '은/는'), '는');
  assert.equal(josa('루앙', '을/를'), '을');
  assert.equal(josa('파리', '과/와'), '와');
});

test('으로/로 treats a rieul final consonant like no final consonant', () => {
  assert.equal(josa('성문', '으로/로'), '으로');
  assert.equal(josa('서울', '으로/로'), '로');
  assert.equal(josa('궁정', '으로/로'), '으로');
  assert.equal(josa('도시', '으로/로'), '로');
});

test('josa handles trailing parentheses, digits and unknown pairs', () => {
  assert.equal(josa('윌리엄 (William)', '이/가'), '이');
  assert.equal(josa('3', '이/가'), '이');
  assert.equal(josa('2', '이/가'), '가');
  assert.equal(josa('1', '으로/로'), '로');
  assert.equal(josa('성', '에게'), '');
});

test('fillTemplate substitutes variables and particles', () => {
  assert.equal(fillTemplate('{name|이/가} {place|으로/로} 갔다', { name: '윌리엄', place: '루앙' }), '윌리엄이 루앙으로 갔다');
  assert.equal(fillTemplate('{name|은/는} {count}명', { name: '마리아', count: 30 }), '마리아는 30명');
});

test('fillTemplate drops missing variables together with their particles', () => {
  assert.equal(fillTemplate('[{x|이/가}][{y}]', { x: undefined }), '[][]');
  assert.deepEqual(extractVars('{a|이/가} {b} {a}'), ['a', 'b']);
});

// ── 난수와 엔진 ──

test('seeded rng is reproducible and stays in range', () => {
  const a = createRng(hashSeed('seed'));
  const b = createRng(hashSeed('seed'));
  for (let i = 0; i < 20; i++) {
    const value = a();
    assert.equal(value, b());
    assert.ok(value >= 0 && value < 1);
  }
  assert.notEqual(hashSeed('a'), hashSeed('b'));
});

const toyGrammar: Grammar = {
  id: 'toy',
  slots: {
    main: [
      { id: 'm.generic', text: '일반' },
      { id: 'm.pious', text: '경건', when: { trait: ['pious'] } },
      { id: 'm.cold', text: '냉담', when: { opinion: ['cold'] } },
    ] satisfies Fragment[],
  },
  recipes: [{ steps: [{ slot: 'main' }] }],
};

test('fragments whose condition does not match are never chosen', () => {
  for (let seed = 0; seed < 100; seed++) {
    const { fragmentIds } = compose(toyGrammar, { tags: { trait: ['brave'], opinion: ['warm'] }, vars: {} }, { seed });
    assert.deepEqual(fragmentIds, ['m.generic']);
  }
});

test('more specific fragments are chosen more often', () => {
  let specific = 0;
  for (let seed = 0; seed < 400; seed++) {
    const { fragmentIds } = compose(toyGrammar, { tags: { trait: ['pious'] }, vars: {} }, { seed });
    if (fragmentIds[0] === 'm.pious') specific++;
  }
  assert.ok(specific > 200, `specific fragment chosen ${specific}/400`);
});

test('compose is deterministic for the same seed and memory state', () => {
  const input = { tags: dialogueTags({ opinion: 70, characterRole: '사제', playerAction: '부탁한다' }), vars: { name: '요한', role: '사제', ruler: 'A', title: '공작' } };
  const first = compose(DIALOGUE_GRAMMAR, input, { seed: 7, memory: createMemory() });
  const second = compose(DIALOGUE_GRAMMAR, input, { seed: 7, memory: createMemory() });
  assert.equal(first.text, second.text);
});

test('memory prevents immediate repeats and stays bounded', () => {
  const memory = createMemory();
  const input = { tags: { trait: [] as string[], opinion: ['neutral'] }, vars: {} };
  const grammar: Grammar = {
    id: 'three',
    slots: { main: [{ id: 'a', text: 'A' }, { id: 'b', text: 'B' }, { id: 'c', text: 'C' }] },
    recipes: [{ steps: [{ slot: 'main' }] }],
  };
  const seen: string[] = [];
  for (let i = 0; i < 3; i++) seen.push(compose(grammar, input, { memory, seed: 1 }).text);
  assert.equal(new Set(seen).size, 3, `expected three distinct lines, got ${seen.join(',')}`);

  for (let i = 0; i < 200; i++) compose(grammar, input, { memory });
  assert.ok(memory.recent.length <= MEMORY_LIMIT);
  assert.equal(memory.counter, 203);
});

// ── 태그 변환 ──

test('tag helpers map game data onto narrative tags', () => {
  assert.equal(opinionBand(5), 'hostile');
  assert.equal(opinionBand(30), 'cold');
  assert.equal(opinionBand(undefined), 'neutral');
  assert.equal(opinionBand(65), 'warm');
  assert.equal(opinionBand(95), 'devoted');
  assert.deepEqual(traitTags('야심가, 신중하고 자존심 강함').sort(), ['ambitious', 'proud']);
  assert.equal(registerOf('대주교'), 'cleric');
  assert.equal(registerOf('상단 행수'), 'merchant');
  assert.equal(registerOf('시종장'), 'courtier');
  assert.equal(intentOf('청혼하겠다'), 'proposal');
  assert.equal(intentOf('금화를 하사한다'), 'gift');
  assert.equal(intentOf('그를 협박한다'), 'threat');
  assert.equal(intentOf('영지 상황이 어떠한가?'), 'inquiry');
  assert.equal(intentOf('안녕하신가?'), 'greeting');
  assert.equal(intentOf('폐하의 의견을 묻고 싶소'), 'advice');
  assert.equal(intentOf('은밀히 할 말이 있소'), 'secret');
  assert.equal(intentOf('그냥 둘러본다'), 'general');
});

// ── 콘텐츠 무결성 ──

const grammars: Array<[Grammar, readonly string[]]> = [
  [DIALOGUE_GRAMMAR, DIALOGUE_VARS],
  [LETTER_GRAMMAR, LETTER_VARS],
  [BATTLE_GRAMMAR, BATTLE_VARS],
];

test('fragment ids are unique across all grammars', () => {
  const ids = grammars.flatMap(([g]) => Object.values(g.slots).flat().map(f => f.id));
  assert.equal(new Set(ids).size, ids.length);
});

test('fragments only use variables their grammar provides', () => {
  for (const [grammar, allowed] of grammars) {
    for (const fragment of Object.values(grammar.slots).flat()) {
      for (const name of extractVars(fragment.text)) {
        assert.ok(allowed.includes(name), `${fragment.id} uses unknown variable {${name}}`);
      }
    }
  }
});

test('every recipe step names an existing slot', () => {
  for (const [grammar] of grammars) {
    for (const recipe of grammar.recipes) {
      for (const step of recipe.steps) {
        assert.ok(grammar.slots[step.slot]?.length, `${grammar.id}: slot ${step.slot} is missing or empty`);
      }
    }
  }
});

test('every dialogue line declares opinion bands that share one sentiment', () => {
  for (const fragment of DIALOGUE_GRAMMAR.slots.line) {
    const bands = fragment.when?.opinion ?? [];
    assert.ok(bands.length > 0, `${fragment.id} must declare opinion bands`);
    const sentiments = new Set(bands.map(band => bandSentiment[band]));
    assert.equal(sentiments.size, 1, `${fragment.id} mixes sentiments across bands`);
  }
});

const BANDS = ['hostile', 'cold', 'neutral', 'warm', 'devoted'] as const;
const INTENTS = ['request', 'threat', 'gift', 'proposal', 'inquiry', 'praise', 'advice', 'greeting', 'secret', 'general'] as const;

test('dialogue has at least one line for every band and intent combination', () => {
  for (const band of BANDS) {
    for (const intent of INTENTS) {
      const found = DIALOGUE_GRAMMAR.slots.line.some(f => f.when!.opinion!.includes(band) && (!f.when!.intent || f.when!.intent.includes(intent)));
      assert.ok(found, `no line for ${band} / ${intent}`);
    }
  }
});

// ── 실제 출력 점검 ──

const PERSONALITIES = ['', '야심가', '겁쟁이, 소심함', '독실한 신자', '탐욕스러움', '자존심 강함', '교활함', '정직함', '잔혹함', '자비로움', '용맹함'];
const ROLES = ['시종장', '대주교', '상단 행수', '기사단장', '궁정 학자'];
const ACTIONS = ['영지 상황을 묻는다', '병력을 보내 달라 부탁한다', '그를 협박한다', '금화를 하사한다', '청혼한다', '공을 치하한다', '의견을 구한다', '문안 인사를 건넨다', '은밀히 할 말이 있다', '그냥 둘러본다'];
const OPINIONS = [5, 30, 50, 70, 90];
const DATES = ['1066년 1월 3일 (겨울)', '1066년 4월 3일 (봄)', '1066년 7월 3일 (여름)', '1066년 10월 3일 (가을)', '날짜 불명'];

test('dialogue output has no unfilled placeholders and reports the matching sentiment', () => {
  let count = 0;
  for (const personality of PERSONALITIES) {
    for (const characterRole of ROLES) {
      for (const playerAction of ACTIONS) {
        for (const opinion of OPINIONS) {
          const dateLocation = DATES[count % DATES.length];
          const { text, sentiment } = composeDialogueResult(
            { playerRuler: '윌리엄', playerTitle: '공작', characterName: '요한', characterRole, personality, opinion, playerAction, dateLocation },
            { seed: count, memory: createMemory() }
          );
          count++;
          assert.ok(text.length > 0);
          assert.doesNotMatch(text, /[{}]|undefined|null/, text);
          assert.doesNotMatch(text, /\s{2,}(?!\n)/, text);
          assert.equal(sentiment, bandSentiment[opinionBand(opinion)], `${opinion}: ${text}`);
        }
      }
    }
  }
  assert.ok(count > 1000);
});

test('repeated identical dialogue input yields varied text', () => {
  const input = { playerRuler: '윌리엄', playerTitle: '공작', characterName: '요한', characterRole: '시종장', personality: '야심가', opinion: 70, playerAction: '부탁한다', dateLocation: '1066년 1월 3일 (겨울)' };
  const memory = createMemory();
  const outputs = Array.from({ length: 30 }, () => composeDialogue(input, { memory }));
  assert.ok(new Set(outputs).size >= 28, `only ${new Set(outputs).size}/30 distinct`);
  for (let i = 1; i < outputs.length; i++) assert.notEqual(outputs[i], outputs[i - 1]);
});

const letterInput = {
  sender: '윌리엄', senderRealm: '노르망디', recipient: '해럴드', recipientRealm: '잉글랜드',
  actionName: '선전포고 및 영지 반환 요구', actionDesc: '영지에 대한 역사적 명분을 주장하며 진군을 통보함',
  casusBelli: '선대 영주의 상속권',
};

test('letters fill every placeholder and avoid doubled punctuation', () => {
  for (let seed = 0; seed < 60; seed++) {
    for (const input of [
      letterInput,
      { ...letterInput, casusBelli: undefined },
      { ...letterInput, actionName: '우호 친선 조약 체결 제안', actionDesc: '상호 불가침을 제안함.' },
      { ...letterInput, actionName: '휴전 및 강화 제안', actionDesc: '전쟁을 끝내자고 제안함' },
      { ...letterInput, actionName: '통상 문의', actionDesc: '교역로 사용을 문의함' },
    ]) {
      const text = composeLetter(input, { seed, memory: createMemory() });
      assert.doesNotMatch(text, /[{}]|undefined|\.\./, text);
      assert.ok(text.includes('윌리엄'), text);
    }
  }
});

test('letter tone follows the action and casus belli is only cited when given', () => {
  const war = composeLetter(letterInput, { seed: 3 });
  assert.match(war, /선대 영주의 상속권/);
  const noCasus = composeLetter({ ...letterInput, casusBelli: undefined }, { seed: 3 });
  assert.doesNotMatch(noCasus, /선대 영주의 상속권/);
});

const battleInput = {
  provinceName: '루앙', terrain: '평야', attackerName: '노르망디', attackerCommander: '기욤', attackerTroops: 1200,
  defenderName: '프랑스', defenderCommander: '앙리', defenderTroops: 900, victorName: '노르망디', victoryType: '압도적 승리',
};

test('battle dispatches cover every outcome and terrain without leftovers', () => {
  const victoryTypes = ['압도적 승리', '신승', '처참한 패배', '명예로운 후퇴'];
  const terrains = ['평야', '구릉', '산악', '산림', '습지', '해안', '사막', '알 수 없음'];
  for (const victoryType of victoryTypes) {
    for (const terrain of terrains) {
      for (let seed = 0; seed < 20; seed++) {
        for (const extra of [{}, { casualties: '아군 180명, 적군 540명.' }, { attackerCommander: undefined }]) {
          const text = composeBattleDispatch({ ...battleInput, victoryType, terrain, ...extra }, { seed, memory: createMemory() });
          assert.doesNotMatch(text, /[{}]|undefined|\.\./, text);
          assert.ok(text.includes(victoryType), `${victoryType} missing: ${text}`);
          assert.ok(text.includes('루앙'));
        }
      }
    }
  }
});

// ── 문구 변주 {~a|b} ──

test('inline spins pick one option with the rng and the first without it', () => {
  assert.equal(fillTemplate('{~가|나|다}', {}), '가');
  const seen = new Set<string>();
  for (let seed = 0; seed < 40; seed++) seen.add(fillTemplate('{~가|나|다}', {}, createRng(seed)));
  assert.deepEqual([...seen].sort(), ['가', '나', '다']);
  assert.equal(fillTemplate('{name|은/는} {~조용히|천천히} 갔다', { name: '마리아' }, createRng(1)).startsWith('마리아는 '), true);
  assert.deepEqual(extractSpins('a {~x|y} b {~z|w|v}'), [['x', 'y'], ['z', 'w', 'v']]);
});

test('spin options are never empty and never contain variables', () => {
  for (const [grammar] of grammars) {
    for (const fragment of Object.values(grammar.slots).flat()) {
      for (const options of extractSpins(fragment.text)) {
        assert.ok(options.length >= 2, `${fragment.id} has a spin with a single option`);
        for (const option of options) {
          assert.ok(option.trim().length > 0, `${fragment.id} has an empty spin option`);
          assert.doesNotMatch(option, /[{}]/, `${fragment.id} nests braces inside a spin`);
        }
      }
    }
  }
});

test('fragment text is clean prose', () => {
  for (const [grammar] of grammars) {
    for (const fragment of Object.values(grammar.slots).flat()) {
      assert.equal(fragment.text, fragment.text.trim(), `${fragment.id} has surrounding whitespace`);
      assert.doesNotMatch(fragment.text, / {2,}/, `${fragment.id} has a double space`);
      assert.doesNotMatch(fragment.text, /\{[^}]*$|^[^{]*\}/, `${fragment.id} has an unbalanced brace`);
    }
  }
});

// ── 기억의 저장과 복원 ──

test('narrative memory survives export and import and keeps the output stream identical', () => {
  const input = { playerRuler: '윌리엄', playerTitle: '공작', characterName: '요한', characterRole: '시종장', personality: '야심가', opinion: 50, playerAction: '부탁한다', dateLocation: '1066년 1월 3일 (겨울)' };
  importNarrativeMemory({ dialogue: createNarrativeMemory(), letter: createNarrativeMemory(), battle: createNarrativeMemory() });
  for (let i = 0; i < 5; i++) composeDialogue(input);
  const snapshot = JSON.parse(JSON.stringify(exportNarrativeMemory()));
  const expected = Array.from({ length: 4 }, () => composeDialogue(input));

  importNarrativeMemory({ dialogue: createNarrativeMemory(), letter: createNarrativeMemory(), battle: createNarrativeMemory() });
  assert.equal(importNarrativeMemory(snapshot), true);
  assert.deepEqual(Array.from({ length: 4 }, () => composeDialogue(input)), expected);
});

test('importNarrativeMemory rejects malformed data without changing anything', () => {
  importNarrativeMemory({ dialogue: createNarrativeMemory(), letter: createNarrativeMemory(), battle: createNarrativeMemory() });
  const good = { recent: ['a'], counter: 1 };
  const before = JSON.stringify(exportNarrativeMemory());
  for (const bad of [
    undefined, null, 'x', {},
    { dialogue: good, letter: good },
    { dialogue: good, letter: good, battle: { recent: 'a', counter: 1 } },
    { dialogue: good, letter: good, battle: { recent: [1], counter: 1 } },
    { dialogue: good, letter: good, battle: { recent: [], counter: -1 } },
    { dialogue: good, letter: good, battle: { recent: new Array(500).fill('a'), counter: 1 } },
  ]) {
    assert.equal(importNarrativeMemory(bad), false);
    assert.equal(JSON.stringify(exportNarrativeMemory()), before);
  }
});
