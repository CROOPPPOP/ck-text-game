import { EngineEventChoice, EngineGameEvent, EventOptionEffect } from '../types';
import { detectPlayerArchetype, PlayerArchetype } from '../../ckVisuals';
import { gameRandom } from '../../random';
import { scenarioMonth } from '../../scenarios/origins';

/**
 * 출신별 1년 시나리오 사건.
 *
 * 출신마다 다섯 번의 사건이 시작 후 달(1~11)에 맞춰 차례로 일어납니다: 생계 → 관계 → 생계/위기 → 위기 → 지위 기회.
 * 모든 사건은 월간 틱에서 확률 굴림 없이 반드시 일어나고(category 'scenario'), 각 선택지는
 *   0번: 정석(관계와 평판을 얻고 돈은 덜 번다)
 *   1번: 실리(돈을 벌지만 평판이나 관계를 잃는다)
 *   2번: 모험(성공하면 크게 얻고 실패하면 크게 잃는다)
 * 의 균형을 따릅니다. 수치는 scripts/balance-report.ts로 측정해 조정합니다.
 */

interface Fx {
  gold?: number;
  prestige?: number;
  piety?: number;
  relation?: number;
  estate?: number;
  stress?: number;
  traits?: string[];
  items?: string[];
}

type Judgment = EventOptionEffect['judgmentResult'];

const effect = (person: string, judgment: Judgment, narrative: string, c: Fx = {}): EventOptionEffect => ({
  judgmentResult: judgment,
  narrativeOutcome: narrative,
  resourceChanges: { gold: c.gold, prestige: c.prestige, piety: c.piety },
  relationDelta: c.relation ? { name: person, delta: c.relation } : undefined,
  estateLevelDelta: c.estate,
  stressDelta: c.stress,
  traitsToAdd: c.traits,
  itemGains: c.items,
});

const sure = (result: EventOptionEffect) => () => result;
const gamble = (chance: number, win: EventOptionEffect, lose: EventOptionEffect) =>
  () => (gameRandom() < chance ? win : lose);

const choice = (
  id: string, text: string, probability: string, groupType: string,
  resolve: () => EventOptionEffect, requirement?: EngineEventChoice['requirement']
): EngineEventChoice => ({ id, text, probability, groupType, resolve, requirement });

interface BeatSpec {
  id: string;
  archetype: PlayerArchetype;
  from: number;
  to: number;
  title: string;
  tag: string;
  narrative: string;
  speaker?: string;
  dialogue?: string;
  choices: EngineEventChoice[];
}

const beat = (spec: BeatSpec): EngineGameEvent => ({
  id: spec.id,
  category: 'scenario',
  title: spec.title,
  historicalTag: spec.tag,
  narrativeTemplate: spec.narrative,
  dialogueSpeaker: spec.speaker,
  dialogueText: spec.dialogue,
  trigger: state => {
    const month = scenarioMonth(state);
    return month !== null && month >= spec.from && month <= spec.to && detectPlayerArchetype(state) === spec.archetype;
  },
  weight: 450,
  choices: spec.choices,
});

// ───────────────────────── 소작농 ─────────────────────────
const G = '집사관 가스통';
const E = '마을 원로 베르나르도';

