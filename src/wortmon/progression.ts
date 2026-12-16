import type { PracticePack } from '../types/practicePack';
import type { ActiveBuddyInfo, WortMonElement } from '../types/minigame';
import type { PackProgressData } from '../utils/storage';
import { savePackProgress } from '../utils/storage';
import {
  WORTMON_BADGES,
  WORTMON_CREATURES,
  getCreatureById,
  getEggByElement,
  toActiveBuddyInfo,
  type WortMonBadge,
  type WortMonCreature,
  type WortMonEgg,
} from './catalog';

export interface EvolutionEvent {
  from: WortMonCreature;
  to: WortMonCreature;
}

export interface ProgressionEvaluationResult {
  updatedProgress: PackProgressData;
  changed: boolean;
  newlyHatched: WortMonCreature[];
  newlyEvolved: EvolutionEvent[];
  newlyUnlockedBadges: WortMonBadge[];
}

export interface EggStatus {
  egg: WortMonEgg;
  currentCount: number;
  hatchedCount: number;
  nextThreshold: number | null;
  nextCreature: WortMonCreature | null;
  progressPct: number;
  allHatched: boolean;
}

export interface CreatureRuleProgress {
  unlocked: boolean;
  prerequisiteMet: boolean;
  currentPct: number;
  progressText: string;
}

export interface TrainerLevelInfo {
  level: number;
  currentXp: number;
  xpIntoLevel: number;
  xpForNextLevel: number;
  progressPct: number;
  titleDe: string;
}

const VOCAB_MINIGAME_MODES = new Set([
  'flashcards',
  'article-swipe',
  'matching-board',
  'cloze-builder',
  'odd-one-out',
]);

const DISTINCT_GAME_MODES = new Set([
  'flashcards',
  'article-swipe',
  'matching-board',
  'cloze-builder',
  'odd-one-out',
  'fill-blank-sprint',
  'sentence-builder',
  'tap-capitalize',
  'reading-lab',
  'writing-studio',
  'oral-studio',
  'math-drill',
  'smart-drill',
]);

function getSkillAccuracyPct(
  progress: PackProgressData,
  skillId: string,
  minAttempts = 1
): { pct: number; attempts: number } {
  // Match exact skillId or suffix after ':' / '.' so both 'vocab:article' and 'de.vocab.article' work
  const normalizedTarget = skillId.toLowerCase();
  let attempts = 0;
  let correct = 0;

  for (const [id, rec] of Object.entries(progress.skills)) {
    const norm = id.toLowerCase();
    if (
      norm === normalizedTarget ||
      norm.endsWith(normalizedTarget) ||
      normalizedTarget.endsWith(norm)
    ) {
      attempts += rec.attempts;
      correct += rec.correct;
    }
  }

  if (attempts === 0) return { pct: 0, attempts: 0 };
  const rawPct = Math.round((correct / attempts) * 100);
  return { pct: attempts >= minAttempts ? rawPct : Math.min(rawPct, 99), attempts };
}

function getOverallVocabMasteryPct(pack: PracticePack, progress: PackProgressData): number {
  const words = pack.vocabulary.length > 0 ? pack.vocabulary : [];
  if (words.length === 0) {
    const recs = Object.values(progress.vocab);
    if (recs.length === 0) return 0;
    const sum = recs.reduce((acc, r) => acc + (r.seen > 0 ? r.correct / r.seen : 0), 0);
    return Math.round((sum / recs.length) * 100);
  }

  const sum = words.reduce((acc, item) => {
    const rec = progress.vocab[item.id];
    if (!rec || rec.seen === 0) return acc;
    return acc + rec.correct / rec.seen;
  }, 0);
  return Math.round((sum / words.length) * 100);
}

