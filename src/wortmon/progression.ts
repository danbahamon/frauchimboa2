import { translate, type UiLang } from '../i18n';
import type { PracticePack } from '../types/practicePack';
import type { ActiveBuddyInfo, WortMonElement } from '../types/minigame';
import type { PackProgressData } from '../utils/storage';
import { savePackProgress } from '../utils/storage';
import {
  ELEMENT_ORDER,
  EVO_XP_STAGE_2,
  EVO_XP_STAGE_3,
  WORTMON_BADGES,
  WORTMON_LINES,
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
  totalCount: number;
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
  titleIndex: number;
}

const DISTINCT_GAME_MODES = new Set([
  'flashcards',
  'zuendschnur',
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

function getGrammarAveragePct(
  pack: PracticePack,
  progress: PackProgressData
): { pct: number; attemptedSkills: number } {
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

export function getLineEvoXp(lineId: string, progress: PackProgressData): number {
  const unlockedSet = new Set(progress.wortmon.unlockedCreatures);
  const stored = progress.wortmon.lineXp?.[lineId] ?? 0;
  if (unlockedSet.has(`${lineId}3`)) return Math.max(stored, EVO_XP_STAGE_3);
  if (unlockedSet.has(`${lineId}2`)) return Math.max(stored, EVO_XP_STAGE_2);
  return stored;
}

export function getCreatureProgress(
  creature: WortMonCreature,
  _pack: PracticePack,
  progress: PackProgressData,
  lang: UiLang = 'de'
): CreatureRuleProgress {
  const unlockedSet = new Set(progress.wortmon.unlockedCreatures);
  const unlocked = unlockedSet.has(creature.id);
  const prerequisiteMet = !creature.evolvesFromId || unlockedSet.has(creature.evolvesFromId);

  const rule = creature.rule;
  switch (rule.kind) {
    case 'random_egg': {
      const status = getEggStatus(rule.element, progress);
      return {
        unlocked,
        prerequisiteMet,
        currentPct: unlocked ? 100 : status.progressPct,
        progressText: unlocked
          ? translate(lang, 'dex.hatchedBang')
          : status.nextThreshold !== null
            ? translate(lang, 'dex.nextEgg', {
                current: status.currentCount,
                target: status.nextThreshold,
                hatched: status.hatchedCount,
                total: status.totalCount,
              })
            : translate(lang, 'dex.hatchedRatio', {
                hatched: status.hatchedCount,
                total: status.totalCount,
              }),
      };
    }

    case 'line_xp': {
      const xp = getLineEvoXp(rule.lineId, progress);
      const currentPct = unlocked
        ? 100
        : Math.min(100, Math.round((xp / rule.requiredXp) * 100));
      return {
        unlocked,
        prerequisiteMet,
        currentPct,
        progressText: unlocked
          ? translate(lang, 'dex.evolvedBang')
          : translate(lang, 'dex.evoXp', {
              have: Math.min(xp, rule.requiredXp),
              need: rule.requiredXp,
            }),
      };
    }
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
    case 'random_egg': {
      const eggName =
        rule.element === 'der'
          ? 'huevo azul (der)'
          : rule.element === 'die'
            ? 'huevo rojo (die)'
            : rule.element === 'das'
              ? 'huevo verde (das)'
              : 'huevo dorado (gramática)';
      return `Nace al azar de un ${eggName}`;
    }
    case 'line_xp':
      return `Alcanzar ${rule.requiredXp} XP de evolución con este WortMon`;
  }
}

export function evaluateWortMonProgression(
  pack: PracticePack,
  progress: PackProgressData
): ProgressionEvaluationResult {
  const unlockedSet = new Set(progress.wortmon.unlockedCreatures);
  const newlyHatched: WortMonCreature[] = [];
  const newlyEvolved: EvolutionEvent[] = [];
  const advancedLineIds = new Set<string>();

  // 1. Random Egg Hatching per element based on egg thresholds
  for (const element of ELEMENT_ORDER) {
    const egg = getEggByElement(element);
    const count = progress.wortmon.eggProgress[element] ?? 0;

    const stage1Ids = egg.hatchCreatureIds;
    let hatchedCount = stage1Ids.filter((id) => unlockedSet.has(id)).length;

    while (
      hatchedCount < egg.thresholds.length &&
      count >= egg.thresholds[hatchedCount]
    ) {
      const unhatchedPool = stage1Ids.filter((id) => !unlockedSet.has(id));
      if (unhatchedPool.length === 0) break;

      const randomIdx = Math.floor(Math.random() * unhatchedPool.length);
      const chosenId = unhatchedPool[randomIdx];
      const chosen = getCreatureById(chosenId);
      if (!chosen) break;

      unlockedSet.add(chosen.id);
      advancedLineIds.add(chosen.lineId);
      newlyHatched.push(chosen);
      hatchedCount += 1;
    }
  }

  // 2. Per-WortMon Evolutions (Stage 1 -> 2 at EVO_XP_STAGE_2, Stage 2 -> 3 at EVO_XP_STAGE_3)
  for (const line of WORTMON_LINES) {
    if (advancedLineIds.has(line.lineId)) continue;
    const [stage1, stage2, stage3] = line.stages;
    if (!unlockedSet.has(stage1.id)) continue;

    const xp = getLineEvoXp(line.lineId, progress);

    if (!unlockedSet.has(stage2.id)) {
      if (xp >= EVO_XP_STAGE_2) {
        unlockedSet.add(stage2.id);
        advancedLineIds.add(line.lineId);
        newlyEvolved.push({ from: stage1, to: stage2 });
      }
    } else if (!unlockedSet.has(stage3.id)) {
      if (xp >= EVO_XP_STAGE_3) {
        unlockedSet.add(stage3.id);
        advancedLineIds.add(line.lineId);
        newlyEvolved.push({ from: stage2, to: stage3 });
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
  const totalCount = egg.hatchCreatureIds.length;

  const hatchedCount = egg.hatchCreatureIds.filter((id) => unlockedSet.has(id)).length;

  if (hatchedCount >= egg.thresholds.length || hatchedCount >= totalCount) {
    return {
      egg,
      currentCount,
      hatchedCount,
      totalCount,
      nextThreshold: null,
      nextCreature: null,
      progressPct: 100,
      allHatched: true,
    };
  }

  const nextThreshold = egg.thresholds[hatchedCount];
  const prevThreshold = hatchedCount === 0 ? 0 : egg.thresholds[hatchedCount - 1];
  const span = Math.max(1, nextThreshold - prevThreshold);
  const intoSpan = Math.max(0, currentCount - prevThreshold);
  const progressPct = Math.min(100, Math.round((intoSpan / span) * 100));

  return {
    egg,
    currentCount,
    hatchedCount,
    totalCount,
    nextThreshold,
    nextCreature: null, // Random hatch!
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
    titleIndex,
  };
}
