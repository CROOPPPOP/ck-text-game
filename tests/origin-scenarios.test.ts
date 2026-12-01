import assert from 'node:assert/strict';
import test from 'node:test';
import { ORIGIN_SCENARIO_EVENTS } from '../src/lib/engine/events/originScenarioEvents';
import { ALL_GAME_EVENTS, rollMonthlyEvent } from '../src/lib/engine/events/eventRegistry';
import { adjustRelation, adjustWealth, applyEventEffects, readWealth, unmetRequirement } from '../src/lib/engine/effects';
import { processTurn } from '../src/lib/engine/simulationCore';
import { applyOriginScenario, ORIGIN_SCENARIOS, scenarioMonth } from '../src/lib/scenarios/origins';
import { createStartFor, PolicyName, runYear } from '../src/lib/scenarios/autoplay';
import { applyPromotion, checkStatusPromotion } from '../src/lib/statusPromotion';
import { parseAllPersonalRelations } from '../src/lib/characterRelations';
import { detectPlayerArchetype, parseCKResources, PlayerArchetype } from '../src/lib/ckVisuals';
import { seedGameRandom } from '../src/lib/random';
import { ParsedState } from '../src/lib/parser';
import { EngineGameEvent } from '../src/lib/engine/types';

const ARCHETYPES: PlayerArchetype[] = ['peasant', 'wanderer', 'company', 'clergy', 'noble'];
const startOf = (status: string, seed = 1) => createStartFor(status, seed);

// ── 사건 데이터의 무결성 ──

const byArchetype = (archetype: PlayerArchetype) =>
  ORIGIN_SCENARIO_EVENTS.filter(e => e.id.startsWith(`sc_${archetype}_`));

test('every origin has five scenario beats with three choices each', () => {
  for (const archetype of ARCHETYPES) {
    const beats = byArchetype(archetype);
    assert.equal(beats.length, 5, `${archetype} should have 5 beats`);
    for (const beat of beats) {
      assert.equal(beat.category, 'scenario');
      assert.equal(beat.choices.length, 3, `${beat.id} should offer three choices`);
    }
  }
});

test('event and choice ids are unique across the whole registry', () => {
  const eventIds = ALL_GAME_EVENTS.map(e => e.id);
  assert.equal(new Set(eventIds).size, eventIds.length);
  const choiceIds = ALL_GAME_EVENTS.flatMap(e => e.choices.map(c => c.id));
  assert.equal(new Set(choiceIds).size, choiceIds.length);
  const texts = ORIGIN_SCENARIO_EVENTS.flatMap(e => e.choices.map(c => c.text));
  assert.equal(new Set(texts).size, texts.length, 'choice texts must be distinct so actions match one choice');
});

test('scenario beats are ordered through the year', () => {
  for (const archetype of ARCHETYPES) {
    const windows: Array<[number, number]> = [];
    for (const beat of byArchetype(archetype)) {
      // 달 창을 직접 알 수 없으므로 트리거를 달마다 시험해 열리는 구간을 읽습니다.
      const open: number[] = [];
      for (let month = 0; month <= 12; month++) {
        const state = stateAtMonth(archetype, month);
        if (beat.trigger(state, 1)) open.push(month);
      }
      assert.ok(open.length >= 1 && open.length <= 3, `${beat.id} opens in ${open.length} months`);
      assert.ok(open[0] >= 1 && open[open.length - 1] <= 11, `${beat.id} must open within months 1-11`);
      windows.push([open[0], open[open.length - 1]]);
    }
    for (let i = 1; i < windows.length; i++) assert.ok(windows[i][0] > windows[i - 1][0], `${archetype} beat ${i + 1} must start after beat ${i}`);
  }
});

