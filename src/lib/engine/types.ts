import { ParsedState } from '../parser';
import type { PlayerArchetype } from '../ckVisuals';

export type EventCategory = 'church' | 'epidemic' | 'court' | 'realm' | 'intrigue' | 'tournament' | 'historical' | 'scenario';

export interface EventChoiceRequirement {
  stat?: { name: string; minValue: number };
  gold?: number;
  prestige?: number;
  piety?: number;
  trait?: string;
}

export interface EventOptionEffect {
  narrativeOutcome: string;
  judgmentResult: '성공' | '대성공' | '실패' | '치명적 실패';
  positiveFactor?: string;
  negativeFactor?: string;
  resourceChanges?: {
    gold?: number;
    manpower?: number;
    prestige?: number;
    piety?: number;
    papalFavor?: number;
    excommunicationRisk?: number;
    legitimacy?: number;
  };
  traitsToAdd?: string[];
  traitsToRemove?: string[];
  relationDelta?: { name: string; delta: number };
  statBonuses?: Record<string, number>;
  itemGains?: string[];
  /** 거점 규모(Lv.)를 올리거나 내립니다. */
  estateLevelDelta?: number;
  /** 스트레스 변화를 직접 정합니다. 없으면 판정 결과(대성공/성공/실패/치명적 실패)로 정해집니다. */
  stressDelta?: number;
}

export interface EngineEventChoice {
  id: string;
  text: string;
  probability: string;
  groupType: string;
  requirement?: EventChoiceRequirement;
  resolve: (state: ParsedState) => EventOptionEffect;
}

export interface EngineGameEvent {
  id: string;
  category: EventCategory;
  title: string;
  historicalTag: string;
  narrativeTemplate: string;
  dialogueSpeaker?: string;
  dialogueText?: string;
  trigger: (state: ParsedState, turn: number) => boolean;
  /** 이 사건이 일어날 수 있는 출신. 없으면 누구에게나 해당합니다. */
  audience?: PlayerArchetype[];
  weight: number;
  choices: EngineEventChoice[];
}

export interface DLCResourceStatus {
  papalFavor: number;          // -100 ~ 100
  excommunicationRisk: number; // 0 ~ 100
  investitureType: 'free' | 'papal';
  legitimacy: number;          // 0 ~ 100
  legendLevel: number;         // 0 ~ 3
  epidemicSeverity: number;    // 0 ~ 100
  isQuarantined: boolean;
  courtGrandeur: number;       // 0 ~ 100
}