const PEASANT: EngineGameEvent[] = [
  beat({
    id: 'sc_peasant_1', archetype: 'peasant', from: 1, to: 2,
    title: '첫 소작료 독촉', tag: '중세 장원의 소작료와 부역',
    narrative: '추수가 끝나기 무섭게 집사관 가스통이 곡물 자루를 세어 보러 왔습니다. 올해 수확은 넉넉지 않았지만, 소작료는 해마다 같은 날 같은 양을 내야 합니다.',
    speaker: '집사관 가스통', dialogue: '"장부에 적힌 만큼은 내야 하네. 영주님은 변명을 듣지 않으시지."',
    choices: [
      choice('sc_peasant_1_a', '밀을 털어 소작료를 전액 바친다.', '90%', '정석 / 납부', sure(effect(G, '성공', '소작료를 한 톨도 모자라지 않게 바치자 가스통이 장부에 만족스러운 표시를 남겼습니다. 곳간은 헐거워졌지만 이름은 좋은 쪽으로 기록되었습니다.', { gold: -3, relation: 8, prestige: 2 }))),
      choice('sc_peasant_1_b', '흉작을 호소하며 소작료를 절반만 낸다.', '60%', '실리 / 감면', gamble(0.6,
        effect(G, '성공', '가스통이 마지못해 절반을 받아 주었습니다. 남은 곡물로 겨울은 버틸 수 있겠습니다.', { gold: -1, relation: 0 }),
        effect(G, '실패', '가스통은 부족분을 이자까지 붙여 장부에 적고 이웃 앞에서 꾸짖었습니다.', { gold: -3, relation: -8, stress: 6 }))),
      choice('sc_peasant_1_c', '밤사이 영주의 숲에서 사냥해 부족분을 메운다.', '45%', '모험 / 밀렵', gamble(0.45,
        effect(G, '대성공', '들키지 않고 노루 한 마리를 잡아 장터에 팔았습니다. 소작료는 그럭저럭 맞추었습니다.', { gold: 4, prestige: -2 }),
        effect(G, '치명적 실패', '숲지기에게 붙들려 벌금을 물고 가스통 앞에 끌려갔습니다.', { gold: -3, relation: -12 }))),
    ],
  }),
  beat({
    id: 'sc_peasant_2', archetype: 'peasant', from: 3, to: 4,
    title: '혹한과 땔감', tag: '중세 농촌의 겨울나기와 품앗이',
    narrative: '눈이 허리까지 쌓인 겨울, 마을 땔감이 바닥나고 있습니다. 원로 베르나르도는 집집마다 장작을 나누자고 하지만 모두 제 몫을 아끼는 눈치입니다.',
    speaker: '마을 원로 베르나르도', dialogue: '"이 겨울을 혼자 난 집은 없네. 나눈 만큼 돌아오는 법이지."',
    choices: [
      choice('sc_peasant_2_a', '이웃과 땔감을 나누고 품앗이에 나선다.', '95%', '정석 / 품앗이', sure(effect(E, '성공', '이웃들이 서로의 문을 두드리며 장작을 나누었습니다. 베르나르도가 당신의 이름을 마을 모임에서 칭찬했습니다.', { gold: -1, prestige: 8, relation: 6 }))),
      choice('sc_peasant_2_b', '남는 땔감을 장터에 내다 판다.', '80%', '실리 / 판매', sure(effect(E, '성공', '값이 오른 장작 덕에 푼돈을 챙겼지만, 이웃들의 시선은 곱지 않았습니다.', { gold: 4, prestige: -3 }))),
      choice('sc_peasant_2_c', '영주 숲의 벌목 허가를 집사관에게 청한다.', '55%', '모험 / 청원', gamble(0.55,
        effect(G, '성공', '가스통이 인심 쓰듯 벌목 허가를 내주었습니다. 마을 사람들이 장작을 얻고 당신은 집사관의 눈에 들었습니다.', { gold: 2, relation: 10 }),
        effect(G, '실패', '가스통은 귀찮다는 듯 청을 물리쳤습니다. 괜한 일을 벌였다는 소리만 들었습니다.', { relation: -4, stress: 4 }))),
    ],
  }),
  beat({
    id: 'sc_peasant_3', archetype: 'peasant', from: 5, to: 6,
    title: '장터 날', tag: '중세 장터와 소농의 부업',
    narrative: '봄이 되자 장터가 열렸습니다. 집에는 짜 둔 모직과 남은 곡물이 있고, 집사관은 영주 곳간에 곡물을 더 들일 사람을 찾고 있습니다.',
    choices: [
      choice('sc_peasant_3_a', '영주 장원에 곡물을 더 납품하고 눈도장을 찍는다.', '85%', '정석 / 납품', sure(effect(G, '성공', '가스통이 납품 장부에 당신의 이름을 두 번 적었습니다. 값은 후하지 않았지만 신임이 쌓였습니다.', { gold: -2, relation: 12, prestige: 5 }))),
      choice('sc_peasant_3_b', '짠 모직을 들고 장터에 나가 판다.', '85%', '실리 / 장사', sure(effect(G, '성공', '모직은 값을 잘 받고 팔렸습니다. 주머니가 한결 두둑해졌습니다.', { gold: 5, prestige: 3 }))),
      choice('sc_peasant_3_c', '장터 뒷골목의 도박판에 끼어든다.', '40%', '모험 / 도박', gamble(0.4,
        effect(G, '대성공', '운이 따라 큰돈을 땄습니다. 한동안 가슴이 뛰어 잠을 이루지 못했습니다.', { gold: 10, stress: -3 }),
        effect(G, '치명적 실패', '가진 돈을 잃고 빚까지 졌다는 소문이 마을에 퍼졌습니다.', { gold: -4, prestige: -5 }))),
    ],
  }),
  beat({
    id: 'sc_peasant_4', archetype: 'peasant', from: 7, to: 9,
    title: '가축 역병', tag: '중세 농촌의 가축 전염병',
    narrative: '이웃 외양간에서 소가 쓰러지더니 병이 번지고 있습니다. 약초를 구하려면 돈이 들고, 병든 가축은 서둘러 팔아 치우자는 사람도 있습니다.',
    choices: [
      choice('sc_peasant_4_a', '약초를 구해 이웃 가축까지 함께 돌본다.', '75%', '정석 / 돌봄', sure(effect(E, '성공', '약초를 달여 먹이고 외양간을 소독하자 병이 더 번지지 않았습니다. 마을이 당신의 수고를 오래 기억할 것입니다.', { gold: -3, prestige: 10, relation: 6, stress: 2 }))),
      choice('sc_peasant_4_b', '내 가축만 따로 격리한다.', '70%', '실리 / 격리', sure(effect(E, '성공', '내 가축은 무사했지만, 이웃들은 서운한 기색을 감추지 않았습니다.', { gold: -1, prestige: -2 }))),
      choice('sc_peasant_4_c', '병든 가축을 서둘러 장터에 팔아 치운다.', '50%', '모험 / 매각', gamble(0.5,
        effect(E, '성공', '병을 눈치채지 못한 상인에게 값을 잘 받았지만 마음은 편치 않았습니다.', { gold: 5, prestige: -4, stress: 4 }),
        effect(E, '치명적 실패', '속임수가 들통나 상인에게 곤욕을 치르고 마을에서 이름이 더럽혀졌습니다.', { gold: -2, prestige: -8, relation: -6 }))),
    ],
  }),
  beat({
    id: 'sc_peasant_5', archetype: 'peasant', from: 9, to: 11,
    title: '영주의 순시', tag: '중세 영주의 장원 순시와 인재 천거',
    narrative: '영주가 장원을 순시하러 온다는 소식에 집사관이 분주합니다. 눈에 띄는 일꾼을 한 명 추천해 올리겠다고 하니, 지금이 이름을 올릴 기회입니다.',
    speaker: '집사관 가스통', dialogue: '"영주님 앞에서 부끄럽지 않을 사람만 데려갈 걸세. 자네는 어떤가?"',
    choices: [
      choice('sc_peasant_5_a', '가스통의 추천을 받아 영주 직영지의 일꾼으로 나선다.', '75%', '정석 / 추천', sure(effect(G, '성공', '영주 앞에서 성실함을 보이자 가스통이 흡족한 얼굴로 당신을 직영지 일꾼으로 올렸습니다.', { gold: 2, relation: 14, prestige: 6 }))),
      choice('sc_peasant_5_b', '품앗이로 얻은 이웃들과 함께 마을 청원을 올린다.', '70%', '실리 / 청원', sure(effect(E, '성공', '이웃들이 한목소리로 당신을 거들었습니다. 영주는 마을의 신망이 두터운 일꾼이라며 이름을 기억했습니다.', { prestige: 10, relation: 5 }))),
      choice('sc_peasant_5_c', '장터에서 번 돈으로 장인에게 도제로 들어간다.', '60%', '모험 / 독립', gamble(0.6,
        effect(G, '성공', '대장장이가 도제 자리를 허락했습니다. 흙을 떠나는 첫걸음이었습니다.', { gold: -4, prestige: 4 }),
        effect(G, '실패', '도제값을 치렀지만 장인은 이미 다른 아이를 받아 두고 있었습니다.', { gold: -4, stress: 6 }))),
    ],
  }),
];

