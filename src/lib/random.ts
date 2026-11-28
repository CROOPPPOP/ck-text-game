/**
 * 게임 전체가 공유하는 시드 기반 난수.
 *
 * - 게임 규칙(이벤트 추첨, 전투 보정, 유전, 인물 생성)은 Math.random 대신 이 모듈을 씁니다.
 * - 난수 상태는 숫자 하나(32비트)라서 세이브에 저장하고 그대로 복원할 수 있습니다.
 *   같은 시드와 같은 호출 순서에서는 언제나 같은 결과가 나옵니다.
 * - 테스트에서는 seedGameRandom(n)으로 결과를 고정합니다.
 */

/** 문자열을 32비트 시드로 바꿉니다 (FNV-1a). */
export function hashSeed(input: string): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
}

/** mulberry32 한 걸음: 새 상태와 0 이상 1 미만의 값을 돌려줍니다. */
function step(state: number): { state: number; value: number } {
  const next = (state + 0x6d2b79f5) >>> 0;
  let t = next;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return { state: next, value: ((t ^ (t >>> 14)) >>> 0) / 4294967296 };
}

/** 독립된 난수 함수를 만듭니다. 서사 엔진처럼 호출마다 시드를 정하는 곳에서 씁니다. */
export function createRng(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    const result = step(state);
    state = result.state;
    return result.value;
  };
}

function freshSeed(): number {
  try {
    if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
      return crypto.getRandomValues(new Uint32Array(1))[0];
    }
  } catch {
    // crypto를 쓸 수 없는 환경이면 시간으로 대신합니다.
  }
  return (Date.now() ^ 0x9e3779b9) >>> 0;
}

let gameState = freshSeed();

/** 게임 난수를 특정 시드로 고정합니다. 새 게임 시작이나 테스트에서 씁니다. */
export function seedGameRandom(seed: number): void {
  gameState = seed >>> 0;
}

/** 지금 난수 상태. 세이브에 저장합니다. */
export function getGameRandomState(): number {
  return gameState;
}

/** 세이브에서 읽은 난수 상태를 복원합니다. 올바른 값이 아니면 false를 돌려주고 상태를 바꾸지 않습니다. */
export function restoreGameRandomState(state: unknown): boolean {
  if (typeof state !== 'number' || !Number.isInteger(state) || state < 0 || state > 0xffffffff) return false;
  gameState = state;
  return true;
}

/** 0 이상 1 미만의 난수 (Math.random 대체). */
export function gameRandom(): number {
  const result = step(gameState);
  gameState = result.state;
  return result.value;
}

/** min 이상 max 이하의 정수. */
export function gameRandomInt(min: number, max: number): number {
  return Math.floor(gameRandom() * (max - min + 1)) + min;
}

/** 배열에서 하나를 고릅니다. 빈 배열이면 undefined. */
export function gameRandomPick<T>(items: readonly T[]): T | undefined {
  return items.length === 0 ? undefined : items[Math.floor(gameRandom() * items.length)];
}
