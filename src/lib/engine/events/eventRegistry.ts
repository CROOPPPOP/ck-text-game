import { EngineGameEvent } from '../types';
import { ParsedState } from '../../parser';
import { detectPlayerArchetype, PlayerArchetype } from '../../ckVisuals';
import { CHURCH_EVENTS } from './churchEvents';
import { EPIDEMIC_EVENTS } from './epidemicEvents';
import { COURT_EVENTS } from './courtEvents';
import { REALM_EVENTS } from './realmEvents';
import { HISTORICAL_TIMELINE_EVENTS } from './historicalTimelineEvents';
import { ORIGIN_SCENARIO_EVENTS } from './originScenarioEvents';
import { gameRandom } from '../../random';

/**
 * 영주를 가정하고 쓰인 일반 사건이 농민이나 방랑자에게 일어나지 않도록, 사건마다 대상 출신을 정합니다.
 * 여기에 없는 사건은 누구에게나 해당합니다.
 */
const LORDS: PlayerArchetype[] = ['noble', 'company'];
const AUDIENCE_BY_ID: Record<string, PlayerArchetype[]> = {
  bga_investiture_dispute: ['clergy', 'noble'],
  bga_bishop_scandal_puppet: ['clergy', 'noble'],
  bga_excommunication_warning: ['clergy', 'noble'],
  lotd_ancestral_chronicle_legend: LORDS,
  tnt_grand_tournament_invitation: ['noble', 'company', 'wanderer'],
  court_position_physician_hire: LORDS,
  realm_bandit_outlaws_raid: LORDS,
  realm_bountiful_harvest_festival: LORDS,
  realm_wandering_master_builder: LORDS,
};

const RAW_EVENTS: EngineGameEvent[] = [
  ...HISTORICAL_TIMELINE_EVENTS,
  ...ORIGIN_SCENARIO_EVENTS,
  ...CHURCH_EVENTS,
  ...EPIDEMIC_EVENTS,
  ...COURT_EVENTS,
  ...REALM_EVENTS
];

export const ALL_GAME_EVENTS: EngineGameEvent[] = RAW_EVENTS.map(event =>
  AUDIENCE_BY_ID[event.id] ? { ...event, audience: AUDIENCE_BY_ID[event.id] } : event
);

/** 이 사건이 지금 플레이어의 출신에게 해당하는지 확인합니다. */
function fitsPlayer(event: EngineGameEvent, state: ParsedState): boolean {
  return !event.audience || event.audience.includes(detectPlayerArchetype(state));
}

export function rollEvent(state: ParsedState, turn: number = 1): EngineGameEvent {
  // 1. 트리거 조건을 만족하는 이벤트 후보군 선별
  const availableEvents = ALL_GAME_EVENTS.filter(e => {
    if (e.category === 'scenario' || !fitsPlayer(e, state)) return false;
    try {
      return e.trigger(state, turn);
    } catch {
      return false;
    }
  });

  // 1-1. 역사적 크로노-트리거 대사건이 존재할 경우 절대 우선 발동
  const historicalMilestone = availableEvents.find(e => e.category === 'historical');
  if (historicalMilestone) {
    return historicalMilestone;
  }

  if (availableEvents.length === 0) {
    // 폴백 이벤트: 영지 평온 및 세무 점검
    return REALM_EVENTS[1] || ALL_GAME_EVENTS[0];
  }

  // 2. 가중치(Weight) 합산 및 주사위 롤
  const totalWeight = availableEvents.reduce((acc, e) => acc + e.weight, 0);
  let roll = gameRandom() * totalWeight;

  for (const event of availableEvents) {
    if (roll < event.weight) {
      return event;
    }
    roll -= event.weight;
  }

  return availableEvents[0];
}

/**
 * 실시간 월간(Monthly) 틱에서 발동할 이벤트 롤링
 * - 역사적 대사건은 조건 만족 시 즉시 발동
 * - 일반 다이내믹 이벤트는 월간 35% 기본 확률로 발생
 * - 이미 발생한 1회성 이벤트는 제외
 */
export function rollMonthlyEvent(
  state: ParsedState,
  turn: number,
  seenEventIds: Set<string>
): EngineGameEvent | null {
  const availableEvents = ALL_GAME_EVENTS.filter(e => {
    if (seenEventIds.has(e.id) || !fitsPlayer(e, state)) return false;
    try {
      return e.trigger(state, turn);
    } catch {
      return false;
    }
  });

  if (availableEvents.length === 0) return null;

  // 1. 역사적 사건이 발동 가능한 상태면 100% 우선 발생
  const historical = availableEvents.find(e => e.category === 'historical');
  if (historical) {
    return historical;
  }

  // 2. 출신별 시나리오 사건은 때가 되면 확률 굴림 없이 반드시 발생 (등록된 순서대로)
  const scenario = availableEvents.find(e => e.category === 'scenario');
  if (scenario) {
    return scenario;
  }

  // 3. 일반 다이내믹 이벤트는 월간 약 35% 확률로 발생 (너무 잦은 팝업 방지)
  const shouldTrigger = gameRandom() < 0.35;
  if (!shouldTrigger) return null;

  const totalWeight = availableEvents.reduce((acc, e) => acc + e.weight, 0);
  let roll = gameRandom() * totalWeight;

  for (const event of availableEvents) {
    if (roll < event.weight) {
      return event;
    }
    roll -= event.weight;
  }

  return availableEvents[0];
}

export function findEventChoiceById(choiceId: string) {
  for (const event of ALL_GAME_EVENTS) {
    const choice = event.choices.find(c => c.id === choiceId);
    if (choice) return { event, choice };
  }
  return null;
}
