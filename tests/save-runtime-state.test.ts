import assert from 'node:assert/strict';
import test from 'node:test';

// saveManager는 브라우저 전역(window, localStorage)을 쓰므로 최소한의 가짜를 먼저 둡니다.
class MemoryStorage {
  private data = new Map<string, string>();
  getItem(key: string) { return this.data.has(key) ? this.data.get(key)! : null; }
  setItem(key: string, value: string) { this.data.set(key, String(value)); }
  removeItem(key: string) { this.data.delete(key); }
  clear() { this.data.clear(); }
}
const local = new MemoryStorage();
const session = new MemoryStorage();
Object.assign(globalThis, { localStorage: local, sessionStorage: session });
Object.assign(globalThis, { window: { localStorage: local, sessionStorage: session } });

// 전역을 먼저 둔 뒤에 불러와야 하므로 동적 import를 한 번만 수행합니다.
let modules: Promise<{
  save: typeof import('../src/lib/saveManager');
  random: typeof import('../src/lib/random');
  core: typeof import('../src/lib/engine/simulationCore');
  narrative: typeof import('../src/lib/narrative');
}> | undefined;
const load = () => (modules ??= (async () => ({
  save: await import('../src/lib/saveManager'),
  random: await import('../src/lib/random'),
  core: await import('../src/lib/engine/simulationCore'),
  narrative: await import('../src/lib/narrative'),
}))());

test('loading a slot restores the random stream saved with it', async () => {
  const { save: { saveToSlot, loadFromSlot }, random: { gameRandom, seedGameRandom }, core } = await load();
  local.clear();
  const state = core.createInitialGameState({});
  seedGameRandom(123);
  gameRandom();
  assert.equal(saveToSlot('slot_1', state, 4, []), true);
  const expected = [gameRandom(), gameRandom(), gameRandom()];

  seedGameRandom(999); // 다른 진행으로 상태가 달라졌다고 가정
  gameRandom();
  const loaded = loadFromSlot('slot_1');
  assert.ok(loaded);
  assert.deepEqual([gameRandom(), gameRandom(), gameRandom()], expected);
});

test('undo restores the random stream from before the action', async () => {
  const { save: { pushUndoState, popUndoState }, random: { gameRandom, seedGameRandom }, core } = await load();
  local.clear();
  const state = core.createInitialGameState({});
  seedGameRandom(55);
  pushUndoState(state, 2, []);
  const first = [gameRandom(), gameRandom()];

  gameRandom();
  const popped = popUndoState();
  assert.ok(popped);
  assert.deepEqual([gameRandom(), gameRandom()], first);
});

test('old saves without a stored random state load without touching the stream', async () => {
  const { save: { loadFromSlot }, random: { gameRandom, seedGameRandom }, core } = await load();
  local.clear();
  const state = core.createInitialGameState({});
  local.setItem('ck_slot_slot_2', JSON.stringify({ id: 'slot_2', title: 'old', timestamp: 1, turn: 1, gameState: state }));
  seedGameRandom(8);
  const expected = [gameRandom(), gameRandom()];
  seedGameRandom(8);
  assert.ok(loadFromSlot('slot_2'));
  assert.deepEqual([gameRandom(), gameRandom()], expected);
});

test('legacy API keys left in browser storage are cleared on startup', async () => {
  const { save: { autoMigrateAndSanitizeStorage } } = await load();
  local.clear();
  session.clear();
  local.setItem('ck_api_key', 'legacy-secret');
  session.setItem('ck_api_key', 'legacy-secret');
  local.setItem('ck_startup_config', JSON.stringify({ era: '중세', apiKey: 'legacy-secret' }));
  autoMigrateAndSanitizeStorage();
  assert.equal(local.getItem('ck_api_key'), null);
  assert.equal(session.getItem('ck_api_key'), null);
  assert.deepEqual(JSON.parse(local.getItem('ck_startup_config')!), { era: '중세' });
});

test('narrative memory is saved with a slot and restored on load', async () => {
  const { save: { saveToSlot, loadFromSlot }, narrative, core } = await load();
  local.clear();
  const input = { playerRuler: '윌리엄', playerTitle: '공작', characterName: '요한', characterRole: '시종장', personality: '야심가', opinion: 50, playerAction: '부탁한다', dateLocation: '1066년 1월 3일 (겨울)' };
  const empty = { dialogue: narrative.createMemory(), letter: narrative.createMemory(), battle: narrative.createMemory() };

  narrative.importNarrativeMemory(empty);
  for (let i = 0; i < 4; i++) narrative.composeDialogue(input);
  assert.equal(saveToSlot('slot_3', core.createInitialGameState({}), 2, []), true);
  const expected = Array.from({ length: 3 }, () => narrative.composeDialogue(input));

  narrative.importNarrativeMemory(empty); // 다른 진행으로 기억이 비었다고 가정
  assert.ok(loadFromSlot('slot_3'));
  assert.deepEqual(Array.from({ length: 3 }, () => narrative.composeDialogue(input)), expected);
});