test('choice outcomes stay within sane bounds', () => {
  for (const beat of ORIGIN_SCENARIO_EVENTS) {
    for (const choice of beat.choices) {
      for (let seed = 0; seed < 30; seed++) {
        seedGameRandom(seed);
        const fx = choice.resolve({});
        const gold = fx.resourceChanges?.gold ?? 0;
        const prestige = fx.resourceChanges?.prestige ?? 0;
        const relation = fx.relationDelta?.delta ?? 0;
        assert.ok(gold >= -25 && gold <= 20, `${choice.id} gold ${gold}`);
        assert.ok(prestige >= -12 && prestige <= 20, `${choice.id} prestige ${prestige}`);
        assert.ok(relation >= -20 && relation <= 15, `${choice.id} relation ${relation}`);
        assert.ok(fx.narrativeOutcome.length > 20, `${choice.id} needs a narrative`);
      }
    }
  }
});

test('each origin has a key relation that counts as a superior', () => {
  for (const archetype of ARCHETYPES) {
    const { keyRelation } = ORIGIN_SCENARIOS[archetype];
    const parsed = parseAllPersonalRelations([keyRelation.entry], archetype);
    assert.equal(parsed.length, 1);
    assert.equal(parsed[0].isSuperior, true, `${keyRelation.name} should be a superior`);
    assert.ok(parsed[0].trust >= 25 && parsed[0].trust <= 40);
    // 사건이 관계를 바꿀 때 쓰는 이름과 일치해야 합니다.
    const targets = byArchetype(archetype).flatMap(e => e.choices.map(c => c.resolve({}).relationDelta?.name).filter(Boolean));
    assert.ok(targets.includes(keyRelation.name), `${archetype} events never change ${keyRelation.name}`);
  }
});

// ── 시작과 시나리오 적용 ──

function stateAtMonth(archetype: PlayerArchetype, month: number): ParsedState {
  const status = { peasant: '소작농', wanderer: '용병', company: '용병대장', clergy: '도제 사제', noble: '남작' }[archetype];
  const base = applyOriginScenario(startOf(status));
  const total = 10 + month; // 시작이 10월
  const year = 1066 + Math.floor((total - 1) / 12);
  const m = ((total - 1) % 12) + 1;
  return { ...base, dateLocation: `${year}년 ${String(m).padStart(2, '0')}월 10일 (가을) / 노르망디 루앙 성채 [턴 수: 1]` };
}

test('a new game carries the scenario start date and its key relation', () => {
  for (const status of ['소작농', '용병', '학사', '용병대장', '남작']) {
    const state = startOf(status);
    const archetype = detectPlayerArchetype(state);
    assert.equal(state.environment?.['시나리오 시작'], '1066-10');
    assert.ok(state.relationships?.personal.some(r => r.includes(ORIGIN_SCENARIOS[archetype].keyRelation.name)));
    assert.equal(scenarioMonth(state), 0);
  }
});

test('applyOriginScenario is idempotent and old saves without it are left alone', () => {
  const state = startOf('소작농');
  assert.equal(applyOriginScenario(state), state);
  const legacy: ParsedState = { ...state, environment: undefined };
  assert.equal(scenarioMonth(legacy), null);
  for (const beat of ORIGIN_SCENARIO_EVENTS) assert.equal(beat.trigger(legacy, 1), false);
});

// ── 사건 추첨 ──

test('a scenario beat fires with certainty when its window opens, and only for its origin', () => {
  const peasant = stateAtMonth('peasant', 1);
  for (let seed = 0; seed < 40; seed++) {
    seedGameRandom(seed);
    const event = rollMonthlyEvent(peasant, 2, new Set(['hist_hastings_1066_peasant']));
    assert.equal(event?.id, 'sc_peasant_1');
  }
  const noble = stateAtMonth('noble', 1);
  assert.equal(rollMonthlyEvent(noble, 2, new Set(['hist_hastings_1066_noble']))?.id, 'sc_noble_1');
  const seen = new Set(['hist_hastings_1066_peasant', 'sc_peasant_1']);
  seedGameRandom(3);
  assert.notEqual(rollMonthlyEvent(peasant, 2, seen)?.id, 'sc_peasant_1');
});

