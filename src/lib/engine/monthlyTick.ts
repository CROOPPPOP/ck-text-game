import { ChronicleItem, ParsedState } from '../parser';
import { applyTurnResourceAccumulation, detectPlayerArchetype, PlayerArchetype } from '../ckVisuals';
import { rollMonthlyEvent } from './events/eventRegistry';
import { EngineGameEvent } from './types';
import { formatDateLocation, GameDate, parseDateLocation } from './timeEngine';

/**
 * 월간 틱의 단일 진입점.
 *
 * 달력이 월 경계를 넘을 때에만, 넘은 달 수만큼 정확히 한 번씩 적용되는 효과를 여기에 모읍니다.
 *  - 나이: 연도 경계를 넘은 횟수만큼 가산
 *  - 월간 수지, 위신·신앙, 병력, 인구, 스트레스, 생존 수치의 자연 변화
 *  - 월간 이벤트 추첨(넘은 달 중 첫 사건 하나)과 그에 따른 연대기·서사 갱신
 *
 * 플레이어 행동(processTurn)은 이 효과를 적용하지 않습니다. 따라서 행동을 몇 번 하든 월 수입이 늘지 않습니다.
 * 건설 공사는 게임 시간(초)에 비례해 연속적으로 진행되므로 월 경계와 무관하게 건설 틱이 맡습니다.
 *
 * 이 함수는 입력 상태를 바꾸지 않습니다. 동시에 일어난 다른 갱신(예: 공사 완공)을 덮어쓰지 않도록
 * 호출 쪽은 `patch`(바뀐 필드)와 `chronicleEntry`(추가할 연대기)를 최신 상태에 합쳐서 반영합니다.
 */

export function ambientMonthlyText(archetype: PlayerArchetype, date: GameDate): string {
  const season = date.season;
  if (archetype === 'peasant') {
    switch (season) {
      case '봄':
        return `서기 ${date.year}년 ${date.month}월 (봄): 겨우내 얼었던 대지가 풀리고, 마을 사람들과 함께 흙을 갈아엎어 보리와 귀리 씨앗을 뿌렸습니다. 손마디에 굳은살이 박였으나 향긋한 흙냄새에 마음이 든든합니다.`;
      case '여름':
        return `서기 ${date.year}년 ${date.month}월 (여름): 따가운 뙤약볕 아래서 땀을 비 오듯 쏟으며 김을 매고 짚오두막 지붕을 손보았습니다. 이웃 소작인들과 시원한 우물물을 나누며 고된 하루를 달랬습니다.`;
      case '가을':
        return `서기 ${date.year}년 ${date.month}월 (가을): 황금빛 들판에서 풍성하게 익은 곡식을 낫으로 베어 타작했습니다. 영주의 십일조와 소작료를 바치고 남은 곡식을 오두막 광에 정성껏 갈무리했습니다.`;
      case '겨울':
        return `서기 ${date.year}년 ${date.month}월 (겨울): 매서운 눈보라가 오두막 흙벽을 때리지만, 미리 패둔 장작을 화덕에 피우고 짚신을 삼으며 가족들과 따뜻하게 겨울을 나고 있습니다.`;
    }
  } else if (archetype === 'wanderer') {
    switch (season) {
      case '봄':
        return `서기 ${date.year}년 ${date.month}월 (봄): 눈 녹은 가도를 따라 발길을 옮기며 봄맞이 순례자들과 상단들의 분주한 행렬을 마주쳤습니다.`;
      case '여름':
        return `서기 ${date.year}년 ${date.month}월 (여름): 주막 평상 그늘 아래서 땀을 식히며 칼날을 숫돌에 갈고 각지에서 들려오는 풍문을 탐색했습니다.`;
      case '가을':
        return `서기 ${date.year}년 ${date.month}월 (가을): 가을 장터가 열린 성하 마을에서 가벼운 호위 의뢰를 수행하며 여비와 건포도를 챙겼습니다.`;
      case '겨울':
        return `서기 ${date.year}년 ${date.month}월 (겨울): 차가운 겨울바람을 피해 훈훈한 여관 화덕가에 머물며 옛 동료들의 무용담을 나누었습니다.`;
    }
  } else if (archetype === 'clergy') {
    switch (season) {
      case '봄':
        return `서기 ${date.year}년 ${date.month}월 (봄): 부활절 종소리가 은은히 퍼지는 가운데 교구 성도들과 함께 봄맞이 감사 미사를 올렸습니다.`;
      case '여름':
        return `서기 ${date.year}년 ${date.month}월 (여름): 수도원 서고에서 촛불을 켜고 고대 약초학과 성경 사본을 정성껏 필사했습니다.`;
      case '가을':
        return `서기 ${date.year}년 ${date.month}월 (가을): 영민들이 바친 십일조 곡식을 검수하고, 흉년에 대비해 구빈원에 비상 양식을 갈무리했습니다.`;
      case '겨울':
        return `서기 ${date.year}년 ${date.month}월 (겨울): 엄동설한의 추위 속에서 성당의 종탑에 올라 평화를 위해 밤샘 기도를 올렸습니다.`;
    }
  } else {
    // noble / company
    switch (season) {
      case '봄':
        return `서기 ${date.year}년 ${date.month}월 (봄): 기사단을 이끌고 영지 경계와 봉건 장원을 순시하며 농민들의 봄 파종을 독려했습니다.`;
      case '여름':
        return `서기 ${date.year}년 ${date.month}월 (여름): 성채 연병장에서 수비대 훈련을 사열하고 가신들과 함께 영지 수리 및 성벽 보수를 점검했습니다.`;
      case '가을':
        return `서기 ${date.year}년 ${date.month}월 (가을): 장원 관리관들로부터 가을 조세 수납 장부를 보고받고 국고와 군량 창고를 충실히 채웠습니다.`;
      case '겨울':
        return `서기 ${date.year}년 ${date.month}월 (겨울): 성채 홀의 거대한 벽난로 앞에 모여 가신단과 온기를 나누며 새해의 영지 경영 계획을 논의했습니다.`;
    }
  }
}

