import { useCallback, useEffect, useRef, useState } from 'react';
import { Crosshair, Sparkles, Volume2 } from 'lucide-react';
import type { MinigameProps, WortMonElement } from '../../types/minigame';
import { flattenQuestions } from '../../utils/packLoader';
import { inferQuestionElement, normalizeText, shuffleArray, takeRound } from '../../utils/grading';
import { useI18n } from '../../i18n';
import { playCorrect, playFanfare, playTap, playWrong } from '../../utils/sfx';
import { speakGerman } from '../../utils/tts';
import {
  EmptyDataFallback,
  fitWordClass,
  GameHeader,
  GameSummaryCard,
  SpeakButton,
  useFreshDeck,
  vocabToElement,
} from './vocabShared';

interface ClozeRound {
  id: string;
  questionId?: string;
  sentenceWithBlank: string;
  blankAnswer: string;
  bubbles: string[];
  esHint?: string;
  vocabIds: string[];
  skillIds: string[];
  element: WortMonElement;
}

const BUBBLE_COLORS = [
  'bg-sky-500 hover:bg-sky-600 border-sky-600 border-b-sky-700 text-white',
  'bg-rose-500 hover:bg-rose-600 border-rose-600 border-b-rose-700 text-white',
  'bg-emerald-500 hover:bg-emerald-600 border-emerald-600 border-b-emerald-700 text-white',
  'bg-amber-500 hover:bg-amber-600 border-amber-600 border-b-amber-700 text-white',
  'bg-violet-500 hover:bg-violet-600 border-violet-600 border-b-violet-700 text-white',
  'bg-teal-500 hover:bg-teal-600 border-teal-600 border-b-teal-700 text-white',
];

function buildClozeRounds(pack: MinigameProps['pack']): ClozeRound[] {
  const flat = flattenQuestions(pack);
  const rounds: ClozeRound[] = [];

  for (const { question } of flat) {
    if (question.interactive.type === 'cloze') {
      const p = question.interactive;
      const bank = Array.from(new Set([p.blankAnswer, ...p.wordBank])).slice(0, 6);
      rounds.push({
        id: question.id,
        questionId: question.id,
        sentenceWithBlank: p.sentenceWithBlank,
        blankAnswer: p.blankAnswer,
        bubbles: shuffleArray(bank),
        esHint: p.esHint,
        vocabIds: question.tags.vocabIds,
        skillIds:
          question.tags.skills.length > 0 ? question.tags.skills : ['vocab:context'],
        element: inferQuestionElement(question, pack),
      });
    }
  }

  // Fallback to fill_blank with distractors if pack has no cloze questions
  if (rounds.length === 0) {
    for (const { question } of flat) {
      if (
        question.interactive.type === 'fill_blank' &&
        question.interactive.distractors.length > 0
      ) {
        const p = question.interactive;
        const bank = Array.from(new Set([p.blankAnswer, ...p.distractors])).slice(0, 6);
        rounds.push({
          id: question.id,
          questionId: question.id,
          sentenceWithBlank: p.sentenceWithBlank,
          blankAnswer: p.blankAnswer,
          bubbles: shuffleArray(bank),
          esHint: p.cue,
          vocabIds: question.tags.vocabIds,
          skillIds:
            question.tags.skills.length > 0 ? question.tags.skills : ['vocab:context'],
          element: inferQuestionElement(question, pack),
        });
      }
    }
  }

  // Fallback to vocabulary bank if pack has no cloze/fill_blank questions
  if (rounds.length === 0 && pack.vocabulary.length >= 4) {
    const selected = shuffleArray(pack.vocabulary);
    for (const v of selected) {
      const distractors = shuffleArray(
        pack.vocabulary.filter(
          (other) => other.id !== v.id && normalizeText(other.deFull) !== normalizeText(v.deFull)
        )
      )
        .slice(0, 4)
        .map((d) => d.deFull);
      const bank = Array.from(new Set([v.deFull, ...distractors])).slice(0, 5);
      rounds.push({
        id: `vocab_${v.id}`,
        sentenceWithBlank: `Thema ${v.categoryLabelDe}: Auf Deutsch sagt man ___ .`,
        blankAnswer: v.deFull,
        bubbles: shuffleArray(bank),
        esHint: v.es,
        vocabIds: [v.id],
        skillIds: ['vocab:context'],
        element: vocabToElement(v),
      });
    }
  }

  return rounds;
}

