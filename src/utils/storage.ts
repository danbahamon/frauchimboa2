import type { UiLang } from '../i18n';
import type { PracticePack } from '../types/practicePack';
import type { CompleteSessionInput, RecordAttemptInput, WortMonElement } from '../types/minigame';
import { EVO_XP_STAGE_2, EVO_XP_STAGE_3, WORTMON_LINES, getCreatureById } from '../wortmon/catalog';

export interface AppSettings {
  studentName: string;
  className: string;
  ttsMuted: boolean;
  sfxMuted: boolean;
  uiLang: UiLang;
}

export interface QuestionAttemptRecord {
  attempts: number;
  correct: number;
  lastResult: boolean;
  lastAnsweredAt: string;
  timeMs: number;
}

export interface SkillMasteryRecord {
  attempts: number;
  correct: number;
}

export interface VocabMasteryRecord {
  seen: number;
  correct: number;
  streak: number;
  box: 1 | 2 | 3 | 4;
}

export interface SessionLogEntry {
  date: string;
  mode: string;
  durationSec: number;
  scorePct: number;
  earnedPoints: number;
  totalPoints: number;
  writingText?: string;
  writingWordCount?: number;
}

export interface WortMonProgress {
  xp: number;
  coins: number;
  comboBest: number;
  eggProgress: Record<WortMonElement, number>;
  unlockedCreatures: string[];
  /** Per-WortMon evolutionary line XP (keyed by lineId, e.g. 'der-a'). */
  lineXp: Record<string, number>;
  activeBuddyId: string | null;
  badges: string[];
}

export interface PackProgressData {
  packId: string;
  questions: Record<string, QuestionAttemptRecord>;
  skills: Record<string, SkillMasteryRecord>;
  vocab: Record<string, VocabMasteryRecord>;
  sessions: SessionLogEntry[];
  wortmon: WortMonProgress;
  totalStudySec: number;
}

const SETTINGS_KEY = 'wortmon_arcade_settings_v1';
const PACK_PROGRESS_PREFIX = 'wortmon_arcade_pack_v1_';

const DEFAULT_SETTINGS: AppSettings = {
  studentName: '',
  className: '',
  ttsMuted: false,
  sfxMuted: false,
  uiLang: 'es',
};

export function createEmptyPackProgress(packId: string): PackProgressData {
  return {
    packId,
    questions: {},
    skills: {},
    vocab: {},
    sessions: [],
    wortmon: {
      xp: 0,
      coins: 0,
      comboBest: 0,
      eggProgress: { der: 0, die: 0, das: 0, gram: 0 },
      unlockedCreatures: [],
      lineXp: {},
      activeBuddyId: null,
      badges: [],
    },
    totalStudySec: 0,
  };
}

export function loadSettings(): AppSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return { ...DEFAULT_SETTINGS };
    return { ...DEFAULT_SETTINGS, ...(JSON.parse(raw) as Partial<AppSettings>) };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

export function saveSettings(settings: AppSettings): void {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // ignore storage quota errors
  }
}

export function loadPackProgress(packId: string): PackProgressData {
  try {
    const raw = localStorage.getItem(`${PACK_PROGRESS_PREFIX}${packId}`);
    if (!raw) return createEmptyPackProgress(packId);
    const parsed = JSON.parse(raw) as Partial<PackProgressData>;
    const empty = createEmptyPackProgress(packId);
    return {
      ...empty,
      ...parsed,
      wortmon: {
        ...empty.wortmon,
        ...(parsed.wortmon ?? {}),
        eggProgress: {
          ...empty.wortmon.eggProgress,
          ...(parsed.wortmon?.eggProgress ?? {}),
        },
        lineXp: {
          ...(parsed.wortmon?.lineXp ?? {}),
        },
      },
    };
  } catch {
    return createEmptyPackProgress(packId);
  }
}

export function savePackProgress(progress: PackProgressData): void {
  try {
    localStorage.setItem(
      `${PACK_PROGRESS_PREFIX}${progress.packId}`,
      JSON.stringify(progress)
    );
  } catch {
    // ignore storage quota errors
  }
}

