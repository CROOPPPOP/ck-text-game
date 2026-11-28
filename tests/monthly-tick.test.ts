import assert from 'node:assert/strict';
import test from 'node:test';
import { createInitialGameState, processTurn } from '../src/lib/engine/simulationCore';
import { processMonthlyTick, isMajorEvent } from '../src/lib/engine/monthlyTick';
import { advanceGameTime, parseDateLocation } from '../src/lib/engine/timeEngine';
import { calculateTurnIncome, extractNumericValue, parseCKResources } from '../src/lib/ckVisuals';
import { seedGameRandom } from '../src/lib/random';
import { ParsedState } from '../src/lib/parser';

const baseState = (): ParsedState => {
  seedGameRandom(1);
  const state = createInitialGameState({});
  // 사건이 끼어들지 않도록 역사 연표를 피하는 날짜로 옮깁니다.
  return { ...state, dateLocation: '1100년 03월 05일 (봄) / 노르망디 루앙 성채 [턴 수: 1]' };
};

const gold = (state: ParsedState) => extractNumericValue(parseCKResources(state).gold, 0);
const clock = (state: ParsedState, months = 1) => {
  const start = parseDateLocation(state.dateLocation).date;
  return advanceGameTime(start, 60 * months, 1, 0);
};
const tick = (state: ParsedState, months = 1, extra: { years?: number; turn?: number; quiet?: boolean } = {}) => {
  const time = clock(state, months);
  return processMonthlyTick({
    state, date: time.newDate, months, years: extra.years ?? time.yearsAdvanced, turn: extra.turn ?? months + 1,
    seenEventIds: new Set(), quiet: extra.quiet,
  });
};

test('repeating player actions does not accrue monthly income', () => {
  let state = baseState();
  const startGold = gold(state);
  for (let i = 0; i < 10; i++) {
    state = processTurn(state, '영지를 순찰한다', i + 1, []).parsed;
  }
  assert.equal(gold(state), startGold);
  assert.equal(parseDateLocation(state.dateLocation).date.month, 3);
});

test('one month boundary applies the net income exactly once', () => {
  seedGameRandom(11);
  const state = baseState();
  const net = calculateTurnIncome(state).netIncome;
  assert.notEqual(net, 0);
  const result = tick(state);
  assert.equal(Math.round(gold(result.state) * 10) / 10, Math.round((gold(state) + net) * 10) / 10);
});

test('two months at once equal two single-month ticks', () => {
  seedGameRandom(11);
  const state = baseState();
  const both = tick(state, 2, { turn: 3, quiet: true });

  const first = tick(state, 1, { turn: 2, quiet: true });
  const time = advanceGameTime(parseDateLocation(first.state.dateLocation).date, 60, 1, 0);
  const second = processMonthlyTick({ state: first.state, date: time.newDate, months: 1, years: 0, turn: 3, seenEventIds: new Set(), quiet: true });
  assert.equal(gold(both.state), gold(second.state));
});

test('age advances once per year boundary and not on ordinary months', () => {
  seedGameRandom(3);
  const state = baseState();
  const age = parseInt(state.personalInfo!['나이'], 10);
  assert.equal(parseInt(tick(state, 1, { years: 0 }).state.personalInfo!['나이'], 10), age);
  const older = tick(state, 1, { years: 1 });
  assert.equal(parseInt(older.state.personalInfo!['나이'], 10), age + 1);
  assert.equal(older.newAge, String(age + 1));
  assert.equal(parseInt(tick(state, 1, { years: 2 }).state.personalInfo!['나이'], 10), age + 2);
});

test('the input state is never mutated', () => {
  seedGameRandom(5);
  const state = baseState();
  const snapshot = JSON.stringify(state);
  tick(state, 3, { turn: 4 });
  assert.equal(JSON.stringify(state), snapshot);
});

test('the patch carries everything the tick changed and the chronicle entry is separate', () => {
  seedGameRandom(8);
  const state = baseState();
  const result = tick(state, 1, { turn: 2 });
  assert.equal(result.patch.chronicle, undefined);
  assert.ok(result.chronicleEntry);
  assert.equal(result.state.chronicle?.length, (state.chronicle?.length ?? 0) + 1);
  assert.equal(parseDateLocation(result.state.dateLocation).turn, 2);

  // 최신 상태(다른 갱신이 먼저 반영된 상태) 위에 합쳐도 그 갱신이 보존됩니다.
  const latest: ParsedState = { ...state, estate: { ...(state.estate as NonNullable<ParsedState['estate']>), type: '완공 반영됨' } };
  const merged = { ...latest, ...result.patch, chronicle: [...(latest.chronicle || []), result.chronicleEntry!] };
  assert.equal(merged.estate?.type, '완공 반영됨');
});

test('quiet ticks add no ambient chronicle when no event fires', () => {
  let checked = 0;
  for (let seed = 0; seed < 60; seed++) {
    seedGameRandom(seed);
    const state = baseState();
    const result = tick(state, 1, { quiet: true });
    if (result.event) continue;
    assert.equal(result.chronicleEntry, null);
    assert.equal(result.state.chronicle?.length, state.chronicle?.length);
    checked++;
  }
  assert.ok(checked > 0, 'expected at least one seed without an event');
});

// 시작 날짜(1066년 가을)에는 역사 사건 조건이 맞아 사건이 확실히 추첨됩니다.
const eventState = (): ParsedState => {
  seedGameRandom(1);
  return createInitialGameState({});
};

test('an event tick sets choices and narrative, and seen events are not rolled again', () => {
  seedGameRandom(4);
  const state = eventState();
  const result = tick(state, 1, { turn: 2 });
  assert.ok(result.event, 'expected the 1066 historical event');
  assert.ok((result.state.choices ?? []).length > 0);
  assert.match(result.state.narrative ?? '', /【/);
  assert.equal(result.major, isMajorEvent(result.event));
  assert.equal(result.chronicleEntry?.kind, result.major ? 'major' : 'minor');

  for (let seed = 0; seed < 50; seed++) {
    seedGameRandom(seed);
    const again = processMonthlyTick({
      state, date: clock(state).newDate, months: 1, years: 0, turn: 2,
      seenEventIds: new Set([result.event.id]),
    });
    assert.notEqual(again.event?.id, result.event.id);
  }
});

test('the tick is reproducible for the same seed', () => {
  const run = () => {
    seedGameRandom(2025);
    const result = tick(baseState(), 3, { turn: 4 });
    return JSON.stringify([result.patch, result.event?.id ?? null, result.chronicleEntry]);
  };
  assert.equal(run(), run());
});
