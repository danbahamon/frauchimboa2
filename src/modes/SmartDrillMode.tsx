import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Brain,
  CheckCircle2,
  Clock,
  Flame,
  RotateCcw,
  Sparkles,
  Target,
  Trophy,
} from 'lucide-react';
import type { MinigameProps } from '../types/minigame';
import { ConfettiBurst } from '../components/ConfettiBurst';
import {
  evaluateQuestionAnswer,
  isQuestionAnswered,
  QuestionCard,
  type EvaluationResult,
  type QuestionAnswerState,
} from '../components/QuestionCard';
import { buildSmartDrillDeck } from '../utils/analytics';
import { inferQuestionElement, roundPoints } from '../utils/grading';
import { playCorrect, playFanfare, playTap, playWrong } from '../utils/sfx';
import {
  formatDuration,
  loadPackProgress,
  type PackProgressData,
} from '../utils/storage';

export interface SmartDrillModeProps extends MinigameProps {
  progress?: PackProgressData;
}

export function SmartDrillMode({
  pack,
  activeBuddy,
  progress,
  onRecordAttempt,
  onCompleteSession,
  onBack,
}: SmartDrillModeProps) {
  const [roundSeed, setRoundSeed] = useState(0);

  const deck = useMemo(() => {
    const effectiveProgress = progress ?? loadPackProgress(pack.id);
    return buildSmartDrillDeck(pack, effectiveProgress, 10);
    // Rebuild deck only when pack changes or user explicitly starts a new round
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pack, roundSeed]);

  const [currentIndex, setCurrentIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<string, QuestionAnswerState>>({});
  const [evals, setEvals] = useState<Record<string, EvaluationResult>>({});
  const [combo, setCombo] = useState(0);
  const [bestCombo, setBestCombo] = useState(0);
  const [xpEarned, setXpEarned] = useState(0);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [finished, setFinished] = useState(false);
  const questionStartRef = useRef<number>(Date.now());

  const totalItems = deck.items.length;
  const currentItem = deck.items[currentIndex];

  useEffect(() => {
    if (finished) return;
    const id = window.setInterval(() => {
      setElapsedSec((s) => s + 1);
    }, 1000);
    return () => window.clearInterval(id);
  }, [finished]);

  useEffect(() => {
    questionStartRef.current = Date.now();
  }, [currentIndex, roundSeed]);

  const currentAnswer = currentItem ? answers[currentItem.id] ?? {} : {};
  const currentEval = currentItem ? evals[currentItem.id] ?? null : null;

  const updateCurrentAnswer = (next: QuestionAnswerState) => {
    if (!currentItem) return;
    setAnswers((prev) => ({ ...prev, [currentItem.id]: next }));
  };

  const handleCheck = () => {
    if (!currentItem) return;
    if (evals[currentItem.id]) {
      handleNext();
      return;
    }

    const q = currentItem.question;
    const evalRes = evaluateQuestionAnswer(q, answers[currentItem.id]);
    const timeMs = Date.now() - questionStartRef.current;

    setEvals((prev) => ({ ...prev, [currentItem.id]: evalRes }));

    const nextCombo = evalRes.correct ? combo + 1 : 0;
    setCombo(nextCombo);
    if (nextCombo > bestCombo) setBestCombo(nextCombo);

    if (evalRes.correct) {
      playCorrect(nextCombo);
      setXpEarned((x) => x + 18 + Math.min(nextCombo, 10) * 2);
    } else {
      playWrong();
      setXpEarned((x) => x + 4);
    }

    onRecordAttempt({
      questionId: currentItem.isSynthesizedVocab ? undefined : q.id,
      skillIds: q.tags.skills,
      vocabIds: q.tags.vocabIds,
      correct: evalRes.correct,
      pointsEarned: evalRes.pointsEarned,
      pointsPossible: q.points,
      timeMs,
      element: inferQuestionElement(q, pack),
      xpBonus: evalRes.correct ? 3 : 0,
    });
  };

  const finishDrill = () => {
    const totalPts = deck.items.reduce((sum, item) => sum + item.question.points, 0);
    const earnedPts = roundPoints(
      deck.items.reduce((sum, item) => sum + (evals[item.id]?.pointsEarned ?? 0), 0)
    );
    const scorePct = totalPts > 0 ? Math.round((earnedPts / totalPts) * 100) : 0;

    if (scorePct >= 80) playFanfare();
    setFinished(true);
    onCompleteSession({
      mode: 'smart-drill',
      durationSec: Math.max(1, elapsedSec),
      scorePct,
      earnedPoints: earnedPts,
      totalPoints: totalPts,
    });
  };

  const handleNext = () => {
    playTap();
    if (currentIndex + 1 < totalItems) {
      setCurrentIndex((i) => i + 1);
    } else {
      finishDrill();
    }
  };

  const handleNewRound = () => {
    playTap();
    setCurrentIndex(0);
    setAnswers({});
    setEvals({});
    setCombo(0);
    setBestCombo(0);
    setXpEarned(0);
    setElapsedSec(0);
    setFinished(false);
    setRoundSeed((s) => s + 1);
  };

  if (totalItems === 0) {
    return (
      <div className="max-w-2xl mx-auto bg-white rounded-3xl border-2 border-slate-200 p-8 text-center space-y-4">
        <Brain className="w-12 h-12 text-amber-500 mx-auto" />
        <h2 className="font-display text-2xl font-bold text-slate-800">
          Keine Übungsaufgaben gefunden
        </h2>
        <p className="text-sm font-semibold text-slate-500">
          Dieses Paket enthält keine interaktiven Aufgaben für den Schwächen-Trainer.
        </p>
        <button
          type="button"
          onClick={onBack}
          className="arcade-btn inline-flex items-center gap-2 px-5 py-3 rounded-2xl bg-slate-800 text-white font-extrabold border-2 border-slate-900 border-b-4 cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" /> Zurück
        </button>
      </div>
    );
  }

  if (finished) {
    const totalPts = deck.items.reduce((sum, item) => sum + item.question.points, 0);
    const earnedPts = roundPoints(
      deck.items.reduce((sum, item) => sum + (evals[item.id]?.pointsEarned ?? 0), 0)
    );
    const correctCount = deck.items.filter((item) => evals[item.id]?.correct).length;
    const scorePct = totalPts > 0 ? Math.round((earnedPts / totalPts) * 100) : 0;

    // Breakdown by skill tag in this drill round
    const skillMap = new Map<string, { label: string; correct: number; total: number }>();
    for (const item of deck.items) {
      const ev = evals[item.id];
      for (const sid of item.question.tags.skills) {
        const meta = pack.tagIndex.skills.find((s) => s.id === sid);
        const entry = skillMap.get(sid) ?? {
          label: meta?.label ?? sid,
          correct: 0,
          total: 0,
        };
        entry.total += 1;
        if (ev?.correct) entry.correct += 1;
        skillMap.set(sid, entry);
      }
    }

    return (
      <div className="max-w-3xl mx-auto space-y-6 animate-pop-in">
        <ConfettiBurst active={scorePct >= 80} />

        <div className="bg-white rounded-3xl border-2 border-slate-200 shadow-xl p-6 sm:p-8 text-center space-y-5">
          <div
            className={`w-20 h-20 mx-auto rounded-3xl flex items-center justify-center shadow-md ${
              scorePct >= 80
                ? 'bg-gradient-to-br from-emerald-400 to-teal-500 text-white'
                : 'bg-gradient-to-br from-amber-400 to-orange-500 text-white'
            }`}
          >
            {scorePct >= 80 ? <Trophy className="w-10 h-10" /> : <Target className="w-10 h-10" />}
          </div>

          <div>
            <span className="inline-block px-3 py-1 rounded-full bg-amber-100 text-amber-800 text-xs font-extrabold uppercase tracking-wide mb-2">
              Schwächen-Trainer abgeschlossen
            </span>
            <h2 className="font-display text-3xl sm:text-4xl font-bold text-slate-800">
              {scorePct >= 80
                ? 'Stark aufgeholt!'
                : scorePct >= 60
                  ? 'Guter Booster!'
                  : 'Jede Runde macht dich sicherer!'}
            </h2>
            <p className="text-sm font-semibold text-slate-500 mt-1">
              Deine Schwachstellen wurden gezielt trainiert und dein Lernstand aktualisiert.
            </p>
          </div>

          <div className="grid grid-cols-3 gap-3 pt-1">
            <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200">
              <div className="text-2xl sm:text-3xl font-display font-bold text-emerald-600">
                {scorePct}%
              </div>
              <div className="text-xs font-bold text-slate-500">
                {correctCount} / {totalItems} richtig
              </div>
            </div>
            <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200">
              <div className="text-2xl sm:text-3xl font-display font-bold text-sky-600">
                {formatDuration(elapsedSec)}
              </div>
              <div className="text-xs font-bold text-slate-500">Dauer</div>
            </div>
            <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200">
              <div className="text-2xl sm:text-3xl font-display font-bold text-amber-500">
                +{xpEarned}
              </div>
              <div className="text-xs font-bold text-slate-500">
                XP · Best Combo {bestCombo}×
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <button
              type="button"
              onClick={handleNewRound}
              className="arcade-btn inline-flex items-center gap-2 px-6 py-3 rounded-2xl bg-amber-400 hover:bg-amber-300 text-slate-900 font-extrabold border-2 border-amber-500 border-b-4 cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" /> Neue 10er-Runde starten
            </button>
            <button
              type="button"
              onClick={onBack}
              className="arcade-btn inline-flex items-center gap-2 px-5 py-3 rounded-2xl bg-white hover:bg-slate-50 text-slate-700 font-extrabold border-2 border-slate-200 border-b-4 cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" /> Zur Übersicht
            </button>
          </div>
        </div>

        {skillMap.size > 0 && (
          <div className="bg-white rounded-3xl border-2 border-slate-200 p-6 space-y-4">
            <h3 className="font-display text-xl font-bold text-slate-800">
              Trainierte Kompetenzen in dieser Runde
            </h3>
            <div className="grid sm:grid-cols-2 gap-3">
              {Array.from(skillMap.entries()).map(([id, sk]) => {
                const pct = sk.total > 0 ? Math.round((sk.correct / sk.total) * 100) : 0;
                return (
                  <div
                    key={id}
                    className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 flex items-center justify-between gap-2"
                  >
                    <div>
                      <p className="text-sm font-extrabold text-slate-800">{sk.label}</p>
                      <p className="text-xs font-semibold text-slate-500">
                        {sk.correct} / {sk.total} richtig
                      </p>
                    </div>
                    <span
                      className={`px-2.5 py-1 rounded-xl text-xs font-extrabold ${
                        pct >= 80
                          ? 'bg-emerald-100 text-emerald-800'
                          : pct >= 50
                            ? 'bg-amber-100 text-amber-800'
                            : 'bg-rose-100 text-rose-800'
                      }`}
                    >
                      {pct}%
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    );
  }

  const progressPct = Math.round(((currentIndex + 1) / totalItems) * 100);

  return (
    <div className="max-w-3xl mx-auto space-y-4">
      {/* Top Smart Drill Bar */}
      <div className="bg-white rounded-2xl border-2 border-slate-200 px-4 py-3.5 shadow-xs space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1.5 text-sm font-extrabold text-slate-600 hover:text-slate-900 cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" /> Beenden
          </button>

          <div className="flex flex-wrap items-center gap-2 text-xs sm:text-sm font-extrabold">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-violet-100 text-violet-800">
              <Target className="w-4 h-4" /> Schwächen-Trainer
            </span>
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-amber-100 text-amber-800">
              <Flame className="w-4 h-4 text-amber-500" /> {combo}×
            </span>
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-emerald-100 text-emerald-800">
              <Sparkles className="w-4 h-4 text-emerald-600" /> +{xpEarned} XP
            </span>
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-slate-100 text-slate-600">
              <Clock className="w-3.5 h-3.5" /> {formatDuration(elapsedSec)}
            </span>
            <span className="px-2.5 py-1 rounded-xl bg-sky-50 text-sky-800 border border-sky-200 text-xs font-extrabold">
              {currentIndex + 1} / {totalItems}
            </span>
          </div>
        </div>

        {/* Progress Bar */}
        <div className="h-2.5 rounded-full bg-slate-100 overflow-hidden">
          <div
            className="h-full bg-gradient-to-r from-violet-500 via-amber-400 to-emerald-500 transition-all duration-300"
            style={{ width: `${progressPct}%` }}
          />
        </div>

        {/* Adaptive Focus Info Strip */}
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-amber-50 border border-amber-200 text-amber-900 font-bold">
              <Brain className="w-3.5 h-3.5 text-amber-600" />
              {currentItem.reason}
            </span>
            {deck.targetSkillLabels.length > 0 && currentIndex === 0 && (
              <span className="text-slate-400 font-semibold hidden sm:inline">
                Fokus: {deck.targetSkillLabels.slice(0, 2).join(', ')}
              </span>
            )}
          </div>

          {activeBuddy && (
            <div className="flex items-center gap-1.5 font-bold text-slate-500">
              <img
                src={activeBuddy.imagePath}
                alt={activeBuddy.name}
                className="w-5 h-5 object-contain mix-blend-multiply"
                onError={(e) => {
                  (e.currentTarget as HTMLImageElement).style.display = 'none';
                }}
              />
              <span>{activeBuddy.name} trainiert mit dir!</span>
            </div>
          )}
        </div>
      </div>

      {/* Question Card */}
      <QuestionCard
        question={currentItem.question}
        sectionTitle={currentItem.sectionTitle}
        sectionInstruction={currentItem.sectionInstruction}
        mode="training"
        answer={currentAnswer}
        onChange={updateCurrentAnswer}
        locked={Boolean(currentEval)}
        evaluation={currentEval}
        onRequestCheck={handleCheck}
      />

      {/* Footer Actions */}
      <div className="flex items-center justify-between gap-3 pt-1">
        <button
          type="button"
          disabled={currentIndex === 0}
          onClick={() => {
            playTap();
            setCurrentIndex((i) => Math.max(0, i - 1));
          }}
          className="arcade-btn inline-flex items-center gap-1.5 px-4 py-3 rounded-2xl bg-white text-slate-700 font-extrabold border-2 border-slate-200 border-b-4 disabled:opacity-40 cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" /> Zurück
        </button>

        {!currentEval ? (
          <button
            type="button"
            onClick={handleCheck}
            disabled={!isQuestionAnswered(currentItem.question, currentAnswer)}
            className="arcade-btn inline-flex items-center gap-2 px-7 py-3 rounded-2xl bg-emerald-500 hover:bg-emerald-400 text-white font-extrabold border-2 border-emerald-600 border-b-4 disabled:opacity-40 cursor-pointer"
          >
            <CheckCircle2 className="w-5 h-5" /> Prüfen
          </button>
        ) : (
          <button
            type="button"
            onClick={handleNext}
            className="arcade-btn inline-flex items-center gap-2 px-7 py-3 rounded-2xl bg-sky-500 hover:bg-sky-400 text-white font-extrabold border-2 border-sky-600 border-b-4 cursor-pointer"
          >
            {currentIndex + 1 < totalItems ? 'Nächste Aufgabe' : 'Auswertung ansehen'}
            <ArrowRight className="w-5 h-5" />
          </button>
        )}
      </div>
    </div>
  );
}
