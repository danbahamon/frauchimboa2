import type {
  PracticePack,
  PracticeQuestion,
  PracticeVocabItem,
} from '../types/practicePack';
import { flattenQuestions } from './packLoader';
import { formatDuration, type PackProgressData } from './storage';

export type MasteryStatus = 'unpracticed' | 'in_progress' | 'mastered';

export interface SkillMasteryItem {
  id: string;
  label: string;
  questionCount: number;
  attempts: number;
  correct: number;
  accuracyPct: number;
  status: MasteryStatus;
}

export interface VocabMasteryItem {
  vocab: PracticeVocabItem;
  seen: number;
  correct: number;
  streak: number;
  box: 1 | 2 | 3 | 4;
  accuracyPct: number;
  status: MasteryStatus;
}

export interface ReadinessBreakdown {
  totalScore: number;
  skillAvgPct: number;
  vocabMasteredPct: number;
  examOrCoveragePct: number;
  skillContribution: number;
  vocabContribution: number;
  examContribution: number;
  usedCoverageFallback: boolean;
}

export interface ExamBestSummary {
  taken: boolean;
  attemptsCount: number;
  bestScorePct: number;
  bestEarnedPoints: number;
  bestTotalPoints: number;
  bestDate: string | null;
  passed: boolean;
}

export interface WritingSummary {
  hasDraft: boolean;
  text: string;
  wordCount: number;
  date: string | null;
  mode: string | null;
}

export interface StudyTimeSummary {
  totalSec: number;
  formattedShort: string;
  formattedHuman: string;
  sessionCount: number;
  uniqueModes: string[];
}

export interface VocabSummaryCounts {
  total: number;
  inTestTotal: number;
  masteredCount: number;
  inTestMasteredCount: number;
  inProgressCount: number;
  unpracticedCount: number;
  needsReviewCount: number;
}

export interface QuestionCoverageSummary {
  attemptedCount: number;
  totalQuestions: number;
  coveragePct: number;
  totalAttempts: number;
  totalCorrect: number;
  overallAccuracyPct: number;
}

export interface PackAnalytics {
  readiness: ReadinessBreakdown;
  skills: SkillMasteryItem[];
  weakestSkills: SkillMasteryItem[];
  vocabHeatlist: VocabMasteryItem[];
  vocabSummary: VocabSummaryCounts;
  topNeedsReviewVocab: VocabMasteryItem[];
  studyTime: StudyTimeSummary;
  questionCoverage: QuestionCoverageSummary;
  examBest: ExamBestSummary;
  writing: WritingSummary;
  hasGymBadge: boolean;
}

export interface SmartDrillItem {
  id: string;
  question: PracticeQuestion;
  sectionTitle: string;
  sectionInstruction: string;
  reason: string;
  priorityScore: number;
  isSynthesizedVocab: boolean;
}

export interface SmartDrillDeck {
  items: SmartDrillItem[];
  targetSkillLabels: string[];
  targetVocabCount: number;
}

const MODE_LABELS: Record<string, string> = {
  'training-runner': 'Trainingsmodus',
  'exam-simulation': 'Prüfungssimulation',
  'smart-drill': 'Schwächen-Trainer',
  flashcards: 'Karteikarten + Audio',
  zuendschnur: 'Zündschnur',
  'article-swipe': 'Artikel-Fall / Plural-Schmiede',
  'matching-board': 'Paar-Blitz',
  'cloze-builder': 'Lücken-Kanone',
  'odd-one-out': 'Wort-Impostor',
  'fill-blank-sprint': 'Grammatik-Turm / Perfekt-Zug',
  'sentence-builder': 'Satz-Magnet',
  'tap-capitalize': 'Groß-Jagd',
  'reading-lab': 'Text-Detektiv',
  'writing-studio': 'Brief-Werkstatt',
  'oral-studio': 'Bühnen-Probe',
  'math-drill': 'Rechen-Blitz',
};