function getInTestVocabMasteryPct(pack: PracticePack, progress: PackProgressData): number {
  const inTest = pack.vocabulary.filter((v) => v.inTest);
  if (inTest.length === 0) return getOverallVocabMasteryPct(pack, progress);

  const sum = inTest.reduce((acc, item) => {
    const rec = progress.vocab[item.id];
    if (!rec || rec.seen === 0) return acc;
    return acc + rec.correct / rec.seen;
  }, 0);
  return Math.round((sum / inTest.length) * 100);
}

function getGrammarAveragePct(pack: PracticePack, progress: PackProgressData): { pct: number; attemptedSkills: number } {
  const packGrammarSkills = pack.tagIndex.skills
    .map((s) => s.id)
    .filter((id) => id.toLowerCase().includes('grammar'));

  const skillIds =
    packGrammarSkills.length > 0
      ? packGrammarSkills
      : Object.keys(progress.skills).filter((id) => id.toLowerCase().includes('grammar'));

  if (skillIds.length === 0) return { pct: 0, attemptedSkills: 0 };

  let totalPct = 0;
  let attemptedSkills = 0;
  for (const id of skillIds) {
    const rec = progress.skills[id];
    if (rec && rec.attempts > 0) {
      attemptedSkills += 1;
      totalPct += (rec.correct / rec.attempts) * 100;
    }
  }

  return {
    pct: Math.round(totalPct / skillIds.length),
    attemptedSkills,
  };
}

function getBestExamScorePct(progress: PackProgressData): number {
  const examSessions = progress.sessions.filter((s) => s.mode === 'exam-simulation');
  if (examSessions.length === 0) return 0;
  return Math.max(...examSessions.map((s) => s.scorePct));
}

function getUniqueWordsSeenCount(progress: PackProgressData): number {
  let count = 0;
  for (const rec of Object.values(progress.vocab)) {
    if (rec.seen > 0) count += 1;
  }
  return count;
}

function getRequiredUniqueWords(
  creature: WortMonCreature,
  pack: PracticePack
): number {
  if (creature.stage === 1 || creature.element === 'gram') return 0;
  const packWordCount = Math.max(pack.vocabulary.length, 10);
  if (creature.stage === 2) {
    return Math.min(20, Math.max(8, Math.floor(packWordCount * 0.55)));
  }
  return Math.min(45, Math.max(12, Math.floor(packWordCount * 0.75)));
}

function getTotalGrammarAttempts(progress: PackProgressData): number {
  let attempts = 0;
  for (const [id, rec] of Object.entries(progress.skills)) {
    if (id.toLowerCase().includes('grammar')) {
      attempts += rec.attempts;
    }
  }
  return attempts;
}

