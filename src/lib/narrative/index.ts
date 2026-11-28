import { compose, ComposeOptions, createMemory, NarrativeMemory } from './engine';
import { battleTags, dialogueTags, letterTags } from './tags';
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

export function composeDialogue(input: DialogueInput, options: ComposeOptions = {}): string {
  return compose(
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
