import { useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  HelpCircle,
  Keyboard,
  MousePointerClick,
  RotateCcw,
  Sparkles,
  Volume2,
  XCircle,
} from 'lucide-react';
import type { PracticeQuestion } from '../types/practicePack';
import {
  countWords,
  matchesAcceptedAnswer,
  normalizeText,
  roundPoints,
} from '../utils/grading';
import { useI18n } from '../i18n';
import { playTap } from '../utils/sfx';
import { speakGerman } from '../utils/tts';
import { FigureRenderer } from './FigureRenderer';
import { UmlautBar } from './UmlautBar';

export interface QuestionAnswerState {
  article?: string;
  plural?: string;
  text?: string;
  secondaryText?: string;
  selected?: string;
  pairs?: Record<string, string>;
  selectedTokenIndices?: number[];
  capitalizedIndices?: number[];
  tfAnswers?: Record<string, 'Richtig' | 'Falsch'>;
  checkedBullets?: number[];
  rubricScores?: Record<number, number>;
  practicedCards?: number[];
}

export interface EvaluationResult {
  correct: boolean;
  ratio: number;
  pointsEarned: number;
  summary: string;
}

function deterministicShuffle<T>(items: T[], seedStr: string): T[] {
  const arr = [...items];
  let seed = 0;
  for (let i = 0; i < seedStr.length; i += 1) {
    seed = (seed * 31 + seedStr.charCodeAt(i)) >>> 0;
  }
  for (let i = arr.length - 1; i > 0; i -= 1) {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    const j = seed % (i + 1);
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export function isQuestionAnswered(
  question: PracticeQuestion,
  state: QuestionAnswerState | undefined
): boolean {
  if (!state) return false;
  const p = question.interactive;
  switch (p.type) {
    case 'article_plural':
      return Boolean(state.article && (!p.includePlural || state.plural?.trim()));
    case 'translation':
    case 'cloze':
    case 'math_input':
      return Boolean(state.text?.trim());
    case 'matching':
      return Object.keys(state.pairs ?? {}).length === p.pairs.length;
    case 'odd_one_out':
      return Boolean(state.selected);
    case 'fill_blank':
      return Boolean(
        state.text?.trim() && (!p.secondaryBlank || state.secondaryText?.trim())
      );
    case 'sentence_combine':
    case 'sentence_rewrite':
      return Boolean(
        state.text?.trim() || (state.selectedTokenIndices?.length ?? 0) > 0
      );
    case 'capitalization':
      return (state.capitalizedIndices?.length ?? 0) > 0;
    case 'reading_tf':
      return Object.keys(state.tfAnswers ?? {}).length === p.statements.length;
    case 'writing_prompt':
      return countWords(state.text ?? '') > 0;
    case 'oral_presentation':
      return (state.practicedCards?.length ?? 0) > 0 || Object.keys(state.rubricScores ?? {}).length > 0;
  }
}

export function evaluateQuestionAnswer(
  question: PracticeQuestion,
  state: QuestionAnswerState | undefined
): EvaluationResult {
  const p = question.interactive;
  const maxPts = question.points;

  if (!state) {
    return {
      correct: false,
      ratio: 0,
      pointsEarned: 0,
      summary: `Lösung: ${question.answer}`,
    };
  }

  switch (p.type) {
    case 'article_plural': {
      const articleOk = normalizeText(state.article ?? '') === normalizeText(p.article);
      if (!p.includePlural || !p.plural || p.plural === '—') {
        return {
          correct: articleOk,
          ratio: articleOk ? 1 : 0,
          pointsEarned: articleOk ? maxPts : 0,
          summary: `${p.article} ${p.noun}`,
        };
      }
      const pluralOk = matchesAcceptedAnswer(state.plural ?? '', [
        p.plural,
        p.plural.replace(/^die\s+/i, ''),
      ]);
      const ratio = (articleOk ? 0.5 : 0) + (pluralOk ? 0.5 : 0);
      return {
        correct: articleOk && pluralOk,
        ratio,
        pointsEarned: roundPoints(maxPts * ratio),
        summary: `${p.article} ${p.noun} · Plural: ${p.plural}`,
      };
    }

    case 'translation': {
      const accepted = Array.from(
        new Set([p.targetText, p.deFull, ...question.acceptedAnswers].filter(Boolean))
      );
      const ok = matchesAcceptedAnswer(state.text ?? '', accepted);
      return {
        correct: ok,
        ratio: ok ? 1 : 0,
        pointsEarned: ok ? maxPts : 0,
        summary: p.targetText,
      };
    }

    case 'matching': {
      const pairs = state.pairs ?? {};
      let correctCount = 0;
      for (const pair of p.pairs) {
        if (pairs[pair.id] === pair.right) {
          correctCount += 1;
        }
      }
      const ratio = p.pairs.length > 0 ? correctCount / p.pairs.length : 0;
      return {
        correct: correctCount === p.pairs.length,
        ratio,
        pointsEarned: roundPoints(maxPts * ratio),
        summary: `${correctCount} / ${p.pairs.length} Paare richtig`,
      };
    }

    case 'cloze': {
      const accepted = Array.from(
        new Set([p.blankAnswer, ...question.acceptedAnswers].filter(Boolean))
      );
      const ok = matchesAcceptedAnswer(state.text ?? '', accepted);
      return {
        correct: ok,
        ratio: ok ? 1 : 0,
        pointsEarned: ok ? maxPts : 0,
        summary: p.blankAnswer,
      };
    }

    case 'odd_one_out': {
      const ok = normalizeText(state.selected ?? '') === normalizeText(p.intruder);
      return {
        correct: ok,
        ratio: ok ? 1 : 0,
        pointsEarned: ok ? maxPts : 0,
        summary: `${p.intruder} (${p.intruderCategory} statt ${p.mainCategory})`,
      };
    }

    case 'fill_blank': {
      const acceptedPrimary = Array.from(
        new Set([p.blankAnswer, ...question.acceptedAnswers].filter(Boolean))
      );
      const primaryOk = matchesAcceptedAnswer(state.text ?? '', acceptedPrimary);
      if (!p.secondaryBlank) {
        return {
          correct: primaryOk,
          ratio: primaryOk ? 1 : 0,
          pointsEarned: primaryOk ? maxPts : 0,
          summary: p.blankAnswer,
        };
      }
      const secondaryOk = matchesAcceptedAnswer(state.secondaryText ?? '', [
        p.secondaryBlank.answer,
      ]);
      const ratio = (primaryOk ? 0.5 : 0) + (secondaryOk ? 0.5 : 0);
      return {
        correct: primaryOk && secondaryOk,
        ratio,
        pointsEarned: roundPoints(maxPts * ratio),
        summary: `${p.blankAnswer} ... ${p.secondaryBlank.answer}`,
      };
    }

    case 'sentence_combine':
    case 'sentence_rewrite': {
      const candidate =
        state.text?.trim() ||
        (state.selectedTokenIndices ?? [])
          .map((idx) => {
            const shuffled = deterministicShuffle(p.wordTokens, question.id);
            return shuffled[idx];
          })
          .filter(Boolean)
          .join(' ');
      const accepted = Array.from(
        new Set([p.targetSentence, ...question.acceptedAnswers].filter(Boolean))
      );
      const ok = matchesAcceptedAnswer(candidate, accepted);
      return {
        correct: ok,
        ratio: ok ? 1 : 0,
        pointsEarned: ok ? maxPts : 0,
        summary: p.targetSentence,
      };
    }

    case 'capitalization': {
      const chosen = new Set(state.capitalizedIndices ?? []);
      let correctWords = 0;
      let totalTargets = 0;
      let wrongExtras = 0;
      p.words.forEach((w, idx) => {
        if (w.shouldCapitalize) {
          totalTargets += 1;
          if (chosen.has(idx)) correctWords += 1;
        } else if (chosen.has(idx)) {
          wrongExtras += 1;
        }
      });
      const ok = correctWords === totalTargets && wrongExtras === 0;
      const ratio =
        totalTargets > 0
          ? Math.max(0, (correctWords - wrongExtras * 0.5) / totalTargets)
          : 1;
      return {
        correct: ok,
        ratio,
        pointsEarned: roundPoints(maxPts * ratio),
        summary: p.correctSentence,
      };
    }

    case 'reading_tf': {
      const ans = state.tfAnswers ?? {};
      let correctCount = 0;
      for (const st of p.statements) {
        if (ans[st.id] === st.answer) correctCount += 1;
      }
      const ratio = p.statements.length > 0 ? correctCount / p.statements.length : 0;
      return {
        correct: correctCount === p.statements.length,
        ratio,
        pointsEarned: roundPoints(maxPts * ratio),
        summary: `${correctCount} / ${p.statements.length} Aussagen richtig`,
      };
    }

    case 'writing_prompt': {
      const words = countWords(state.text ?? '');
      const rubricTotal = p.rubric.reduce((s, r) => s + r.maxPoints, 0);
      const scoredKeys = Object.keys(state.rubricScores ?? {});
      let ratio = 0;
      if (scoredKeys.length > 0 && rubricTotal > 0) {
        const selfSum = p.rubric.reduce(
          (s, r, idx) => s + Math.min(r.maxPoints, state.rubricScores?.[idx] ?? 0),
          0
        );
        ratio = selfSum / rubricTotal;
      } else {
        const wordRatio = Math.min(1, words / Math.max(1, p.minWords));
        const bulletRatio =
          p.bullets.length > 0
            ? (state.checkedBullets?.length ?? 0) / p.bullets.length
            : 1;
        ratio = wordRatio * 0.7 + bulletRatio * 0.3;
      }
      return {
        correct: words >= p.minWords && ratio >= 0.7,
        ratio,
        pointsEarned: roundPoints(maxPts * ratio),
        summary: `${words} Wörter geschrieben (Ziel: ≥ ${p.minWords})`,
      };
    }

    case 'oral_presentation': {
      const rubricTotal = p.rubric.reduce((s, r) => s + r.maxPoints, 0);
      const scoredKeys = Object.keys(state.rubricScores ?? {});
      let ratio = 0;
      if (scoredKeys.length > 0 && rubricTotal > 0) {
        const selfSum = p.rubric.reduce(
          (s, r, idx) => s + Math.min(r.maxPoints, state.rubricScores?.[idx] ?? 0),
          0
        );
        ratio = selfSum / rubricTotal;
      } else {
        ratio =
          p.checklist.length > 0
            ? (state.practicedCards?.length ?? 0) / p.checklist.length
            : 1;
      }
      return {
        correct: ratio >= 0.7,
        ratio,
        pointsEarned: roundPoints(maxPts * ratio),
        summary: `${state.practicedCards?.length ?? 0} / ${p.checklist.length} Karten geübt`,
      };
    }

    case 'math_input': {
      const accepted = Array.from(
        new Set([p.answer, ...question.acceptedAnswers].filter(Boolean))
      );
      const ok = matchesAcceptedAnswer(state.text ?? '', accepted, { isMath: true });
      return {
        correct: ok,
        ratio: ok ? 1 : 0,
        pointsEarned: ok ? maxPts : 0,
        summary: p.answer,
      };
    }
  }
}

interface QuestionCardProps {
  question: PracticeQuestion;
  sectionTitle: string;
  sectionInstruction: string;
  mode: 'training' | 'exam';
  answer: QuestionAnswerState;
  onChange: (next: QuestionAnswerState) => void;
  locked: boolean;
  evaluation: EvaluationResult | null;
  onRequestCheck?: () => void;
}

const PAIR_COLORS = [
  'bg-sky-100 border-sky-400 text-sky-900',
  'bg-rose-100 border-rose-400 text-rose-900',
  'bg-emerald-100 border-emerald-400 text-emerald-900',
  'bg-amber-100 border-amber-400 text-amber-900',
  'bg-violet-100 border-violet-400 text-violet-900',
  'bg-teal-100 border-teal-400 text-teal-900',
];

export function QuestionCard({
  question,
  sectionTitle,
  sectionInstruction,
  mode,
  answer,
  onChange,
  locked,
  evaluation,
  onRequestCheck,
}: QuestionCardProps) {
  const { t, lang } = useI18n();
  const payload = question.interactive;
  const [inputStyle, setInputStyle] = useState<'tap' | 'type'>(
    mode === 'exam' && (payload.type === 'translation' || payload.type === 'fill_blank')
      ? 'type'
      : 'tap'
  );
  const [showHint, setShowHint] = useState(false);
  const [selectedLeftId, setSelectedLeftId] = useState<string | null>(null);
  const [oralCardIdx, setOralCardIdx] = useState(0);
  const activeFieldRef = useRef<'primary' | 'secondary' | 'plural'>('primary');
  const primaryInputRef = useRef<HTMLInputElement | HTMLTextAreaElement | null>(null);
  const secondaryInputRef = useRef<HTMLInputElement | null>(null);

  // Reset local UI states when switching questions
  useEffect(() => {
    setShowHint(false);
    setSelectedLeftId(null);
    setOralCardIdx(0);
    setInputStyle(
      mode === 'exam' && (payload.type === 'translation' || payload.type === 'fill_blank')
        ? 'type'
        : 'tap'
    );
  }, [question.id, mode, payload.type]);

  const insertUmlaut = (char: string) => {
    if (locked) return;
    if (payload.type === 'article_plural') {
      onChange({ ...answer, plural: `${answer.plural ?? ''}${char}` });
      return;
    }
    if (payload.type === 'fill_blank' && activeFieldRef.current === 'secondary') {
      onChange({ ...answer, secondaryText: `${answer.secondaryText ?? ''}${char}` });
      secondaryInputRef.current?.focus();
      return;
    }
    onChange({ ...answer, text: `${answer.text ?? ''}${char}` });
    primaryInputRef.current?.focus();
  };

  // Pre-shuffled options for deterministic rendering
  const translationChoices = useMemo(() => {
    if (payload.type !== 'translation') return [];
    const unique = Array.from(new Set([payload.targetText, ...payload.distractors])).slice(0, 4);
    return deterministicShuffle(unique, question.id);
  }, [payload, question.id]);

  const fillBlankChoices = useMemo(() => {
    if (payload.type !== 'fill_blank') return [];
    if (!payload.distractors.length) return [];
    const unique = Array.from(new Set([payload.blankAnswer, ...payload.distractors])).slice(0, 4);
    return deterministicShuffle(unique, question.id);
  }, [payload, question.id]);

  const matchingRightItems = useMemo(() => {
    if (payload.type !== 'matching') return [];
    return deterministicShuffle(
      payload.pairs.map((p) => p.right),
      question.id
    );
  }, [payload, question.id]);

  const shuffledTokens = useMemo(() => {
    if (payload.type !== 'sentence_combine' && payload.type !== 'sentence_rewrite') return [];
    return deterministicShuffle(payload.wordTokens, question.id);
  }, [payload, question.id]);

  // Keyboard shortcuts (1-4 for tap choices)
  useEffect(() => {
    if (locked) return;
    const handleKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isTyping =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.isContentEditable);

      if (e.key === 'Enter' && onRequestCheck && !e.shiftKey) {
        if (target?.tagName === 'TEXTAREA') return;
        e.preventDefault();
        onRequestCheck();
        return;
      }

      if (isTyping) return;

      const num = Number(e.key);
      if (!Number.isInteger(num) || num < 1 || num > 4) return;

      if (payload.type === 'article_plural') {
        const articles = ['der', 'die', 'das'];
        if (num <= 3) {
          playTap();
          onChange({ ...answer, article: articles[num - 1] });
        }
      } else if (payload.type === 'translation' && inputStyle === 'tap') {
        const choice = translationChoices[num - 1];
        if (choice) {
          playTap();
          onChange({ ...answer, text: choice });
        }
      } else if (payload.type === 'odd_one_out') {
        const choice = payload.options[num - 1];
        if (choice) {
          playTap();
          onChange({ ...answer, selected: choice });
        }
      } else if (
        payload.type === 'fill_blank' &&
        inputStyle === 'tap' &&
        !payload.secondaryBlank &&
        fillBlankChoices.length > 0
      ) {
        const choice = fillBlankChoices[num - 1];
        if (choice) {
          playTap();
          onChange({ ...answer, text: choice });
        }
      }
    };

    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [
    locked,
    payload,
    answer,
    onChange,
    inputStyle,
    translationChoices,
    fillBlankChoices,
    onRequestCheck,
  ]);

  const ttsText = useMemo(() => {
    switch (payload.type) {
      case 'article_plural':
        return `${payload.article} ${payload.noun}`;
      case 'translation':
        return payload.direction === 'de_to_es' ? payload.sourceText : payload.deFull;
      case 'cloze':
        return payload.sentenceWithBlank.replace(
          /_+/g,
          locked ? payload.blankAnswer : answer.text || '...'
        );
      case 'fill_blank':
        return payload.sentenceWithBlank.replace(
          /_+/g,
          locked ? payload.blankAnswer : answer.text || '...'
        );
      case 'sentence_combine':
        return `${payload.sentence1} ${payload.sentence2}`;
      case 'sentence_rewrite':
        return payload.sourceSentence;
      case 'capitalization':
        return payload.correctSentence;
      case 'reading_tf':
        return `${payload.title}. ${payload.passage}`;
      case 'writing_prompt':
        return `${payload.title}. ${payload.scenario}`;
      default:
        return question.prompt;
    }
  }, [payload, locked, answer.text, question.prompt]);

  const canToggleTapType =
    (payload.type === 'translation' && translationChoices.length > 1) ||
    (payload.type === 'cloze' && payload.wordBank.length > 0) ||
    (payload.type === 'fill_blank' && fillBlankChoices.length > 1 && !payload.secondaryBlank) ||
    ((payload.type === 'sentence_combine' || payload.type === 'sentence_rewrite') &&
      payload.wordTokens.length > 0);

  return (
    <div className="animate-pop-in bg-white rounded-3xl border-2 border-slate-200/90 shadow-lg shadow-slate-200/60 overflow-hidden">
      {/* Top Question Meta Strip */}
      <div className="flex flex-wrap items-center justify-between gap-1.5 sm:gap-2 px-3 py-2 sm:px-5 sm:py-3.5 bg-slate-50 border-b border-slate-100">
        <div className="flex items-center gap-1.5 sm:gap-2 min-w-0">
          <span className="px-2 py-0.5 sm:px-2.5 sm:py-1 rounded-full bg-amber-100 text-amber-800 text-[11px] sm:text-xs font-extrabold tracking-wide truncate max-w-[11rem] sm:max-w-none">
            {sectionTitle}
          </span>
          {question.letter && (
            <span className="px-1.5 py-0.5 sm:px-2 rounded-lg bg-slate-200 text-slate-700 text-[11px] sm:text-xs font-bold shrink-0">
              {question.letter})
            </span>
          )}
          <span className="text-[11px] sm:text-xs font-bold text-slate-400 shrink-0">
            {question.points}P
          </span>
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2">
          {canToggleTapType && mode === 'training' && (
            <button
              type="button"
              onClick={() => {
                playTap();
                setInputStyle((s) => (s === 'tap' ? 'type' : 'tap'));
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl text-xs font-bold bg-white border border-slate-200 text-slate-600 hover:bg-slate-100 cursor-pointer"
            >
              {inputStyle === 'tap' ? (
                <>
                  <Keyboard className="w-3.5 h-3.5" /> {t('q.tap')}
                </>
              ) : (
                <>
                  <MousePointerClick className="w-3.5 h-3.5" /> {t('q.choose')}
                </>
              )}
            </button>
          )}

          {payload.type !== 'math_input' && (
            <button
              type="button"
              onClick={() => speakGerman(ttsText)}
              title={t('common.listen')}
              className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl text-xs font-bold bg-sky-50 text-sky-700 border border-sky-200 hover:bg-sky-100 cursor-pointer"
            >
              <Volume2 className="w-3.5 h-3.5" /> {t('q.listen')}
            </button>
          )}

          {mode === 'training' && (question.hint || (payload.type === 'math_input' && payload.steps)) && (
            <button
              type="button"
              onClick={() => {
                playTap();
                setShowHint((h) => !h);
              }}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl text-xs font-bold bg-amber-50 text-amber-700 border border-amber-200 hover:bg-amber-100 cursor-pointer"
            >
              <HelpCircle className="w-3.5 h-3.5" /> {t('q.hint')}
            </button>
          )}
        </div>
      </div>

      {/* Main Content */}
      <div className="p-3.5 sm:p-7 space-y-3 sm:space-y-5">
        {lang === 'es' && sectionInstruction.trim() !== '' && (
          <p className="hidden sm:block text-[11px] font-extrabold uppercase tracking-wide text-amber-700">
            {t('q.instructionNote')}
          </p>
        )}
        <p className="text-xs sm:text-sm font-semibold text-slate-500 leading-snug">{sectionInstruction}</p>

        {question.leadIn && (
          <p className="text-xs sm:text-sm font-bold text-slate-700 bg-slate-50 px-3 py-1.5 sm:px-3.5 sm:py-2 rounded-xl border border-slate-200">
            {question.leadIn}
          </p>
        )}

        {showHint && mode === 'training' && (
          <div className="flex items-start gap-2 px-3 py-2 sm:px-4 sm:py-3 rounded-2xl bg-amber-50 border border-amber-200 text-amber-900 text-xs sm:text-sm font-semibold">
            <Sparkles className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />
            <div>
              {question.hint && <p>{question.hint}</p>}
              {payload.type === 'math_input' && payload.steps && (
                <p className="mt-1 whitespace-pre-line">{payload.steps}</p>
              )}
            </div>
          </div>
        )}

        {/* 1. ARTICLE & PLURAL */}
        {payload.type === 'article_plural' && (
          <div className="space-y-3 sm:space-y-5">
            <div className="text-center py-3 px-3 sm:py-4 sm:px-4 rounded-2xl bg-slate-50 border border-slate-200">
              <p
                className={`font-display font-bold text-slate-800 whitespace-nowrap ${
                  payload.noun.length >= 15
                    ? 'text-xl sm:text-3xl'
                    : payload.noun.length >= 11
                      ? 'text-2xl sm:text-4xl'
                      : 'text-3xl sm:text-4xl'
                }`}
              >
                <span className="text-slate-400 mr-2">{answer.article || '___'}</span>
                {payload.noun}
              </p>
              {payload.showSpanishHint && payload.es && (
                <p className="mt-1 sm:mt-2 text-xs sm:text-sm font-bold text-slate-500">({payload.es})</p>
              )}
            </div>

            <div className="grid grid-cols-3 gap-3">
              {(
                [
                  {
                    art: 'der',
                    label: 'der',
                    sub: 'Maskulin (1)',
                    idle: 'bg-sky-50 border-sky-200 border-b-sky-300 text-sky-800 hover:bg-sky-100',
                    active: 'bg-sky-500 border-sky-600 border-b-sky-700 text-white shadow-md',
                  },
                  {
                    art: 'die',
                    label: 'die',
                    sub: 'Feminin (2)',
                    idle: 'bg-rose-50 border-rose-200 border-b-rose-300 text-rose-800 hover:bg-rose-100',
                    active: 'bg-rose-500 border-rose-600 border-b-rose-700 text-white shadow-md',
                  },
                  {
                    art: 'das',
                    label: 'das',
                    sub: 'Neutrum (3)',
                    idle: 'bg-emerald-50 border-emerald-200 border-b-emerald-300 text-emerald-800 hover:bg-emerald-100',
                    active: 'bg-emerald-500 border-emerald-600 border-b-emerald-700 text-white shadow-md',
                  },
                ] as const
              ).map((btn) => {
                const isSelected = answer.article === btn.art;
                return (
                  <button
                    key={btn.art}
                    type="button"
                    disabled={locked}
                    onClick={() => {
                      playTap();
                      onChange({ ...answer, article: btn.art });
                    }}
                    className={`arcade-btn py-4 px-3 rounded-2xl border-2 border-b-4 text-center cursor-pointer disabled:cursor-default ${
                      isSelected ? btn.active : btn.idle
                    }`}
                  >
                    <div className="text-2xl font-display font-bold">{btn.label}</div>
                    <div className="text-xs font-bold opacity-80 mt-0.5">{btn.sub}</div>
                  </button>
                );
              })}
            </div>

            {payload.includePlural && payload.plural && payload.plural !== '—' && (
              <div className="space-y-2.5 pt-2">
                <label className="block text-sm font-bold text-slate-600">
                  Plural (die ...):
                </label>
                <input
                  type="text"
                  disabled={locked}
                  value={answer.plural ?? ''}
                  onFocus={() => {
                    activeFieldRef.current = 'plural';
                  }}
                  onChange={(e) => onChange({ ...answer, plural: e.target.value })}
                  placeholder="z.B. die Bücher"
                  className="w-full px-4 py-3 rounded-2xl border-2 border-slate-200 focus:border-amber-400 focus:outline-none text-lg font-bold text-slate-800"
                />
                {!locked && <UmlautBar onInsert={insertUmlaut} />}
              </div>
            )}
          </div>
        )}

        {/* 2. TRANSLATION */}
        {payload.type === 'translation' && (
          <div className="space-y-5">
            <div className="text-center py-5 px-4 rounded-2xl bg-gradient-to-br from-sky-50 to-amber-50 border border-slate-200">
              <span className="inline-block px-2.5 py-0.5 rounded-full bg-white text-xs font-extrabold text-slate-500 border border-slate-200 mb-2">
                {payload.direction === 'es_to_de'
                  ? 'Spanisch → Deutsch'
                  : 'Deutsch → Spanisch'}
              </span>
              <p className="text-2xl sm:text-3xl font-display font-bold text-slate-800">
                {payload.sourceText}
              </p>
            </div>

            {inputStyle === 'tap' && translationChoices.length > 1 ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {translationChoices.map((opt, idx) => {
                  const selected = answer.text === opt;
                  return (
                    <button
                      key={opt}
                      type="button"
                      disabled={locked}
                      onClick={() => {
                        playTap();
                        onChange({ ...answer, text: opt });
                      }}
                      className={`arcade-btn flex items-center gap-3 p-4 rounded-2xl border-2 border-b-4 text-left font-bold cursor-pointer disabled:cursor-default ${
                        selected
                          ? 'bg-amber-400 border-amber-500 border-b-amber-600 text-slate-900'
                          : 'bg-white border-slate-200 border-b-slate-300 text-slate-800 hover:bg-amber-50'
                      }`}
                    >
                      <span className="w-7 h-7 rounded-lg bg-slate-100 text-slate-600 text-xs font-extrabold flex items-center justify-center shrink-0">
                        {idx + 1}
                      </span>
                      <span className="text-base">{opt}</span>
                    </button>
                  );
                })}
              </div>
            ) : (
              <div className="space-y-3">
                <input
                  ref={(el) => {
                    primaryInputRef.current = el;
                  }}
                  type="text"
                  disabled={locked}
                  value={answer.text ?? ''}
                  onChange={(e) => onChange({ ...answer, text: e.target.value })}
                  placeholder={
                    payload.direction === 'es_to_de' ? t('q.answerDe') : t('q.answerEs')
                  }
                  className="w-full px-4 py-3.5 rounded-2xl border-2 border-slate-200 focus:border-amber-400 focus:outline-none text-lg font-bold text-slate-800"
                />
                {!locked && <UmlautBar onInsert={insertUmlaut} />}
              </div>
            )}
          </div>
        )}

        {/* 3. MATCHING */}
        {payload.type === 'matching' && (
          <div className="space-y-3">
            <p className="text-xs font-bold text-slate-500">
              {t('q.matchHow')}
            </p>
            <div className="grid grid-cols-2 gap-2 sm:gap-3">
              {/* Left German Column */}
              <div className="space-y-2 sm:space-y-2.5">
                {payload.pairs.map((pair, idx) => {
                  const pairedRight = answer.pairs?.[pair.id];
                  const isSelected = selectedLeftId === pair.id;
                  const colorClass = pairedRight
                    ? PAIR_COLORS[idx % PAIR_COLORS.length]
                    : isSelected
                      ? 'bg-amber-100 border-amber-400 text-amber-950 ring-2 ring-amber-300'
                      : 'bg-white border-slate-200 border-b-slate-300 text-slate-800 hover:bg-slate-50';
                  const pairOk = locked && pairedRight === pair.right;
                  const pairWrong = locked && pairedRight !== pair.right;

                  return (
                    <div
                      key={pair.id}
                      className={`flex items-center justify-between gap-1 sm:gap-2 px-2 py-2 sm:px-3.5 sm:py-3 rounded-xl sm:rounded-2xl border-2 border-b-4 transition ${
                        locked
                          ? pairOk
                            ? 'bg-emerald-50 border-emerald-400 text-emerald-900'
                            : pairWrong
                              ? 'bg-rose-50 border-rose-400 text-rose-900'
                              : colorClass
                          : colorClass
                      }`}
                    >
                      <button
                        type="button"
                        disabled={locked}
                        onClick={() => {
                          playTap();
                          if (pairedRight) {
                            const nextPairs = { ...(answer.pairs ?? {}) };
                            delete nextPairs[pair.id];
                            onChange({ ...answer, pairs: nextPairs });
                            setSelectedLeftId(pair.id);
                          } else {
                            setSelectedLeftId(isSelected ? null : pair.id);
                          }
                        }}
                        className="flex items-center gap-1.5 sm:gap-2.5 flex-1 min-w-0 text-left text-xs sm:text-sm font-bold cursor-pointer disabled:cursor-default leading-tight"
                      >
                        <span className="w-5 h-5 sm:w-6 sm:h-6 rounded-full bg-white/80 text-[11px] sm:text-xs font-extrabold flex items-center justify-center border border-current/20 shrink-0">
                          {idx + 1}
                        </span>
                        <span className="break-normal">{pair.left}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => speakGerman(pair.left)}
                        aria-label={`${pair.left} anhören`}
                        className="p-1 sm:p-1.5 rounded-lg hover:bg-white/70 text-slate-500 cursor-pointer shrink-0"
                      >
                        <Volume2 className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                      </button>
                    </div>
                  );
                })}
              </div>

              {/* Right Spanish Column */}
              <div className="space-y-2 sm:space-y-2.5">
                {matchingRightItems.map((rightText) => {
                  const matchedLeftIdx = payload.pairs.findIndex(
                    (p) => answer.pairs?.[p.id] === rightText
                  );
                  const isMatched = matchedLeftIdx >= 0;
                  const colorClass = isMatched
                    ? PAIR_COLORS[matchedLeftIdx % PAIR_COLORS.length]
                    : selectedLeftId
                      ? 'bg-amber-50/70 border-amber-300 border-b-amber-400 text-slate-800 hover:bg-amber-100'
                      : 'bg-white border-slate-200 border-b-slate-300 text-slate-700 hover:bg-slate-50';

                  return (
                    <button
                      key={rightText}
                      type="button"
                      disabled={locked}
                      onClick={() => {
                        playTap();
                        const nextPairs = { ...(answer.pairs ?? {}) };
                        // If already matched to another left, unassign that first
                        for (const [k, v] of Object.entries(nextPairs)) {
                          if (v === rightText) {
                            delete nextPairs[k];
                          }
                        }
                        if (selectedLeftId) {
                          nextPairs[selectedLeftId] = rightText;
                          onChange({ ...answer, pairs: nextPairs });
                          // Auto-advance selection to next unmatched left item
                          const nextUnmatched = payload.pairs.find(
                            (p) => p.id !== selectedLeftId && !nextPairs[p.id]
                          );
                          setSelectedLeftId(nextUnmatched?.id ?? null);
                        } else if (isMatched) {
                          onChange({ ...answer, pairs: nextPairs });
                        }
                      }}
                      className={`arcade-btn w-full flex items-center justify-between gap-1.5 sm:gap-2 px-2.5 py-2 sm:px-3.5 sm:py-3 rounded-xl sm:rounded-2xl border-2 border-b-4 text-left text-xs sm:text-sm font-bold leading-tight cursor-pointer disabled:cursor-default ${colorClass}`}
                    >
                      <span className="break-normal">{rightText}</span>
                      {isMatched && (
                        <span className="w-5 h-5 sm:w-6 sm:h-6 rounded-full bg-white/85 text-[11px] sm:text-xs font-extrabold flex items-center justify-center border border-current/20 shrink-0">
                          {matchedLeftIdx + 1}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* 4. CLOZE */}
        {payload.type === 'cloze' && (
          <div className="space-y-5">
            <div className="p-5 rounded-2xl bg-slate-50 border border-slate-200 text-lg sm:text-xl font-bold text-slate-800 leading-relaxed">
              {payload.sentenceWithBlank.split(/_+/).map((part, idx, arr) => (
                <span key={idx}>
                  {part}
                  {idx < arr.length - 1 && (
                    <span
                      className={`inline-block mx-1.5 px-3 py-0.5 rounded-xl border-2 min-w-[6rem] text-center ${
                        answer.text
                          ? 'bg-amber-100 border-amber-400 text-amber-950'
                          : 'bg-white border-dashed border-slate-300 text-slate-400'
                      }`}
                    >
                      {answer.text || '______'}
                    </span>
                  )}
                </span>
              ))}
              {payload.esHint && (
                <p className="mt-2 text-sm font-semibold text-slate-500">
                  Bedeutung: {payload.esHint}
                </p>
              )}
            </div>

            {inputStyle === 'tap' && payload.wordBank.length > 0 ? (
              <div className="flex flex-wrap gap-2.5">
                {payload.wordBank.map((word) => {
                  const selected = answer.text === word;
                  return (
                    <button
                      key={word}
                      type="button"
                      disabled={locked}
                      onClick={() => {
                        playTap();
                        onChange({ ...answer, text: word });
                      }}
                      className={`arcade-btn px-4 py-2.5 rounded-2xl border-2 border-b-4 font-bold text-base cursor-pointer disabled:cursor-default ${
                        selected
                          ? 'bg-amber-400 border-amber-500 border-b-amber-600 text-slate-900'
                          : 'bg-white border-slate-200 border-b-slate-300 text-slate-800 hover:bg-amber-50'
                      }`}
                    >
                      {word}
                    </button>
                  );
                })}
              </div>
            ) : (
              <div className="space-y-3">
                <input
                  ref={(el) => {
                    primaryInputRef.current = el;
                  }}
                  type="text"
                  disabled={locked}
                  value={answer.text ?? ''}
                  onChange={(e) => onChange({ ...answer, text: e.target.value })}
                  placeholder="Passendes Wort tippen..."
                  className="w-full px-4 py-3.5 rounded-2xl border-2 border-slate-200 focus:border-amber-400 focus:outline-none text-lg font-bold text-slate-800"
                />
                {!locked && <UmlautBar onInsert={insertUmlaut} />}
              </div>
            )}
          </div>
        )}

        {/* 5. ODD ONE OUT */}
        {payload.type === 'odd_one_out' && (
          <div className="space-y-4">
            <p className="text-base font-bold text-slate-700">
              Welches Wort passt <span className="text-rose-600 underline">nicht</span> dazu?
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {payload.options.map((opt, idx) => {
                const isSelected = answer.selected === opt;
                const isIntruder = opt === payload.intruder;
                let cls =
                  'bg-white border-slate-200 border-b-slate-300 text-slate-800 hover:bg-rose-50/70';
                if (locked) {
                  if (isIntruder) {
                    cls = 'bg-emerald-100 border-emerald-500 border-b-emerald-600 text-emerald-950';
                  } else if (isSelected) {
                    cls = 'bg-rose-100 border-rose-500 border-b-rose-600 text-rose-950';
                  }
                } else if (isSelected) {
                  cls = 'bg-rose-500 border-rose-600 border-b-rose-700 text-white';
                }

                return (
                  <button
                    key={opt}
                    type="button"
                    disabled={locked}
                    onClick={() => {
                      playTap();
                      onChange({ ...answer, selected: opt });
                    }}
                    className={`arcade-btn flex items-center justify-between gap-3 p-4 rounded-2xl border-2 border-b-4 font-bold text-left cursor-pointer disabled:cursor-default ${cls}`}
                  >
                    <div className="flex items-center gap-3">
                      <span className="w-7 h-7 rounded-lg bg-black/10 text-xs font-extrabold flex items-center justify-center shrink-0">
                        {idx + 1}
                      </span>
                      <span className="text-base">{opt}</span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* 6. FILL BLANK */}
        {payload.type === 'fill_blank' && (
          <div className="space-y-5">
            <div className="p-5 rounded-2xl bg-slate-50 border border-slate-200 text-lg sm:text-xl font-bold text-slate-800 leading-relaxed">
              {payload.sentenceWithBlank.split(/_+/).map((part, idx, arr) => (
                <span key={idx}>
                  {part}
                  {idx < arr.length - 1 && (
                    <span className="inline-block mx-1.5 px-3 py-0.5 rounded-xl border-2 bg-amber-100 border-amber-400 text-amber-950 min-w-[5rem] text-center">
                      {idx === 0
                        ? answer.text || '______'
                        : answer.secondaryText || '______'}
                    </span>
                  )}
                </span>
              ))}
              {payload.cue && (
                <div className="mt-2.5">
                  <span className="inline-block px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-800 text-xs font-extrabold">
                    {t('q.hintLabel', { cue: payload.cue })}
                  </span>
                </div>
              )}
            </div>

            {!payload.secondaryBlank &&
            inputStyle === 'tap' &&
            fillBlankChoices.length > 1 ? (
              <div className="grid grid-cols-2 gap-3">
                {fillBlankChoices.map((opt, idx) => {
                  const selected = answer.text === opt;
                  return (
                    <button
                      key={opt}
                      type="button"
                      disabled={locked}
                      onClick={() => {
                        playTap();
                        onChange({ ...answer, text: opt });
                      }}
                      className={`arcade-btn flex items-center gap-3 p-3.5 rounded-2xl border-2 border-b-4 font-bold text-left cursor-pointer disabled:cursor-default ${
                        selected
                          ? 'bg-amber-400 border-amber-500 border-b-amber-600 text-slate-900'
                          : 'bg-white border-slate-200 border-b-slate-300 text-slate-800 hover:bg-amber-50'
                      }`}
                    >
                      <span className="w-7 h-7 rounded-lg bg-slate-100 text-slate-600 text-xs font-extrabold flex items-center justify-center shrink-0">
                        {idx + 1}
                      </span>
                      <span>{opt}</span>
                    </button>
                  );
                })}
              </div>
            ) : (
              <div className="space-y-3">
                <div className={payload.secondaryBlank ? 'grid sm:grid-cols-2 gap-3' : ''}>
                  <div>
                    {payload.secondaryBlank && (
                      <label className="block text-xs font-extrabold uppercase tracking-wide text-slate-500 mb-1">
                        1. Lücke (Hilfsverb / Position 2)
                      </label>
                    )}
                    <input
                      ref={(el) => {
                        primaryInputRef.current = el;
                      }}
                      type="text"
                      disabled={locked}
                      value={answer.text ?? ''}
                      onFocus={() => {
                        activeFieldRef.current = 'primary';
                      }}
                      onChange={(e) => onChange({ ...answer, text: e.target.value })}
                      placeholder={t('q.typeAnswer')}
                      className="w-full px-4 py-3 rounded-2xl border-2 border-slate-200 focus:border-amber-400 focus:outline-none text-lg font-bold text-slate-800"
                    />
                  </div>
                  {payload.secondaryBlank && (
                    <div>
                      <label className="block text-xs font-extrabold uppercase tracking-wide text-slate-500 mb-1">
                        2. Lücke ({payload.secondaryBlank.label})
                      </label>
                      <input
                        ref={secondaryInputRef}
                        type="text"
                        disabled={locked}
                        value={answer.secondaryText ?? ''}
                        onFocus={() => {
                          activeFieldRef.current = 'secondary';
                        }}
                        onChange={(e) =>
                          onChange({ ...answer, secondaryText: e.target.value })
                        }
                        placeholder={payload.secondaryBlank.label}
                        className="w-full px-4 py-3 rounded-2xl border-2 border-slate-200 focus:border-amber-400 focus:outline-none text-lg font-bold text-slate-800"
                      />
                    </div>
                  )}
                </div>
                {!locked && <UmlautBar onInsert={insertUmlaut} />}
              </div>
            )}
          </div>
        )}

        {/* 7 & 8. SENTENCE COMBINE / SENTENCE REWRITE */}
        {(payload.type === 'sentence_combine' || payload.type === 'sentence_rewrite') && (
          <div className="space-y-4">
            <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-2">
              {payload.type === 'sentence_combine' ? (
                <>
                  <p className="text-base font-bold text-slate-800">{payload.sentence1}</p>
                  <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-100 text-amber-800 text-xs font-extrabold">
                    {t('q.connectWith')} <span className="text-sm underline">{payload.connector}</span>
                  </div>
                  <p className="text-base font-bold text-slate-800">{payload.sentence2}</p>
                </>
              ) : (
                <>
                  <p className="text-base font-bold text-slate-800">{payload.sourceSentence}</p>
                  {payload.cue && (
                    <span className="inline-block px-3 py-1 rounded-full bg-amber-100 text-amber-800 text-xs font-extrabold">
                      {t('q.taskLabel', { cue: payload.cue })}
                    </span>
                  )}
                </>
              )}
            </div>

            {inputStyle === 'tap' && shuffledTokens.length > 0 ? (
              <div className="space-y-3">
                {/* Answer Tray */}
                <div className="min-h-[4rem] p-3.5 rounded-2xl bg-amber-50/70 border-2 border-dashed border-amber-300 flex flex-wrap gap-2 items-center">
                  {(answer.selectedTokenIndices ?? []).length === 0 ? (
                    <span className="text-sm font-semibold text-amber-700/70">
                      {t('q.tapOrder')}
                    </span>
                  ) : (
                    (answer.selectedTokenIndices ?? []).map((tokIdx, pos) => (
                      <button
                        key={`${tokIdx}-${pos}`}
                        type="button"
                        disabled={locked}
                        onClick={() => {
                          playTap();
                          const next = (answer.selectedTokenIndices ?? []).filter(
                            (_, i) => i !== pos
                          );
                          onChange({
                            ...answer,
                            selectedTokenIndices: next,
                            text: next.map((i) => shuffledTokens[i]).join(' '),
                          });
                        }}
                        className="arcade-btn px-3 py-1.5 rounded-xl bg-amber-400 border-2 border-amber-500 border-b-4 text-slate-900 font-bold text-sm cursor-pointer disabled:cursor-default"
                      >
                        {shuffledTokens[tokIdx]}
                      </button>
                    ))
                  )}
                </div>

                {/* Word Bank */}
                <div className="flex flex-wrap gap-2">
                  {shuffledTokens.map((tok, idx) => {
                    const used = (answer.selectedTokenIndices ?? []).includes(idx);
                    return (
                      <button
                        key={`${tok}-${idx}`}
                        type="button"
                        disabled={locked || used}
                        onClick={() => {
                          playTap();
                          const next = [...(answer.selectedTokenIndices ?? []), idx];
                          onChange({
                            ...answer,
                            selectedTokenIndices: next,
                            text: next.map((i) => shuffledTokens[i]).join(' '),
                          });
                        }}
                        className={`arcade-btn px-3.5 py-2 rounded-xl border-2 border-b-4 font-bold text-sm cursor-pointer ${
                          used
                            ? 'bg-slate-100 border-slate-200 text-slate-300 cursor-default'
                            : 'bg-white border-slate-200 border-b-slate-300 text-slate-800 hover:bg-sky-50'
                        }`}
                      >
                        {tok}
                      </button>
                    );
                  })}
                  {!locked && (answer.selectedTokenIndices?.length ?? 0) > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        playTap();
                        onChange({ ...answer, selectedTokenIndices: [], text: '' });
                      }}
                      className="inline-flex items-center gap-1 px-3 py-2 rounded-xl text-xs font-bold text-slate-500 hover:bg-slate-100 cursor-pointer"
                    >
                      <RotateCcw className="w-3.5 h-3.5" /> Neu
                    </button>
                  )}
                </div>
              </div>
            ) : (
              <div className="space-y-3">
                <input
                  ref={(el) => {
                    primaryInputRef.current = el;
                  }}
                  type="text"
                  disabled={locked}
                  value={answer.text ?? ''}
                  onChange={(e) => onChange({ ...answer, text: e.target.value })}
                  placeholder={t('q.writeSentence')}
                  className="w-full px-4 py-3.5 rounded-2xl border-2 border-slate-200 focus:border-amber-400 focus:outline-none text-base font-bold text-slate-800"
                />
                {!locked && <UmlautBar onInsert={insertUmlaut} />}
              </div>
            )}
          </div>
        )}

        {/* 9. CAPITALIZATION */}
        {payload.type === 'capitalization' && (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <p className="text-sm font-bold text-slate-600">
                {t('q.capHow')}
              </p>
              <span className="px-3 py-1 rounded-full bg-amber-100 text-amber-800 text-xs font-extrabold">
                {(answer.capitalizedIndices ?? []).length} / {payload.capitalizeCount} markiert
              </span>
            </div>

            <div className="p-5 rounded-2xl bg-slate-50 border border-slate-200 flex flex-wrap gap-2.5">
              {payload.words.map((w, idx) => {
                const isCap = (answer.capitalizedIndices ?? []).includes(idx);
                const display = isCap
                  ? w.lower.charAt(0).toUpperCase() + w.lower.slice(1)
                  : w.lower;

                let cls = isCap
                  ? 'bg-amber-400 border-amber-500 border-b-amber-600 text-slate-900 scale-105'
                  : 'bg-white border-slate-200 border-b-slate-300 text-slate-700 hover:bg-amber-50';

                if (locked) {
                  if (w.shouldCapitalize && isCap) {
                    cls = 'bg-emerald-100 border-emerald-500 text-emerald-900';
                  } else if (w.shouldCapitalize && !isCap) {
                    cls = 'bg-rose-100 border-rose-500 text-rose-900 underline';
                  } else if (!w.shouldCapitalize && isCap) {
                    cls = 'bg-rose-100 border-rose-400 text-rose-900 line-through';
                  }
                }

                return (
                  <button
                    key={idx}
                    type="button"
                    disabled={locked}
                    onClick={() => {
                      playTap();
                      const current = new Set(answer.capitalizedIndices ?? []);
                      if (current.has(idx)) current.delete(idx);
                      else current.add(idx);
                      onChange({ ...answer, capitalizedIndices: Array.from(current) });
                    }}
                    className={`arcade-btn px-3.5 py-2 rounded-xl border-2 border-b-4 text-base font-bold transition cursor-pointer disabled:cursor-default ${cls}`}
                  >
                    {locked && w.shouldCapitalize ? w.correct : display}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* 10. READING T/F */}
        {payload.type === 'reading_tf' && (
          <div className="space-y-5">
            <div className="p-5 rounded-2xl bg-sky-50/70 border-2 border-sky-100 space-y-2">
              <h3 className="font-display text-lg font-bold text-sky-950">{payload.title}</h3>
              <p className="text-slate-700 leading-relaxed font-medium whitespace-pre-line">
                {payload.passage}
              </p>
            </div>

            <div className="space-y-3">
              {payload.statements.map((st, idx) => {
                const chosen = answer.tfAnswers?.[st.id];
                const isCorrect = locked && chosen === st.answer;
                const isWrong = locked && chosen !== st.answer;
                return (
                  <div
                    key={st.id}
                    className={`p-4 rounded-2xl border-2 transition space-y-3 ${
                      isCorrect
                        ? 'bg-emerald-50 border-emerald-300'
                        : isWrong
                          ? 'bg-rose-50 border-rose-300'
                          : 'bg-white border-slate-200'
                    }`}
                  >
                    <p className="font-bold text-slate-800">
                      <span className="text-slate-400 mr-2">{idx + 1}.</span>
                      {st.statement}
                    </p>
                    <div className="grid grid-cols-2 gap-2.5">
                      {(['Richtig', 'Falsch'] as const).map((opt) => {
                        const active = chosen === opt;
                        const btnStyle =
                          opt === 'Richtig'
                            ? active
                              ? 'bg-emerald-500 border-emerald-600 border-b-emerald-700 text-white'
                              : 'bg-emerald-50 border-emerald-200 border-b-emerald-300 text-emerald-800 hover:bg-emerald-100'
                            : active
                              ? 'bg-rose-500 border-rose-600 border-b-rose-700 text-white'
                              : 'bg-rose-50 border-rose-200 border-b-rose-300 text-rose-800 hover:bg-rose-100';
                        return (
                          <button
                            key={opt}
                            type="button"
                            disabled={locked}
                            onClick={() => {
                              playTap();
                              onChange({
                                ...answer,
                                tfAnswers: { ...(answer.tfAnswers ?? {}), [st.id]: opt },
                              });
                            }}
                            className={`arcade-btn py-2.5 px-3 rounded-xl border-2 border-b-4 font-extrabold text-sm cursor-pointer disabled:cursor-default ${btnStyle}`}
                          >
                            {opt === 'Richtig' ? t('q.true') : t('q.false')}
                          </button>
                        );
                      })}
                    </div>
                    {locked && st.reason && (
                      <p className="text-xs font-bold text-slate-600">
                        {t('q.reason', {
                          answer: st.answer === 'Richtig' ? t('q.true') : t('q.false'),
                        })}{' '}
                        {st.reason}
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* 11. WRITING PROMPT */}
        {payload.type === 'writing_prompt' && (
          <div className="space-y-4">
            <div className="p-4 rounded-2xl bg-amber-50/70 border border-amber-200 space-y-2">
              <h3 className="font-display text-lg font-bold text-amber-950">{payload.title}</h3>
              <p className="text-sm font-semibold text-slate-700">{payload.scenario}</p>
            </div>

            <div className="space-y-2">
              <p className="text-xs font-extrabold uppercase tracking-wide text-slate-400">
                Leitpunkte (abhaken, wenn erledigt):
              </p>
              {payload.bullets.map((bullet, idx) => {
                const checked = (answer.checkedBullets ?? []).includes(idx);
                return (
                  <button
                    key={idx}
                    type="button"
                    disabled={locked}
                    onClick={() => {
                      playTap();
                      const set = new Set(answer.checkedBullets ?? []);
                      if (set.has(idx)) set.delete(idx);
                      else set.add(idx);
                      onChange({ ...answer, checkedBullets: Array.from(set) });
                    }}
                    className={`w-full flex items-start gap-2.5 px-3.5 py-2.5 rounded-xl border text-left text-sm font-semibold transition cursor-pointer ${
                      checked
                        ? 'bg-emerald-50 border-emerald-300 text-emerald-900 line-through'
                        : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    <CheckCircle2
                      className={`w-4 h-4 shrink-0 mt-0.5 ${
                        checked ? 'text-emerald-500' : 'text-slate-300'
                      }`}
                    />
                    <span>{bullet}</span>
                  </button>
                );
              })}
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs font-extrabold">
                <span className="text-slate-500">Dein Text:</span>
                <span
                  className={
                    countWords(answer.text ?? '') >= payload.minWords
                      ? 'text-emerald-600'
                      : 'text-amber-600'
                  }
                >
                  {countWords(answer.text ?? '')} / {payload.minWords} Wörter
                </span>
              </div>
              <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
                <div
                  className={`h-full transition-all ${
                    countWords(answer.text ?? '') >= payload.minWords
                      ? 'bg-emerald-500'
                      : 'bg-amber-400'
                  }`}
                  style={{
                    width: `${Math.min(
                      100,
                      (countWords(answer.text ?? '') / Math.max(1, payload.minWords)) * 100
                    )}%`,
                  }}
                />
              </div>
              <textarea
                ref={(el) => {
                  primaryInputRef.current = el;
                }}
                rows={6}
                disabled={locked}
                value={answer.text ?? ''}
                onChange={(e) => onChange({ ...answer, text: e.target.value })}
                placeholder="Liebe/r ..., ..."
                className="w-full p-4 rounded-2xl border-2 border-slate-200 focus:border-amber-400 focus:outline-none text-base font-medium text-slate-800 leading-relaxed"
              />
              {!locked && <UmlautBar onInsert={insertUmlaut} />}
            </div>

            {payload.rubric.length > 0 && (
              <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-2.5">
                <p className="text-xs font-extrabold uppercase tracking-wide text-slate-500">
                  Selbst-Check (Punkte einschätzen):
                </p>
                {payload.rubric.map((r, idx) => {
                  const val = answer.rubricScores?.[idx] ?? 0;
                  return (
                    <div key={idx} className="flex items-center justify-between gap-3 text-sm">
                      <span className="font-semibold text-slate-700">{r.label}</span>
                      <div className="flex items-center gap-1">
                        {Array.from({ length: r.maxPoints + 1 }).map((_, pts) => (
                          <button
                            key={pts}
                            type="button"
                            disabled={locked}
                            onClick={() => {
                              playTap();
                              onChange({
                                ...answer,
                                rubricScores: { ...(answer.rubricScores ?? {}), [idx]: pts },
                              });
                            }}
                            className={`w-7 h-7 rounded-lg text-xs font-extrabold cursor-pointer ${
                              val === pts
                                ? 'bg-amber-400 text-slate-900'
                                : 'bg-white border border-slate-200 text-slate-500 hover:bg-amber-50'
                            }`}
                          >
                            {pts}
                          </button>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* 12. ORAL PRESENTATION */}
        {payload.type === 'oral_presentation' && (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <span className="px-3 py-1 rounded-full bg-sky-100 text-sky-800 text-sm font-extrabold">
                Land: {payload.country}
              </span>
              <span className="text-xs font-bold text-slate-500">
                Karte {oralCardIdx + 1} / {payload.checklist.length}
              </span>
            </div>

            {payload.checklist[oralCardIdx] && (
              <div className="p-6 rounded-2xl bg-gradient-to-br from-sky-50 to-emerald-50 border-2 border-sky-200 space-y-3 text-center">
                <span className="inline-block px-3 py-0.5 rounded-full bg-white text-sky-700 text-xs font-extrabold border border-sky-200">
                  Punkt {payload.checklist[oralCardIdx].number}: {payload.checklist[oralCardIdx].topic}
                </span>
                <p className="text-lg font-bold text-slate-800">
                  {payload.checklist[oralCardIdx].prompt}
                </p>
                <div className="flex items-center justify-center gap-3 pt-2">
                  <button
                    type="button"
                    disabled={oralCardIdx === 0}
                    onClick={() => {
                      playTap();
                      setOralCardIdx((i) => Math.max(0, i - 1));
                    }}
                    className="p-2 rounded-xl bg-white border border-slate-200 disabled:opacity-40 cursor-pointer"
                  >
                    <ChevronLeft className="w-5 h-5" />
                  </button>
                  <button
                    type="button"
                    disabled={locked}
                    onClick={() => {
                      playTap();
                      const set = new Set(answer.practicedCards ?? []);
                      if (set.has(oralCardIdx)) set.delete(oralCardIdx);
                      else set.add(oralCardIdx);
                      onChange({ ...answer, practicedCards: Array.from(set) });
                    }}
                    className={`arcade-btn px-4 py-2 rounded-xl border-2 border-b-4 text-sm font-extrabold cursor-pointer ${
                      (answer.practicedCards ?? []).includes(oralCardIdx)
                        ? 'bg-emerald-500 border-emerald-600 border-b-emerald-700 text-white'
                        : 'bg-white border-slate-200 border-b-slate-300 text-slate-700'
                    }`}
                  >
                    {(answer.practicedCards ?? []).includes(oralCardIdx)
                      ? 'Geübt!'
                      : 'Als geübt markieren'}
                  </button>
                  <button
                    type="button"
                    disabled={oralCardIdx >= payload.checklist.length - 1}
                    onClick={() => {
                      playTap();
                      setOralCardIdx((i) => Math.min(payload.checklist.length - 1, i + 1));
                    }}
                    className="p-2 rounded-xl bg-white border border-slate-200 disabled:opacity-40 cursor-pointer"
                  >
                    <ChevronRight className="w-5 h-5" />
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {/* 13. MATH INPUT */}
        {payload.type === 'math_input' && (
          <div className="space-y-4">
            <p className="text-lg font-bold text-slate-800 whitespace-pre-line">
              {payload.prompt}
            </p>
            {(payload.figure || question.figure) && (
              <FigureRenderer figure={(payload.figure ?? question.figure)!} />
            )}
            <input
              ref={(el) => {
                primaryInputRef.current = el;
              }}
              type="text"
              disabled={locked}
              value={answer.text ?? ''}
              onChange={(e) => onChange({ ...answer, text: e.target.value })}
              placeholder="Ergebnis eingeben (z.B. 12,5)"
              className="w-full px-4 py-3.5 rounded-2xl border-2 border-slate-200 focus:border-sky-400 focus:outline-none text-xl font-bold text-slate-800"
            />
          </div>
        )}

        {/* Instant Feedback Banner (Training Mode after Check) */}
        {evaluation && (
          <div
            className={`animate-pop-in p-4 rounded-2xl border-2 flex items-start gap-3 ${
              evaluation.correct
                ? 'bg-emerald-50 border-emerald-300 text-emerald-950'
                : 'bg-rose-50 border-rose-300 text-rose-950'
            }`}
          >
            {evaluation.correct ? (
              <CheckCircle2 className="w-6 h-6 text-emerald-500 shrink-0 mt-0.5" />
            ) : (
              <XCircle className="w-6 h-6 text-rose-500 shrink-0 mt-0.5" />
            )}
            <div className="space-y-1 text-sm">
              <p className="font-extrabold text-base">
                {evaluation.correct ? 'Super gemacht!' : 'Fast! Schau dir die Lösung an:'}
              </p>
              <p className="font-bold">Lösung: {evaluation.summary}</p>
              {question.explanation && (
                <p className="text-slate-700 font-semibold">{question.explanation}</p>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