test('lord-only events never reach peasants, wanderers, or clergy', () => {
  const lordOnly = ['realm_bandit_outlaws_raid', 'realm_bountiful_harvest_festival', 'realm_wandering_master_builder', 'court_position_physician_hire', 'lotd_ancestral_chronicle_legend'];
  const lowly: EngineGameEvent[] = [];
  for (const status of ['소작농', '용병', '학사']) {
    const base = startOf(status);
    for (let seed = 0; seed < 120; seed++) {
      seedGameRandom(seed);
      const event = rollMonthlyEvent({ ...base, dateLocation: '1100년 05월 03일 (봄) / 어딘가 [턴 수: 4]' }, 4, new Set());
      if (event && lordOnly.includes(event.id)) lowly.push(event);
    }
  }
  assert.deepEqual(lowly.map(e => e.id), []);
});

// ── 효과 적용 ──

test('applyEventEffects applies gold, prestige, piety, stress, relation, estate, items, and traits', () => {
  const state = applyOriginScenario(startOf('소작농'));
  const before = JSON.stringify(state);
  const resources = parseCKResources(state);
  const next = applyEventEffects(state, {
    judgmentResult: '성공',
    narrativeOutcome: '시험',
    resourceChanges: { gold: 5, prestige: 7, piety: 4 },
    relationDelta: { name: '집사관 가스통', delta: 9 },
    estateLevelDelta: 1,
    itemGains: ['시험용 증서'],
    traitsToAdd: ['시험 특성'],
  });
  assert.equal(JSON.stringify(state), before, 'input must not be mutated');
  assert.equal(readWealth(next), Math.round((readWealth(state) + 5) * 10) / 10);
  assert.equal(parseCKResources(next).prestigeScore, Math.round((resources.prestigeScore + 7) * 10) / 10);
  assert.equal(parseCKResources(next).pietyScore, Math.round((resources.pietyScore + 4) * 10) / 10);
  assert.ok(next.estate?.level.includes('2'));
  assert.ok(next.inventory?.['소지품'].includes('시험용 증서'));
  assert.ok(next.traits?.some(t => t.name === '시험 특성'));
  const steward = parseAllPersonalRelations(next.relationships!.personal, 'peasant').find(p => p.name.includes('가스통'))!;
  assert.equal(steward.trust, 39);
  assert.equal(steward.isSuperior, true, 'rewriting a relation must keep it a superior');
});

test('wealth never drops below zero and unknown relation names change nothing', () => {
  const state = startOf('소작농');
  assert.equal(readWealth(adjustWealth(state, -9999)), 0);
  assert.equal(adjustRelation(state, '존재하지 않는 인물', 10), state);
});

test('a choice whose requirement is unmet does nothing but cost a little composure', () => {
  const state = applyOriginScenario(startOf('용병'));
  const poor = adjustWealth(state, -readWealth(state)); // 재산 0
  const choice = ORIGIN_SCENARIO_EVENTS.find(e => e.id === 'sc_wanderer_5')!.choices[1];
  assert.ok(choice.requirement?.gold);
  assert.ok(unmetRequirement(poor, choice.requirement));
  const withChoices: ParsedState = { ...poor, choices: [{ id: choice.id, type: '1번', text: choice.text, probability: choice.probability }] };
  const result = processTurn(withChoices, choice.text, 2, []).parsed;
  assert.equal(result.judgment?.result, '실패');
  assert.equal(readWealth(result), 0);
  assert.equal(result.estate?.level, poor.estate?.level);
});

test('free-text actions change no numbers, so repeating them cannot farm anything', () => {
  let state = applyOriginScenario(startOf('소작농'));
  const snapshot = (s: ParsedState) => [readWealth(s), parseCKResources(s).prestigeScore, parseCKResources(s).pietyScore, s.playerStatus?.find(p => p.name === '스트레스')?.value];
  const start = snapshot(state);
  for (let i = 0; i < 12; i++) state = processTurn(state, '마을을 돌아본다', i + 2, []).parsed;
  assert.deepEqual(snapshot(state), start);
});

// ── 승격 ──