const MODE_LABELS_ES: Record<string, string> = {
  'training-runner': 'Modo de entrenamiento',
  'exam-simulation': 'Simulación del examen',
  'smart-drill': 'Entrenador de puntos débiles',
  flashcards: 'Tarjetas + audio',
  zuendschnur: 'Mecha',
  'article-swipe': 'Artículos / Plural',
  'matching-board': 'Parejas rápidas',
  'cloze-builder': 'Cañón de huecos',
  'odd-one-out': 'El intruso',
  'fill-blank-sprint': 'Torre de gramática',
  'sentence-builder': 'Imán de frases',
  'tap-capitalize': 'Mayúsculas',
  'reading-lab': 'Detective de textos',
  'writing-studio': 'Taller de cartas',
  'oral-studio': 'Ensayo oral',
  'math-drill': 'Cálculo rápido',
};

export function getModeDisplayName(mode: string, lang: 'de' | 'es' = 'de'): string {
  const table = lang === 'es' ? MODE_LABELS_ES : MODE_LABELS;
  return table[mode] ?? MODE_LABELS[mode] ?? mode;
}

export function getMasteryStatus(attempts: number, accuracyPct: number): MasteryStatus {
  if (attempts === 0) return 'unpracticed';
  if (accuracyPct >= 80) return 'mastered';
  return 'in_progress';
}

export function getMasteryStatusLabel(status: MasteryStatus): string {
  switch (status) {
    case 'mastered':
      return 'Sicher (≥ 80%)';
    case 'in_progress':
      return 'In Arbeit';
    case 'unpracticed':
      return 'Nicht geübt';
  }
}

export function formatStudyTimeHuman(seconds: number, lang: 'de' | 'es' = 'de'): string {
  const safe = Math.max(0, Math.round(seconds));
  const es = lang === 'es';
  if (safe === 0) return es ? '0 min' : '0 Min.';
  const hours = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = safe % 60;

  if (hours > 0) {
    if (es) return mins > 0 ? `${hours} h ${mins} min` : `${hours} h`;
    return mins > 0 ? `${hours} Std. ${mins} Min.` : `${hours} Std.`;
  }
  if (mins > 0) {
    if (es) return secs > 0 && mins < 10 ? `${mins} min ${secs} s` : `${mins} min`;
    return secs > 0 && mins < 10 ? `${mins} Min. ${secs} Sek.` : `${mins} Min.`;
  }
  return es ? `${secs} s` : `${secs} Sek.`;
}