// ───────────────────────── 방랑자 (용병, 방랑 검사) ─────────────────────────
const R = '기사단장 로제';

const WANDERER: EngineGameEvent[] = [
  beat({
    id: 'sc_wanderer_1', archetype: 'wanderer', from: 1, to: 2,
    title: '국경 호위 의뢰', tag: '중세 용병의 호위 계약',
    narrative: '남작령 기사단장 로제가 국경을 넘는 상단의 호위를 맡길 무인을 찾고 있습니다. 보수는 후하지 않지만 이름을 알릴 기회이고, 다른 상인은 두 배를 부르며 당신을 데려가려 합니다.',
    speaker: '기사단장 로제', dialogue: '"칼솜씨보다 중요한 건 끝까지 자리를 지키는 것이다. 보수는 그다음 이야기지."',
    choices: [
      choice('sc_wanderer_1_a', '기사단장 로제의 호위 의뢰를 끝까지 수행한다.', '85%', '정석 / 계약 이행', sure(effect(R, '성공', '상단은 무사히 국경을 넘었고 로제가 당신의 이름을 기사단 명부 여백에 적어 두었습니다.', { gold: 5, relation: 8, prestige: 4 }))),
      choice('sc_wanderer_1_b', '두 배를 부르는 상인의 의뢰로 갈아탄다.', '75%', '실리 / 계약 파기', sure(effect(R, '성공', '값을 두 배로 받았지만 로제는 약속을 어긴 용병이라며 고개를 저었습니다.', { gold: 10, relation: -8, prestige: -2 }))),
      choice('sc_wanderer_1_c', '호위 도중 나타난 습격자를 직접 쫓아 전리품을 챙긴다.', '50%', '모험 / 추격', gamble(0.5,
        effect(R, '대성공', '습격자를 잡아 전리품과 현상금을 얻었고 상인들이 당신의 용맹을 입에 올렸습니다.', { gold: 9, prestige: 8, stress: 2 }),
        effect(R, '실패', '매복에 걸려 부상을 입고 짐 일부를 잃었습니다. 로제의 눈초리가 차가워졌습니다.', { gold: -3, prestige: -3, relation: -3, stress: 12 }))),
    ],
  }),
  beat({
    id: 'sc_wanderer_2', archetype: 'wanderer', from: 3, to: 4,
    title: '겨울 숙영의 늑대', tag: '중세 겨울 숙영과 야수 퇴치',
    narrative: '눈 덮인 야영지 주변을 굶주린 늑대들이 맴돕니다. 마을 사람들은 가축을 잃을까 두려워하고, 장터 상인은 늑대 가죽을 후하게 쳐 준다고 합니다.',
    choices: [
      choice('sc_wanderer_2_a', '마을 사람들과 함께 늑대 사냥에 나선다.', '75%', '정석 / 토벌', sure(effect(R, '성공', '사냥이 끝나자 마을 사람들이 술과 빵을 내놓았고 이 소식은 기사단장 귀에도 들어갔습니다.', { gold: 3, prestige: 8, relation: 4, stress: 3 }))),
      choice('sc_wanderer_2_b', '늑대 가죽을 모아 장터에 내다 판다.', '80%', '실리 / 판매', sure(effect(R, '성공', '가죽은 값을 잘 받고 팔렸지만 위험은 혼자 감수해야 했습니다.', { gold: 6, stress: 4 }))),
      choice('sc_wanderer_2_c', '모닥불을 지키며 조용히 겨울을 난다.', '90%', '모험 아님 / 휴식', sure(effect(R, '성공', '몸을 아끼며 겨울을 났습니다. 큰 일은 없었지만 근육은 가벼워졌습니다.', { gold: -1, stress: -4 }))),
    ],
  }),
  beat({
    id: 'sc_wanderer_3', archetype: 'wanderer', from: 5, to: 6,
    title: '마상 시합 소문', tag: '중세 마상 창 시합과 무인의 명성',
    narrative: '인근 성에서 봄 마상 시합이 열린다는 소문이 돌았습니다. 우승자에게는 상금이 걸려 있고, 구경꾼 사이에는 기사단 사람들도 섞여 있다고 합니다.',
    choices: [
      choice('sc_wanderer_3_a', '구경하며 기사단 사람들과 안면을 튼다.', '90%', '정석 / 인맥', sure(effect(R, '성공', '술잔을 나누며 기사들과 안면을 텄고 로제가 당신을 다른 이에게 소개해 주었습니다.', { gold: -1, relation: 6, prestige: 3 }))),
      choice('sc_wanderer_3_b', '시합 뒤편 천막에서 무구 수선 일을 한다.', '85%', '실리 / 부업', sure(effect(R, '성공', '무구를 고쳐 주고 푼돈을 모았습니다. 이름보다는 주머니가 두둑해졌습니다.', { gold: 5, prestige: -1 }))),
      choice('sc_wanderer_3_c', '시합에 직접 도전한다.', '50%', '모험 / 시합', gamble(0.5,
        effect(R, '대성공', '창이 부러지는 소리와 함성 속에서 우승을 거머쥐었습니다. 이름이 순식간에 퍼졌습니다.', { gold: 8, prestige: 18, relation: 4 }),
        effect(R, '실패', '첫 합에 낙마해 흙투성이가 되었습니다. 웃음거리가 되었지만 목숨은 건졌습니다.', { gold: -4, prestige: -4, stress: 8 }))),
    ],
  }),
  beat({
    id: 'sc_wanderer_4', archetype: 'wanderer', from: 7, to: 9,
    title: '로제의 시험', tag: '중세 기사단장의 정찰 임무',
    narrative: '로제가 당신을 불러 국경 너머 도적 소굴을 정찰하라고 합니다. 임무를 해내면 기사단이 당신을 믿고 쓸 것입니다.',
    speaker: '기사단장 로제', dialogue: '"혼자 가도 좋고, 사람을 데려가도 좋다. 다만 돌아와서 본 것을 정확히 말해야 한다."',
    choices: [
      choice('sc_wanderer_4_a', '임무를 혼자 완수하고 본 것을 그대로 보고한다.', '65%', '정석 / 정찰', gamble(0.65,
        effect(R, '대성공', '소굴의 위치와 인원을 정확히 알아 왔고 로제는 당신을 쓸 만한 무인으로 인정했습니다.', { gold: 4, relation: 14, prestige: 8 }),
        effect(R, '실패', '들킬 뻔한 끝에 불완전한 보고만 가져왔습니다. 로제는 아무 말도 하지 않았습니다.', { relation: -4, stress: 8 }))),
      choice('sc_wanderer_4_b', '동료 용병들을 이끌고 함께 정찰한다.', '75%', '실리 / 협력', sure(effect(R, '성공', '동료들과 나눠 맡아 안전하게 돌아왔습니다. 로제는 사람을 부릴 줄 안다며 고개를 끄덕였습니다.', { gold: 2, relation: 10, prestige: 6 }))),
      choice('sc_wanderer_4_c', '보수를 먼저 요구하고 임무를 맡는다.', '70%', '모험 / 흥정', sure(effect(R, '성공', '로제는 못마땅해하면서도 선금을 주었습니다. 믿음은 조금 깎였습니다.', { gold: 6, relation: -4 }))),
    ],
  }),
  beat({
    id: 'sc_wanderer_5', archetype: 'wanderer', from: 10, to: 11,
    title: '대장의 제안', tag: '중세 용병의 종군 서약과 독립',
    narrative: '해가 저물 무렵 로제가 마지막 제안을 합니다. 기사단에 종군하겠다는 서약을 하든지, 자기 이름으로 야영지를 꾸려 독립하든지 정해야 합니다.',
    choices: [
      choice('sc_wanderer_5_a', '기사단 종군을 서약하고 로제의 천거를 청한다.', '75%', '정석 / 종군', sure(effect(R, '성공', '서약을 올리자 로제가 당신의 이름을 남작에게 천거하겠다고 약속했습니다.', { gold: -2, relation: 12, prestige: 6 }))),
      choice('sc_wanderer_5_b', '야영지를 단단한 거점으로 넓힌다.', '70%', '실리 / 거점', sure(effect(R, '성공', '말뚝을 박고 지붕을 얹어 야영지가 작은 거점으로 자랐습니다.', { gold: -12, estate: 1, prestige: 4 }), ), { gold: 12 }),
      choice('sc_wanderer_5_c', '큰 도시로 떠나 새 의뢰를 찾는다.', '50%', '모험 / 이동', gamble(0.5,
        effect(R, '성공', '도시에서 일거리와 소문을 얻었습니다. 로제와는 멀어졌지만 이름이 퍼졌습니다.', { gold: 8, prestige: 8, relation: -4 }),
        effect(R, '실패', '여비만 쓰고 별 소득 없이 돌아왔습니다.', { gold: -4, stress: 6 }))),
    ],
  }),
];