function fillBlankSentence(sentence: string, word: string): string {
  if (/_{2,}/.test(sentence)) {
    return sentence.replace(/_{2,}/, word);
  }
  return `${sentence} ${word}`;
}

export function LueckenKanoneGame({
  pack,
  activeBuddy,
  onRecordAttempt,
  onCompleteSession,
  onBack,
}: MinigameProps) {
  const { t } = useI18n();
  const [seed, setSeed] = useState(0);
  const wordKey = pack.vocabulary.map((word) => word.id).join('|');
  const rounds = useFreshDeck(
    wordKey,
    (recentIds) => {
      const all = buildClozeRounds(pack);
      return {
        items: takeRound(all, recentIds, (round) => round.id, 12, 20),
        bankSize: all.length,
      };
    },
    [pack, seed, wordKey],
    (round) => round.id
  );

  const [index, setIndex] = useState(0);
  const [poppedWrong, setPoppedWrong] = useState<string[]>([]);
  const [solvedWord, setSolvedWord] = useState<string | null>(null);
  const [missedRound, setMissedRound] = useState(false);
  const [hadMissThisRound, setHadMissThisRound] = useState(false);
  const [combo, setCombo] = useState(0);
  const [bestCombo, setBestCombo] = useState(0);
  const [correctCount, setCorrectCount] = useState(0);
  const [xpEarned, setXpEarned] = useState(0);
  const [finished, setFinished] = useState(false);
  const [tick, setTick] = useState(0);

  const startTimeRef = useRef(Date.now());
  const roundStartRef = useRef(Date.now());
  const sessionCompletedRef = useRef(false);

  const currentRound = rounds[index];

  // Gentle floating bubble animation phase
  useEffect(() => {
    if (finished || !currentRound) return;
    let rafId = 0;
    const animate = () => {
      setTick((t) => t + 0.035);
      rafId = requestAnimationFrame(animate);
    };
    rafId = requestAnimationFrame(animate);
    return () => cancelAnimationFrame(rafId);
  }, [currentRound, finished]);

  const advanceRound = useCallback(
    (nextCorrect: number) => {
      if (index + 1 >= rounds.length) {
        if (!sessionCompletedRef.current) {
          sessionCompletedRef.current = true;
          setFinished(true);
          const scorePct = Math.round((nextCorrect / rounds.length) * 100);
          if (scorePct >= 80) playFanfare();
          onCompleteSession({
            mode: 'cloze-builder',
            durationSec: Math.max(1, Math.round((Date.now() - startTimeRef.current) / 1000)),
            scorePct,
            earnedPoints: nextCorrect,
            totalPoints: rounds.length,
          });
        }
      } else {
        setIndex((i) => i + 1);
        setPoppedWrong([]);
        setSolvedWord(null);
        setMissedRound(false);
        setHadMissThisRound(false);
        roundStartRef.current = Date.now();
      }
    },
    [index, onCompleteSession, rounds.length]
  );

  const handleShoot = useCallback(
    (word: string) => {
      if (!currentRound || solvedWord || poppedWrong.includes(word) || finished) return;

      const isCorrect =
        normalizeText(word) === normalizeText(currentRound.blankAnswer);

      if (isCorrect) {
        const cleanHit = !hadMissThisRound;
        const nextCorrect = correctCount + (cleanHit ? 1 : 0);
        const nextCombo = cleanHit ? combo + 1 : 1;

        setSolvedWord(currentRound.blankAnswer);
        setCorrectCount(nextCorrect);
        setCombo(nextCombo);
        setBestCombo((b) => Math.max(b, nextCombo));
        setXpEarned((x) => x + (cleanHit ? 15 + Math.min(nextCombo, 10) * 2 : 8));
        playCorrect(nextCombo);

        const completedSentence = fillBlankSentence(
          currentRound.sentenceWithBlank,
          currentRound.blankAnswer
        );
        speakGerman(completedSentence);

        if (!hadMissThisRound) {
          onRecordAttempt({
            questionId: currentRound.questionId,
            vocabIds: currentRound.vocabIds,
            skillIds: currentRound.skillIds,
            correct: true,
            pointsEarned: 1,
            pointsPossible: 1,
            timeMs: Date.now() - roundStartRef.current,
            element: currentRound.element,
          });
        }

        window.setTimeout(() => {
          advanceRound(nextCorrect);
        }, 1500);
      } else {
        playWrong();
        const nextPopped = [...poppedWrong, word];
        setPoppedWrong(nextPopped);
        setCombo(0);
        setXpEarned((x) => x + 3);

        if (!hadMissThisRound) {
          setHadMissThisRound(true);
          onRecordAttempt({
            questionId: currentRound.questionId,
            vocabIds: currentRound.vocabIds,
            skillIds: currentRound.skillIds,
            correct: false,
            pointsEarned: 0,
            pointsPossible: 1,
            timeMs: Date.now() - roundStartRef.current,
            element: currentRound.element,
          });
        }

        // After 2 misses, reveal answer and read sentence aloud
        if (nextPopped.length >= 2) {
          setMissedRound(true);
          setSolvedWord(currentRound.blankAnswer);
          speakGerman(
            fillBlankSentence(currentRound.sentenceWithBlank, currentRound.blankAnswer)
          );
          window.setTimeout(() => {
            advanceRound(correctCount);
          }, 1800);
        }
      }
    },
    [
      advanceRound,
      combo,
      correctCount,
      currentRound,
      finished,
      hadMissThisRound,
      onRecordAttempt,
      poppedWrong,
      solvedWord,
    ]
  );

  // Number key shortcuts 1-6
  useEffect(() => {
    if (finished || !currentRound) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (solvedWord) return;
      const num = Number(e.key);
      if (num >= 1 && num <= currentRound.bubbles.length) {
        e.preventDefault();
        playTap();
        handleShoot(currentRound.bubbles[num - 1]);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [currentRound, finished, handleShoot, solvedWord]);

  const handleRestart = () => {
    sessionCompletedRef.current = false;
    startTimeRef.current = Date.now();
    roundStartRef.current = Date.now();
    setSeed((s) => s + 1);
    setIndex(0);
    setPoppedWrong([]);
    setSolvedWord(null);
    setMissedRound(false);
    setHadMissThisRound(false);
    setCombo(0);
    setBestCombo(0);
    setCorrectCount(0);
    setXpEarned(0);
    setFinished(false);
  };

  if (rounds.length === 0) {
    return (
      <EmptyDataFallback
        title="Lücken-Kanone"
        message="In diesem Paket sind keine Lückentext-Aufgaben enthalten."
        onBack={onBack}
      />
    );
  }

  if (finished) {
    return (
      <GameSummaryCard
        title="Lücken-Kanone"
        scorePct={(correctCount / rounds.length) * 100}
        correctCount={correctCount}
        totalCount={rounds.length}
        bestCombo={bestCombo}
        xpEarned={xpEarned}
        activeBuddy={activeBuddy}
        onRestart={handleRestart}
        onBack={onBack}
      />
    );
  }

  const parts = currentRound.sentenceWithBlank.split(/_{2,}/);
  const completedSentence = fillBlankSentence(
    currentRound.sentenceWithBlank,
    currentRound.blankAnswer
  );

  return (
    <div className="max-w-2xl mx-auto">
      <GameHeader
        title="Lücken-Kanone"
        subtitle={t('game.luecken-kanone.how')}
        combo={combo}
        onBack={onBack}
        currentStep={index}
        totalSteps={rounds.length}
        rightSlot={
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-sky-50 text-sky-800 font-bold text-xs border border-sky-200">
            <Crosshair className="w-3.5 h-3.5" />
            {index + 1} / {rounds.length}
          </span>
        }
      />

      {/* Target Sentence Card */}
      <div className="bg-white rounded-3xl border-2 border-slate-200 shadow-md p-3.5 sm:p-6 mb-2.5 sm:mb-4 text-center">
        <div className="flex items-center justify-center gap-2 mb-2 sm:mb-3 flex-wrap">
          {currentRound.esHint && (
            <span className="px-2.5 py-0.5 sm:px-3 sm:py-1 rounded-full bg-amber-50 border border-amber-200 text-amber-800 text-[11px] sm:text-xs font-extrabold">
              Hinweis: {currentRound.esHint}
            </span>
          )}
          <SpeakButton
            text={solvedWord ? completedSentence : currentRound.sentenceWithBlank}
            size="sm"
            label="Anhören"
          />
        </div>

        <p className="font-display text-lg sm:text-2xl font-bold text-slate-800 leading-snug sm:leading-relaxed">
          {parts.length > 1 ? (
            <>
              {parts[0]}
              <span
                className={`inline-flex items-center gap-1 mx-1.5 px-3 py-0.5 rounded-2xl border-2 transition-all align-baseline ${
                  solvedWord
                    ? missedRound
                      ? 'bg-amber-100 border-amber-400 text-amber-900'
                      : 'bg-emerald-500 border-emerald-600 text-white scale-105 shadow-sm'
                    : 'bg-sky-50 border-dashed border-sky-400 text-sky-500 animate-pulse'
                }`}
              >
                {solvedWord ? (
                  <>
                    {solvedWord}
                    {!missedRound && <Sparkles className="w-4 h-4" />}
                  </>
                ) : (
                  '???'
                )}
              </span>
              {parts.slice(1).join('___')}
            </>
          ) : (
            currentRound.sentenceWithBlank
          )}
        </p>

        {solvedWord && (
          <div className="animate-pop-in mt-2 sm:mt-3 inline-flex items-center gap-1.5 text-xs font-extrabold text-emerald-700 bg-emerald-50 px-3 py-1 rounded-full border border-emerald-200">
            <Volume2 className="w-3.5 h-3.5" />
            {missedRound
              ? `Lösung: ${currentRound.blankAnswer}`
              : 'Treffer! Satz wird vorgelesen...'}
          </div>
        )}
      </div>

      {/* Floating Word-Bank Bubble Sky Arena */}
      <div className="relative rounded-3xl border-2 border-sky-200 bg-gradient-to-b from-sky-100/80 via-indigo-50/60 to-white p-3 sm:p-6 shadow-inner overflow-hidden">
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 sm:gap-5 py-1.5 sm:py-3">
          {currentRound.bubbles.map((word, idx) => {
            const isPopped = poppedWrong.includes(word);
            const isCorrectBubble =
              solvedWord !== null &&
              normalizeText(word) === normalizeText(currentRound.blankAnswer);

            const floatY = Math.sin(tick + idx * 1.35) * 5;
            const floatX = Math.cos(tick * 0.7 + idx * 1.1) * 3;
            const colorClass = BUBBLE_COLORS[idx % BUBBLE_COLORS.length];

            return (
              <div
                key={`${currentRound.id}_${word}`}
                className="flex items-center justify-center"
                style={{
                  transform:
                    isPopped || isCorrectBubble
                      ? undefined
                      : `translate3d(${floatX}px, ${floatY}px, 0)`,
                }}
              >
                <button
                  type="button"
                  disabled={isPopped || !!solvedWord}
                  onClick={() => handleShoot(word)}
                  className={`arcade-btn relative w-full min-h-[3.25rem] sm:min-h-[4.25rem] px-2.5 sm:px-3 py-2 sm:py-3 rounded-full border-2 border-b-4 font-display font-bold shadow-md transition-all cursor-pointer flex items-center justify-center gap-1.5 sm:gap-2 ${fitWordClass(word, 'md')} ${
                    isPopped
                      ? 'opacity-25 scale-90 bg-slate-200 text-slate-400 border-slate-300 border-b-slate-300 line-through cursor-not-allowed'
                      : isCorrectBubble
                        ? 'bg-emerald-500 text-white border-emerald-600 border-b-emerald-700 scale-110 ring-4 ring-emerald-200'
                        : colorClass
                  }`}
                >
                  <span className="w-5 h-5 sm:w-6 sm:h-6 rounded-full bg-white/25 text-white text-[11px] sm:text-xs font-sans font-extrabold flex items-center justify-center shrink-0">
                    {idx + 1}
                  </span>
                  <span>{word}</span>
                </button>
              </div>
            );
          })}
        </div>

        {/* Cannon Base Decoration */}
        <div className="hidden sm:flex mt-4 justify-center">
          <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-2xl bg-slate-800 text-amber-300 font-extrabold text-xs uppercase tracking-wider shadow-sm">
            <Crosshair className="w-4 h-4" />
            {t('tip.cannon', { n: currentRound.bubbles.length })}
          </div>
        </div>
      </div>
    </div>
  );
}