export function getCreatureProgress(
  creature: WortMonCreature,
  pack: PracticePack,
  progress: PackProgressData
): CreatureRuleProgress {
  const unlockedSet = new Set(progress.wortmon.unlockedCreatures);
  const unlocked = unlockedSet.has(creature.id);
  const prerequisiteMet = !creature.evolvesFromId || unlockedSet.has(creature.evolvesFromId);

  const rule = creature.rule;
  switch (rule.kind) {
    case 'egg': {
      const count = progress.wortmon.eggProgress[rule.element] ?? 0;
      const currentPct = Math.min(100, Math.round((count / rule.threshold) * 100));
      return {
        unlocked,
        prerequisiteMet,
        currentPct: unlocked ? 100 : currentPct,
        progressText: `${Math.min(count, rule.threshold)} / ${rule.threshold} Antworten`,
      };
    }

    case 'skill_mastery': {
      const minAttempts = rule.minAttempts ?? 3;
      const { pct, attempts } = getSkillAccuracyPct(progress, rule.skillId, minAttempts);
      const met = attempts >= minAttempts && pct >= rule.minPct;
      const currentPct = unlocked || met ? 100 : Math.min(99, Math.round((pct / rule.minPct) * 100));
      return {
        unlocked,
        prerequisiteMet,
        currentPct,
        progressText:
          attempts < minAttempts
            ? `${attempts} / ${minAttempts} Aufgaben geübt (${pct} %)`
            : `${pct} % / ${rule.minPct} % Beherrschung`,
      };
    }

    case 'skill_any_mastery': {
      const minAttempts = rule.minAttempts ?? 3;
      let bestPct = 0;
      let bestAttempts = 0;
      let met = false;
      for (const sid of rule.skillIds) {
        const res = getSkillAccuracyPct(progress, sid, minAttempts);
        if (res.attempts >= minAttempts && res.pct >= rule.minPct) {
          met = true;
        }
        if (res.pct > bestPct || (res.pct === bestPct && res.attempts > bestAttempts)) {
          bestPct = res.pct;
          bestAttempts = res.attempts;
        }
      }
      const currentPct = unlocked || met ? 100 : Math.min(99, Math.round((bestPct / rule.minPct) * 100));
      return {
        unlocked,
        prerequisiteMet,
        currentPct,
        progressText:
          bestAttempts < minAttempts
            ? `${bestAttempts} / ${minAttempts} Aufgaben geübt (${bestPct} %)`
            : `${bestPct} % / ${rule.minPct} % Beherrschung`,
      };
    }

    case 'overall_vocab_mastery': {
      const pct = getOverallVocabMasteryPct(pack, progress);
      const currentPct = unlocked ? 100 : Math.min(100, Math.round((pct / rule.minPct) * 100));
      return {
        unlocked,
        prerequisiteMet,
        currentPct,
        progressText: `${pct} % / ${rule.minPct} % Wortschatz`,
      };
    }

    case 'grammar_avg_mastery': {
      const { pct, attemptedSkills } = getGrammarAveragePct(pack, progress);
      const met = attemptedSkills > 0 && pct >= rule.minPct;
      const currentPct = unlocked || met ? 100 : Math.min(99, Math.round((pct / rule.minPct) * 100));
      return {
        unlocked,
        prerequisiteMet,
        currentPct,
        progressText: `${pct} % / ${rule.minPct} % Grammatik-Ø`,
      };
    }

    case 'vocab_minigames_count': {
      const qualifying = progress.sessions.filter(
        (s) => VOCAB_MINIGAME_MODES.has(s.mode) && s.scorePct >= rule.minScorePct
      ).length;
      const currentPct = unlocked
        ? 100
        : Math.min(100, Math.round((qualifying / rule.minCount) * 100));
      return {
        unlocked,
        prerequisiteMet,
        currentPct,
        progressText: `${Math.min(qualifying, rule.minCount)} / ${rule.minCount} Spiele (≥ ${rule.minScorePct} %)`,
      };
    }

    case 'combo_streak': {
      const best = progress.wortmon.comboBest ?? 0;
      const currentPct = unlocked
        ? 100
        : Math.min(100, Math.round((best / rule.minCombo) * 100));
      return {
        unlocked,
        prerequisiteMet,
        currentPct,
        progressText: `Beste Combo: ${Math.min(best, rule.minCombo)} / ${rule.minCombo}`,
      };
    }

    case 'studio_complete': {
      const done = progress.sessions.some((s) => rule.modes.includes(s.mode));
      return {
        unlocked,
        prerequisiteMet,
        currentPct: unlocked || done ? 100 : 0,
        progressText: done ? 'Abgeschlossen!' : '0 / 1 Studio-Übung abgeschlossen',
      };
    }

    case 'exam_score': {
      const best = getBestExamScorePct(progress);
      const currentPct = unlocked
        ? 100
        : Math.min(100, Math.round((best / rule.minScorePct) * 100));
      return {
        unlocked,
        prerequisiteMet,
        currentPct,
        progressText: `Beste Prüfung: ${best} % / ${rule.minScorePct} %`,
      };
    }
  }
}

