import { compose, ComposeOptions, createMemory, MEMORY_LIMIT, NarrativeMemory } from './engine';
import { battleTags, dialogueTags, letterTags, opinionBand } from './tags';
import { BATTLE_GRAMMAR } from './content/battle';
import { DIALOGUE_GRAMMAR } from './content/dialogue';
import { LETTER_GRAMMAR } from './content/letter';

export { createMemory } from './engine';
export type { NarrativeMemory } from './engine';

/** 호출 종류별 기본 기억. 호출자가 자신의 기억(세이브에 저장 가능)을 넘기면 그것을 씁니다. */
const defaultMemories: Record<'dialogue' | 'letter' | 'battle', NarrativeMemory> = {
  dialogue: createMemory(),
  letter: createMemory(),
  battle: createMemory(),
};

export interface DialogueInput {
  playerRuler: string;
  playerTitle: string;
  characterName: string;
  characterRole: string;
  personality?: string;
  opinion?: number;
  playerAction: string;
  dateLocation: string;
}

export type DialogueSentiment = 'positive' | 'negative' | 'neutral';

export interface DialogueResult {
  text: string;
  /** NPC가 이번 대화에서 드러낸 태도. 호감도 변동 판정에 씁니다. 문장 속 단어가 아니라 호감도 구간에서 정해집니다. */
  sentiment: DialogueSentiment;
}

const BAND_SENTIMENT: Record<string, DialogueSentiment> = {
  devoted: 'positive',
  warm: 'positive',
  neutral: 'neutral',
  cold: 'negative',
  hostile: 'negative',
};

export function composeDialogueResult(input: DialogueInput, options: ComposeOptions = {}): DialogueResult {
  const text = compose(
    DIALOGUE_GRAMMAR,
    {
      tags: dialogueTags(input),
      vars: {
        name: input.characterName,
        role: input.characterRole,
        ruler: input.playerRuler,
        title: input.playerTitle,
      },
    },
    { memory: defaultMemories.dialogue, ...options }
  ).text;
  return { text, sentiment: BAND_SENTIMENT[opinionBand(input.opinion)] };
}

export function composeDialogue(input: DialogueInput, options: ComposeOptions = {}): string {
  return composeDialogueResult(input, options).text;
}

export interface LetterInput {
  sender: string;
  senderRealm: string;
  recipient: string;
  recipientRealm: string;
  actionName: string;
  actionDesc: string;
  casusBelli?: string;
}

/** 문장 끝 마침표는 템플릿이 붙이므로 입력의 마침표는 떼어 둡니다. */
function trimEnd(text: string | undefined): string {
  return (text ?? '').trim().replace(/[.。]+$/, '');
}

export function composeLetter(input: LetterInput, options: ComposeOptions = {}): string {
  return compose(
    LETTER_GRAMMAR,
    {
      tags: letterTags(input),
      vars: {
        sender: input.sender,
        senderRealm: input.senderRealm,
        recipient: input.recipient,
        recipientRealm: input.recipientRealm,
        actionName: trimEnd(input.actionName),
        actionDesc: trimEnd(input.actionDesc),
        casusBelli: trimEnd(input.casusBelli),
      },
    },
    { memory: defaultMemories.letter, ...options }
  ).text;
}

export interface BattleInput {
  provinceName: string;
  terrain: string;
  attackerName: string;
  attackerCommander?: string;
  attackerTroops: number | string;
  defenderName: string;
  defenderCommander?: string;
  defenderTroops: number | string;
  victorName: string;
  victoryType: string;
  casualties?: string;
}

export function composeBattleDispatch(input: BattleInput, options: ComposeOptions = {}): string {
  return compose(
    BATTLE_GRAMMAR,
    {
      tags: battleTags(input),
      vars: {
        provinceName: input.provinceName,
        terrain: input.terrain,
        attackerName: input.attackerName,
        attackerCommander: input.attackerCommander,
        attackerTroops: input.attackerTroops,
        defenderName: input.defenderName,
        defenderCommander: input.defenderCommander,
        defenderTroops: input.defenderTroops,
        victorName: input.victorName,
        victoryType: input.victoryType,
        casualties: trimEnd(input.casualties),
      },
    },
    { memory: defaultMemories.battle, ...options }
  ).text;
}

// ── 기억의 저장과 복원 (세이브에 함께 넣습니다) ──

export interface NarrativeMemorySnapshot {
  dialogue: NarrativeMemory;
  letter: NarrativeMemory;
  battle: NarrativeMemory;
}

function copyMemory(memory: NarrativeMemory): NarrativeMemory {
  return { recent: [...memory.recent], counter: memory.counter };
}

export function exportNarrativeMemory(): NarrativeMemorySnapshot {
  return {
    dialogue: copyMemory(defaultMemories.dialogue),
    letter: copyMemory(defaultMemories.letter),
    battle: copyMemory(defaultMemories.battle),
  };
}

function isMemory(value: unknown): value is NarrativeMemory {
  if (!value || typeof value !== 'object') return false;
  const { recent, counter } = value as Partial<NarrativeMemory>;
  return Array.isArray(recent)
    && recent.length <= MEMORY_LIMIT
    && recent.every(id => typeof id === 'string' && id.length <= 80)
    && typeof counter === 'number'
    && Number.isInteger(counter)
    && counter >= 0;
}

/** 저장된 기억을 복원합니다. 모양이 올바르지 않으면 아무것도 바꾸지 않고 false를 돌려줍니다. */
export function importNarrativeMemory(saved: unknown): boolean {
  if (!saved || typeof saved !== 'object') return false;
  const { dialogue, letter, battle } = saved as Partial<NarrativeMemorySnapshot>;
  if (!isMemory(dialogue) || !isMemory(letter) || !isMemory(battle)) return false;
  Object.assign(defaultMemories.dialogue, copyMemory(dialogue));
  Object.assign(defaultMemories.letter, copyMemory(letter));
  Object.assign(defaultMemories.battle, copyMemory(battle));
  return true;
}