// ───────────────────────── 집단 (용병대장, 장원 관리인) ─────────────────────────
const O = '재무관 오토';

const COMPANY: EngineGameEvent[] = [
  beat({
    id: 'sc_company_1', archetype: 'company', from: 1, to: 2,
    title: '장부 감사', tag: '중세 재무관의 장부 감사',
    narrative: '후원 영주의 재무관 오토가 첫 장부 감사를 나왔습니다. 장부는 대체로 맞지만 군량과 비용 사이에 손질하고 싶은 숫자가 보입니다.',
    speaker: '재무관 오토', dialogue: '"장부는 거짓말을 못 한다네. 사람이 거짓말을 할 뿐이지."',
    choices: [
      choice('sc_company_1_a', '장부를 있는 그대로 보여 주고 부족분을 보고한다.', '85%', '정석 / 정직', sure(effect(O, '성공', '오토는 군말 없이 장부를 덮고 숫자가 정직하다며 조직의 책임자를 달리 보게 되었습니다.', { gold: -1, relation: 8, prestige: 3 }))),
      choice('sc_company_1_b', '지출을 줄여 장부를 흑자로 맞춘다.', '80%', '실리 / 절약', sure(effect(O, '성공', '불필요한 지출을 쳐내자 장부가 깔끔해졌지만 단원들의 불만이 조금 쌓였습니다.', { gold: 3, prestige: -1, stress: 2 }))),
      choice('sc_company_1_c', '장부를 손질해 차액을 챙긴다.', '55%', '모험 / 횡령', gamble(0.55,
        effect(O, '성공', '감사는 무사히 넘어갔고 두둑한 차액이 주머니로 들어왔습니다.', { gold: 14, relation: -2 }),
        effect(O, '치명적 실패', '손질한 흔적이 들통나 벌금을 물고 오토의 신임을 크게 잃었습니다.', { gold: -8, relation: -18, prestige: -8 }))),
    ],
  }),
  beat({
    id: 'sc_company_2', archetype: 'company', from: 3, to: 4,
    title: '겨울 병참난', tag: '중세 겨울 군량과 병참',
    narrative: '눈이 길을 막아 군량 수송이 끊겼습니다. 단원과 장원 사람들이 배를 곯기 시작했고, 상인들은 곡물값을 올려 부르고 있습니다.',
    choices: [
      choice('sc_company_2_a', '비축한 식량을 풀어 모두에게 나눠 먹인다.', '85%', '정석 / 구휼', sure(effect(O, '성공', '곳간이 비었지만 단원들은 굶지 않았고, 오토는 조직을 책임지는 자세에 호의적인 보고를 남겼습니다.', { gold: -6, prestige: 8, relation: 6, stress: -3 }))),
      choice('sc_company_2_b', '남는 식량을 비싼 값에 상인에게 되판다.', '80%', '실리 / 판매', sure(effect(O, '성공', '큰돈이 들어왔지만 굶주린 단원들의 원망이 퍼졌습니다.', { gold: 9, prestige: -6, relation: -4 }))),
      choice('sc_company_2_c', '이웃 영지에서 식량을 징발해 오게 한다.', '60%', '모험 / 징발', gamble(0.6,
        effect(O, '성공', '징발이 먹혀 식량을 채웠습니다. 오토는 과감한 결단이라고 평했습니다.', { gold: 2, relation: 10 }),
        effect(O, '실패', '이웃 영지와 마찰이 생겨 오토가 뒷수습에 나서야 했습니다.', { relation: -8, stress: 8 }))),
    ],
  }),
  beat({
    id: 'sc_company_3', archetype: 'company', from: 5, to: 6,
    title: '경계 분쟁 중재', tag: '중세 영주 간 경계 분쟁',
    narrative: '목초지 경계를 두고 이웃 두 마을이 칼부림 직전입니다. 한쪽은 힘 있는 유지의 마을이고, 다른 쪽은 가난한 마을입니다.',
    choices: [
      choice('sc_company_3_a', '양쪽 말을 다 듣고 공정하게 경계를 정한다.', '70%', '정석 / 중재', sure(effect(O, '성공', '양쪽 모두 불만을 삼키며 판결을 받아들였고 중재 소식이 후원 영주에게 전해졌습니다.', { prestige: 10, relation: 8 }))),
      choice('sc_company_3_b', '힘 있는 유지의 편을 들어 선물을 받는다.', '80%', '실리 / 편들기', sure(effect(O, '성공', '유지가 후한 선물을 보냈고 오토도 그편이 낫다고 거들었지만 평판은 흠이 났습니다.', { gold: 8, relation: 10, prestige: -4 }))),
      choice('sc_company_3_c', '무력을 보여 주어 양쪽을 제압한다.', '55%', '모험 / 무력', gamble(0.55,
        effect(O, '대성공', '무장한 단원들이 길을 막자 양쪽이 물러섰고 분쟁은 단숨에 가라앉았습니다.', { gold: -4, prestige: 12, stress: 4 }),
        effect(O, '실패', '충돌이 번져 부상자가 나왔고 분쟁은 더 커졌습니다.', { gold: -6, prestige: -6, relation: -6, stress: 10 }))),
    ],
  }),
  beat({
    id: 'sc_company_4', archetype: 'company', from: 7, to: 9,
    title: '국경 습격', tag: '중세 국경 영지의 약탈과 방어',
    narrative: '국경 너머 무법자 떼가 수확 마차를 노리고 있다는 급보가 들어왔습니다. 맞서 싸울지, 돈으로 달랠지, 먼저 칠지 정해야 합니다.',
    choices: [
      choice('sc_company_4_a', '병력을 모아 마을 앞에서 방어선을 친다.', '75%', '정석 / 방어', sure(effect(O, '성공', '방어선이 단단하자 무법자들은 포기하고 물러났습니다. 마을 사람들과 오토 모두 안도했습니다.', { gold: -6, prestige: 10, relation: 8 }))),
      choice('sc_company_4_b', '약간의 돈을 주고 돌려보낸다.', '70%', '실리 / 협상', sure(effect(O, '성공', '돈을 받은 무법자들이 물러났지만 소문은 곧 퍼져 약점이 되었습니다.', { gold: -10, prestige: -4, relation: 2 }))),
      choice('sc_company_4_c', '먼저 역습해 소굴을 친다.', '50%', '모험 / 역습', gamble(0.5,
        effect(O, '대성공', '기습이 통해 소굴이 무너졌고 전리품과 이름을 함께 얻었습니다.', { gold: 8, prestige: 14, relation: 4, stress: 3 }),
        effect(O, '실패', '매복에 걸려 단원 몇을 잃었습니다. 오토는 무모했다고 지적했습니다.', { gold: -8, prestige: -6, relation: -6, stress: 14 }))),
    ],
  }),
  beat({
    id: 'sc_company_5', archetype: 'company', from: 10, to: 11,
    title: '영주의 점검 순시', tag: '중세 영주의 영지 점검',
    narrative: '후원 영주가 직접 순시를 오기로 했습니다. 오토가 한 해의 성과를 직접 보고할 기회를 주겠다고 합니다.',
    speaker: '재무관 오토', dialogue: '"가진 것을 다 보여 드려라. 숨긴 것이 나중에 더 큰 짐이 되는 법이다."',
    choices: [
      choice('sc_company_5_a', '한 해의 장부와 성과를 모두 공개해 보고한다.', '80%', '정석 / 보고', sure(effect(O, '성공', '영주는 장부와 성과를 꼼꼼히 살폈고 오토는 조직의 책임자를 천거하겠다고 말했습니다.', { gold: -2, relation: 12, prestige: 6 }))),
      choice('sc_company_5_b', '순시에 맞춰 거점을 단장하고 시설을 넓힌다.', '70%', '실리 / 거점', sure(effect(O, '성공', '새로 지은 시설이 영주 눈에 띄었습니다. 비용은 들었지만 거점이 한 단계 자랐습니다.', { gold: -14, estate: 1, relation: 4 }), ), { gold: 14 }),
      choice('sc_company_5_c', '측근에게 선물을 돌려 환심을 산다.', '60%', '모험 / 뇌물', gamble(0.6,
        effect(O, '성공', '선물이 통해 측근들이 오토에게 좋은 말을 전했습니다.', { gold: -8, relation: 10, prestige: -4 }),
        effect(O, '실패', '선물이 오히려 구설에 올라 오토가 얼굴을 찌푸렸습니다.', { gold: -8, relation: -8, prestige: -6 }))),
    ],
  }),
];