function isRuleSatisfied(
  creature: WortMonCreature,
  pack: PracticePack,
  progress: PackProgressData
): boolean {
  // Require real breadth of vocabulary practiced before Stage 2 / Stage 3 vocab evolutions
  const requiredWords = getRequiredUniqueWords(creature, pack);
  if (requiredWords > 0 && getUniqueWordsSeenCount(progress) < requiredWords) {
    return false;
  }

  const rule = creature.rule;
  switch (rule.kind) {
    case 'egg':
      return (progress.wortmon.eggProgress[rule.element] ?? 0) >= rule.threshold;
    case 'skill_mastery': {
      const minAttempts = rule.minAttempts ?? 18;
      const { pct, attempts } = getSkillAccuracyPct(progress, rule.skillId, minAttempts);
      return attempts >= minAttempts && pct >= rule.minPct;
    }
    case 'skill_any_mastery': {
      const minAttempts = rule.minAttempts ?? 18;
      return rule.skillIds.some((sid) => {
        const { pct, attempts } = getSkillAccuracyPct(progress, sid, minAttempts);
        return attempts >= minAttempts && pct >= rule.minPct;
      });
    }
    case 'overall_vocab_mastery':
      return getOverallVocabMasteryPct(pack, progress) >= rule.minPct;
    case 'grammar_avg_mastery': {
      const minGrammarAttempts = creature.stage === 2 ? 15 : 35;
      if (getTotalGrammarAttempts(progress) < minGrammarAttempts) return false;
      const { pct, attemptedSkills } = getGrammarAveragePct(pack, progress);
      return attemptedSkills > 0 && pct >= rule.minPct;
    }
    case 'vocab_minigames_count': {
      const count = progress.sessions.filter(
        (s) => VOCAB_MINIGAME_MODES.has(s.mode) && s.scorePct >= rule.minScorePct
      ).length;
      return count >= rule.minCount;
    }
    case 'combo_streak':
      return (progress.wortmon.comboBest ?? 0) >= rule.minCombo;
    case 'studio_complete':
      return progress.sessions.some((s) => rule.modes.includes(s.mode));
    case 'exam_score':
      return getBestExamScorePct(progress) >= rule.minScorePct;
  }
}

function evaluateBadges(
  pack: PracticePack,
  progress: PackProgressData
): WortMonBadge[] {
  const current = new Set(progress.wortmon.badges);
  const newlyUnlocked: WortMonBadge[] = [];

  for (const badge of WORTMON_BADGES) {
    if (current.has(badge.id)) continue;

    let earned = false;
    if (badge.id === 'badge-exam') {
      earned = getBestExamScorePct(progress) >= 80;
    } else if (badge.id === 'badge-vocab') {
      earned = pack.vocabulary.length > 0 && getInTestVocabMasteryPct(pack, progress) >= 85;
    } else if (badge.id === 'badge-grammar') {
      const { pct, attemptedSkills } = getGrammarAveragePct(pack, progress);
      earned = attemptedSkills > 0 && pct >= 85;
    } else if (badge.id === 'badge-streak') {
      const distinctModes = new Set(
        progress.sessions.map((s) => s.mode).filter((m) => DISTINCT_GAME_MODES.has(m))
      );
      earned = distinctModes.size >= 4;
    }

    if (earned) {
      newlyUnlocked.push(badge);
    }
  }

  return newlyUnlocked;
}

