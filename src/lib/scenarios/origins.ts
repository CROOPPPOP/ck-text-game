import { ParsedState } from '../parser';
import { PlayerArchetype, detectPlayerArchetype } from '../ckVisuals';
import { parseDateLocation } from '../engine/timeEngine';
import { parseAllPersonalRelations } from '../characterRelations';

/**
 * 출신별 1년 시나리오의 메타데이터.
 *
 * 각 출신(원형)은 같은 골격을 가집니다: 생계 → 핵심 관계 → 당면 위기 → 지위 목표.
 * 실제 사건(생계·관계·위기·승격 기회)은 events/originScenarioEvents.ts에 있고,
 * 여기에는 시작 때 넣어 주는 핵심 인물과 1년 목표가 있습니다.
 */

export interface KeyRelation {
  /** 관계 목록에 들어가는 표기. 이름은 사건의 relationDelta와 맞아야 합니다. */
  entry: string;
  name: string;
}

export interface OriginScenario {
  archetype: PlayerArchetype;
  title: string;
  /** 한 줄 요약 */
  premise: string;
  livelihood: string;
  crisis: string;
  keyRelation: KeyRelation;
  /** 1년 안에 기대하는 성과 */
  goal: string;
  /** 승격까지 못 가는 신분에서도 이 비율(요건 4개 중 몇 개) 이상은 채워야 하는 진행도 */
  minProgressPercent: number;
}

const key = (name: string, role: string, desc: string, trust = 30): KeyRelation => ({
  name,
  entry: `${name} (${role})|신뢰도 [${trust}]|우정도 [20]|[상급자] ${desc}`,
});

export const ORIGIN_SCENARIOS: Record<PlayerArchetype, OriginScenario> = {
  peasant: {
    archetype: 'peasant',
    title: '소작농의 한 해',
    premise: '흙과 소작료에 매인 몸으로 이웃의 신망과 집사관의 눈도장을 쌓아 평민으로 올라선다.',
    livelihood: '소작료를 내고 남은 곡물과 모직을 장터에 판다',
    crisis: '겨울 땔감 부족과 가축 역병',
    keyRelation: key('집사관 가스통', '장원 집사관', '영주를 대신해 소작료를 거두고 일꾼을 추천하는 장원의 관리자'),
    goal: '재산 25 이상, 집사관의 신뢰 40 이상으로 평민 신분을 얻는다',
    minProgressPercent: 100,
  },
  wanderer: {
    archetype: 'wanderer',
    title: '방랑 무인의 한 해',
    premise: '칼 한 자루로 의뢰를 받으며 기사단장의 눈에 들어 이름 있는 무인으로 선다.',
    livelihood: '호위와 토벌 의뢰를 받아 보수를 챙긴다',
    crisis: '겨울 숙영 중 늑대와 도적',
    keyRelation: key('기사단장 로제', '남작령 기사단장', '의뢰를 내리고 쓸 만한 무인을 천거하는 남작령의 무관'),
    goal: '재산과 명성을 쌓고 기사단장의 신뢰를 얻어 한 단계 높은 무인 신분을 얻는다',
    minProgressPercent: 75,
  },
  company: {
    archetype: 'company',
    title: '집단 책임자의 한 해',
    premise: '단원과 장원 사람들을 먹이고 지키며, 후원자의 재무관에게 능력을 증명한다.',
    livelihood: '봉급과 장부를 관리하고 병참을 책임진다',
    crisis: '겨울 병참난과 국경 습격',
    keyRelation: key('재무관 오토', '후원 영주의 재무관', '장부를 감사하고 조직의 책임자를 영주에게 천거하는 인물'),
    goal: '거점을 한 단계 키우고 재무관의 신뢰를 얻어 승격 요건의 4분의 3 이상을 채운다',
    minProgressPercent: 75,
  },
  clergy: {
    archetype: 'clergy',
    title: '성직 지망자의 한 해',
    premise: '규율과 자선, 순회 설교를 통해 신앙을 쌓고 수도원장의 천거를 받아 성직의 길을 연다.',
    livelihood: '필사와 대필, 구휼 봉사로 살림을 잇는다',
    crisis: '역병이 의심되는 환자',
    keyRelation: key('수도원장 안셀무스', '수도원장', '수도원의 규율을 지키고 성직 서임을 천거하는 지도자'),
    goal: '신앙을 쌓고 수도원장의 신뢰를 얻어 한 단계 높은 성직을 얻는다',
    minProgressPercent: 100,
  },
  noble: {
    archetype: 'noble',
    title: '영주의 한 해',
    premise: '세금과 연회, 혼담과 보수 공사로 영지를 키우며 상급 영주의 신임을 얻는다.',
    livelihood: '영지의 세금을 걷고 지출을 조율한다',
    crisis: '국경의 도적과 보수가 필요한 성채',
    keyRelation: key('백작 발루아', '봉건 상급자', '서임과 승진을 좌우하는 상급 영주', 35),
    goal: '거점을 키우고 상급 영주의 신뢰를 얻어 승격 요건의 4분의 3 이상을 채운다',
    minProgressPercent: 75,
  },
};

const START_KEY = '시나리오 시작';

/** 시나리오 시작일을 'YYYY-MM'으로 기록하고 핵심 인물을 관계 목록에 넣습니다. 이미 적용된 상태면 그대로 돌려줍니다. */
export function applyOriginScenario(state: ParsedState): ParsedState {
  if (state.environment?.[START_KEY]) return state;
  const archetype = detectPlayerArchetype(state);
  const scenario = ORIGIN_SCENARIOS[archetype];
  const { date } = parseDateLocation(state.dateLocation);

  const personal = state.relationships?.personal ?? [];
  const parsed = parseAllPersonalRelations(personal, archetype);
  const hasKey = parsed.some(p => p.name.includes(scenario.keyRelation.name) || scenario.keyRelation.name.includes(p.name));
  return {
    ...state,
    environment: { ...state.environment, [START_KEY]: `${date.year}-${String(date.month).padStart(2, '0')}` },
    relationships: {
      personal: hasKey ? personal : [...personal, scenario.keyRelation.entry],
      faction: state.relationships?.faction ?? [],
    },
  };
}

/** 시나리오를 시작한 뒤 흐른 달 수. 시나리오가 적용되지 않은 상태(옛 세이브 등)는 null. */
export function scenarioMonth(state: ParsedState): number | null {
  const start = state.environment?.[START_KEY];
  const match = start?.match(/^(\d+)-(\d+)$/);
  if (!match) return null;
  const { date } = parseDateLocation(state.dateLocation);
  return date.year * 12 + date.month - (Number(match[1]) * 12 + Number(match[2]));
}
