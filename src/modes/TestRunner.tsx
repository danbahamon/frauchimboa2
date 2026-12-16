import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Award,
  CheckCircle2,
  Clock,
  Flame,
  RotateCcw,
  Shield,
  Sparkles,
  Swords,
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
import { countWords, inferQuestionElement, roundPoints } from '../utils/grading';
import { flattenQuestions } from '../utils/packLoader';
import { useI18n } from '../i18n';
import { playCorrect, playFanfare, playTap, playWrong } from '../utils/sfx';
import { formatDuration } from '../utils/storage';

interface TestRunnerProps extends MinigameProps {
  runnerMode: 'training' | 'exam';
  sectionId?: string;
}

export function TestRunner({
  pack,
  activeBuddy,
  runnerMode,
  sectionId,
  onRecordAttempt,
  onCompleteSession,
  onBack,
}: TestRunnerProps) {
  const { t } = useI18n();
  const allItems = useMemo(() => {
    const flat = flattenQuestions(pack);
    return sectionId ? flat.filter((f) => f.section.id === sectionId) : flat;
  }, [pack, sectionId]);

  const [currentIndex, setCurrentIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<string, QuestionAnswerState>>({});
  const [trainingEvals, setTrainingEvals] = useState<Record<string, EvaluationResult>>({});
  const [combo, setCombo] = useState(0);
  const [bestCombo, setBestCombo] = useState(0);
  const [xpEarned, setXpEarned] = useState(0);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [finished, setFinished] = useState(false);
  const [examResults, setExamResults] = useState<Record<string, EvaluationResult>>({});
  const [showNavGrid, setShowNavGrid] = useState(false);
  const questionStartRef = useRef<number>(Date.now());

  const totalQuestions = allItems.length;
  const currentItem = allItems[currentIndex];

  // Timer
  useEffect(() => {
    if (finished) return;
    const id = window.setInterval(() => {
      setElapsedSec((s) => s + 1);
    }, 1000);
    return () => window.clearInterval(id);
  }, [finished]);

  useEffect(() => {
    questionStartRef.current = Date.now();
  }, [currentIndex]);

  const currentAnswer = currentItem ? answers[currentItem.question.id] ?? {} : {};
  const currentTrainingEval = currentItem
    ? trainingEvals[currentItem.question.id] ?? null
    : null;

  const updateCurrentAnswer = (next: QuestionAnswerState) => {
    if (!currentItem) return;
    setAnswers((prev) => ({ ...prev, [currentItem.question.id]: next }));
  };

  const handleTrainingCheck = () => {
    if (!currentItem) return;
    const q = currentItem.question;
    if (trainingEvals[q.id]) {
      handleNextQuestion();
      return;
    }

    const evalRes = evaluateQuestionAnswer(q, answers[q.id]);
    const timeMs = Date.now() - questionStartRef.current;
    setTrainingEvals((prev) => ({ ...prev, [q.id]: evalRes }));

    const nextCombo = evalRes.correct ? combo + 1 : 0;
    setCombo(nextCombo);
    if (nextCombo > bestCombo) setBestCombo(nextCombo);

    if (evalRes.correct) {
      playCorrect(nextCombo);
      setXpEarned((x) => x + 15 + Math.min(nextCombo, 10) * 2);
    } else {
      playWrong();
      setXpEarned((x) => x + 3);
    }

    onRecordAttempt({
      questionId: q.id,
      skillIds: q.tags.skills,
      vocabIds: q.tags.vocabIds,
      correct: evalRes.correct,
      pointsEarned: evalRes.pointsEarned,
      pointsPossible: q.points,
      timeMs,
      element: inferQuestionElement(q, pack),
    });
  };

  const finishTraining = () => {
    const totalPts = allItems.reduce((s, item) => s + item.question.points, 0);
    const earnedPts = roundPoints(
      allItems.reduce((s, item) => s + (trainingEvals[item.question.id]?.pointsEarned ?? 0), 0)
    );
    const scorePct = totalPts > 0 ? Math.round((earnedPts / totalPts) * 100) : 0;

    // Extract optional writing text for report log
    const writingItem = allItems.find((i) => i.question.questionType === 'writing_prompt');
    const writingText = writingItem ? answers[writingItem.question.id]?.text : undefined;

    if (scorePct >= 80) playFanfare();
    setFinished(true);
    onCompleteSession({
      mode: 'training-runner',
      durationSec: elapsedSec,
      scorePct,
      earnedPoints: earnedPts,
      totalPoints: totalPts,
      writingText,
      writingWordCount: writingText ? countWords(writingText) : undefined,
    });
  };

  const handleNextQuestion = () => {
    playTap();
    if (currentIndex + 1 < totalQuestions) {
      setCurrentIndex((i) => i + 1);
    } else if (runnerMode === 'training') {
      finishTraining();
    }
  };

  const handleSubmitExam = () => {
    const evalMap: Record<string, EvaluationResult> = {};
    let earnedPts = 0;
    let totalPts = 0;

    for (const item of allItems) {
      const q = item.question;
      const res = evaluateQuestionAnswer(q, answers[q.id]);
      evalMap[q.id] = res;
      earnedPts += res.pointsEarned;
      totalPts += q.points;

      onRecordAttempt({
        questionId: q.id,
        skillIds: q.tags.skills,
        vocabIds: q.tags.vocabIds,
        correct: res.correct,
        pointsEarned: res.pointsEarned,
        pointsPossible: q.points,
        element: inferQuestionElement(q, pack),
      });
    }

    const roundedEarned = roundPoints(earnedPts);
    const scorePct = totalPts > 0 ? Math.round((roundedEarned / totalPts) * 100) : 0;
    const writingItem = allItems.find((i) => i.question.questionType === 'writing_prompt');
    const writingText = writingItem ? answers[writingItem.question.id]?.text : undefined;

    setExamResults(evalMap);
    setFinished(true);
    if (scorePct >= 80) playFanfare();

    onCompleteSession({
      mode: 'exam-simulation',
      durationSec: elapsedSec,
      scorePct,
      earnedPoints: roundedEarned,
      totalPoints: totalPts,
      writingText,
      writingWordCount: writingText ? countWords(writingText) : undefined,
    });
  };

  const handleRestart = () => {
    playTap();
    setCurrentIndex(0);
    setAnswers({});
    setTrainingEvals({});
    setExamResults({});
    setCombo(0);
    setBestCombo(0);
    setXpEarned(0);
    setElapsedSec(0);
    setFinished(false);
  };

  const answeredCount = allItems.filter((item) =>
    isQuestionAnswered(item.question, answers[item.question.id])
  ).length;

  // Summary Screen
  if (finished) {
    const evalSource = runnerMode === 'exam' ? examResults : trainingEvals;
    const totalPts = allItems.reduce((s, item) => s + item.question.points, 0);
    const earnedPts = roundPoints(
      allItems.reduce((s, item) => s + (evalSource[item.question.id]?.pointsEarned ?? 0), 0)
    );
    const scorePct = totalPts > 0 ? Math.round((earnedPts / totalPts) * 100) : 0;
    const passedBoss = runnerMode === 'exam' && scorePct >= 80;

    // Breakdown by section
    const sectionMap = new Map<
      string,
      { title: string; earned: number; total: number; correctCount: number; count: number }
    >();
    for (const item of allItems) {
      const entry = sectionMap.get(item.section.id) ?? {
        title: item.section.title,
        earned: 0,
        total: 0,
        correctCount: 0,
        count: 0,
      };
      const ev = evalSource[item.question.id];
      entry.earned += ev?.pointsEarned ?? 0;
      entry.total += item.question.points;
      entry.correctCount += ev?.correct ? 1 : 0;
      entry.count += 1;
      sectionMap.set(item.section.id, entry);
    }

    // Breakdown by skill tag
    const skillMap = new Map<string, { label: string; correct: number; total: number }>();
    for (const item of allItems) {
      const ev = evalSource[item.question.id];
      for (const skillId of item.question.tags.skills) {
        const meta = pack.tagIndex.skills.find((s) => s.id === skillId);
        const entry = skillMap.get(skillId) ?? {
          label: meta?.label ?? skillId,
          correct: 0,
          total: 0,
        };
        entry.total += 1;
        if (ev?.correct) entry.correct += 1;
        skillMap.set(skillId, entry);
      }
    }

    return (
      <div className="max-w-3xl mx-auto space-y-6 animate-pop-in">
        <ConfettiBurst active={scorePct >= 80} />

        <div className="bg-white rounded-3xl border-2 border-slate-200 shadow-xl p-6 sm:p-8 text-center space-y-4">
          <div
            className={`w-20 h-20 mx-auto rounded-3xl flex items-center justify-center shadow-md ${
              scorePct >= 80
                ? 'bg-gradient-to-br from-amber-300 to-amber-500 text-white'
                : 'bg-gradient-to-br from-sky-400 to-sky-600 text-white'
            }`}
          >
            {passedBoss ? <Trophy className="w-10 h-10" /> : <Sparkles className="w-10 h-10" />}
          </div>

          <div>
            <span className="inline-block px-3 py-1 rounded-full bg-amber-100 text-amber-800 text-xs font-extrabold uppercase tracking-wide mb-2">
              {runnerMode === 'exam' ? t('common.examDone') : t('common.trainingDone')}
            </span>
            <h2 className="font-display text-3xl sm:text-4xl font-bold text-slate-800">
              {scorePct >= 80
                ? t('common.resultGreat')
                : scorePct >= 60
                  ? t('common.resultOk')
                  : t('common.resultKeep')}
            </h2>
          </div>

          {passedBoss && (
            <div className="inline-flex items-center gap-2 px-4 py-2 rounded-2xl bg-amber-50 border-2 border-amber-300 text-amber-900 font-extrabold text-sm">
              <Award className="w-5 h-5 text-amber-500" />
              {t('common.badgeExam')}
            </div>
          )}

          <div className="grid grid-cols-3 gap-3 pt-2">
            <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200">
              <div className="text-2xl sm:text-3xl font-display font-bold text-slate-800">
                {scorePct}%
              </div>
              <div className="text-xs font-bold text-slate-500">
                {t('common.pointsOf', { earned: earnedPts, total: totalPts })}
              </div>
            </div>
            <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200">
              <div className="text-2xl sm:text-3xl font-display font-bold text-sky-600">
                {formatDuration(elapsedSec)}
              </div>
              <div className="text-xs font-bold text-slate-500">{t('common.time')}</div>
            </div>
            <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200">
              <div className="text-2xl sm:text-3xl font-display font-bold text-amber-500">
                {runnerMode === 'training' ? `+${xpEarned}` : `${allItems.length}`}
              </div>
              <div className="text-xs font-bold text-slate-500">
                {runnerMode === 'training' ? t('common.xpCombo', { n: bestCombo }) : t('common.tasks')}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-3 pt-3">
            <button
              type="button"
              onClick={handleRestart}
              className="arcade-btn inline-flex items-center gap-2 px-5 py-3 rounded-2xl bg-amber-400 hover:bg-amber-300 text-slate-900 font-extrabold border-2 border-amber-500 border-b-4 cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" /> {t('common.playAgain')}
            </button>
            <button
              type="button"
              onClick={onBack}
              className="arcade-btn inline-flex items-center gap-2 px-5 py-3 rounded-2xl bg-white hover:bg-slate-50 text-slate-700 font-extrabold border-2 border-slate-200 border-b-4 cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" /> {t('common.toOverview')}
            </button>
          </div>
        </div>

        {/* Section Breakdown */}
        <div className="bg-white rounded-3xl border-2 border-slate-200 p-6 space-y-4">
          <h3 className="font-display text-xl font-bold text-slate-800">
            {t('common.sectionBreakdown')}
          </h3>
          <div className="space-y-3">
            {Array.from(sectionMap.values()).map((sec) => {
              const pct = sec.total > 0 ? Math.round((sec.earned / sec.total) * 100) : 0;
              return (
                <div key={sec.title} className="space-y-1.5">
                  <div className="flex items-center justify-between text-sm font-bold">
                    <span className="text-slate-700">{sec.title}</span>
                    <span className="text-slate-600">
                      {roundPoints(sec.earned)} / {sec.total} P. ({pct}%)
                    </span>
                  </div>
                  <div className="h-2.5 rounded-full bg-slate-100 overflow-hidden">
                    <div
                      className={`h-full rounded-full ${
                        pct >= 80
                          ? 'bg-emerald-500'
                          : pct >= 50
                            ? 'bg-amber-400'
                            : 'bg-rose-400'
                      }`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Skill Tag Breakdown */}
        {skillMap.size > 0 && (
          <div className="bg-white rounded-3xl border-2 border-slate-200 p-6 space-y-4">
            <h3 className="font-display text-xl font-bold text-slate-800">
              {t('common.skillBreakdown')}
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
                        {t('common.correctOf', { correct: sk.correct, total: sk.total })}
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

  if (!currentItem) {
    return (
      <div className="text-center py-12 space-y-4">
        <p className="font-bold text-slate-600">{t('common.noTasks')}</p>
        <button
          type="button"
          onClick={onBack}
          className="px-4 py-2 rounded-xl bg-slate-800 text-white font-bold cursor-pointer"
        >
          {t('common.back')}
        </button>
      </div>
    );
  }

  const progressPct = Math.round(((currentIndex + 1) / totalQuestions) * 100);
  const bossHpPct = Math.max(
    0,
    Math.round(((totalQuestions - answeredCount) / Math.max(1, totalQuestions)) * 100)
  );
  const examBudgetSec = pack.estimatedMinutes * 60;
  const remainingSec = Math.max(0, examBudgetSec - elapsedSec);

  return (
    <div className="max-w-3xl mx-auto space-y-2.5 sm:space-y-4">
      {/* Top Runner Bar */}
      <div className="bg-white rounded-2xl border-2 border-slate-200 px-3 py-2 sm:px-4 sm:py-3 shadow-xs space-y-1.5 sm:space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1 text-xs sm:text-sm font-extrabold text-slate-600 hover:text-slate-900 cursor-pointer shrink-0"
          >
            <ArrowLeft className="w-4 h-4" /> <span className="hidden sm:inline">{t('common.quit')}</span>
          </button>

          <div className="flex items-center gap-1.5 sm:gap-3 text-xs sm:text-sm font-extrabold">
            {runnerMode === 'training' ? (
              <>
                <span className="inline-flex items-center gap-1 px-2 py-0.5 sm:px-2.5 sm:py-1 rounded-xl bg-amber-100 text-amber-800">
                  <Flame className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-amber-500" /> {combo}×
                </span>
                <span className="inline-flex items-center gap-1 px-2 py-0.5 sm:px-2.5 sm:py-1 rounded-xl bg-emerald-100 text-emerald-800">
                  <Sparkles className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-emerald-600" /> +{xpEarned}
                </span>
              </>
            ) : (
              <>
                <span className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-rose-100 text-rose-800">
                  <Swords className="w-4 h-4" /> {t('common.bossFight')}
                </span>
                <span className="inline-flex items-center gap-1 px-2 py-0.5 sm:px-2.5 sm:py-1 rounded-xl bg-slate-100 text-slate-700 tabular-nums">
                  <Clock className="w-3.5 h-3.5 sm:w-4 sm:h-4" /> {formatDuration(remainingSec)}
                </span>
              </>
            )}

            <button
              type="button"
              onClick={() => {
                playTap();
                setShowNavGrid((v) => !v);
              }}
              className="px-2 py-0.5 sm:px-2.5 sm:py-1 rounded-xl bg-sky-50 text-sky-800 border border-sky-200 text-[11px] sm:text-xs font-extrabold cursor-pointer"
            >
              {currentIndex + 1}/{totalQuestions}
            </button>
          </div>
        </div>

        {/* Progress Bar / Boss HP */}
        {runnerMode === 'exam' ? (
          <div className="flex items-center gap-2 sm:gap-3">
            <div className="flex items-center gap-1 text-[11px] sm:text-xs font-extrabold text-rose-600 shrink-0">
              <Shield className="w-3.5 h-3.5 sm:w-4 sm:h-4" /> {t('common.bossHp')}
            </div>
            <div className="flex-1 h-2 sm:h-3 rounded-full bg-slate-100 overflow-hidden border border-slate-200">
              <div
                className="h-full bg-gradient-to-r from-rose-500 to-amber-500 transition-all duration-300"
                style={{ width: `${bossHpPct}%` }}
              />
            </div>
            <span className="text-[11px] sm:text-xs font-extrabold text-slate-500 shrink-0">
              {answeredCount}/{totalQuestions}
            </span>
          </div>
        ) : (
          <div className="h-1.5 sm:h-2.5 rounded-full bg-slate-100 overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-sky-400 via-emerald-400 to-amber-400 transition-all duration-300"
              style={{ width: `${progressPct}%` }}
            />
          </div>
        )}

        {/* Active Buddy Cheer in Exam Mode */}
        {runnerMode === 'exam' && activeBuddy && (
          <div className="hidden sm:flex items-center gap-2 text-xs font-bold text-slate-500">
            <span>{t('common.buddyFires', { name: activeBuddy.name })}</span>
          </div>
        )}

        {/* Expandable Question Navigator */}
        {showNavGrid && (
          <div className="pt-2 border-t border-slate-100 flex flex-wrap gap-1.5">
            {allItems.map((item, idx) => {
              const answered = isQuestionAnswered(item.question, answers[item.question.id]);
              const tEval = trainingEvals[item.question.id];
              let cls = 'bg-slate-100 text-slate-600 border-slate-200';
              if (idx === currentIndex) {
                cls = 'bg-sky-500 text-white border-sky-600';
              } else if (tEval) {
                cls = tEval.correct
                  ? 'bg-emerald-100 text-emerald-800 border-emerald-300'
                  : 'bg-rose-100 text-rose-800 border-rose-300';
              } else if (answered) {
                cls = 'bg-amber-100 text-amber-900 border-amber-300';
              }
              return (
                <button
                  key={item.question.id}
                  type="button"
                  onClick={() => {
                    playTap();
                    setCurrentIndex(idx);
                    setShowNavGrid(false);
                  }}
                  className={`w-8 h-8 rounded-lg border text-xs font-extrabold cursor-pointer ${cls}`}
                >
                  {idx + 1}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Active Question Card */}
      <QuestionCard
        question={currentItem.question}
        sectionTitle={currentItem.section.title}
        sectionInstruction={currentItem.section.instruction}
        mode={runnerMode}
        answer={currentAnswer}
        onChange={updateCurrentAnswer}
        locked={runnerMode === 'training' && Boolean(currentTrainingEval)}
        evaluation={runnerMode === 'training' ? currentTrainingEval : null}
        onRequestCheck={runnerMode === 'training' ? handleTrainingCheck : undefined}
      />

      {/* Bottom Action Footer */}
      <div className="flex items-center justify-between gap-2 sm:gap-3 pt-0.5 sm:pt-1">
        <button
          type="button"
          disabled={currentIndex === 0}
          onClick={() => {
            playTap();
            setCurrentIndex((i) => Math.max(0, i - 1));
          }}
          className="arcade-btn inline-flex items-center gap-1.5 px-3.5 py-2.5 sm:px-4 sm:py-3 rounded-2xl bg-white text-slate-700 text-sm sm:text-base font-extrabold border-2 border-slate-200 border-b-4 disabled:opacity-40 cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" /> {t('common.back')}
        </button>

        {runnerMode === 'training' ? (
          !currentTrainingEval ? (
            <button
              type="button"
              onClick={handleTrainingCheck}
              disabled={!isQuestionAnswered(currentItem.question, currentAnswer)}
              className="arcade-btn inline-flex items-center gap-2 px-5 py-2.5 sm:px-7 sm:py-3 rounded-2xl bg-emerald-500 hover:bg-emerald-400 text-white text-sm sm:text-base font-extrabold border-2 border-emerald-600 border-b-4 disabled:opacity-40 cursor-pointer"
            >
              <CheckCircle2 className="w-4 h-4 sm:w-5 sm:h-5" /> {t('common.check')}
            </button>
          ) : (
            <button
              type="button"
              onClick={handleNextQuestion}
              className="arcade-btn inline-flex items-center gap-2 px-5 py-2.5 sm:px-7 sm:py-3 rounded-2xl bg-sky-500 hover:bg-sky-400 text-white text-sm sm:text-base font-extrabold border-2 border-sky-600 border-b-4 cursor-pointer"
            >
              {currentIndex + 1 < totalQuestions ? t('common.next') : t('common.seeResults')}
              <ArrowRight className="w-4 h-4 sm:w-5 sm:h-5" />
            </button>
          )
        ) : currentIndex + 1 < totalQuestions ? (
          <button
            type="button"
            onClick={handleNextQuestion}
            className="arcade-btn inline-flex items-center gap-2 px-5 py-2.5 sm:px-7 sm:py-3 rounded-2xl bg-sky-500 hover:bg-sky-400 text-white text-sm sm:text-base font-extrabold border-2 border-sky-600 border-b-4 cursor-pointer"
          >
            {t('common.next')} <ArrowRight className="w-4 h-4" />
          </button>
        ) : (
          <button
            type="button"
            onClick={handleSubmitExam}
            className="arcade-btn inline-flex items-center gap-2 px-5 py-2.5 sm:px-7 sm:py-3 rounded-2xl bg-rose-500 hover:bg-rose-400 text-white text-sm sm:text-base font-extrabold border-2 border-rose-600 border-b-4 cursor-pointer"
          >
            <Swords className="w-4 h-4" /> {t('common.submitExam')}
          </button>
        )}
      </div>
    </div>
  );
}