export function formatUnlockRule(
  creature: WortMonCreature,
  lang: 'de' | 'es'
): string {
  if (lang === 'de') return creature.unlockRuleText;
  const rule = creature.rule;
  switch (rule.kind) {
    case 'egg': {
      const eggName =
        rule.element === 'der'
          ? 'huevo azul (der)'
          : rule.element === 'die'
            ? 'huevo rojo (die)'
            : rule.element === 'das'
              ? 'huevo verde (das)'
              : 'huevo dorado (gramática)';
      return `Incubar ${eggName} (${rule.threshold} aciertos)`;
    }
    case 'skill_mastery':
      return `${rule.minPct}% de acierto en ${rule.minAttempts ?? 18}+ ejercicios`;
    case 'skill_any_mastery':
      return `${rule.minPct}% de acierto en ${rule.minAttempts ?? 18}+ ejercicios de gramática`;
    case 'overall_vocab_mastery':
      return `${rule.minPct}% de dominio del vocabulario`;
    case 'grammar_avg_mastery':
      return `${rule.minPct}% de promedio en gramática`;
    case 'vocab_minigames_count':
      return `${rule.minCount} minijuegos con ≥ ${rule.minScorePct}%`;
    case 'combo_streak':
      return `Racha de ${rule.minCombo} aciertos seguidos`;
    case 'studio_complete':
      return 'Completar 1 práctica de escritura u oral';
    case 'exam_score':
      return `Conseguir ≥ ${rule.minScorePct}% en el modo examen`;
  }
}

export function evaluateWortMonProgression(
  pack: PracticePack,
  progress: PackProgressData
): ProgressionEvaluationResult {
  const unlockedSet = new Set(progress.wortmon.unlockedCreatures);
  const newlyHatched: WortMonCreature[] = [];
  const newlyEvolved: EvolutionEvent[] = [];
  // Cap each creature line to at most 1 stage jump per evaluation so a newly
  // hatched Stage 1 WortMon never skips straight to Stage 2 & 3 on the first game.
  const advancedLineIds = new Set<string>();

  // Iterate by stage (1 -> 2 -> 3) so sequential evolutions unlock cleanly
  for (const stage of [1, 2, 3] as const) {
    const candidates = WORTMON_CREATURES.filter((c) => c.stage === stage);
    for (const creature of candidates) {
      if (unlockedSet.has(creature.id)) continue;
      if (advancedLineIds.has(creature.lineId)) continue;
      if (creature.evolvesFromId && !unlockedSet.has(creature.evolvesFromId)) continue;

      if (isRuleSatisfied(creature, pack, progress)) {
        unlockedSet.add(creature.id);
        advancedLineIds.add(creature.lineId);
        if (stage === 1) {
          newlyHatched.push(creature);
        } else {
          const prev = getCreatureById(creature.evolvesFromId);
          if (prev) {
            newlyEvolved.push({ from: prev, to: creature });
          } else {
            newlyHatched.push(creature);
          }
        }
      }
    }
  }

  const newlyUnlockedBadges = evaluateBadges(pack, progress);

  let activeBuddyId = progress.wortmon.activeBuddyId;
  // Auto-select first hatched creature as buddy if none chosen yet
  if (!activeBuddyId && newlyHatched.length > 0) {
    activeBuddyId = newlyHatched[0].id;
  }
  // If active buddy just evolved, upgrade activeBuddyId to the evolved form automatically!
  if (activeBuddyId) {
    for (const evo of newlyEvolved) {
      if (evo.from.id === activeBuddyId) {
        activeBuddyId = evo.to.id;
      }
    }
  }

  const changed =
    newlyHatched.length > 0 ||
    newlyEvolved.length > 0 ||
    newlyUnlockedBadges.length > 0 ||
    activeBuddyId !== progress.wortmon.activeBuddyId;

  if (!changed) {
    return {
      updatedProgress: progress,
      changed: false,
      newlyHatched: [],
      newlyEvolved: [],
      newlyUnlockedBadges: [],
    };
  }

  const updatedProgress: PackProgressData = {
    ...progress,
    wortmon: {
      ...progress.wortmon,
      unlockedCreatures: Array.from(unlockedSet),
      activeBuddyId,
      badges: [
        ...progress.wortmon.badges,
        ...newlyUnlockedBadges.map((b) => b.id),
      ],
      xp:
        progress.wortmon.xp +
        newlyHatched.length * 40 +
        newlyEvolved.length * 75 +
        newlyUnlockedBadges.length * 100,
      coins:
        progress.wortmon.coins +
        newlyHatched.length * 20 +
        newlyEvolved.length * 35 +
        newlyUnlockedBadges.length * 50,
    },
  };

  return {
    updatedProgress,
    changed: true,
    newlyHatched,
    newlyEvolved,
    newlyUnlockedBadges,
  };
}

