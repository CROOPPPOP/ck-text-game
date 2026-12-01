import { ParsedState } from '../parser';
import { extractNumericValue, parseCKResources, detectPlayerArchetype } from '../ckVisuals';
import { parsePersonalRelation } from '../characterRelations';
import { getEstateLevel } from '../estate';
import { EventChoiceRequirement, EventOptionEffect } from './types';

/**
 * 사건 선택지가 돌려주는 효과(EventOptionEffect)를 게임 상태에 실제로 적용합니다.
 *
 * 입력 상태는 바꾸지 않고 새 상태를 돌려줍니다. 적용하는 항목:
 *  - gold: 재산 (세력 재정, 소지 화폐, 재산 목록에 있는 모든 표기를 같은 값으로 맞춥니다)
 *  - prestige / piety: 위신(명성)과 신앙 점수
 *  - 판정 결과에 따른 스트레스 변화
 *  - relationDelta: 이름이 맞는 인물 관계의 신뢰도와 우정도 (이름이 맞는 인물이 없으면 무시)
 *  - statBonuses: 이미 있는 후천 능력치에 가산
 *  - itemGains, traitsToAdd, traitsToRemove
 * manpower, papalFavor, excommunicationRisk, legitimacy는 아직 상태에 대응하는 필드가 없어 적용하지 않습니다.
 */

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));
const round1 = (value: number) => Math.round(value * 10) / 10;

/** 판정 결과별 스트레스 변화. 성공은 마음을 가볍게 하고 실패는 짓누릅니다. */
export const STRESS_BY_JUDGMENT: Record<string, number> = {
  '대성공': -6,
  '성공': -2,
  '실패': 8,
  '치명적 실패': 16,
};

const FIRST_NUMBER = /-?\d+(?:\.\d+)?/;

function replaceFirstNumber(text: string, value: number): string {
  return text.replace(FIRST_NUMBER, String(value));
}

/** 현재 재산 수치. */
export function readWealth(state: ParsedState): number {
  return extractNumericValue(parseCKResources(state).gold, 0);
}

/** 재산을 `delta`만큼 늘리거나 줄입니다(0 아래로는 내려가지 않음). 있는 표기를 모두 같은 값으로 맞춥니다. */
export function adjustWealth(state: ParsedState, delta: number): ParsedState {
  if (delta === 0) return state;
  const next = round1(Math.max(0, readWealth(state) + delta));
  let wrote = false;

  const faction = state.factionState?.['세력 재정'];
  const factionState = faction !== undefined
    ? { ...state.factionState, '세력 재정': replaceFirstNumber(faction, next) }
    : state.factionState;
  if (faction !== undefined) wrote = true;

  let inventory = state.inventory;
  const money = inventory?.['소지 화폐'];
  if (Array.isArray(money) && money.length > 0) {
    inventory = { ...inventory, '소지 화폐': [replaceFirstNumber(money[0], next), ...money.slice(1)] };
    wrote = true;
  }
  const wealthList = inventory?.wealth;
  if (Array.isArray(wealthList) && wealthList.length > 0) {
    inventory = { ...inventory, wealth: [replaceFirstNumber(wealthList[0], next), ...wealthList.slice(1)] };
    wrote = true;
  }
  if (!wrote) inventory = { ...inventory, '소지 화폐': [`재산 ${next}`] };

  return { ...state, factionState, inventory };
}

const PRESTIGE_KEYS = ['명성', '위신', '교단 발언권', '교단발언권', '발언권'];

function adjustPrestige(state: ParsedState, delta: number): ParsedState {
  if (delta === 0) return state;
  const next = round1(Math.max(0, parseCKResources(state).prestigeScore + delta));
  const stats = state.stats ?? { innate: {}, acquired: {} };
  const key = PRESTIGE_KEYS.find(k => stats.acquired?.[k] !== undefined) ?? '명성';
  const personalInfo = state.personalInfo && { ...state.personalInfo };
  if (personalInfo) {
    for (const k of PRESTIGE_KEYS) if (personalInfo[k] !== undefined) personalInfo[k] = String(next);
  }
  return { ...state, personalInfo, stats: { ...stats, acquired: { ...stats.acquired, [key]: String(next) } } };
}

const PIETY_NAME = /신앙|경건|사기/;

function adjustPiety(state: ParsedState, delta: number): ParsedState {
  if (delta === 0) return state;
  const next = round1(Math.max(0, parseCKResources(state).pietyScore + delta));
  const status = [...(state.playerStatus ?? [])];
  const index = status.findIndex(s => s && PIETY_NAME.test(s.name));
  if (index >= 0) {
    status[index] = { ...status[index], value: `${next}점` };
  } else {
    const archetype = detectPlayerArchetype(state);
    const name = archetype === 'clergy' ? '신앙심' : archetype === 'company' ? '부대 사기' : '경건함';
    status.push({ name, value: `${next}점`, risk: '안정', description: '사건과 결단으로 변동한 수치' });
  }
  return { ...state, playerStatus: status };
}

