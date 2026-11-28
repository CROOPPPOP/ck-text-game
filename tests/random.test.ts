import assert from 'node:assert/strict';
import test from 'node:test';
import {
  gameRandom, gameRandomInt, gameRandomPick, getGameRandomState, restoreGameRandomState, seedGameRandom,
} from '../src/lib/random';
import { rollMonthlyEvent, rollEvent } from '../src/lib/engine/events/eventRegistry';
import { raiseLevies, resolveFieldBattle } from '../src/lib/engine/militaryEngine';
import { INITIAL_PROVINCES } from '../src/lib/engine/mapData';
import { createInitialGameState } from '../src/lib/engine/simulationCore';

test('seeded game random is reproducible and in range', () => {
  seedGameRandom(42);
  const first = Array.from({ length: 50 }, () => gameRandom());
  seedGameRandom(42);
  const second = Array.from({ length: 50 }, () => gameRandom());
  assert.deepEqual(first, second);
  assert.ok(first.every(v => v >= 0 && v < 1));
  seedGameRandom(43);
  assert.notDeepEqual(first, Array.from({ length: 50 }, () => gameRandom()));
});

test('state can be saved and restored mid-stream', () => {
  seedGameRandom(7);
  gameRandom();
  gameRandom();
  const saved = getGameRandomState();
  const expected = [gameRandom(), gameRandom(), gameRandom()];
  gameRandom();
  assert.equal(restoreGameRandomState(saved), true);
  assert.deepEqual([gameRandom(), gameRandom(), gameRandom()], expected);
});

test('restoreGameRandomState rejects invalid values without changing state', () => {
  seedGameRandom(99);
  const before = getGameRandomState();
  for (const bad of [undefined, null, '5', -1, 1.5, 2 ** 32, NaN]) {
    assert.equal(restoreGameRandomState(bad), false);
    assert.equal(getGameRandomState(), before);
  }
});

test('gameRandomInt and gameRandomPick stay within bounds', () => {
  seedGameRandom(1);
  for (let i = 0; i < 500; i++) {
    const n = gameRandomInt(3, 6);
    assert.ok(Number.isInteger(n) && n >= 3 && n <= 6);
  }
  assert.equal(gameRandomPick([]), undefined);
  assert.ok(['a', 'b', 'c'].includes(gameRandomPick(['a', 'b', 'c'])!));
});

test('game rules no longer use Math.random', async () => {
  const { readFileSync, readdirSync, statSync } = await import('node:fs');
  const { join } = await import('node:path');
  const offenders: string[] = [];
  const walk = (dir: string) => {
    for (const name of readdirSync(dir)) {
      const full = join(dir, name);
      if (statSync(full).isDirectory()) walk(full);
      else if (/\.(ts|tsx)$/.test(name) && !full.endsWith('src/lib/random.ts') && readFileSync(full, 'utf8').includes('Math.random')) offenders.push(full);
    }
  };
  walk(join(process.cwd(), 'src'));
  assert.deepEqual(offenders, []);
});

test('event rolls are reproducible for the same seed', () => {
  const state = createInitialGameState({});
  const run = () => {
    seedGameRandom(2024);
    return Array.from({ length: 12 }, (_, i) => rollMonthlyEvent(state, i + 3, new Set())?.id ?? null);
  };
  assert.deepEqual(run(), run());
  seedGameRandom(5);
  assert.equal(typeof rollEvent(state, 3).id, 'string');
});

test('battle resolution is reproducible for the same seed', () => {
  const [a, b] = INITIAL_PROVINCES.filter(p => p.currentLevies > 0);
  const attacker = raiseLevies(a, '공격 지휘관', true)!;
  const defender = raiseLevies(b, '수비 지휘관', false)!;
  const run = () => {
    seedGameRandom(77);
    const result = resolveFieldBattle(attacker, defender, b);
    return [result.winner, result.attackerCasualties, result.defenderCasualties, result.victoryType];
  };
  assert.deepEqual(run(), run());
});
