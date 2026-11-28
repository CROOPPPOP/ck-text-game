import { getGeminiApiKey } from '../apiKeyStorage';
import { composeBattleDispatch, composeDialogue, composeLetter } from '../narrative';

/**
 * AI 역사·인물 서관(Grand Chronicler) 모듈
 * - 사용자의 Gemini API Key를 통해 역사적 사건, 전투 상보, 외교 서한, 인물 알현 대화를 고풍스러운 중세 서사로 생성합니다.
 * - API Key가 없거나 통신 실패 시 조각 조합형 로컬 서사 엔진(src/lib/narrative)으로 무중단 자동 폴백(Fallback)합니다.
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

/**
 * 인물(NPC)과의 대화 / 서신 교환 서사 요청
 */
export async function requestCharacterDialogue(
  context: CharacterDialogueContext,
  apiKey?: string
): Promise<string> {
  const finalKey = apiKey || getGeminiApiKey();
  
  if (finalKey) {
    try {
      const res = await fetch('/api/chronicler', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          type: 'character_dialogue',
          context,
          apiKey: finalKey
        })
      });
      const data = await res.json();
      if (data?.text) {
        return data.text;
      }
    } catch (e) {
      console.warn("AI Chronicler API unavailable, falling back to local template:", e);
    }
  }

  // 로컬 조각 조합 서사 엔진 (Zero latency, No Hallucination)
  return composeDialogue(context);
}

/**
 * 공식 외교 서한 및 선전포고문 요청
 */
export async function requestDiplomaticLetter(
  context: DiplomacyLetterContext,
  apiKey?: string
): Promise<string> {
  const finalKey = apiKey || getGeminiApiKey();

  if (finalKey) {
    try {
      const res = await fetch('/api/chronicler', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          type: 'diplomacy_letter',
          context,
          apiKey: finalKey
        })
      });
      const data = await res.json();
      if (data?.text) {
        return data.text;
      }
    } catch (e) {
      console.warn("AI Chronicler API unavailable, falling back to local template:", e);
    }
  }

  // 로컬 조각 조합 서사 엔진
  return composeLetter(context);
}

/**
 * 실시간 전투 상보 및 전황 보고서 요청
 */
export async function requestBattleDispatch(
  context: BattleDispatchContext,
  apiKey?: string
): Promise<string> {
  const finalKey = apiKey || getGeminiApiKey();

  if (finalKey) {
    try {
      const res = await fetch('/api/chronicler', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          type: 'battle_dispatch',
          context,
          apiKey: finalKey
        })
      });
      const data = await res.json();
      if (data?.text) {
        return data.text;
      }
    } catch (e) {
      console.warn("AI Chronicler API unavailable, falling back to local template:", e);
    }
  }

  // 로컬 조각 조합 서사 엔진
  return composeBattleDispatch(context);
}