// ───────────────────────── 성직자 (학사, 도제 사제) ─────────────────────────
const A = '수도원장 안셀무스';

const CLERGY: EngineGameEvent[] = [
  beat({
    id: 'sc_clergy_1', archetype: 'clergy', from: 1, to: 2,
    title: '필사실의 규율', tag: '중세 수도원의 필사실과 규율',
    narrative: '필사실의 촛불은 일찍 꺼지고 새벽 기도는 늦게 끝납니다. 수도원장 안셀무스가 규율을 어긴 필사본이 돌고 있다며 모두를 둘러봅니다.',
    speaker: '수도원장 안셀무스', dialogue: '"지식은 기도 없이는 교만이 되고, 기도는 지식 없이는 공허가 되느니라."',
    choices: [
      choice('sc_clergy_1_a', '규칙에 따라 필사를 마치고 저녁 기도에 나선다.', '90%', '정석 / 규율', sure(effect(A, '성공', '정해진 시간 안에 필사를 끝내고 기도에 자리를 지켰습니다. 안셀무스가 눈길로 만족을 표했습니다.', { piety: 8, relation: 8, prestige: 1 }))),
      choice('sc_clergy_1_b', '필사본을 몰래 베껴 장터에 내다 판다.', '70%', '실리 / 부업', sure(effect(A, '성공', '필사본은 값을 잘 받고 팔렸지만 양심의 가책이 조금 남았습니다.', { gold: 6, piety: -6, relation: -6 }))),
      choice('sc_clergy_1_c', '서고 깊숙이 있는 금서를 몰래 읽는다.', '50%', '모험 / 금서', gamble(0.5,
        effect(A, '성공', '낯선 학설을 접하며 시야가 넓어졌습니다. 아무에게도 들키지 않았습니다.', { piety: -4, prestige: 6, stress: -3 }),
        effect(A, '치명적 실패', '금서를 읽다 들켜 안셀무스 앞에서 참회해야 했습니다.', { piety: -8, relation: -10, stress: 10 }))),
    ],
  }),
  beat({
    id: 'sc_clergy_2', archetype: 'clergy', from: 3, to: 4,
    title: '겨울 구휼', tag: '중세 수도원의 구빈과 자선',
    narrative: '혹한에 마을 빈민들이 수도원 문 앞에 줄을 섰습니다. 곳간 사정이 넉넉지는 않지만 이웃의 굶주림을 외면할 수는 없습니다.',
    choices: [
      choice('sc_clergy_2_a', '남는 빵을 모아 빈민에게 나눠 준다.', '90%', '정석 / 자선', sure(effect(A, '성공', '줄 선 이들이 빵을 받고 기도를 올렸습니다. 소문은 안셀무스 귀에도 들어갔습니다.', { gold: -3, piety: 10, prestige: 4, stress: -3, relation: 6 }))),
      choice('sc_clergy_2_b', '교구 곳간 관리를 도와 낭비를 줄인다.', '85%', '실리 / 관리', sure(effect(A, '성공', '곳간 장부를 정리하자 낭비가 줄었고 안셀무스가 서기로서의 재주를 칭찬했습니다.', { gold: 1, relation: 8, piety: 3 }))),
      choice('sc_clergy_2_c', '약초원을 넓히는 일에 일손을 보탠다.', '75%', '모험 아님 / 봉사', sure(effect(A, '성공', '약초원이 넓어져 겨울 병자를 돌볼 길이 열렸습니다.', { gold: -4, piety: 4, prestige: 3 }))),
    ],
  }),
  beat({
    id: 'sc_clergy_3', archetype: 'clergy', from: 5, to: 6,
    title: '부활절 순회 설교', tag: '중세 순회 설교와 이단 논쟁',
    narrative: '부활절을 맞아 교구 순회 설교를 맡을 사람이 필요합니다. 마을마다 이단에 가까운 소문이 돌고 있어 말 한마디가 논쟁이 될 수 있습니다.',
    choices: [
      choice('sc_clergy_3_a', '마을을 돌며 정통 교리에 맞춰 설교한다.', '85%', '정석 / 설교', sure(effect(A, '성공', '쉬운 말로 풀어 준 설교에 농부들이 고개를 끄덕였습니다. 안셀무스에게도 좋은 소식이 닿았습니다.', { piety: 8, prestige: 6, relation: 7 }))),
      choice('sc_clergy_3_b', '주교관 서기에게 글을 대필해 주고 사례를 받는다.', '85%', '실리 / 대필', sure(effect(A, '성공', '대필한 글이 주교관에서 좋은 평을 받았고 푼돈도 생겼습니다.', { gold: 5, relation: 4, prestige: 3 }))),
      choice('sc_clergy_3_c', '이단 논쟁에 직접 나서 논변으로 맞선다.', '45%', '모험 / 논쟁', gamble(0.45,
        effect(A, '대성공', '논변이 먹혀 이단 설교자가 입을 다물었고 당신의 이름이 교구에 퍼졌습니다.', { piety: 8, prestige: 16, relation: 6 }),
        effect(A, '실패', '논쟁에서 밀려 군중 앞에서 망신을 당했습니다.', { piety: -6, prestige: -6, relation: -4, stress: 10 }))),
    ],
  }),
  beat({
    id: 'sc_clergy_4', archetype: 'clergy', from: 7, to: 9,
    title: '역병 의심 환자', tag: '중세 수도원의 병자 돌봄과 격리',
    narrative: '수도원 문 앞에 열병을 앓는 이가 실려 왔습니다. 역병일지도 모른다는 소문에 수사들이 웅성거립니다.',
    choices: [
      choice('sc_clergy_4_a', '환자를 직접 돌보며 밤새 간호한다.', '70%', '정석 / 간호', gamble(0.7,
        effect(A, '대성공', '밤샘 간호 끝에 환자가 열을 내렸고 수도원 사람들이 당신의 헌신을 보았습니다.', { piety: 14, prestige: 8, relation: 8, stress: 4 }),
        effect(A, '실패', '환자는 끝내 숨을 거두었고 당신도 며칠을 앓았습니다. 그래도 헌신은 기억되었습니다.', { piety: 4, gold: -2, relation: 3, stress: 16 }))),
      choice('sc_clergy_4_b', '격리 규칙을 지키며 문 앞에서 기도한다.', '85%', '실리 / 격리', sure(effect(A, '성공', '규율대로 거리를 두고 기도를 올렸습니다. 큰 위험은 피했습니다.', { piety: 6, stress: 3 }))),
      choice('sc_clergy_4_c', '수도원을 떠나 안전한 곳으로 피한다.', '60%', '모험 아님 / 도피', sure(effect(A, '실패', '몸은 안전했지만 동료들은 당신을 겁쟁이로 기억했습니다.', { piety: -10, prestige: -6, relation: -6, stress: -2 }))),
    ],
  }),
  beat({
    id: 'sc_clergy_5', archetype: 'clergy', from: 10, to: 11,
    title: '수도원장의 천거', tag: '중세 수도원장의 성직 서임 천거',
    narrative: '안셀무스가 서임 후보를 올릴 때가 되었다며 조용히 당신을 불렀습니다. 천거를 받으려면 이 해의 행적이 말해 줄 것입니다.',
    speaker: '수도원장 안셀무스', dialogue: '"이름을 올리는 것은 내가 하지만, 이름을 지키는 것은 자네다."',
    choices: [
      choice('sc_clergy_5_a', '서원을 새롭게 하고 천거를 청한다.', '80%', '정석 / 서원', sure(effect(A, '성공', '서원을 올리고 무릎을 꿇자 안셀무스가 당신의 이름을 후보 명부에 올렸습니다.', { piety: 6, relation: 12 }))),
      choice('sc_clergy_5_b', '주교관을 직접 찾아 청원한다.', '55%', '모험 / 청원', gamble(0.55,
        effect(A, '성공', '주교관 사람들이 당신의 행적을 알아보았고 이름이 전해졌습니다.', { prestige: 10, relation: 8 }),
        effect(A, '실패', '순서를 건너뛴 청원이라 안셀무스가 서운해했습니다.', { relation: -5, stress: 6 }))),
      choice('sc_clergy_5_c', '학문에 더 정진하며 때를 기다린다.', '85%', '실리 / 정진', sure(effect(A, '성공', '밤새 책을 읽고 필사를 이어 갔습니다. 서두르지 않는 모습에 안셀무스가 고개를 끄덕였습니다.', { piety: 8, prestige: 3, relation: 4, gold: -2 }))),
    ],
  }),
];