export function recordAttemptInStorage(
  current: PackProgressData,
  attempt: RecordAttemptInput,
  currentCombo = 0
): PackProgressData {
  const next: PackProgressData = {
    ...current,
    questions: { ...current.questions },
    skills: { ...current.skills },
    vocab: { ...current.vocab },
    wortmon: {
      ...current.wortmon,
      eggProgress: { ...current.wortmon.eggProgress },
      lineXp: { ...(current.wortmon.lineXp ?? {}) },
    },
  };

  const now = new Date().toISOString();

  if (attempt.questionId) {
    const prev = next.questions[attempt.questionId];
    next.questions[attempt.questionId] = {
      attempts: (prev?.attempts ?? 0) + 1,
      correct: (prev?.correct ?? 0) + (attempt.correct ? 1 : 0),
      lastResult: attempt.correct,
      lastAnsweredAt: now,
      timeMs: attempt.timeMs ?? prev?.timeMs ?? 0,
    };
  }

  for (const skillId of attempt.skillIds ?? []) {
    const prev = next.skills[skillId];
    next.skills[skillId] = {
      attempts: (prev?.attempts ?? 0) + 1,
      correct: (prev?.correct ?? 0) + (attempt.correct ? 1 : 0),
    };
  }

  for (const vocabId of attempt.vocabIds ?? []) {
    const prev = next.vocab[vocabId];
    const newStreak = attempt.correct ? (prev?.streak ?? 0) + 1 : 0;
    const prevBox = prev?.box ?? 1;
    const nextBox = attempt.correct
      ? (Math.min(4, prevBox + 1) as 1 | 2 | 3 | 4)
      : (1 as 1 | 2 | 3 | 4);
    next.vocab[vocabId] = {
      seen: (prev?.seen ?? 0) + 1,
      correct: (prev?.correct ?? 0) + (attempt.correct ? 1 : 0),
      streak: newStreak,
      box: nextBox,
    };
  }

  if (attempt.correct) {
    const xpGain = 15 + (attempt.xpBonus ?? 0) + Math.min(currentCombo, 10) * 2;
    const coinGain = 5 + (currentCombo >= 3 ? 3 : 0);
    next.wortmon.xp += xpGain;
    next.wortmon.coins += coinGain;
    next.wortmon.comboBest = Math.max(next.wortmon.comboBest, currentCombo);
    const el: WortMonElement = attempt.element ?? 'gram';
    next.wortmon.eggProgress[el] = (next.wortmon.eggProgress[el] ?? 0) + 1;

    // Distribute 3 Evo XP per correct answer across hatched, non-maxed WortMons:
    // +2 to Active Buddy (if hatched & not Stage 3), +1 to a hatched team-mate
    // (or all 3 to hatched non-maxed WortMons when Buddy is already Stage 3).
    const unlockedSet = new Set(next.wortmon.unlockedCreatures);
    const getEffectiveXp = (lineId: string): number => {
      const stored = next.wortmon.lineXp[lineId] ?? 0;
      if (unlockedSet.has(`${lineId}3`)) return Math.max(stored, EVO_XP_STAGE_3);
      if (unlockedSet.has(`${lineId}2`)) return Math.max(stored, EVO_XP_STAGE_2);
      return stored;
    };

    const hatchedNonMaxed = WORTMON_LINES.filter((line) => {
      if (!unlockedSet.has(line.stages[0].id)) return false;
      return !unlockedSet.has(line.stages[2].id) && getEffectiveXp(line.lineId) < EVO_XP_STAGE_3;
    });

    if (hatchedNonMaxed.length > 0) {
      let remainingEvoXp = 3;
      const buddy = getCreatureById(next.wortmon.activeBuddyId);
      const buddyLineId = buddy?.lineId;

      if (buddyLineId && hatchedNonMaxed.some((l) => l.lineId === buddyLineId)) {
        const cur = getEffectiveXp(buddyLineId);
        const add = Math.min(2, EVO_XP_STAGE_3 - cur);
        if (add > 0) {
          next.wortmon.lineXp[buddyLineId] = cur + add;
          remainingEvoXp -= add;
        }
      }

      if (remainingEvoXp > 0) {
        const pickPartner = () => {
          const candidates = hatchedNonMaxed.filter(
            (l) => getEffectiveXp(l.lineId) < EVO_XP_STAGE_3
          );
          if (candidates.length === 0) return null;
          // Prioritize Stage 1s of matching element -> Stage 2s of matching element -> any Stage 1 -> any Stage 2
          const others = candidates.filter((l) => l.lineId !== buddyLineId);
          const pool = others.length > 0 ? others : candidates;
          const tier = (line: (typeof WORTMON_LINES)[number]) => {
            const isStage1 = !unlockedSet.has(line.stages[1].id);
            const sameEl = line.element === el;
            if (sameEl && isStage1) return 0;
            if (isStage1) return 1;
            if (sameEl) return 2;
            return 3;
          };
          pool.sort((a, b) => {
            const td = tier(a) - tier(b);
            if (td !== 0) return td;
            return getEffectiveXp(a.lineId) - getEffectiveXp(b.lineId);
          });
          return pool[0];
        };

        const target = pickPartner();
        if (target) {
          const cur = getEffectiveXp(target.lineId);
          next.wortmon.lineXp[target.lineId] = Math.min(EVO_XP_STAGE_3, cur + remainingEvoXp);
        }
      }
    }
  } else {
    next.wortmon.xp += 3; // small effort XP
  }

  savePackProgress(next);
  return next;
}