export function computePackAnalytics(
  pack: PracticePack,
  progress: PackProgressData
): PackAnalytics {
  // 1. Per-skill-tag mastery breakdown
  const skills: SkillMasteryItem[] = pack.tagIndex.skills.map((skill) => {
    const rec = progress.skills[skill.id];
    const attempts = rec?.attempts ?? 0;
    const correct = rec?.correct ?? 0;
    const accuracyPct = attempts > 0 ? Math.round((correct / attempts) * 100) : 0;
    const status = getMasteryStatus(attempts, accuracyPct);
    return {
      id: skill.id,
      label: skill.label,
      questionCount: skill.questionCount,
      attempts,
      correct,
      accuracyPct,
      status,
    };
  });

  const weakestSkills = [...skills]
    .filter((s) => s.status !== 'mastered')
    .sort((a, b) => {
      // Prioritize practiced-but-weak before unpracticed, then lowest accuracy
      if (a.attempts > 0 && b.attempts === 0) return -1;
      if (a.attempts === 0 && b.attempts > 0) return 1;
      return a.accuracyPct - b.accuracyPct;
    });

  // 2. Per-vocabulary mastery heatlist
  const vocabHeatlist: VocabMasteryItem[] = pack.vocabulary.map((vocab) => {
    const rec = progress.vocab[vocab.id];
    const seen = rec?.seen ?? 0;
    const correct = rec?.correct ?? 0;
    const streak = rec?.streak ?? 0;
    const box = rec?.box ?? 1;
    const accuracyPct = seen > 0 ? Math.round((correct / seen) * 100) : 0;
    const status = getMasteryStatus(seen, accuracyPct);
    return {
      vocab,
      seen,
      correct,
      streak,
      box,
      accuracyPct,
      status,
    };
  });

  const inTestVocab = vocabHeatlist.filter((v) => v.vocab.inTest);
  const masteredCount = vocabHeatlist.filter((v) => v.status === 'mastered').length;
  const inTestMasteredCount = inTestVocab.filter((v) => v.status === 'mastered').length;
  const inProgressCount = vocabHeatlist.filter((v) => v.status === 'in_progress').length;
  const unpracticedCount = vocabHeatlist.filter((v) => v.status === 'unpracticed').length;

  const vocabSummary: VocabSummaryCounts = {
    total: vocabHeatlist.length,
    inTestTotal: inTestVocab.length,
    masteredCount,
    inTestMasteredCount,
    inProgressCount,
    unpracticedCount,
    needsReviewCount: inProgressCount + unpracticedCount,
  };

  // Top "Noch üben" vocabulary words: practiced-but-weak first, then inTest unpracticed
  const topNeedsReviewVocab = [...vocabHeatlist]
    .filter((v) => v.status !== 'mastered')
    .sort((a, b) => {
      const aPracticedWeak = a.seen > 0 ? 0 : 1;
      const bPracticedWeak = b.seen > 0 ? 0 : 1;
      if (aPracticedWeak !== bPracticedWeak) return aPracticedWeak - bPracticedWeak;
      if (a.vocab.inTest !== b.vocab.inTest) return a.vocab.inTest ? -1 : 1;
      if (a.accuracyPct !== b.accuracyPct) return a.accuracyPct - b.accuracyPct;
      return a.box - b.box;
    })
    .slice(0, 12);

  // 3. Question coverage
  const questionEntries = Object.values(progress.questions);
  const attemptedCount = questionEntries.length;
  const totalQuestions = Math.max(pack.questionCount, flattenQuestions(pack).length);
  const coveragePct =
    totalQuestions > 0 ? Math.min(100, Math.round((attemptedCount / totalQuestions) * 100)) : 0;
  const totalAttempts = questionEntries.reduce((sum, q) => sum + q.attempts, 0);
  const totalCorrect = questionEntries.reduce((sum, q) => sum + q.correct, 0);
  const overallAccuracyPct =
    totalAttempts > 0 ? Math.round((totalCorrect / totalAttempts) * 100) : 0;

  const questionCoverage: QuestionCoverageSummary = {
    attemptedCount,
    totalQuestions,
    coveragePct,
    totalAttempts,
    totalCorrect,
    overallAccuracyPct,
  };

  // 4. Exam Simulation best score
  const examSessions = progress.sessions.filter((s) => s.mode === 'exam-simulation');
  let examBest: ExamBestSummary = {
    taken: false,
    attemptsCount: 0,
    bestScorePct: 0,
    bestEarnedPoints: 0,
    bestTotalPoints: pack.totalPoints,
    bestDate: null,
    passed: false,
  };

  if (examSessions.length > 0) {
    const best = examSessions.reduce((top, cur) =>
      cur.scorePct > top.scorePct ? cur : top
    );
    examBest = {
      taken: true,
      attemptsCount: examSessions.length,
      bestScorePct: best.scorePct,
      bestEarnedPoints: best.earnedPoints,
      bestTotalPoints: best.totalPoints || pack.totalPoints,
      bestDate: best.date,
      passed: best.scorePct >= 80,
    };
  }

  // 5. Readiness Score (0-100%): 50% skills + 30% inTest vocab + 20% best exam (or coverage)
  let skillAvgRaw = 0;
  if (skills.length > 0) {
    const sum = skills.reduce((acc, s) => {
      if (s.attempts === 0) return acc;
      return acc + s.correct / s.attempts;
    }, 0);
    skillAvgRaw = (sum / skills.length) * 100;
  }

  let vocabMasteredRaw = 0;
  if (inTestVocab.length > 0) {
    vocabMasteredRaw = (inTestMasteredCount / inTestVocab.length) * 100;
  } else if (vocabHeatlist.length > 0) {
    vocabMasteredRaw = (masteredCount / vocabHeatlist.length) * 100;
  } else {
    vocabMasteredRaw = skillAvgRaw;
  }

  const usedCoverageFallback = !examBest.taken;
  const examOrCoverageRaw = examBest.taken
    ? examBest.bestScorePct
    : totalQuestions > 0
      ? Math.min(100, (attemptedCount / totalQuestions) * 100)
      : 0;

  const totalScore = Math.round(
    skillAvgRaw * 0.5 + vocabMasteredRaw * 0.3 + examOrCoverageRaw * 0.2
  );

  const readiness: ReadinessBreakdown = {
    totalScore,
    skillAvgPct: Math.round(skillAvgRaw),
    vocabMasteredPct: Math.round(vocabMasteredRaw),
    examOrCoveragePct: Math.round(examOrCoverageRaw),
    skillContribution: Math.round(skillAvgRaw * 0.5),
    vocabContribution: Math.round(vocabMasteredRaw * 0.3),
    examContribution: Math.round(examOrCoverageRaw * 0.2),
    usedCoverageFallback,
  };

  // 6. Study time totals
  const sessionDurationSum = progress.sessions.reduce((sum, s) => sum + s.durationSec, 0);
  const totalSec = Math.max(progress.totalStudySec, sessionDurationSum);
  const uniqueModes = Array.from(new Set(progress.sessions.map((s) => s.mode)));

  const studyTime: StudyTimeSummary = {
    totalSec,
    formattedShort: formatDuration(totalSec),
    formattedHuman: formatStudyTimeHuman(totalSec),
    sessionCount: progress.sessions.length,
    uniqueModes,
  };

  // 7. Latest Writing Studio / writing draft
  const latestWritingSession = progress.sessions.find(
    (s) => Boolean(s.writingText?.trim()) || (s.writingWordCount ?? 0) > 0
  );
  const writing: WritingSummary = latestWritingSession
    ? {
        hasDraft: true,
        text: latestWritingSession.writingText?.trim() ?? '',
        wordCount: latestWritingSession.writingWordCount ?? 0,
        date: latestWritingSession.date,
        mode: latestWritingSession.mode,
      }
    : {
        hasDraft: false,
        text: '',
        wordCount: 0,
        date: null,
        mode: null,
      };

  const hasGymBadge = progress.wortmon.badges.includes('badge-exam') || examBest.passed;

  return {
    readiness,
    skills,
    weakestSkills,
    vocabHeatlist,
    vocabSummary,
    topNeedsReviewVocab,
    studyTime,
    questionCoverage,
    examBest,
    writing,
    hasGymBadge,
  };
}

