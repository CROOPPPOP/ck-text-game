import { composeBattleDispatch, composeDialogueResult, composeLetter, DialogueResult } from '../narrative';

/**
 * 서관(Chronicler) 모듈
 * - 인물 알현 대화, 외교 서한, 전투 상보를 로컬 서사 엔진(src/lib/narrative)으로 생성합니다.
 * - 외부 API를 쓰지 않으며, 같은 입력과 같은 기억 상태에서는 같은 결과를 냅니다.
 */

export interface CharacterDialogueContext {
  playerRuler: string;
  playerTitle: string;
  characterName: string;
  characterRole: string;
  personality?: string;
  opinion?: number;
  playerAction: string;
  dateLocation: string;
  context?: string;
}

export interface DiplomacyLetterContext {
  sender: string;
  senderRealm: string;
  recipient: string;
  recipientRealm: string;
  actionName: string;
  actionDesc: string;
  casusBelli?: string;
  dateLocation: string;
}

export interface BattleDispatchContext {
  provinceName: string;
  terrain: string;
  attackerName: string;
  attackerCommander: string;
  attackerTroops: number | string;
  defenderName: string;
  defenderCommander: string;
  defenderTroops: number | string;
  victorName: string;
  victoryType: string;
  casualties?: string;
}

/** 인물(NPC)과의 대화 / 서신 교환 서사 */
export function requestCharacterDialogue(context: CharacterDialogueContext): DialogueResult {
  return composeDialogueResult(context);
}

/** 공식 외교 서한 및 선전포고문 */
export function requestDiplomaticLetter(context: DiplomacyLetterContext): string {
  return composeLetter(context);
}

/** 전투 상보 및 전황 보고서 */
export function requestBattleDispatch(context: BattleDispatchContext): string {
  return composeBattleDispatch(context);
}