/** 대결단(시간 정지)인지, 소결단(시간 유지 + 카운트다운)인지 판별합니다. */
export function isMajorEvent(event: EngineGameEvent): boolean {
  return event.category === 'historical'
    || event.category === 'epidemic'
    || event.category === 'intrigue'
    || event.weight >= 400
    || event.title.includes('징발')
    || event.title.includes('전쟁')
    || event.title.includes('위기');
}

/** 월간 효과 계산에서 바뀔 수 있는 필드만 얕게 복사합니다. 입력 상태는 그대로 둡니다. */
function cloneForAccumulation(state: ParsedState): ParsedState {
  return {
    ...state,
    personalInfo: state.personalInfo && { ...state.personalInfo },
    factionState: state.factionState && { ...state.factionState },
    inventory: state.inventory && Object.fromEntries(
      Object.entries(state.inventory).map(([key, value]) => [key, Array.isArray(value) ? [...value] : value])
    ),
    stats: state.stats && { innate: { ...state.stats.innate }, acquired: { ...state.stats.acquired } },
    playerStatus: state.playerStatus && state.playerStatus.map(item => ({ ...item })),
  };
}

/** 월간 수입 등 누적 효과를 `months`번 적용합니다. 날짜 문자열은 그대로 두므로 나이는 따로 계산합니다. */
function applyMonthlyEconomy(state: ParsedState, months: number): ParsedState {
  let current = state;
  for (let i = 0; i < months; i++) {
    const next = cloneForAccumulation(current);
    applyTurnResourceAccumulation(next, current);
    current = next;
  }
  // 누적 함수가 소지품에 없던 재산 항목을 새로 만들어 넣는 경우가 있어, 원래 없었다면 되돌립니다.
  if (current.inventory && state.inventory?.wealth === undefined && current.inventory.wealth !== undefined) {
    const { wealth: _created, ...rest } = current.inventory;
    void _created;
    current = { ...current, inventory: rest };
  }
  mirrorWealth(current);
  return current;
}

/** 재산이 여러 키에 나뉘어 저장되어 있어, 소지 화폐 표기를 세력 재정/재산과 같은 값으로 맞춥니다. */
function mirrorWealth(state: ParsedState): void {
  const money = state.inventory?.['소지 화폐'];
  if (!Array.isArray(money) || money.length === 0) return;
  const wealth = state.factionState?.['세력 재정'] ?? (Array.isArray(state.inventory?.wealth) ? state.inventory!.wealth[0] : undefined);
  if (wealth) state.inventory = { ...state.inventory, '소지 화폐': [wealth, ...money.slice(1)] };
}