/**
 * Synthesizes a fast interactive vocab drill question (article or translation)
 * for weak vocabulary words when the pack has fewer than `targetCount` drillable questions.
 */
function buildVocabDrillQuestion(
  vocab: PracticeVocabItem,
  allVocab: PracticeVocabItem[],
  index: number
): PracticeQuestion {
  const isSingularNoun =
    vocab.kind === 'noun' &&
    (vocab.article === 'der' || vocab.article === 'die' || vocab.article === 'das');

  if (isSingularNoun && vocab.article) {
    return {
      id: `smart-vocab-art-${vocab.id}`,
      sectionId: 'smart-drill-vocab',
      index,
      points: 1,
      generatorId: 'smart-drill-vocab',
      generatorName: 'Schwächen-Trainer (Vokabeln)',
      questionType: 'article_plural',
      supportedModes: ['article-swipe'],
      prompt: `Welcher Artikel passt zu „${vocab.de}“?`,
      answer: `${vocab.article} ${vocab.de}`,
      acceptedAnswers: [`${vocab.article} ${vocab.de}`, vocab.deFull],
      hint: `Spanisch: ${vocab.es}`,
      explanation: `${vocab.deFull}${vocab.plural ? ` · Plural: ${vocab.plural}` : ''} (${vocab.es})`,
      tags: {
        skills: ['vocab:article'],
        topics: [vocab.categoryLabelDe],
        vocabCategories: [vocab.category],
        vocabIds: [vocab.id],
        bloomLevel: 'remember',
        difficulty: 1,
      },
      interactive: {
        type: 'article_plural',
        noun: vocab.de,
        article: vocab.article,
        plural: vocab.plural ?? '—',
        es: vocab.es,
        includePlural: false,
        showSpanishHint: true,
      },
    };
  }

  const distractorPool = allVocab
    .filter((other) => other.id !== vocab.id && other.deFull !== vocab.deFull)
    .sort((a, b) => {
      const aSame = a.category === vocab.category ? 0 : 1;
      const bSame = b.category === vocab.category ? 0 : 1;
      return aSame - bSame;
    })
    .slice(0, 3)
    .map((v) => v.deFull);

  return {
    id: `smart-vocab-tr-${vocab.id}`,
    sectionId: 'smart-drill-vocab',
    index,
    points: 1,
    generatorId: 'smart-drill-vocab',
    generatorName: 'Schwächen-Trainer (Vokabeln)',
    questionType: 'translation',
    supportedModes: ['flashcards'],
    prompt: `Übersetze ins Deutsche: ${vocab.es}`,
    answer: vocab.deFull,
    acceptedAnswers: [vocab.deFull, vocab.de],
    hint: `Kategorie: ${vocab.categoryLabelDe}`,
    explanation: `${vocab.es} → ${vocab.deFull}`,
    tags: {
      skills: ['vocab:translation'],
      topics: [vocab.categoryLabelDe],
      vocabCategories: [vocab.category],
      vocabIds: [vocab.id],
      bloomLevel: 'remember',
      difficulty: 1,
    },
    interactive: {
      type: 'translation',
      direction: 'es_to_de',
      sourceText: vocab.es,
      targetText: vocab.deFull,
      deFull: vocab.deFull,
      es: vocab.es,
      distractors: distractorPool,
    },
  };
}

