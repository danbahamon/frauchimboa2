import type { PracticeModeId, PracticePack } from './practicePack';

export type WortMonElement = 'der' | 'die' | 'das' | 'gram';

export interface ActiveBuddyInfo {
  id: string;
  name: string;
  element: WortMonElement;
  stage: 1 | 2 | 3;
  imagePath: string;
}

export interface RecordAttemptInput {
  questionId?: string;
  vocabIds?: string[];
  skillIds?: string[];
  correct: boolean;
  pointsEarned?: number;
  pointsPossible?: number;
  timeMs?: number;
  element?: WortMonElement;
  xpBonus?: number;
}

export interface CompleteSessionInput {
  mode: PracticeModeId | 'training-runner' | 'smart-drill' | 'zuendschnur';
  durationSec: number;
  scorePct: number;
  earnedPoints: number;
  totalPoints: number;
  writingText?: string;
  writingWordCount?: number;
}

export interface MinigameProps {
  pack: PracticePack;
  activeBuddy: ActiveBuddyInfo | null;
  onRecordAttempt: (attempt: RecordAttemptInput) => void;
  onCompleteSession: (summary: CompleteSessionInput) => void;
  onBack: () => void;
}