function ageAfter(state: ParsedState, years: number): string | undefined {
  const raw = state.personalInfo?.['나이'];
  const match = raw?.match(/\d+/);
  if (!raw || !match) return undefined;
  return raw.replace(/\d+/, String(parseInt(match[0], 10) + years));
}

export interface MonthlyTickInput {
  state: ParsedState;
  /** 월 경계를 넘은 뒤의 날짜 */
  date: GameDate;
  /** 넘은 달 수 (1 이상) */
  months: number;
  /** 넘은 해 수 */
  years: number;
  /** 넘은 뒤의 활동 번호(턴) */
  turn: number;
  seenEventIds: ReadonlySet<string>;
  /** true면 사건이 없을 때 평온한 연대기와 서사를 만들지 않습니다(여러 달을 건너뛸 때). */
  quiet?: boolean;
}

export interface MonthlyTickResult {
  /** 입력 상태에 patch와 연대기를 적용한 전체 상태 */
  state: ParsedState;
  /** 바뀐 필드. 최신 상태 위에 합쳐서 반영합니다. */
  patch: Partial<ParsedState>;
  /** 추가할 연대기 항목 (quiet이고 사건이 없으면 null) */
  chronicleEntry: ChronicleItem | null;
  event: EngineGameEvent | null;
  major: boolean;
  /** 연도 경계를 넘어 바뀐 나이 문자열 */
  newAge?: string;
}

export function processMonthlyTick(input: MonthlyTickInput): MonthlyTickResult {
  const months = Math.max(1, Math.floor(input.months));
  const years = Math.max(0, Math.floor(input.years));

  const economy = applyMonthlyEconomy(input.state, months);
  const newAge = years > 0 ? ageAfter(economy, years) : undefined;
  const personalInfo = newAge ? { ...economy.personalInfo, '나이': newAge } : economy.personalInfo;

  // 넘은 달을 차례로 추첨해 첫 사건에서 멈춥니다.
  let event: EngineGameEvent | null = null;
  for (let i = 0; i < months && !event; i++) {
    event = rollMonthlyEvent(economy, input.turn - months + i + 1, new Set(input.seenEventIds));
  }
  const major = event ? isMajorEvent(event) : false;

  const location = parseDateLocation(input.state.dateLocation).location;
  const patch: Partial<ParsedState> = {
    personalInfo,
    factionState: economy.factionState,
    inventory: economy.inventory,
    stats: economy.stats,
    playerStatus: economy.playerStatus,
    previousPopulation: economy.previousPopulation,
    dateLocation: formatDateLocation(input.date, location, input.turn),
  };
  let chronicleEntry: ChronicleItem | null = null;

  if (event) {
    const narrative = `【 ${major ? '🚨 대결단' : '💬 일상 조우'}: ${event.title} 】\n${event.narrativeTemplate}${event.dialogueSpeaker ? `\n\n${event.dialogueSpeaker}: "${event.dialogueText || ''}"` : ''}`;
    patch.narrative = narrative;
    patch.choices = event.choices.map((choice, index) => ({
      id: choice.id,
      type: `${index + 1}번`,
      text: choice.text,
      probability: choice.probability,
      groupType: choice.groupType,
    }));
    if (event.historicalTag) patch.historicalTag = event.historicalTag;
    chronicleEntry = {
      turn: input.turn,
      dateLocation: formatDateLocation(input.date, location),
      action: `${major ? '대결단' : '일상'}: ${event.title}`,
      result: '결단 대기',
      summary: event.narrativeTemplate.slice(0, 90) + '...',
      narrative,
      kind: major ? 'major' : 'minor',
      historicalTag: event.historicalTag,
    };
  } else if (!input.quiet) {
    const ambient = ambientMonthlyText(detectPlayerArchetype(input.state), input.date);
    patch.narrative = ambient;
    patch.choices = [];
    chronicleEntry = {
      turn: input.turn,
      dateLocation: formatDateLocation(input.date, location),
      action: `일상 연대기 (${input.date.month}월 ${input.date.season})`,
      result: '평온',
      summary: ambient,
      narrative: ambient,
      kind: 'ambient',
    };
  }

  const state: ParsedState = {
    ...input.state,
    ...patch,
    chronicle: chronicleEntry ? [...(input.state.chronicle || []), chronicleEntry] : input.state.chronicle,
  };
  return { state, patch, chronicleEntry, event, major, newAge };
}
