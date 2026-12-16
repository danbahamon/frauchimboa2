import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Sparkles,
  Volume2,
  XCircle,
} from 'lucide-react';
import type { MinigameProps } from '../../types/minigame';
import type { PracticeQuestion } from '../../types/practicePack';
import { roundPoints } from '../../utils/grading';
import { flattenQuestions } from '../../utils/packLoader';
import { playCorrect, playFanfare, playTap, playWrong } from '../../utils/sfx';
import { speakGerman, stopSpeaking } from '../../utils/tts';
import {
  GrammarArcadeHeader,
  GrammarEmptyState,
  GrammarSummaryCard,
} from './grammarShared';

type CapitalizationPayload = Extract<
  PracticeQuestion['interactive'],
  { type: 'capitalization' }
>;

function capitalizeFirstAlpha(word: string): string {
  const idx = word.search(/[a-zäöüß]/i);
  if (idx === -1) return word;
  return (
    word.slice(0, idx) +
    word.charAt(idx).toUpperCase() +
    word.slice(idx + 1)
  );
}

export function GrossJagdGame({
  pack,
  activeBuddy,
  onRecordAttempt,
  onCompleteSession,
  onBack,
}: MinigameProps) {
  const questions = useMemo(
    () =>
      flattenQuestions(pack)
        .map((f) => f.question)
        .filter((q) => q.interactive.type === 'capitalization'),
    [pack]
  );

  const [index, setIndex] = useState(0);
  const [toggledIndices, setToggledIndices] = useState<Set<number>>(new Set());
  const [checked, setChecked] = useState<{
    allCorrect: boolean;
    hits: number;
    missed: number;
    falseAlarms: number;
  } | null>(null);
  const [combo, setCombo] = useState(0);
  const [bestCombo, setBestCombo] = useState(0);
  const [xpEarned, setXpEarned] = useState(0);
  const [earnedPoints, setEarnedPoints] = useState(0);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [finished, setFinished] = useState(false);

  const startRef = useRef<number>(Date.now());
  const sessionStartRef = useRef<number>(Date.now());

  const currentQuestion = questions[index];
  const payload = currentQuestion?.interactive as CapitalizationPayload | undefined;
  const totalPoints = useMemo(
    () => questions.reduce((sum, q) => sum + q.points, 0),
    [questions]
  );

  useEffect(() => {
    if (finished || questions.length === 0) return;
    const id = window.setInterval(() => setElapsedSec((s) => s + 1), 1000);
    return () => window.clearInterval(id);
  }, [finished, questions.length]);

  useEffect(() => {
    setToggledIndices(new Set());
    setChecked(null);
    startRef.current = Date.now();
  }, [index]);

  useEffect(() => () => stopSpeaking(), []);

  if (questions.length === 0 || !currentQuestion || !payload) {
    return (
      <GrammarEmptyState
        title="Groß-Jagd"
        message="Dieses Übungspaket enthält keine Groß- und Kleinschreibungs-Aufgaben (capitalization)."
        onBack={onBack}
      />
    );
  }

  const targetCount =
    payload.capitalizeCount ||
    payload.words.filter((w) => w.shouldCapitalize).length;
  const selectedCount = toggledIndices.size;

  const toggleWord = (wordIdx: number) => {
    if (checked) return;
    playTap();
    setToggledIndices((prev) => {
      const next = new Set(prev);
      if (next.has(wordIdx)) {
        next.delete(wordIdx);
      } else {
        next.add(wordIdx);
      }
      return next;
    });
  };

  const handleCheck = () => {
    if (checked) return;
    let hits = 0;
    let missed = 0;
    let falseAlarms = 0;

    payload.words.forEach((w, idx) => {
      const picked = toggledIndices.has(idx);
      if (w.shouldCapitalize && picked) hits += 1;
      else if (w.shouldCapitalize && !picked) missed += 1;
      else if (!w.shouldCapitalize && picked) falseAlarms += 1;
    });

    const allCorrect = missed === 0 && falseAlarms === 0;
    const ratio =
      targetCount > 0 ? Math.max(0, (hits - falseAlarms * 0.5) / targetCount) : 1;
    const pts = allCorrect
      ? roundPoints(currentQuestion.points)
      : roundPoints(currentQuestion.points * ratio);

    const nextCombo = allCorrect ? combo + 1 : 0;
    setCombo(nextCombo);
    if (nextCombo > bestCombo) setBestCombo(nextCombo);

    if (allCorrect) {
      playCorrect(nextCombo);
      setXpEarned((x) => x + 20 + Math.min(nextCombo, 8) * 2);
      speakGerman(payload.correctSentence);
    } else {
      playWrong();
      setXpEarned((x) => x + Math.max(3, hits * 3));
    }

    setEarnedPoints((p) => roundPoints(p + pts));
    setChecked({ allCorrect, hits, missed, falseAlarms });

    onRecordAttempt({
      questionId: currentQuestion.id,
      skillIds: currentQuestion.tags.skills,
      vocabIds: currentQuestion.tags.vocabIds,
      correct: allCorrect,
      pointsEarned: pts,
      pointsPossible: currentQuestion.points,
      timeMs: Date.now() - startRef.current,
      element: 'gram',
    });
  };

  const handleNext = () => {
    playTap();
    stopSpeaking();
    if (index + 1 >= questions.length) {
      const durationSec = Math.max(1, Math.round((Date.now() - sessionStartRef.current) / 1000));
      const scorePct = totalPoints > 0 ? Math.round((earnedPoints / totalPoints) * 100) : 100;
      setFinished(true);
      playFanfare();
      onCompleteSession({
        mode: 'tap-capitalize',
        durationSec,
        scorePct,
        earnedPoints,
        totalPoints,
      });
    } else {
      setIndex((i) => i + 1);
    }
  };

  const handleReplay = () => {
    setIndex(0);
    setCombo(0);
    setBestCombo(0);
    setXpEarned(0);
    setEarnedPoints(0);
    setElapsedSec(0);
    setChecked(null);
    setFinished(false);
    sessionStartRef.current = Date.now();
  };

  if (finished) {
    const scorePct = totalPoints > 0 ? Math.round((earnedPoints / totalPoints) * 100) : 100;
    return (
      <GrammarSummaryCard
        title="Groß-Jagd beendet!"
        subtitle="Nomen & Satzanfänge erfolgreich gejagt!"
        scorePct={scorePct}
        earnedPoints={earnedPoints}
        totalPoints={totalPoints}
        xpEarned={xpEarned}
        bestCombo={bestCombo}
        durationSec={elapsedSec}
        activeBuddy={activeBuddy}
        onReplay={handleReplay}
        onBack={onBack}
      />
    );
  }

  return (
    <div className="max-w-3xl mx-auto pb-10">
      <GrammarArcadeHeader
        title="Groß-Jagd"
        subtitle="Tippe alle Nomen und Satzanfänge an, um sie großzuschreiben!"
        badgeText={`${selectedCount} / ${targetCount} markiert`}
        currentStep={index}
        totalSteps={questions.length}
        combo={combo}
        xpEarned={xpEarned}
        elapsedSec={elapsedSec}
        accentGradient="from-emerald-500 to-amber-500"
        onBack={onBack}
      />

      <div className="bg-white rounded-3xl border-2 border-slate-200 shadow-sm p-5 sm:p-7 animate-pop-in">
        {/* Live Counter Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-amber-100 border border-amber-300 text-amber-900 font-extrabold text-sm">
            <Sparkles className="w-4 h-4 text-amber-600" />
            <span>
              {checked
                ? `${checked.hits} / ${targetCount} gefunden`
                : `${selectedCount} / ${targetCount} Großbuchstaben gewählt`}
            </span>
          </div>

          <button
            type="button"
            onClick={() => {
              playTap();
              speakGerman(payload.correctSentence);
            }}
            className="arcade-btn inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-sky-50 hover:bg-sky-100 text-sky-700 font-bold text-xs sm:text-sm border-2 border-sky-200 border-b-4 border-b-sky-300 cursor-pointer"
          >
            <Volume2 className="w-4 h-4" />
            Satz anhören
          </button>
        </div>

        {/* Tappable Word Bubbles */}
        <div className="rounded-2xl bg-slate-50 border-2 border-slate-200 p-5 sm:p-6 flex flex-wrap items-center gap-2.5 sm:gap-3">
          {payload.words.map((word, wIdx) => {
            const isSelected = toggledIndices.has(wIdx);
            const displayWord = checked
              ? word.correct
              : isSelected
              ? word.shouldCapitalize
                ? word.correct
                : capitalizeFirstAlpha(word.lower)
              : word.lower;

            let bubbleStyle =
              'bg-white hover:bg-amber-50 text-slate-700 border-slate-200 border-b-slate-300';
            if (!checked && isSelected) {
              bubbleStyle =
                'bg-amber-400 text-slate-900 border-amber-500 border-b-amber-700 scale-105 shadow-sm';
            } else if (checked) {
              if (word.shouldCapitalize && isSelected) {
                bubbleStyle =
                  'bg-emerald-500 text-white border-emerald-600 border-b-emerald-800';
              } else if (word.shouldCapitalize && !isSelected) {
                bubbleStyle =
                  'bg-amber-200 text-amber-950 border-amber-400 border-b-amber-500 ring-2 ring-amber-400';
              } else if (!word.shouldCapitalize && isSelected) {
                bubbleStyle =
                  'bg-rose-200 text-rose-900 border-rose-400 border-b-rose-500 animate-wiggle';
              } else {
                bubbleStyle = 'bg-white text-slate-500 border-slate-200 border-b-slate-200';
              }
            }

            const firstChar = displayWord.charAt(0);
            const restChars = displayWord.slice(1);
            const highlightFirst = isSelected || (checked && word.shouldCapitalize);

            return (
              <button
                key={`${wIdx}-${word.lower}`}
                type="button"
                disabled={Boolean(checked)}
                onClick={() => toggleWord(wIdx)}
                className={`arcade-btn px-3.5 py-2 rounded-2xl font-display text-lg sm:text-2xl font-bold border-2 border-b-4 transition-all cursor-pointer ${bubbleStyle}`}
              >
                <span
                  className={
                    highlightFirst
                      ? 'inline-block text-xl sm:text-3xl font-extrabold underline decoration-2 underline-offset-4'
                      : ''
                  }
                >
                  {firstChar}
                </span>
                <span>{restChars}</span>
              </button>
            );
          })}
        </div>

        {/* Action */}
        {!checked && (
          <div className="mt-6 flex items-center justify-between gap-3">
            <p className="text-xs sm:text-sm font-semibold text-slate-500">
              Tipp: Satzanfänge, Nomen (mit der/die/das) und Namen werden großgeschrieben.
            </p>
            <button
              type="button"
              onClick={handleCheck}
              className="arcade-btn shrink-0 inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-white font-extrabold border-2 border-emerald-600 border-b-4 border-b-emerald-800 cursor-pointer"
            >
              Prüfen!
            </button>
          </div>
        )}

        {/* Feedback */}
        {checked && (
          <div
            className={`mt-5 rounded-2xl p-4 sm:p-5 border-2 animate-pop-in ${
              checked.allCorrect
                ? 'bg-emerald-50 border-emerald-300'
                : 'bg-amber-50 border-amber-300'
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
              <div className="flex items-center gap-2 font-display text-lg font-bold">
                {checked.allCorrect ? (
                  <>
                    <CheckCircle2 className="w-5 h-5 text-emerald-600" />
                    <span className="text-emerald-700">
                      Alle {targetCount} Großbuchstaben perfekt gefunden!
                    </span>
                  </>
                ) : (
                  <>
                    <XCircle className="w-5 h-5 text-rose-500" />
                    <span className="text-rose-700">
                      {checked.hits}/{targetCount} richtig
                      {checked.missed > 0 ? ` · ${checked.missed} übersehen` : ''}
                      {checked.falseAlarms > 0 ? ` · ${checked.falseAlarms} zu viel` : ''}
                    </span>
                  </>
                )}
              </div>
              <button
                type="button"
                onClick={() => speakGerman(payload.correctSentence)}
                className="inline-flex items-center gap-1 px-3 py-1 rounded-lg bg-white border border-slate-200 text-xs font-bold text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                <Volume2 className="w-3.5 h-3.5 text-sky-500" />
                Satz hören
              </button>
            </div>

            <div className="rounded-xl bg-white/90 border border-slate-200 px-3.5 py-2.5 text-sm sm:text-base font-bold text-slate-800 mb-2">
              {payload.correctSentence}
            </div>

            {currentQuestion.explanation && (
              <div className="flex items-start gap-2 rounded-xl bg-white/80 border border-amber-200 px-3.5 py-2.5 text-sm font-semibold text-slate-700">
                <BookOpen className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />
                <span>{currentQuestion.explanation}</span>
              </div>
            )}

            <div className="mt-4 flex justify-end">
              <button
                type="button"
                onClick={handleNext}
                className="arcade-btn inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-white font-extrabold border-2 border-emerald-600 border-b-4 border-b-emerald-800 cursor-pointer"
              >
                {index + 1 >= questions.length ? 'Ergebnis ansehen' : 'Nächster Satz'}
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
