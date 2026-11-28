import { createRng, hashSeed } from '../random';
import { fillTemplate, TemplateVars } from './korean';

/**
 * 조각(fragment) 조합형 서사 엔진.
 *
 * - 문장은 슬롯(장면, 반응, 대사 …)의 조각을 순서대로 이어 만듭니다.
 * - 각 조각은 `when` 조건을 가질 수 있고, 조건이 구체적일수록(걸린 키가 많을수록) 더 자주 뽑힙니다.
 * - 최근 사용한 조각은 기억해 두었다가 다시 뽑지 않아 반복을 줄입니다.
 * - 난수는 시드 기반이라 같은 입력과 같은 기억 상태에서는 결과가 같습니다.
 */

/** 상황 태그. 키마다 여러 값을 가질 수 있습니다. 예: { trait: ['pious'], opinion: ['warm'] } */
export type Tags = Record<string, string[]>;

/** 키마다 "이 중 하나라도 태그에 있으면 통과"이고, 모든 키를 통과해야 조각이 후보가 됩니다. */
export type Condition = Record<string, string[]>;

export interface Fragment {
  id: string;
  text: string;
  when?: Condition;
  /** 기본 가중치 (기본값 1). */
  weight?: number;
}

export interface RecipeStep {
  slot: string;
  /** 이 슬롯을 넣을 확률 0~1 (기본값 1). 길이 변주에 씁니다. */
  chance?: number;
}

export interface Recipe {
  steps: RecipeStep[];
  /** 슬롯 사이 구분자 (기본값 줄바꿈 한 번). */
  join?: string;
}

export interface Grammar {
  id: string;
  slots: Record<string, Fragment[]>;
  /** 호출마다 하나를 골라 문장의 틀로 씁니다. */
  recipes: Recipe[];
}

/** 최근 사용한 조각 기억. 세이브에 그대로 저장할 수 있는 단순 객체입니다. */
export interface NarrativeMemory {
  recent: string[];
  counter: number;
}

export const MEMORY_LIMIT = 40;

export function createMemory(): NarrativeMemory {
  return { recent: [], counter: 0 };
}

export interface ComposeInput {
  tags: Tags;
  vars: TemplateVars;
}

export interface ComposeOptions {
  /** 지정하지 않으면 변수 내용과 호출 횟수로 만듭니다. */
  seed?: number;
  memory?: NarrativeMemory;
}

export interface ComposeResult {
  text: string;
  fragmentIds: string[];
}

function matches(condition: Condition | undefined, tags: Tags): boolean {
  if (!condition) return true;
  return Object.entries(condition).every(([key, accepted]) => {
    const have = tags[key];
    return !!have && accepted.some(value => have.includes(value));
  });
}

function specificity(fragment: Fragment): number {
  return fragment.when ? Object.keys(fragment.when).length : 0;
}

/** 슬롯에서 조각 하나를 뽑습니다. 후보가 없으면 undefined. */
export function pickFragment(
  candidates: Fragment[],
  tags: Tags,
  rng: () => number,
  recent: ReadonlySet<string>,
  chosenThisCall: ReadonlySet<string> = new Set()
): Fragment | undefined {
  const matching = candidates.filter(f => matches(f.when, tags) && !chosenThisCall.has(f.id));
  if (matching.length === 0) return undefined;

  const fresh = matching.filter(f => !recent.has(f.id));
  const pool = fresh.length > 0 ? fresh : matching;

  const weights = pool.map(f => (f.weight ?? 1) * (1 + specificity(f) * 1.5));
  const total = weights.reduce((sum, w) => sum + w, 0);
  let roll = rng() * total;
  for (let i = 0; i < pool.length; i++) {
    if (roll < weights[i]) return pool[i];
    roll -= weights[i];
  }
  return pool[pool.length - 1];
}

export function compose(grammar: Grammar, input: ComposeInput, options: ComposeOptions = {}): ComposeResult {
  const memory = options.memory;
  const seed = options.seed ?? hashSeed(JSON.stringify(input.vars) + ':' + (memory?.counter ?? 0));
  const rng = createRng(seed);
  const recent = new Set(memory?.recent ?? []);

  const recipe = grammar.recipes[Math.floor(rng() * grammar.recipes.length)];
  const chosen: Fragment[] = [];
  const chosenIds = new Set<string>();

  for (const step of recipe.steps) {
    // 포함 여부는 후보 유무와 상관없이 항상 난수를 소비해, 조각 추가가 다른 슬롯의 선택을 흔들지 않게 합니다.
    const included = step.chance === undefined || rng() < step.chance;
    if (!included) continue;
    const fragment = pickFragment(grammar.slots[step.slot] ?? [], input.tags, rng, recent, chosenIds);
    if (!fragment) continue;
    chosen.push(fragment);
    chosenIds.add(fragment.id);
  }

  const text = chosen
    .map(f => fillTemplate(f.text, input.vars, rng).trim())
    .filter(Boolean)
    .join(recipe.join ?? '\n');

  if (memory) {
    memory.recent.push(...chosen.map(f => f.id));
    if (memory.recent.length > MEMORY_LIMIT) memory.recent.splice(0, memory.recent.length - MEMORY_LIMIT);
    memory.counter += 1;
  }

  return { text, fragmentIds: chosen.map(f => f.id) };
}
