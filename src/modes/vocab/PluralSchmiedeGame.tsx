import { useCallback, useEffect, useRef, useState } from 'react';
import { CheckCircle2, Flame, Hammer, Sparkles, XCircle } from 'lucide-react';
import type { MinigameProps } from '../../types/minigame';
import { flattenQuestions } from '../../utils/packLoader';
import { shuffleArray, takeRound } from '../../utils/grading';
import { useI18n } from '../../i18n';
import { playCorrect, playFanfare, playTap, playWrong } from '../../utils/sfx';
import { speakGerman } from '../../utils/tts';
import {
  EmptyDataFallback,
  fitWordClass,
  GameHeader,
  GameSummaryCard,
  getArticleTheme,
  SpeakButton,
  useFreshDeck,
} from './vocabShared';

interface PluralForgeItem {
  id: string;
  noun: string;
  article: string;
  correctPlural: string;
  options: string[];
  es: string;
  questionId?: string;
  vocabId?: string;
  inTest: boolean;
}

const ROUND_SIZE = 12;

function applyUmlaut(word: string): string {
  // Replace last stem vowel a/o/u with ä/ö/ü
  const match = word.match(/^(.*)([aouAOU])([^aouäöüAOUÄÖÜ]*)$/);
  if (!match) return word;
  const map: Record<string, string> = {
    a: 'ä',
    o: 'ö',
    u: 'ü',
    A: 'Ä',
    O: 'Ö',
    U: 'Ü',
  };
  return `${match[1]}${map[match[2]] ?? match[2]}${match[3]}`;
}

function normalizePluralForm(noun: string, rawPlural: string): string {
  const cleaned = rawPlural.trim().replace(/^die\s+/i, '').trim();
  if (!cleaned || cleaned === '—') return '';
  if (cleaned === '-') return noun;
  if (cleaned.startsWith('¨-')) {
    const suffix = cleaned.slice(2);
    return `${applyUmlaut(noun)}${suffix}`;
  }
  if (cleaned.startsWith('-')) {
    return `${noun}${cleaned.slice(1)}`;
  }
  return cleaned;
}

function buildPluralDistractors(noun: string, correctPlural: string): string[] {
  const base = noun.replace(/^(der|die|das)\s+/i, '').trim();
  const stemNoE = base.endsWith('e') ? base.slice(0, -1) : base;
  const umlauted = applyUmlaut(base);

  const candidates = [
    `${base}e`,
    `${base}en`,
    `${stemNoE}en`,
    `${base}n`,
    `${base}er`,
    `${base}s`,
    `${umlauted}e`,
    `${umlauted}er`,
    umlauted,
    base,
    `${stemNoE}nen`,
  ];

  const unique: string[] = [];
  const normCorrect = correctPlural.toLowerCase();

  for (const cand of shuffleArray(candidates)) {
    const norm = cand.toLowerCase();
    if (norm !== normCorrect && !unique.some((u) => u.toLowerCase() === norm)) {
      unique.push(cand);
    }
    if (unique.length === 3) break;
  }

  return shuffleArray([correctPlural, ...unique]);
}

function buildPluralDeck(pack: MinigameProps['pack']): PluralForgeItem[] {
  const seen = new Set<string>();
  const list: PluralForgeItem[] = [];

  for (const { question } of flattenQuestions(pack)) {
    if (question.interactive.type === 'article_plural' && question.interactive.plural) {
      const noun = question.interactive.noun.trim();
      const plural = normalizePluralForm(noun, question.interactive.plural);
      const key = noun.toLowerCase();
      if (noun && plural && !seen.has(key)) {
        seen.add(key);
        list.push({
          id: `q_${question.id}`,
          noun,
          article: question.interactive.article,
          correctPlural: plural,
          options: buildPluralDistractors(noun, plural),
          es: question.interactive.es,
          questionId: question.id,
          vocabId: question.tags.vocabIds[0],
          inTest: true,
        });
      }
    }
  }

  for (const vocab of pack.vocabulary) {
    if (vocab.kind === 'noun' && vocab.plural) {
      const noun = vocab.de.replace(/^(der|die|das)\s+/i, '').trim();
      const plural = normalizePluralForm(noun, vocab.plural);
      const key = noun.toLowerCase();
      if (noun && plural && !seen.has(key)) {
        seen.add(key);
        list.push({
          id: `v_${vocab.id}`,
          noun,
          article: vocab.article ?? 'der',
          correctPlural: plural,
          options: buildPluralDistractors(noun, plural),
          es: vocab.es,
          vocabId: vocab.id,
          inTest: vocab.inTest,
        });
      }
    }
  }

  return list;
}