export function recordSessionInStorage(
  current: PackProgressData,
  summary: CompleteSessionInput
): PackProgressData {
  const entry: SessionLogEntry = {
    date: new Date().toISOString(),
    mode: summary.mode,
    durationSec: Math.max(1, Math.round(summary.durationSec)),
    scorePct: Math.round(summary.scorePct),
    earnedPoints: summary.earnedPoints,
    totalPoints: summary.totalPoints,
    writingText: summary.writingText,
    writingWordCount: summary.writingWordCount,
  };

  const badges = [...current.wortmon.badges];
  if (summary.mode === 'exam-simulation' && summary.scorePct >= 80 && !badges.includes('badge-exam')) {
    badges.push('badge-exam');
  }

  const next: PackProgressData = {
    ...current,
    sessions: [entry, ...current.sessions].slice(0, 50),
    totalStudySec: current.totalStudySec + entry.durationSec,
    wortmon: {
      ...current.wortmon,
      xp: current.wortmon.xp + (summary.scorePct >= 80 ? 50 : 20),
      coins: current.wortmon.coins + (summary.scorePct >= 80 ? 25 : 10),
      badges,
    },
  };

  savePackProgress(next);
  return next;
}

export function computeReadinessScore(
  pack: PracticePack,
  progress: PackProgressData
): number {
  // 50% average accuracy across pack.tagIndex.skills
  const skills = pack.tagIndex.skills;
  let skillScore = 0;
  if (skills.length > 0) {
    const sum = skills.reduce((acc, s) => {
      const rec = progress.skills[s.id];
      if (!rec || rec.attempts === 0) return acc;
      return acc + rec.correct / rec.attempts;
    }, 0);
    skillScore = (sum / skills.length) * 100;
  }

  // 30% percentage of inTest vocab words at >= 80% accuracy
  const inTestVocab = pack.vocabulary.filter((v) => v.inTest);
  let vocabScore = 0;
  if (inTestVocab.length > 0) {
    const mastered = inTestVocab.filter((v) => {
      const rec = progress.vocab[v.id];
      return rec && rec.seen > 0 && rec.correct / rec.seen >= 0.8;
    }).length;
    vocabScore = (mastered / inTestVocab.length) * 100;
  } else {
    vocabScore = skillScore;
  }

  // 20% best Exam Simulation score (or question coverage % if none taken yet)
  const examSessions = progress.sessions.filter((s) => s.mode === 'exam-simulation');
  let examScore = 0;
  if (examSessions.length > 0) {
    examScore = Math.max(...examSessions.map((s) => s.scorePct));
  } else if (pack.questionCount > 0) {
    const attemptedCount = Object.keys(progress.questions).length;
    examScore = Math.min(100, (attemptedCount / pack.questionCount) * 100);
  }

  return Math.round(skillScore * 0.5 + vocabScore * 0.3 + examScore * 0.2);
}

export function formatDuration(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${m}:${s.toString().padStart(2, '0')}`;
}

export interface WortMonBackupPayload {
  format: 'wortmon-backup';
  version: 1;
  exportedAt: string;
  settings: AppSettings;
  packs: Record<string, PackProgressData>;
}

export function loadAllPackProgress(): Record<string, PackProgressData> {
  const result: Record<string, PackProgressData> = {};
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (!key || !key.startsWith(PACK_PROGRESS_PREFIX)) continue;
      const packId = key.slice(PACK_PROGRESS_PREFIX.length);
      if (!packId) continue;
      result[packId] = loadPackProgress(packId);
    }
  } catch {
    // ignore storage access errors
  }
  return result;
}

export function exportAllProgress(): WortMonBackupPayload {
  return {
    format: 'wortmon-backup',
    version: 1,
    exportedAt: new Date().toISOString(),
    settings: loadSettings(),
    packs: loadAllPackProgress(),
  };
}

export function importAllProgress(
  rawJson: string
): { ok: true; packCount: number; settings: AppSettings } | { ok: false; error: string } {
  try {
    const parsed = JSON.parse(rawJson.trim()) as Partial<WortMonBackupPayload>;
    if (
      !parsed ||
      typeof parsed !== 'object' ||
      parsed.format !== 'wortmon-backup' ||
      typeof parsed.packs !== 'object' ||
      parsed.packs === null
    ) {
      return { ok: false, error: 'invalid_format' };
    }

    const currentSettings = loadSettings();
    const mergedSettings: AppSettings = {
      ...currentSettings,
      ...(parsed.settings ?? {}),
    };
    saveSettings(mergedSettings);

    let packCount = 0;
    for (const [packId, rawPack] of Object.entries(parsed.packs)) {
      if (!packId || !rawPack || typeof rawPack !== 'object') continue;
      const empty = createEmptyPackProgress(packId);
      const normalized: PackProgressData = {
        ...empty,
        ...rawPack,
        packId,
        wortmon: {
          ...empty.wortmon,
          ...(rawPack.wortmon ?? {}),
          eggProgress: {
            ...empty.wortmon.eggProgress,
            ...(rawPack.wortmon?.eggProgress ?? {}),
          },
          lineXp: {
            ...(rawPack.wortmon?.lineXp ?? {}),
          },
        },
      };
      savePackProgress(normalized);
      packCount += 1;
    }

    return { ok: true, packCount, settings: mergedSettings };
  } catch {
    return { ok: false, error: 'parse_error' };
  }
}