/**
 * Zero-AI adaptive deck builder for the Schwächen-Trainer (Smart Drill).
 * Targets the student's lowest-mastery skill tags and vocabulary words (< 70% or unpracticed).
 */
export function buildSmartDrillDeck(
  pack: PracticePack,
  progress: PackProgressData,
  targetCount = 10
): SmartDrillDeck {
  const analytics = computePackAnalytics(pack, progress);
  const skillById = new Map(analytics.skills.map((s) => [s.id, s]));
  const vocabById = new Map(analytics.vocabHeatlist.map((v) => [v.vocab.id, v]));

  const flat = flattenQuestions(pack);
  // Prefer fast, auto-gradable interactive questions; exclude long open writing/oral unless pack has nothing else
  const fastQuestions = flat.filter(
    (f) =>
      f.question.questionType !== 'writing_prompt' &&
      f.question.questionType !== 'oral_presentation'
  );
  const candidatePool = fastQuestions.length > 0 ? fastQuestions : flat;

  const scored: SmartDrillItem[] = candidatePool.map(({ question, section }) => {
    let score = 0;
    let reason = 'Wiederholung zur Festigung';

    const qRec = progress.questions[question.id];
    const qAcc = qRec && qRec.attempts > 0 ? Math.round((qRec.correct / qRec.attempts) * 100) : null;

    // 1. Weakest associated skill tag
    let weakestSkill: SkillMasteryItem | null = null;
    for (const sid of question.tags.skills) {
      const sk = skillById.get(sid);
      if (!sk) continue;
      if (!weakestSkill || sk.accuracyPct < weakestSkill.accuracyPct) {
        weakestSkill = sk;
      }
    }

    if (weakestSkill) {
      if (weakestSkill.attempts > 0 && weakestSkill.accuracyPct < 70) {
        score += 55 + (70 - weakestSkill.accuracyPct);
        reason = `Schwacher Skill: ${weakestSkill.label} (${weakestSkill.accuracyPct}%)`;
      } else if (weakestSkill.attempts === 0) {
        score += 38;
        reason = `Noch nicht geübt: ${weakestSkill.label}`;
      } else if (weakestSkill.accuracyPct < 85) {
        score += 18;
        reason = `Skill festigen: ${weakestSkill.label} (${weakestSkill.accuracyPct}%)`;
      }
    }

    // 2. Weakest associated vocab word
    let weakestVocab: VocabMasteryItem | null = null;
    for (const vid of question.tags.vocabIds) {
      const v = vocabById.get(vid);
      if (!v) continue;
      if (!weakestVocab || v.accuracyPct < weakestVocab.accuracyPct) {
        weakestVocab = v;
      }
    }

    if (weakestVocab) {
      if (weakestVocab.seen > 0 && weakestVocab.accuracyPct < 70) {
        score += 40 + (70 - weakestVocab.accuracyPct) * 0.5;
        if (score < 95) {
          reason = `Vokabel noch unsicher: ${weakestVocab.vocab.deFull}`;
        }
      } else if (weakestVocab.seen === 0 && weakestVocab.vocab.inTest) {
        score += 22;
      }
    }

    // 3. Direct question attempt history
    if (qRec) {
      if (!qRec.lastResult) {
        score += 45;
        reason = 'Letztes Mal falsch beantwortet';
      } else if (qAcc !== null && qAcc < 70) {
        score += 30;
      } else if (qAcc !== null && qAcc >= 85) {
        score -= 15;
      }
    } else {
      score += 14;
    }

    // Slight deterministic jitter so repeated drills feel fresh when priorities tie
    score += Math.random() * 6;

    return {
      id: question.id,
      question,
      sectionTitle: section.title,
      sectionInstruction: section.instruction,
      reason,
      priorityScore: score,
      isSynthesizedVocab: false,
    };
  });

  scored.sort((a, b) => b.priorityScore - a.priorityScore);

  const selected: SmartDrillItem[] = [];
  const coveredVocabIds = new Set<string>();

  // Reserve up to 3 slots for synthesized weak vocab boosters if there are weak vocab words not in top questions
  const weakVocabCandidates = analytics.vocabHeatlist
    .filter((v) => v.status !== 'mastered')
    .sort((a, b) => {
      if (a.seen > 0 && b.seen === 0) return -1;
      if (a.seen === 0 && b.seen > 0) return 1;
      if (a.accuracyPct !== b.accuracyPct) return a.accuracyPct - b.accuracyPct;
      if (a.vocab.inTest !== b.vocab.inTest) return a.vocab.inTest ? -1 : 1;
      return a.box - b.box;
    });

  const maxQuestionSlots =
    weakVocabCandidates.length > 0 && scored.length > targetCount - 2
      ? Math.max(1, targetCount - Math.min(3, weakVocabCandidates.length))
      : targetCount;

  for (const item of scored) {
    if (selected.length >= maxQuestionSlots) break;
    selected.push(item);
    for (const vid of item.question.tags.vocabIds) {
      coveredVocabIds.add(vid);
    }
  }

  // Fill remaining slots with targeted weak vocab cards
  for (const vItem of weakVocabCandidates) {
    if (selected.length >= targetCount) break;
    if (coveredVocabIds.has(vItem.vocab.id)) continue;
    const synth = buildVocabDrillQuestion(vItem.vocab, pack.vocabulary, selected.length);
    selected.push({
      id: synth.id,
      question: synth,
      sectionTitle: 'Vokabel-Booster',
      sectionInstruction:
        synth.questionType === 'article_plural'
          ? 'Wähle den richtigen Artikel für diese Vokabel.'
          : 'Übersetze diese Vokabel sicher ins Deutsche.',
      reason:
        vItem.seen > 0
          ? `Vokabel-Schwäche: ${vItem.vocab.deFull} (${vItem.accuracyPct}%)`
          : `Noch nicht geübte Prüfungs-Vokabel`,
      priorityScore: 80,
      isSynthesizedVocab: true,
    });
    coveredVocabIds.add(vItem.vocab.id);
  }

  // If still under targetCount, pull additional pack questions
  if (selected.length < targetCount) {
    const usedIds = new Set(selected.map((s) => s.id));
    for (const item of scored) {
      if (selected.length >= targetCount) break;
      if (!usedIds.has(item.id)) {
        selected.push(item);
        usedIds.add(item.id);
      }
    }
  }

  // Gather summary of targeted skill labels
  const targetSkillSet = new Set<string>();
  for (const item of selected) {
    for (const sid of item.question.tags.skills) {
      const sk = skillById.get(sid);
      if (sk) targetSkillSet.add(sk.label);
    }
  }

  return {
    items: selected.slice(0, targetCount),
    targetSkillLabels: Array.from(targetSkillSet).slice(0, 4),
    targetVocabCount: coveredVocabIds.size,
  };
}