export function PluralSchmiedeGame({
  pack,
  activeBuddy,
  onRecordAttempt,
  onCompleteSession,
  onBack,
}: MinigameProps) {
  const { t } = useI18n();
  const [seed, setSeed] = useState(0);
  const wordKey = pack.vocabulary.map((word) => word.id).join('|');
  const deck = useFreshDeck(
    wordKey,
    (recentIds) => {
      const all = buildPluralDeck(pack);
      return {
        items: takeRound(all, recentIds, (item) => item.id, ROUND_SIZE, 20),
        bankSize: all.length,
      };
    },
    [pack, seed, wordKey],
    (item) => item.id
  );

  const [index, setIndex] = useState(0);
  const [selected, setSelected] = useState<string | null>(null);
  const [combo, setCombo] = useState(0);
  const [bestCombo, setBestCombo] = useState(0);
  const [correctCount, setCorrectCount] = useState(0);
  const [xpEarned, setXpEarned] = useState(0);
  const [finished, setFinished] = useState(false);

  const startTimeRef = useRef(Date.now());
  const itemStartRef = useRef(Date.now());
  const sessionCompletedRef = useRef(false);

  const currentItem = deck[index];

  const handleChoose = useCallback(
    (option: string) => {
      if (selected || finished || !currentItem) return;
      const isCorrect = option === currentItem.correctPlural;
      const nextCorrect = correctCount + (isCorrect ? 1 : 0);
      const nextCombo = isCorrect ? combo + 1 : 0;

      setSelected(option);
      setCorrectCount(nextCorrect);
      setCombo(nextCombo);
      setBestCombo((b) => Math.max(b, nextCombo));

      if (isCorrect) {
        playCorrect(nextCombo);
        setXpEarned((x) => x + 15 + Math.min(nextCombo, 10) * 2);
      } else {
        playWrong();
        setXpEarned((x) => x + 3);
      }
      speakGerman(`die ${currentItem.correctPlural}`);

      onRecordAttempt({
        questionId: currentItem.questionId,
        vocabIds: currentItem.vocabId ? [currentItem.vocabId] : undefined,
        skillIds: ['vocab:plural'],
        correct: isCorrect,
        pointsEarned: isCorrect ? 1 : 0,
        pointsPossible: 1,
        timeMs: Date.now() - itemStartRef.current,
        element: 'das',
      });

      window.setTimeout(() => {
        setSelected(null);
        if (index + 1 >= deck.length) {
          if (!sessionCompletedRef.current) {
            sessionCompletedRef.current = true;
            setFinished(true);
            const scorePct = Math.round((nextCorrect / deck.length) * 100);
            if (scorePct >= 80) playFanfare();
            onCompleteSession({
              mode: 'article-swipe',
              durationSec: Math.max(1, Math.round((Date.now() - startTimeRef.current) / 1000)),
              scorePct,
              earnedPoints: nextCorrect,
              totalPoints: deck.length,
            });
          }
        } else {
          setIndex((i) => i + 1);
          itemStartRef.current = Date.now();
        }
      }, isCorrect ? 850 : 1400);
    },
    [
      combo,
      correctCount,
      currentItem,
      deck.length,
      finished,
      index,
      onCompleteSession,
      onRecordAttempt,
      selected,
    ]
  );

  // Keyboard shortcuts 1-4
  useEffect(() => {
    if (finished || !currentItem) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (selected) return;
      const num = Number(e.key);
      if (num >= 1 && num <= currentItem.options.length) {
        e.preventDefault();
        playTap();
        handleChoose(currentItem.options[num - 1]);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [currentItem, finished, handleChoose, selected]);

  const handleRestart = () => {
    sessionCompletedRef.current = false;
    startTimeRef.current = Date.now();
    itemStartRef.current = Date.now();
    setSeed((s) => s + 1);
    setIndex(0);
    setSelected(null);
    setCombo(0);
    setBestCombo(0);
    setCorrectCount(0);
    setXpEarned(0);
    setFinished(false);
  };

  if (deck.length === 0) {
    return (
      <EmptyDataFallback
        title="Plural-Schmiede"
        message="In diesem Paket sind keine Nomen mit Pluralformen enthalten."
        onBack={onBack}
      />
    );
  }

  if (finished) {
    return (
      <GameSummaryCard
        title="Plural-Schmiede"
        scorePct={(correctCount / deck.length) * 100}
        correctCount={correctCount}
        totalCount={deck.length}
        bestCombo={bestCombo}
        xpEarned={xpEarned}
        activeBuddy={activeBuddy}
        onRestart={handleRestart}
        onBack={onBack}
      />
    );
  }

  const artTheme = getArticleTheme(currentItem.article);
  const isHit = selected !== null && selected === currentItem.correctPlural;
  const isMiss = selected !== null && selected !== currentItem.correctPlural;

  return (
    <div className="max-w-2xl mx-auto">
      <GameHeader
        title="Plural-Schmiede"
        subtitle={t('game.plural-schmiede.how')}
        combo={combo}
        onBack={onBack}
        currentStep={index}
        totalSteps={deck.length}
        progressGradient="from-amber-400 to-orange-500"
        rightSlot={
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-amber-50 text-amber-800 font-bold text-xs border border-amber-200">
            <Hammer className="w-3.5 h-3.5" />
            {index + 1} / {deck.length}
          </span>
        }
      />

      {/* Conveyor Belt Forge Stage */}
      <div className="bg-white rounded-3xl border-2 border-slate-200 shadow-md overflow-hidden mb-5">
        {/* Top Progress Strip */}
        <div className="h-2 bg-slate-100">
          <div
            className="h-full bg-gradient-to-r from-amber-400 to-orange-500 transition-all duration-300"
            style={{ width: `${((index + (selected ? 1 : 0)) / deck.length) * 100}%` }}
          />
        </div>

        <div className="p-3.5 sm:p-7 bg-gradient-to-b from-amber-50/70 to-white text-center relative">
          <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 sm:px-3 sm:py-1 rounded-full bg-white border border-amber-200 text-amber-700 text-[11px] sm:text-xs font-extrabold uppercase tracking-wide mb-2.5 sm:mb-4">
            <Flame className="w-3.5 h-3.5 text-orange-500" />
            Singular → Plural
          </div>

          {/* Ingot on Conveyor Belt */}
          <div
            key={currentItem.id}
            className={`animate-pop-in mx-auto max-w-md rounded-2xl border-2 border-b-4 p-3.5 sm:p-5 bg-white shadow-sm ${
              isHit
                ? 'border-emerald-400 border-b-emerald-500 bg-emerald-50/40'
                : isMiss
                  ? 'border-rose-400 border-b-rose-500 animate-wiggle'
                  : `${artTheme.border} ${artTheme.borderBottom}`
            }`}
          >
            <div className="flex items-center justify-center gap-2 mb-1">
              <span
                className={`px-2 py-0.5 rounded-lg text-xs font-extrabold border shrink-0 ${artTheme.badge}`}
              >
                {currentItem.article}
              </span>
              <span className={`font-display font-bold text-slate-900 ${fitWordClass(currentItem.noun, 'lg')}`}>
                {currentItem.noun}
              </span>
              <SpeakButton text={`${currentItem.article} ${currentItem.noun}`} size="sm" />
            </div>
            <p className="text-xs sm:text-sm font-semibold text-slate-500">{currentItem.es}</p>

            {/* Forged Result Preview */}
            <div className="mt-2.5 pt-2.5 sm:mt-4 sm:pt-3 border-t-2 border-dashed border-slate-200 flex items-center justify-center gap-2">
              <span className="px-2 py-0.5 rounded-lg bg-rose-100 text-rose-800 border border-rose-200 text-xs font-extrabold shrink-0">
                die (Pl.)
              </span>
              <span
                className={`font-display font-bold ${
                  selected
                    ? isHit
                      ? 'text-emerald-600'
                      : 'text-rose-600'
                    : 'text-slate-300'
                } ${fitWordClass(selected ? currentItem.correctPlural : '???', 'md')}`}
              >
                {selected ? currentItem.correctPlural : '???'}
              </span>
              {isHit && <Sparkles className="w-5 h-5 text-amber-500 shrink-0" />}
            </div>
          </div>

          {/* Conveyor Belt Track */}
          <div className="hidden sm:flex mt-5 mx-auto max-w-lg h-4 rounded-full bg-slate-800 border-2 border-slate-700 items-center justify-around px-2 overflow-hidden">
            {Array.from({ length: 9 }).map((_, i) => (
              <span
                key={i}
                className="w-2.5 h-2.5 rounded-full bg-amber-400/80"
              />
            ))}
          </div>
        </div>
      </div>

      {/* 4 Forge Hammer Options */}
      <div className="grid grid-cols-2 gap-2 sm:gap-3">
        {currentItem.options.map((opt, idx) => {
          const isThisSelected = selected === opt;
          const isThisCorrect = opt === currentItem.correctPlural;

          let btnStyle =
            'bg-white hover:bg-amber-50 text-slate-800 border-slate-200 border-b-slate-300';
          if (selected) {
            if (isThisCorrect) {
              btnStyle =
                'bg-emerald-500 text-white border-emerald-600 border-b-emerald-700';
            } else if (isThisSelected) {
              btnStyle =
                'bg-rose-500 text-white border-rose-600 border-b-rose-700';
            } else {
              btnStyle =
                'bg-slate-50 text-slate-400 border-slate-200 border-b-slate-200 opacity-60';
            }
          }

          return (
            <button
              key={opt}
              type="button"
              disabled={!!selected}
              onClick={() => handleChoose(opt)}
              className={`arcade-btn flex items-center justify-between gap-2 sm:gap-3 px-2.5 py-3 sm:px-4 sm:py-4 rounded-2xl border-2 border-b-4 text-left cursor-pointer disabled:cursor-default ${btnStyle}`}
            >
              <div className="flex items-center gap-2 sm:gap-3 min-w-0">
                <span
                  className={`w-6 h-6 sm:w-8 sm:h-8 rounded-lg sm:rounded-xl flex items-center justify-center font-extrabold text-xs sm:text-sm shrink-0 ${
                    selected && (isThisCorrect || isThisSelected)
                      ? 'bg-white/25 text-white'
                      : 'bg-amber-100 text-amber-800'
                  }`}
                >
                  {idx + 1}
                </span>
                <div className="min-w-0">
                  <span
                    className={`text-[10px] sm:text-xs font-extrabold uppercase mr-1 ${
                      selected && (isThisCorrect || isThisSelected)
                        ? 'text-white/90'
                        : 'text-rose-500'
                    }`}
                  >
                    die
                  </span>
                  <span className={`font-display font-bold ${fitWordClass(opt, 'md')}`}>
                    {opt}
                  </span>
                </div>
              </div>
              {selected && isThisCorrect && <CheckCircle2 className="w-6 h-6 shrink-0" />}
              {selected && isThisSelected && !isThisCorrect && (
                <XCircle className="w-6 h-6 shrink-0" />
              )}
              {!selected && <Hammer className="w-5 h-5 text-amber-500 shrink-0" />}
            </button>
          );
        })}
      </div>
    </div>
  );
}