test('promotion changes the rank and charges half the gold requirement, and unmet petitions change nothing', () => {
  const state = applyOriginScenario(startOf('소작농'));
  const denied = applyPromotion(state, '평민');
  assert.equal(denied.promoted, false);
  assert.ok(denied.unmet.length > 0);
  assert.equal(denied.state, state);

  // 요건을 모두 채운 상태를 만듭니다.
  let ready = adjustWealth(state, 200);
  ready = adjustRelation(ready, '집사관 가스통', 40);
  const target = checkStatusPromotion(ready).possibleTargets.find(t => t.targetRank === '평민')!;
  assert.equal(target.canPromote, true, JSON.stringify(target.requirements));
  const goldBefore = readWealth(ready);
  const result = applyPromotion(ready, '평민');
  assert.equal(result.promoted, true);
  assert.equal(result.state.personalInfo?.['신분'], '평민');
  assert.equal(result.state.personalInfo?.['직위'], '평민');
  assert.equal(readWealth(result.state), Math.round((goldBefore - result.fee) * 10) / 10);
  assert.equal(result.fee, Math.round(52 / 2));
});

test('a promotion petition sent as an action promotes through processTurn', () => {
  let ready = adjustWealth(applyOriginScenario(startOf('소작농')), 200);
  ready = adjustRelation(ready, '집사관 가스통', 40);
  const result = processTurn(ready, '[신분 승격 청원] 평민 승격 의식을 거행한다.', 5, []).parsed;
  assert.equal(result.personalInfo?.['신분'], '평민');
  assert.equal(result.judgment?.result, '대성공');
  const early = processTurn(applyOriginScenario(startOf('소작농')), '[신분 승격 청원] 평민 승격 의식을 거행한다.', 5, []).parsed;
  assert.equal(early.personalInfo?.['신분'], '소작농');
  assert.equal(early.judgment?.result, '실패');
});

test('presets missing from the ladder follow their configured ladder', () => {
  const apprentice = startOf('도제 사제');
  assert.equal(checkStatusPromotion(apprentice).possibleTargets[0]?.targetRank, '사제');
});

// ── 1년 밸런스 ──

const STATUSES = ['소작농', '도제', '용병', '방랑 검사', '학사', '도제 사제', '용병대장', '장원 관리인', '남작'];
const SEEDS = [1, 2, 3, 4, 5, 6];

function promotions(status: string, policy: PolicyName, seeds: number[]) {
  return seeds.map(seed => runYear(startOf(status, seed), seed, { policy, petition: true }));
}

test('doing nothing never earns a promotion within the first year', () => {
  for (const status of STATUSES) {
    const reports = promotions(status, 'passive', SEEDS.slice(0, 4));
    assert.equal(reports.filter(r => r.promotedTo).length, 0, `${status} was promoted without making a single choice`);
  }
});

test('a competent player can earn the first promotion late in the year, never in the first months', () => {
  for (const status of STATUSES) {
    const reports = promotions(status, 'greedy', SEEDS);
    const promoted = reports.filter(r => r.promotedTo);
    assert.ok(promoted.length >= 4, `${status}: only ${promoted.length}/${SEEDS.length} competent runs were promoted`);
    for (const report of promoted) {
      assert.ok((report.promotedAtMonth ?? 0) >= 5, `${status} seed ${report.seed} was promoted at month ${report.promotedAtMonth}`);
    }
  }
});

test('a year of play is survivable: no bankruptcy, bounded stress, and the beats all happen', () => {
  for (const status of STATUSES) {
    for (const policy of ['first', 'greedy', 'passive'] as PolicyName[]) {
      for (const report of promotions(status, policy, [1, 2, 3])) {
        const last = report.snapshots[report.snapshots.length - 1];
        assert.ok(last.gold > 0, `${status}/${policy}/${report.seed} ended broke`);
        assert.ok(last.stress < 60, `${status}/${policy}/${report.seed} stress ${last.stress}`);
        if (!report.promotedTo) {
          const beats = report.eventsSeen.filter(id => id.startsWith('sc_')).length;
          assert.equal(beats, 5, `${status}/${policy}/${report.seed} saw ${beats} scenario beats`);
        }
      }
    }
  }
});

test('autoplay is reproducible for the same seed', () => {
  const run = () => {
    const report = runYear(startOf('용병', 2), 2, { policy: 'greedy', petition: true });
    return JSON.stringify([report.snapshots, report.eventsSeen, report.promotedTo]);
  };
  assert.equal(run(), run());
});