function adjustStress(state: ParsedState, delta: number): ParsedState {
  if (delta === 0) return state;
  const status = [...(state.playerStatus ?? [])];
  const index = status.findIndex(s => s && /스트레스|정신|압박/.test(s.name));
  const current = index >= 0 ? extractNumericValue(status[index].value, 15) : 15;
  const value = clamp(current + delta, 0, 100);
  const risk = value >= 90 ? '치명' : value >= 65 ? '위험' : value >= 35 ? '중간' : value >= 20 ? '안전' : '최상';
  const entry = { name: '스트레스', value: String(value), risk, description: index >= 0 ? status[index].description : '사건의 결과로 변동한 심리 수치' };
  if (index >= 0) status[index] = entry;
  else status.push(entry);
  return { ...state, playerStatus: status };
}

/** 이름이 맞는 인물 관계의 신뢰도와 우정도를 바꿉니다. 맞는 인물이 없으면 상태를 그대로 돌려줍니다. */
export function adjustRelation(state: ParsedState, name: string, delta: number): ParsedState {
  const personal = state.relationships?.personal;
  if (!personal || delta === 0) return state;
  const archetype = detectPlayerArchetype(state);
  let changed = false;
  const updated = personal.map(raw => {
    if (changed) return raw;
    const parsed = parsePersonalRelation(raw, archetype);
    if (!parsed.name || !(parsed.name.includes(name) || name.includes(parsed.name))) return raw;
    changed = true;
    const trust = clamp(parsed.trust + delta, 0, 100);
    const affection = clamp(parsed.affection + delta, 0, 100);
    return `${parsed.fullName}|신뢰도 [${trust}]|${parsed.affLabel} [${affection}]|${parsed.rawDescStr}`;
  });
  return changed ? { ...state, relationships: { ...state.relationships!, personal: updated } } : state;
}

/** 거점 규모의 숫자(Lv.N)를 바꿉니다. 이름 부분은 그대로 둡니다. */
function adjustEstateLevel(state: ParsedState, delta: number | undefined): ParsedState {
  if (!delta || !state.estate) return state;
  const raw = String(state.estate.level ?? 'Lv.1');
  const current = getEstateLevel(raw);
  const level = Math.max(1, current + delta);
  const text = /\d+/.test(raw) ? raw.replace(/\d+/, String(level)) : `Lv.${level} ${raw}`;
  return { ...state, estate: { ...state.estate, level: text } };
}

function addItems(state: ParsedState, items: string[] | undefined): ParsedState {
  if (!items || items.length === 0) return state;
  const existing = state.inventory?.['소지품'] ?? [];
  const fresh = items.filter(item => !existing.includes(item));
  return fresh.length === 0 ? state : { ...state, inventory: { ...state.inventory, '소지품': [...existing, ...fresh] } };
}

function addStatBonuses(state: ParsedState, bonuses: Record<string, number> | undefined): ParsedState {
  if (!bonuses || !state.stats?.acquired) return state;
  const acquired = { ...state.stats.acquired };
  let changed = false;
  for (const [key, bonus] of Object.entries(bonuses)) {
    if (acquired[key] === undefined) continue;
    acquired[key] = String(extractNumericValue(acquired[key], 0) + bonus);
    changed = true;
  }
  return changed ? { ...state, stats: { ...state.stats, acquired } } : state;
}

function changeTraits(state: ParsedState, add: string[] | undefined, remove: string[] | undefined): ParsedState {
  if ((!add || add.length === 0) && (!remove || remove.length === 0)) return state;
  let traits = [...(state.traits ?? [])];
  if (remove?.length) traits = traits.filter(t => !remove.includes(t.name));
  for (const name of add ?? []) {
    if (traits.some(t => t.name === name)) continue;
    traits.push({ category: '전문특성', name, tier: '확립된 특성', description: '최근의 결단을 통해 획득한 특성', isNew: true });
  }
  return { ...state, traits };
}

/** 선택지의 요구 조건을 채우지 못했다면 그 이유를, 채웠다면 null을 돌려줍니다. */
export function unmetRequirement(state: ParsedState, requirement: EventChoiceRequirement | undefined): string | null {
  if (!requirement) return null;
  const resources = parseCKResources(state);
  if (requirement.gold !== undefined && readWealth(state) < requirement.gold) return `재산 ${requirement.gold} 필요`;
  if (requirement.prestige !== undefined && resources.prestigeScore < requirement.prestige) return `위신 ${requirement.prestige} 필요`;
  if (requirement.piety !== undefined && resources.pietyScore < requirement.piety) return `신앙 ${requirement.piety} 필요`;
  if (requirement.trait && !state.traits?.some(t => t.name.includes(requirement.trait!))) return `특성 '${requirement.trait}' 필요`;
  return null;
}

/** 효과를 상태에 적용합니다. */
export function applyEventEffects(state: ParsedState, effect: EventOptionEffect): ParsedState {
  const changes = effect.resourceChanges ?? {};
  let next = state;
  next = adjustWealth(next, changes.gold ?? 0);
  next = adjustPrestige(next, changes.prestige ?? 0);
  next = adjustPiety(next, changes.piety ?? 0);
  next = adjustStress(next, effect.stressDelta ?? STRESS_BY_JUDGMENT[effect.judgmentResult] ?? 0);
  if (effect.relationDelta) next = adjustRelation(next, effect.relationDelta.name, effect.relationDelta.delta);
  next = addStatBonuses(next, effect.statBonuses);
  next = adjustEstateLevel(next, effect.estateLevelDelta);
  next = addItems(next, effect.itemGains);
  next = changeTraits(next, effect.traitsToAdd, effect.traitsToRemove);
  return next;
}