export function applyProgressionUpdate(
  pack: PracticePack,
  progress: PackProgressData
): ProgressionEvaluationResult {
  const result = evaluateWortMonProgression(pack, progress);
  if (result.changed) {
    savePackProgress(result.updatedProgress);
  }
  return result;
}

export function setActiveBuddyInStorage(
  progress: PackProgressData,
  creatureId: string
): PackProgressData {
  if (!progress.wortmon.unlockedCreatures.includes(creatureId)) {
    return progress;
  }
  const next: PackProgressData = {
    ...progress,
    wortmon: {
      ...progress.wortmon,
      activeBuddyId: creatureId,
    },
  };
  savePackProgress(next);
  return next;
}

export function getActiveBuddyInfo(progress: PackProgressData): ActiveBuddyInfo | null {
  const preferred = getCreatureById(progress.wortmon.activeBuddyId);
  if (preferred && progress.wortmon.unlockedCreatures.includes(preferred.id)) {
    return toActiveBuddyInfo(preferred);
  }
  const firstUnlockedId = progress.wortmon.unlockedCreatures[0];
  const fallback = getCreatureById(firstUnlockedId);
  return fallback ? toActiveBuddyInfo(fallback) : null;
}

export function getEggStatus(
  element: WortMonElement,
  progress: PackProgressData
): EggStatus {
  const egg = getEggByElement(element);
  const currentCount = progress.wortmon.eggProgress[element] ?? 0;
  const unlockedSet = new Set(progress.wortmon.unlockedCreatures);

  let hatchedCount = 0;
  let nextIndex = -1;
  for (let i = 0; i < egg.hatchCreatureIds.length; i++) {
    if (unlockedSet.has(egg.hatchCreatureIds[i])) {
      hatchedCount += 1;
    } else if (nextIndex === -1) {
      nextIndex = i;
    }
  }

  if (nextIndex === -1) {
    return {
      egg,
      currentCount,
      hatchedCount,
      nextThreshold: null,
      nextCreature: null,
      progressPct: 100,
      allHatched: true,
    };
  }

  const nextThreshold = egg.thresholds[nextIndex];
  const prevThreshold = nextIndex === 0 ? 0 : egg.thresholds[nextIndex - 1];
  const span = Math.max(1, nextThreshold - prevThreshold);
  const intoSpan = Math.max(0, currentCount - prevThreshold);
  const progressPct = Math.min(100, Math.round((intoSpan / span) * 100));

  return {
    egg,
    currentCount,
    hatchedCount,
    nextThreshold,
    nextCreature: getCreatureById(egg.hatchCreatureIds[nextIndex]) ?? null,
    progressPct,
    allHatched: false,
  };
}

export function getTrainerLevelInfo(xp: number): TrainerLevelInfo {
  // Progressive curve: Level 1 -> 2 costs 120 XP, increasing by 60 each level
  let level = 1;
  let remaining = Math.max(0, xp);
  let cost = 120;

  while (remaining >= cost && level < 50) {
    remaining -= cost;
    level += 1;
    cost = 120 + (level - 1) * 60;
  }

  const titles = [
    'Wort-Entdecker',
    'Artikel-Späher',
    'Vokabel-Sammler',
    'Satz-Tüftler',
    'Grammatik-Ritter',
    'WortMon-Champion',
    'Sprach-Legende',
  ];
  const titleIndex = Math.min(titles.length - 1, Math.floor((level - 1) / 2));

  return {
    level,
    currentXp: xp,
    xpIntoLevel: remaining,
    xpForNextLevel: cost,
    progressPct: Math.min(100, Math.round((remaining / cost) * 100)),
    titleDe: titles[titleIndex],
  };
}
