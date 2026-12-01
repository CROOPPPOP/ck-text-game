import { ParsedState } from '../parser';
import { rollRandomBirth } from '../engine/genesisEngine';
import { processMonthlyTick } from '../engine/monthlyTick';
import { processTurn } from '../engine/simulationCore';
import { advanceGameTime, parseDateLocation } from '../engine/timeEngine';
import { detectPlayerArchetype, parseCKResources, extractNumericValue, PlayerArchetype } from '../ckVisuals';
import { checkStatusPromotion } from '../statusPromotion';
import { getGameRandomState, restoreGameRandomState, seedGameRandom } from '../random';

/**
 * 헤드리스 자동 플레이 하네스. 한 인물을 12개월(또는 지정한 개월) 동안 정해진 정책으로 플레이시키고
 * 매달의 수치를 기록합니다. 밸런스 측정과 시나리오 회귀 테스트에 쓰입니다.
 */

export type PolicyName = 'passive' | 'first' | 'frugal' | 'ambitious' | 'greedy';

export interface MonthSnapshot {
  month: number;
  gold: number;
  prestige: number;
  piety: number;
  stress: number;
  status: string;
  /** 가장 가까운 승격 목표의 요건 충족 비율(0~100) */
  promotionProgress: number;
  canPromote: boolean;
  eventId: string | null;
}

export interface YearReport {
  archetype: PlayerArchetype;
  startStatus: string;
  seed: number;
  snapshots: MonthSnapshot[];
  eventsSeen: string[];
  promotedTo: string | null;
  promotedAtMonth: number | null;
  finalState: ParsedState;
}

/** 시드에서 시작해 원하는 신분이 나올 때까지 출생을 굴립니다(같은 시드는 같은 인물). */
export function createStartFor(status: string, seed: number): ParsedState {
  for (let attempt = 0; attempt < 400; attempt++) {
    seedGameRandom(seed * 1000 + attempt);
    const { gameState } = rollRandomBirth();
    if (gameState.personalInfo?.['신분'] === status) {
      seedGameRandom(seed);
      return gameState;
    }
  }
  throw new Error(`출생을 굴려도 신분 '${status}'이(가) 나오지 않았습니다.`);
}

const num = (value: string | undefined, fallback: number) => extractNumericValue(value ?? '', fallback);

function snapshot(state: ParsedState, month: number, eventId: string | null): MonthSnapshot {
  const resources = parseCKResources(state);
  const stress = state.playerStatus?.find(s => /스트레스/.test(s.name));
  const report = checkStatusPromotion(state);
  return {
    month,
    gold: num(resources.gold, 0),
    prestige: resources.prestigeScore,
    piety: resources.pietyScore,
    stress: num(stress?.value, 15),
    status: state.personalInfo?.['신분'] ?? '',
    promotionProgress: report.bestTarget?.progressPercent ?? 0,
    canPromote: report.overallCanPromote,
    eventId,
  };
}

/** 상태가 승격 목표에 얼마나 가까운지 점수로 매깁니다. 숙련자 정책이 선택지를 비교할 때 씁니다. */
function progressScore(state: ParsedState): number {
  const best = checkStatusPromotion(state).bestTarget;
  const stress = state.playerStatus?.find(s => /스트레스/.test(s.name));
  // 요건마다 현재/목표 비율(최대 1)을 더해, 문턱을 넘기 전에도 가까워지는 선택을 알아봅니다.
  const closeness = (best?.requirements ?? []).reduce((sum, r) => {
    const target = num(String(r.target), 0);
    const current = num(String(r.current), 0);
    return sum + (target > 0 ? Math.min(1, current / target) : 1) * (r.met ? 120 : 100);
  }, 0);
  return closeness - num(stress?.value, 15) / 4;
}

/** 정책에 따라 선택지를 고릅니다. 정책마다 기대하는 성향이 다릅니다. */
export function pickChoice(state: ParsedState, policy: PolicyName, turn = 1): { id: string; text: string } | null {
  const choices = state.choices ?? [];
  if (choices.length === 0 || policy === 'passive') return null;
  if (policy === 'first') return choices[0];
  if (policy === 'greedy') {
    // 각 선택지를 난수 상태를 되돌려 가며 미리 해 보고, 점수가 가장 높은 선택지를 고릅니다.
    const saved = getGameRandomState();
    let best = choices[0];
    let bestScore = -Infinity;
    for (const candidate of choices) {
      restoreGameRandomState(saved);
      const score = progressScore(processTurn(state, candidate.text, turn, []).parsed);
      if (score > bestScore) { bestScore = score; best = candidate; }
    }
    restoreGameRandomState(saved);
    return best;
  }
  const percent = (text: string) => Number(text.match(/(\d+)\s*%/)?.[1] ?? 60);
  if (policy === 'frugal') {
    return [...choices].sort((a, b) => percent(b.probability) - percent(a.probability))[0];
  }
  // ambitious: 위험이 있어도 낮은 확률의 선택지를 고르는 성향 (마지막 선택지)
  return choices[choices.length - 1];
}

export interface RunOptions {
  months?: number;
  policy?: PolicyName;
  /** 승격 요건을 채우면 곧바로 청원합니다. */
  petition?: boolean;
}

export function runYear(initial: ParsedState, seed: number, options: RunOptions = {}): YearReport {
  const months = options.months ?? 12;
  const policy = options.policy ?? 'first';
  seedGameRandom(seed);

  let state = initial;
  let turn = 1;
  const seen = new Set<string>();
  const snapshots: MonthSnapshot[] = [];
  let promotedTo: string | null = null;
  let promotedAtMonth: number | null = null;

  for (let month = 1; month <= months; month++) {
    const date = parseDateLocation(state.dateLocation).date;
    const time = advanceGameTime(date, 60, 1, 0);
    turn += 1;
    const tick = processMonthlyTick({
      state, date: time.newDate, months: 1, years: time.yearsAdvanced, turn, seenEventIds: seen, quiet: true,
    });
    state = tick.state;

    let eventId: string | null = null;
    if (tick.event) {
      eventId = tick.event.id;
      seen.add(tick.event.id);
      const choice = pickChoice(state, policy, turn + 1);
      if (choice) {
        turn += 1;
        state = processTurn(state, choice.text, turn, []).parsed;
      }
    }

    if (options.petition) {
      const target = checkStatusPromotion(state).possibleTargets.find(t => t.canPromote);
      if (target) {
        turn += 1;
        state = processTurn(state, `[신분 승격 청원] ${target.targetRank} 승격 의식을 거행한다.`, turn, []).parsed;
        if (state.personalInfo?.['신분'] === target.targetRank) {
          promotedTo = target.targetRank;
          promotedAtMonth = month;
        }
      }
    }
    snapshots.push(snapshot(state, month, eventId));
    if (promotedTo) break;
  }

  return {
    archetype: detectPlayerArchetype(initial),
    startStatus: initial.personalInfo?.['신분'] ?? '',
    seed,
    snapshots,
    eventsSeen: [...seen],
    promotedTo,
    promotedAtMonth,
    finalState: state,
  };
}
