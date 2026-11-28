import { Tags } from './engine';

/** 호감도(0~100)를 구간으로 나눕니다. */
export type OpinionBand = 'hostile' | 'cold' | 'neutral' | 'warm' | 'devoted';

export function opinionBand(opinion: number | undefined): OpinionBand {
  const value = opinion ?? 50;
  if (value < 20) return 'hostile';
  if (value < 40) return 'cold';
  if (value < 60) return 'neutral';
  if (value < 80) return 'warm';
  return 'devoted';
}

export function seasonOf(dateLocation: string | undefined): string | undefined {
  const match = dateLocation?.match(/봄|여름|가을|겨울/);
  if (!match) return undefined;
  return { 봄: 'spring', 여름: 'summer', 가을: 'autumn', 겨울: 'winter' }[match[0]];
}

const TRAIT_KEYWORDS: Array<[string, RegExp]> = [
  ['ambitious', /야심|야망/],
  ['craven', /겁|소심|비겁|나약/],
  ['pious', /독실|경건|신앙|신심/],
  ['brave', /용맹|용감|대담|담대/],
  ['greedy', /탐욕|욕심|인색|탐심/],
  ['honest', /정직|공정|청렴|강직/],
  ['cunning', /교활|음모|책략|간사|영리/],
  ['cruel', /잔혹|냉혹|잔인|가혹/],
  ['kind', /자비|온화|인자|너그/],
  ['proud', /오만|자존심|자부|거만|교만/],
];

/** 특성 문자열("야심가, 신중하고 자존심 강함")에서 특성 태그를 뽑습니다. */
export function traitTags(traits: string | string[] | undefined): string[] {
  const text = Array.isArray(traits) ? traits.join(' ') : traits ?? '';
  return TRAIT_KEYWORDS.filter(([, pattern]) => pattern.test(text)).map(([tag]) => tag);
}

/** 인물의 역할에서 말투 계열을 정합니다. */
export function registerOf(role: string | undefined): string {
  const text = role ?? '';
  if (/성직|사제|주교|수도|신부|대주교|교황|사원/.test(text)) return 'cleric';
  if (/상인|행수|상단|길드|무역|거상/.test(text)) return 'merchant';
  if (/기사|장군|지휘|무관|원수|사령|병사|용병|코네타블|마르샬크/.test(text)) return 'martial';
  if (/학자|서기|현자|사서|의사|연금|천문/.test(text)) return 'scholar';
  return 'courtier';
}

/** 플레이어가 입력한 행동 문장에서 의도를 추정합니다. 앞쪽 규칙이 우선합니다. */
export function intentOf(action: string | undefined): string {
  const text = action ?? '';
  if (/협박|위협|겁박|처형|목을|벌하|응징|투옥|가두/.test(text)) return 'threat';
  if (/청혼|혼인|결혼|약혼|혼약/.test(text)) return 'proposal';
  if (/선물|하사|포상|보상|금화|하사품|뇌물|헌금|선사/.test(text)) return 'gift';
  if (/칭찬|치하|격려|공을|감사|고맙|훌륭/.test(text)) return 'praise';
  if (/비밀|은밀|속내|털어놓|몰래|귀띔/.test(text)) return 'secret';
  if (/조언|의견|자문|어떻게 생각|어찌 생각|방도|계책/.test(text)) return 'advice';
  if (/안녕|문안|인사|잘 지냈|반갑|평안/.test(text)) return 'greeting';
  if (/\?|？|묻|질문|알려|어떻|무엇|왜|소문|정보|상황/.test(text)) return 'inquiry';
  if (/부탁|요청|청하|도와|맡기|명하|명령|파견|임명|지원|보내|해 주|해주/.test(text)) return 'request';
  return 'general';
}

export interface DialogueTagInput {
  personality?: string;
  opinion?: number;
  characterRole?: string;
  playerAction?: string;
  dateLocation?: string;
}

export function dialogueTags(input: DialogueTagInput): Tags {
  const tags: Tags = {
    trait: traitTags(input.personality),
    opinion: [opinionBand(input.opinion)],
    register: [registerOf(input.characterRole)],
    intent: [intentOf(input.playerAction)],
  };
  const season = seasonOf(input.dateLocation);
  if (season) tags.season = [season];
  return tags;
}

export interface LetterTagInput {
  actionName: string;
  actionDesc?: string;
  casusBelli?: string;
}

export function letterTags(input: LetterTagInput): Tags {
  const text = `${input.actionName} ${input.actionDesc ?? ''}`;
  let tone = 'neutral';
  if (/선전포고|전쟁|침공|진군|영지 반환|최후통첩/.test(text)) tone = 'war';
  else if (/동맹|혼인|청혼|우호|친선|불가침/.test(text)) tone = 'amity';
  else if (/평화|휴전|강화|항복|화친/.test(text)) tone = 'peace';
  return { tone: [tone], casus: [input.casusBelli ? 'yes' : 'no'] };
}

export interface BattleTagInput {
  terrain: string;
  victoryType: string;
  casualties?: string;
  attackerCommander?: string;
  defenderCommander?: string;
}

export function battleTags(input: BattleTagInput): Tags {
  const outcome =
    /압도|대승/.test(input.victoryType) ? 'decisive'
    : /처참|대패|궤멸/.test(input.victoryType) ? 'rout'
    : /후퇴/.test(input.victoryType) ? 'retreat'
    : 'narrow';
  return {
    outcome: [outcome],
    terrain: [input.terrain],
    casualties: [input.casualties ? 'yes' : 'no'],
    commanders: [input.attackerCommander && input.defenderCommander ? 'yes' : 'no'],
  };
}
