import { ParsedState, ChronicleItem } from '../parser';
import { QueueItem, parseTurnNumber, summarizeQueue } from '../construction';
import { extractNumericValue, formatDecimal } from '../ckVisuals';
import { applyPromotion } from '../statusPromotion';
import { applyEventEffects, unmetRequirement } from './effects';
import { applyOriginScenario } from '../scenarios/origins';
import { rollEvent, findEventChoiceById } from './events/eventRegistry';
import { EngineGameEvent, EngineEventChoice, EventOptionEffect } from './types';
import { PIETY_DECISIONS, PRESTIGE_DECISIONS } from '../ckDecisions';
import { PERSONALITY_PAIRS, CONGENITAL_POINT_TRAITS } from './customizationTypes';
import { applyActionClock } from './simulationClock';

export function createInitialGameState(config: any): ParsedState {
  const name = config?.character || '샤를 드 발루아';
  const era = config?.era || '1066년 중세 성기';
  const startLoc = config?.startLocation || '노르망디 루앙 성채';
  const status = config?.playerStatus || '남작';
  const archetype = config?.archetype || 'noble';
  const goal = config?.finalGoal || '가문의 영광과 영지 번영';
  const house = config?.houseName || '발루아';
  const houseMotto = config?.houseMotto || '명예와 긍지';

  // 1. 기본 선천/후천 스탯 세팅
  const innateStats: Record<string, string> = {
    '근력': '55 (우수)', '체력': '60 (강건)', '지구력': '50 (보통)', '민첩성': '52 (보통)',
    '반사 신경': '50 (보통)', '속도': '48 (보통)', '신체 조정력': '50 (보통)', '지각력': '55 (우수)',
    '지능': '58 (총명)', '기억력': '50 (보통)', '학습 능력': '55 (우수)', '의지력': '60 (강철)', '집중력': '55 (우수)'
  };
  if (config?.stats && typeof config.stats === 'object') {
    for (const [k, v] of Object.entries(config.stats)) {
      if (k in innateStats) innateStats[k] = `${v} (조정됨)`;
    }
  }

  const acquiredStats: Record<string, string> = {
    '통솔력': '14 (+2)', '매력': '12 (+1)', '외교력': '13 (+2)', '설득력': '11', '기만술': '9', '위협': '10',
    '행정력': '15 (+3)', '전략': '12 (+1)', '전술': '11', '전투력': '13 (+2)', '무기 숙련도': '12 (+1)',
    '기마술': '11', '생존술': '10', '의술': '8', '학문': '12 (+1)', '기술 숙련도': '10', '장인 기술': '9',
    '은밀 행동': '8', '수사력': '10'
  };
  if (config?.stats && typeof config.stats === 'object') {
    for (const [k, v] of Object.entries(config.stats)) {
      if (k in acquiredStats) acquiredStats[k] = `${v}`;
    }
  }

  // 2. 가문 유산 (Dynasty Legacy) 및 신분별 초기 세력/거점 설정
  const legacyType = config?.dynastyLegacy || (
    config?.houseFocus?.includes('군사') ? 'martial' :
    config?.houseFocus?.includes('신앙') ? 'holy' :
    config?.houseFocus?.includes('행정') || config?.houseFocus?.includes('번영') ? 'merchant' : 'martial'
  );

  let initialGold = 65;
  let initialLevies = 110;
  let initialKnights = 4;
  let startingWeapon = '가문의 보검';
  const startingItems = [`${house} 가문 인장 반지`, '영지 토지 대장', '성경 사본'];
  const startingTraits: any[] = [
    { category: '전문특성', name: '영지 통치자', tier: '확립된 특성', description: '영지 조세와 법률을 관할하는 지혜' },
    { category: '정신특성', name: '명예 존중', tier: '확립된 특성', description: '기사도와 신의를 중시함' },
    { category: '신체특성', name: '강건한 체격', tier: '잠재 특성', description: '풍찬노숙을 버텨내는 체력' }
  ];

  let initialEstate: any = {
    type: '영지 장원',
    level: 'Lv.2 남작 장원',
    buildings: [
      { name: '석조 본관 안채', level: 2, tags: ['행정', '거주'], desc: '영주 일가의 거처이자 행정 집무실' },
      { name: '목조 감시탑 및 위병소', level: 1, tags: ['군사', '치안'], desc: '가도 감시 및 영지 방어 시설' }
    ]
  };

  const initialFactionRelations = [
    '이웃 남작령 (국경 제후)|관계: 중립 (+15)',
    '로마 교황청 (성좌)|관계: 우호 (+20)'
  ];

  // 4축: 가문 유산(Dynasty Legacy) 특전 적용
  if (archetype === 'noble') {
    if (legacyType === 'martial') {
      initialLevies += 30;
      initialKnights += 2;
      startingWeapon = '⚔️ 선대의 강철 장검 (가보)';
      startingTraits.push({
        category: '가문유산',
        name: '무인의 혈통',
        tier: '가문 대업',
        description: '선대로부터 전장을 누벼온 맹장 가문의 혈통 (징집병 +30, 정예 기사 보강)'
      });
    } else if (legacyType === 'holy') {
      initialFactionRelations[1] = '로마 교황청 (성좌)|관계: 열렬한 지지 (+50)';
      startingItems.unshift('⛪ 성십자가의 파편 (성유물)');
      startingTraits.push({
        category: '가문유산',
        name: '성자의 혈통',
        tier: '가문 대업',
        description: '성좌의 축복을 받은 성스러운 가문의 혈통 (초기 신앙 +50, 교황청 호감도 특화)'
      });
    } else if (legacyType === 'merchant') {
      initialGold += 80;
      initialEstate.buildings.push({
        name: '올리브 압착장',
        level: 1,
        tags: ['경제', '특산품'],
        desc: '가문의 상업 번영을 이끄는 특산 가공장'
      });
      startingTraits.push({
        category: '가문유산',
        name: '상인의 혈통',
        tier: '가문 대업',
        description: '황금과 장원의 번영을 이끄는 부호 가문의 혈통 (시작 금화 +80닢, 올리브 압착장 완공)'
      });
    }
  }

  // 2축: 성격 트레잇 (Personality Traits) 적용
  if (config?.personalityTraits && Array.isArray(config.personalityTraits)) {
    const allPersonalities = PERSONALITY_PAIRS.flatMap(p => [p.positive, p.opposite]);
    config.personalityTraits.forEach((pId: string) => {
      const found = allPersonalities.find(p => p.id === pId || p.name.includes(pId));
      if (found && !startingTraits.some(t => t.name === found.name)) {
        startingTraits.push({
          category: '성격특성',
          name: found.name,
          tier: '성격 트레잇',
          description: `${found.desc} (${found.statBonus})`
        });
      }
    });
  }

  // 3축: 선천적 유전 트레잇 (Congenital Point Traits) 적용
  if (config?.congenitalTraits && Array.isArray(config.congenitalTraits)) {
    config.congenitalTraits.forEach((cId: string) => {
      const found = CONGENITAL_POINT_TRAITS.find(c => c.id === cId || c.name.includes(cId));
      if (found && !startingTraits.some(t => t.name === found.name)) {
        startingTraits.push({
          category: '선천특성',
          name: found.name,
          tier: '유전 특성',
          description: `${found.desc} (${found.effects})`
        });
      }
    });
  }

  // 커스텀 일반 특성 병합
  if (config?.selectedTraits && typeof config.selectedTraits === 'object') {
    Object.entries(config.selectedTraits).forEach(([cat, traitsArr]: [string, any]) => {
      if (Array.isArray(traitsArr)) {
        traitsArr.forEach(tName => {
          if (!startingTraits.some(t => t.name === tName)) {
            startingTraits.push({
              category: cat,
              name: tName,
              tier: '확립된 특성',
              description: '캐릭터 생성 시 선택한 특성'
            });
          }
        });
      }
    });
  }

  let initialFactionState: Record<string, string> = {
    '인구': '1,250명',
    '세력 재정': `금화 ${initialGold} (은화 40)`,
    '치안': '안전 (75%)',
    '민심': '안정 (80%)',
    '병력': `징집병 ${initialLevies}명, 정예 기사 ${initialKnights}명`,
    '행정력': '우수 (70%)'
  };

  if (archetype === 'wanderer') {
    initialEstate = {
      type: '야영지',
      level: 'Lv.1 이동식 야영지',
      buildings: [
        { name: '방수 텐트 및 모닥불', level: 1, tags: ['생존'], desc: '야외 비바람을 막아주는 임시 거처' }
      ]
    };
    initialFactionState = {
      none: 'true',
      '통치 상태': '통치 중인 영지 없음 (방랑 모험가)'
    };
  }

  // 3. 초기 선택지 (첫 번째 이벤트: 서임권 또는 영지 경영)
  const initialEvent = rollEvent({}, 1);

  const initialState: ParsedState = {
    dateLocation: `1066년 10월 (가을) / ${startLoc} [턴 수: 1]`,
    historicalTag: '역사적 고증: 확인됨 (서기 1066년 노르만 정복 시대)',
    judgment: {
      result: '역사의 서막',
      positive: '정당한 가문 계승권과 가신단의 충성',
      negative: '불확실한 국경 정세와 잠재적 외세 위협'
    },
    personalInfo: {
      '이름': name,
      '나이': '25',
      '성별': '남성',
      '신분': status,
      '직위': status,
      '종교': '가톨릭',
      '칭호': `${house} 가문의 영주`
    },
    playerStatus: [
      { name: '건강', value: '95', risk: '최상', description: '질병 없이 매우 혈기왕성함' },
      { name: '체력', value: '90', risk: '최상', description: '충분한 휴식으로 활력이 넘침' },
      { name: '통증', value: '0', risk: '안전', description: '외상이나 통증 없음' },
      { name: '허기', value: '15', risk: '안전', description: '적절한 영양 상태' },
      { name: '갈증', value: '10', risk: '안전', description: '수분 충분' },
      { name: '피로', value: '15', risk: '안전', description: '상쾌한 기상 상태' },
      { name: '체온', value: '36.5', risk: '안전', description: '정상 체온' },
      { name: '스트레스', value: '10', risk: '안전', description: '자신감에 차 있음' }
    ],
    stats: {
      innate: innateStats,
      acquired: acquiredStats
    },
    traits: startingTraits,
    inventory: {
      '소지 화폐': [`금화 ${initialGold}`, '은화 40'],
      '착용 무구': [startingWeapon, '사슬 갑옷', '문장 방패'],
      '소지품': startingItems
    },
    factionState: initialFactionState,
    estate: initialEstate,
    buildOptions: [
      { name: '올리브 압착장 증축', cost: '금화 35', turns: 2, desc: '특산품 가공을 통해 영지 수익 증대', tags: ['경제'] },
      { name: '목조 방벽 강화', cost: '금화 40', turns: 2, desc: '도적과 외세 기습 방어력 상승', tags: ['군사'] },
      { name: '사제관 서재 확충', cost: '금화 25', turns: 1, desc: '신앙 및 학습력 증진', tags: ['종교'] }
    ],
    familyState: {
      spouse: '미혼',
      children: '없음',
      heir: '가문의 방계 친척',
      successionLaw: '남계 분할 상속제'
    },
    relationships: {
      personal: [
        '수석 집사 아르노 (충성 가신)|호감도: +70',
        '교구 신부 베르나르도 (지역 사제)|호감도: +55'
      ],
      faction: initialFactionRelations
    },
    objective: {
      ultimateGoal: goal,
      currentGoal: '영지 기반 안정화 및 재정 확충',
      currentProgress: '15%',
      totalProgress: '100%',
      status: '진행 중',
      summary: `${house} 가문의 깃발 아래 영지를 번영시키고 정통성을 확립하십시오.`
    },
    narrative: `찬란한 가을 햇살이 ${startLoc}의 성벽과 탑루 위로 부서져 내립니다.
집사 아르노가 양피지 장부를 가슴에 품은 채 굳은 표정으로 다가와 허리를 굽혔습니다.
"각하, 새로운 통치의 계절이 시작되었습니다. ${house} 가문의 이름 아래 깃발을 올리신 이후, 영지민들과 기사들이 각하의 첫 번째 칙령을 간절히 기다리고 있습니다."
창밖을 내다보니, 황금빛 곡식으로 물든 들판 너머로 순찰 기병대의 창끝이 은빛으로 번뜩이고 있었습니다.
선대의 유산과 가문의 가언("${houseMotto}")이 내 어깨 위에 무겁게 내려앉습니다. 이제 영지의 운명을 결정할 시간입니다.
[역사적 고증: 확인됨]`,
    choices: initialEvent.choices.map((c, idx) => ({
      id: c.id,
      type: `${idx + 1}번`,
      text: c.text,
      probability: c.probability,
      groupType: c.groupType
    }))
  };

  return applyOriginScenario(initialState);
}