// ───────────────────────── 귀족 (남작) ─────────────────────────
const V = '백작 발루아';

const NOBLE: EngineGameEvent[] = [
  beat({
    id: 'sc_noble_1', archetype: 'noble', from: 1, to: 2,
    title: '가을 조세 징수', tag: '중세 영주의 조세 징수',
    narrative: '추수가 끝나 조세를 걷을 때가 왔습니다. 곳간은 채워야 하지만, 가혹하게 걷으면 민심을 잃고 너그러우면 군비가 모자랍니다.',
    choices: [
      choice('sc_noble_1_a', '관례대로 조세를 걷고 장부를 정리한다.', '90%', '정석 / 관례', sure(effect(V, '성공', '관례대로 걷은 조세로 곳간이 무난히 찼고 백작의 사절에게도 정돈된 영지로 보였습니다.', { gold: 8, relation: 4, prestige: 2 }))),
      choice('sc_noble_1_b', '흉작을 감안해 조세를 감면하고 민심을 얻는다.', '80%', '실리 / 감면', sure(effect(V, '성공', '감면 소식에 영민들이 환호했습니다. 곳간은 덜 찼지만 영지는 평온합니다.', { gold: -4, prestige: 8, stress: -3 }))),
      choice('sc_noble_1_c', '전쟁 대비를 명분으로 추가 징수를 단행한다.', '50%', '모험 / 가혹', gamble(0.5,
        effect(V, '성공', '추가 징수로 곳간이 크게 찼지만 영민들의 눈빛이 싸늘합니다.', { gold: 16, prestige: -8, stress: 4 }),
        effect(V, '치명적 실패', '추가 징수에 반발한 영민들이 소요를 일으켜 진압에 비용이 들었습니다.', { gold: -4, prestige: -10, relation: -4, stress: 10 }))),
    ],
  }),
  beat({
    id: 'sc_noble_2', archetype: 'noble', from: 3, to: 4,
    title: '겨울 궁정 연회', tag: '중세 궁정 연회와 봉신의 도리',
    narrative: '백작이 성탄 연회를 연다는 초대장을 보냈습니다. 참석하려면 선물과 수행단이 필요하고, 빠지면 소원해질 수 있습니다.',
    speaker: '백작 발루아', dialogue: '"올해도 모두 모이는군. 누가 곁을 지키고 누가 떠나는지 보이는 자리지."',
    choices: [
      choice('sc_noble_2_a', '후한 선물을 갖추어 연회에 참석한다.', '90%', '정석 / 참석', sure(effect(V, '성공', '선물과 정중한 인사로 백작의 눈에 들었고 다른 영주들과도 안면을 텄습니다.', { gold: -8, relation: 12, prestige: 6 }))),
      choice('sc_noble_2_b', '연회 대신 기사들과 조촐한 잔치를 연다.', '85%', '실리 / 절약', sure(effect(V, '성공', '비용을 아끼고 기사들의 결속을 다졌지만 백작은 자리를 비운 이유를 따로 묻지 않았습니다.', { gold: -3, prestige: 4, relation: -2 }))),
      choice('sc_noble_2_c', '참석을 거절하고 영지 일에 전념한다.', '70%', '모험 아님 / 거절', sure(effect(V, '실패', '일은 은근히 진척되었지만 백작은 불참을 오래 기억했습니다.', { gold: 3, relation: -8 }))),
    ],
  }),
  beat({
    id: 'sc_noble_3', archetype: 'noble', from: 5, to: 6,
    title: '혼담 타진', tag: '중세 귀족의 혼인 동맹',
    narrative: '인근 영주 가문이 혼담을 타진해 왔습니다. 동맹이 되면 든든하지만 지참금과 의무도 따라옵니다. 백작은 어느 쪽과 손잡든 지켜보고 있습니다.',
    choices: [
      choice('sc_noble_3_a', '정중히 혼담 사절을 보내 동맹의 뜻을 전한다.', '75%', '정석 / 동맹', sure(effect(V, '성공', '사절이 오가며 혼담이 무르익었고 백작도 영지의 결속을 좋게 보았습니다.', { gold: -6, relation: 8, prestige: 8 }))),
      choice('sc_noble_3_b', '지참금이 후한 지방 유력자와 먼저 약조한다.', '75%', '실리 / 지참금', sure(effect(V, '성공', '후한 지참금이 곳간에 들어왔지만 백작은 상의 없이 정한 일에 불편해했습니다.', { gold: 12, relation: -4, prestige: 2 }))),
      choice('sc_noble_3_c', '혼담을 미루고 상급자의 뜻을 먼저 묻는다.', '85%', '모험 아님 / 신중', sure(effect(V, '성공', '백작은 먼저 의견을 구한 신중함을 높이 샀습니다.', { relation: 8, stress: -2 }))),
    ],
  }),
  beat({
    id: 'sc_noble_4', archetype: 'noble', from: 7, to: 9,
    title: '성채 보수와 확장', tag: '중세 성채 보수와 영지 개발',
    narrative: '비바람에 성벽 일부가 무너져 내렸고, 창고도 좁아졌습니다. 이번 기회에 크게 손을 보면 영지가 한 단계 자라겠지만 곳간이 비게 됩니다.',
    choices: [
      choice('sc_noble_4_a', '성벽을 보수하고 성채를 대대적으로 확장한다.', '75%', '정석 / 확장', sure(effect(V, '성공', '석공들이 몇 달에 걸쳐 성벽을 쌓고 창고를 늘렸습니다. 영지의 격이 한 단계 올랐습니다.', { gold: -22, estate: 1, prestige: 6, relation: 4 }), ), { gold: 22 }),
      choice('sc_noble_4_b', '필요한 부분만 최소한으로 보수한다.', '90%', '실리 / 절약', sure(effect(V, '성공', '급한 곳만 막아 비용을 아꼈습니다. 영지 격은 그대로입니다.', { gold: -6 }))),
      choice('sc_noble_4_c', '백작에게 보수 자금을 청원한다.', '50%', '모험 / 청원', gamble(0.5,
        effect(V, '성공', '백작이 자금을 보태 주며 영지를 아낀다고 말했습니다.', { gold: 12, relation: 6 }),
        effect(V, '실패', '백작은 영주의 일은 영주가 해결하라며 청을 물리쳤습니다.', { relation: -6, stress: 6 }))),
    ],
  }),
  beat({
    id: 'sc_noble_5', archetype: 'noble', from: 10, to: 11,
    title: '백작의 영지 점검', tag: '중세 상급 영주의 순시와 평가',
    narrative: '백작이 영지를 직접 점검하러 오겠다고 알려 왔습니다. 한 해의 성과가 곧 신임으로 돌아올지, 의심으로 돌아올지 정해질 날입니다.',
    speaker: '백작 발루아', dialogue: '"성벽이 아니라 사람을 보러 왔네. 자네가 무엇을 지키는지 알고 싶어."',
    choices: [
      choice('sc_noble_5_a', '장부와 병력을 모두 사열하여 성과를 보여 준다.', '80%', '정석 / 사열', sure(effect(V, '성공', '영지는 정돈되어 있었고 백작은 성과에 만족하며 이름을 기억해 두겠다고 했습니다.', { gold: -3, relation: 12, prestige: 6 }))),
      choice('sc_noble_5_b', '화려한 연회로 백작을 맞이한다.', '75%', '실리 / 연회', sure(effect(V, '성공', '연회는 성황이었고 백작도 흡족해했지만 곳간은 크게 비었습니다.', { gold: -10, relation: 8, prestige: 4 }))),
      choice('sc_noble_5_c', '백작의 측근들에게 은밀히 선물을 돌린다.', '55%', '모험 / 선물', gamble(0.55,
        effect(V, '성공', '측근들이 백작에게 좋은 말을 전했습니다.', { gold: -8, relation: 10, prestige: -3 }),
        effect(V, '실패', '선물이 구설에 올라 백작이 미간을 찌푸렸습니다.', { gold: -8, relation: -8, prestige: -5 }))),
    ],
  }),
];

export const ORIGIN_SCENARIO_EVENTS: EngineGameEvent[] = [...PEASANT, ...WANDERER, ...COMPANY, ...CLERGY, ...NOBLE];