export function processTurn(
  currentState: ParsedState,
  actionText: string,
  currentTurn: number,
  constructionQueue: QueueItem[]
): { parsed: ParsedState; raw: string } {
  // Actions resolve at the current calendar date. The real-time clock is the only source
  // that advances calendar time; this counter is for chronicle activity only.
  const newTurn = currentTurn + 1;
  let promotedState: ParsedState | null = null;

  // 3. 결단(Decisions) 또는 선택지(Choices) 매칭

  // 3-1. 결단 확인
  const allDecisions = [...PIETY_DECISIONS, ...PRESTIGE_DECISIONS];
  const matchedDecision = allDecisions.find(d => actionText.includes(d.title) || actionText.includes(d.id));

  // 3-2. 이벤트 선택지 확인
  let matchedChoiceObj = null;
  const choiceMatch = currentState.choices?.find(c => actionText.includes(c.text) || actionText.includes(c.id));
  if (choiceMatch) {
    matchedChoiceObj = findEventChoiceById(choiceMatch.id);
  }

  // 4. 선택한 행동의 효과를 판정
  let effect: EventOptionEffect;

  const petition = actionText.match(/\[신분 승격 청원\]\s*(.+?)\s*승격 의식/);

  const unmet = matchedChoiceObj ? unmetRequirement(currentState, matchedChoiceObj.choice.requirement) : null;

  if (matchedChoiceObj && unmet) {
    effect = {
      judgmentResult: '실패',
      narrativeOutcome: `이 선택을 실행하려면 ${unmet}합니다. 준비가 부족해 일은 시작조차 하지 못했습니다.`,
      positiveFactor: '무리하지 않고 물러선 판단',
      negativeFactor: unmet,
      stressDelta: 3
    };
  } else if (matchedChoiceObj) {
    effect = matchedChoiceObj.choice.resolve(currentState);
  } else if (petition) {
    const outcome = applyPromotion(currentState, petition[1].trim());
    if (outcome.promoted) {
      promotedState = outcome.state;
      effect = {
        judgmentResult: '대성공',
        narrativeOutcome: `엄숙한 의식 끝에 ${petition[1].trim()}의 신분이 공인되었습니다. 의식 비용으로 재산 ${outcome.fee}이(가) 쓰였습니다.`,
        positiveFactor: '쌓아 온 명망과 후원자들의 신임',
        negativeFactor: `의식 공납금 ${outcome.fee}`,
        resourceChanges: { prestige: 10 }
      };
    } else {
      effect = {
        judgmentResult: '실패',
        narrativeOutcome: `${petition[1].trim()} 승격 청원은 받아들여지지 않았습니다. 채워지지 않은 요건: ${outcome.unmet.join(', ')}.`,
        positiveFactor: '청원을 올릴 용기',
        negativeFactor: '요건 미달'
      };
    }
  } else if (matchedDecision) {
    effect = {
      judgmentResult: '대성공',
      narrativeOutcome: `엄숙한 의식 속에 결단 '${matchedDecision.title}'이(가) 공표되었습니다. ${matchedDecision.description}`,
      positiveFactor: matchedDecision.subtitle,
      negativeFactor: `${matchedDecision.costType} ${matchedDecision.cost} 소모`,
      resourceChanges: matchedDecision.costType === '신앙' ? { piety: -matchedDecision.cost } : { prestige: -matchedDecision.cost }
    };
  } else {
    // 자유 텍스트 행동은 서술만 만들고 수치는 바꾸지 않습니다(반복 입력으로 수치를 쌓을 수 없게).
    effect = {
      judgmentResult: '성공',
      narrativeOutcome: `플레이어의 지시('${actionText.split('\n')[0]}')가 영지 가신단에 하달되었습니다. 가신들과 기사들이 신속히 움직여 맡은 임무를 충실히 수행했습니다.`,
      positiveFactor: '치밀한 전략과 영주로서의 결단력',
      negativeFactor: '자원 소모 및 주변 정세의 긴장',
      stressDelta: 0
    };
  }

  let narrativeText = effect.narrativeOutcome;

  // 5. 건설 시스템 명령 처리 ([시스템 명령] 감지)
  if (actionText.includes('[시스템 명령]')) {
    const sysMatches = actionText.match(/\[시스템 명령\]\s*(.*?)(?=\n|$)/g);
    if (sysMatches) {
      narrativeText += `\n\n[영지 보고] ${sysMatches.map(m => m.replace('[시스템 명령]', '').trim()).join(' ')}`;
    }
  }

  // 6. 서사 조합 (선택지 판정 및 결과)
  const fullNarrative = `${narrativeText}

당신의 결단이 연대기에 엄숙히 기록되었습니다. 세월의 흐름에 따라 새로운 사건과 운명이 펼쳐집니다.
[역사적 고증: 확인됨]`;

  // 7. 효과를 상태에 적용 (재산, 위신, 신앙, 스트레스, 관계, 특성, 소지품)
  const nextParsedState: ParsedState = {
    ...applyEventEffects(promotedState ?? currentState, effect),
    dateLocation: currentState.dateLocation,
    judgment: {
      result: effect.judgmentResult,
      positive: effect.positiveFactor || '치밀한 전략과 영주로서의 결단력',
      negative: effect.negativeFactor || '자원 소모 및 주변 정세의 긴장'
    },
    narrative: fullNarrative,
    choices: [] // 중요 사건 선택지 처리 완료 후 일상 시간 진행으로 전환
  };

  // 월 수입·위신·신앙·인구 같은 누적 효과는 월간 틱(monthlyTick.processMonthlyTick)만 적용합니다.
  // 행동은 직접 비용과 효과만 반영하므로 행동 횟수가 월 수입을 늘리지 않습니다.

  return {
    parsed: applyActionClock(currentState, nextParsedState, newTurn),
    raw: fullNarrative
  };
}
