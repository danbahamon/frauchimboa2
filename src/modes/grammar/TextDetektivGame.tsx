import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  FileSearch,
  Highlighter,
  Stamp,
  Volume2,
  VolumeX,
  XCircle,
} from 'lucide-react';
import { useI18n } from '../../i18n';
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

type ReadingPayload = Extract<
  PracticeQuestion['interactive'],
  { type: 'reading_tf' }
>;

function splitSentences(passage: string): string[] {
  const parts = passage.match(/[^.!?]+[.!?]+|[^.!?]+$/g);
  return parts ? parts.map((s) => s.trim()).filter(Boolean) : [passage];
}

export function TextDetektivGame({
  pack,
  activeBuddy,
  onRecordAttempt,
  onCompleteSession,
  onBack,
}: MinigameProps) {
  const { t } = useI18n();
  const questions = useMemo(
    () =>
      flattenQuestions(pack)
        .map((f) => f.question)
        .filter((q) => q.interactive.type === 'reading_tf'),
    [pack]
  );

  const [caseIndex, setCaseIndex] = useState(0);
  const [highlightedSentences, setHighlightedSentences] = useState<Set<number>>(new Set());
  const [stamps, setStamps] = useState<Record<string, 'Richtig' | 'Falsch'>>({});
  const [checked, setChecked] = useState(false);
  const [combo, setCombo] = useState(0);
  const [bestCombo, setBestCombo] = useState(0);
  const [xpEarned, setXpEarned] = useState(0);
  const [earnedPoints, setEarnedPoints] = useState(0);
  const [totalStatementsCorrect, setTotalStatementsCorrect] = useState(0);
  const [totalStatementsCount, setTotalStatementsCount] = useState(0);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [finished, setFinished] = useState(false);

  const startRef = useRef<number>(Date.now());
  const sessionStartRef = useRef<number>(Date.now());

  const currentQuestion = questions[caseIndex];
  const payload = currentQuestion?.interactive as ReadingPayload | undefined;
  const sentences = useMemo(
    () => (payload ? splitSentences(payload.passage) : []),
    [payload]
  );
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
    setHighlightedSentences(new Set());
    setStamps({});
    setChecked(false);
    startRef.current = Date.now();
  }, [caseIndex]);

  useEffect(() => () => stopSpeaking(), []);

  if (questions.length === 0 || !currentQuestion || !payload) {
    return (
      <GrammarEmptyState
        title="Text-Detektiv"
        message="Dieses Übungspaket enthält keine Leseverstehen-Aufgaben (reading_tf)."
        onBack={onBack}
      />
    );
  }

  const allStamped = payload.statements.every((st) => Boolean(stamps[st.id]));

  const toggleHighlight = (sIdx: number) => {
    playTap();
    setHighlightedSentences((prev) => {
      const next = new Set(prev);
      if (next.has(sIdx)) next.delete(sIdx);
      else next.add(sIdx);
      return next;
    });
  };

  const handleStamp = (statementId: string, value: 'Richtig' | 'Falsch') => {
    if (checked) return;
    playTap();
    setStamps((prev) => ({ ...prev, [statementId]: value }));
  };

  const handleCheckCase = () => {
    if (checked || !allStamped) return;
    let rightCount = 0;
    for (const st of payload.statements) {
      if (stamps[st.id] === st.answer) rightCount += 1;
    }

    const totalSt = payload.statements.length || 1;
    const allCorrect = rightCount === totalSt;
    const pts = roundPoints((rightCount / totalSt) * currentQuestion.points);

    const nextCombo = allCorrect ? combo + 1 : 0;
    setCombo(nextCombo);
    if (nextCombo > bestCombo) setBestCombo(nextCombo);

    if (allCorrect) {
      playCorrect(nextCombo);
      setXpEarned((x) => x + 25 + (highlightedSentences.size > 0 ? 5 : 0));
    } else if (rightCount > 0) {
      playCorrect(1);
      setXpEarned((x) => x + rightCount * 5);
    } else {
      playWrong();
      setXpEarned((x) => x + 4);
    }

    setEarnedPoints((p) => roundPoints(p + pts));
    setTotalStatementsCorrect((c) => c + rightCount);
    setTotalStatementsCount((c) => c + totalSt);
    setChecked(true);

    onRecordAttempt({
      questionId: currentQuestion.id,
      skillIds: currentQuestion.tags.skills,
      vocabIds: currentQuestion.tags.vocabIds,
      correct: allCorrect,
      pointsEarned: pts,
      pointsPossible: currentQuestion.points,
      timeMs: Date.now() - startRef.current,
      element: 'gram',
      xpBonus: highlightedSentences.size > 0 ? 5 : 0,
    });
  };

  const handleNextCase = () => {
    playTap();
    stopSpeaking();
    if (caseIndex + 1 >= questions.length) {
      const durationSec = Math.max(1, Math.round((Date.now() - sessionStartRef.current) / 1000));
      const scorePct = totalPoints > 0 ? Math.round((earnedPoints / totalPoints) * 100) : 100;
      setFinished(true);
      playFanfare();
      onCompleteSession({
        mode: 'reading-lab',
        durationSec,
        scorePct,
        earnedPoints,
        totalPoints,
      });
    } else {
      setCaseIndex((i) => i + 1);
    }
  };

  const handleReplay = () => {
    setCaseIndex(0);
    setCombo(0);
    setBestCombo(0);
    setXpEarned(0);
    setEarnedPoints(0);
    setTotalStatementsCorrect(0);
    setTotalStatementsCount(0);
    setElapsedSec(0);
    setChecked(false);
    setFinished(false);
    sessionStartRef.current = Date.now();
  };

  if (finished) {
    const scorePct = totalPoints > 0 ? Math.round((earnedPoints / totalPoints) * 100) : 100;
    return (
      <GrammarSummaryCard
        title="Alle Fälle gelöst!"
        subtitle={t('game.text-detektiv.done')}
        scorePct={scorePct}
        earnedPoints={earnedPoints}
        totalPoints={totalPoints}
        xpEarned={xpEarned}
        bestCombo={bestCombo}
        durationSec={elapsedSec}
        activeBuddy={activeBuddy}
        extraStats={[
          { label: 'Fallakten', value: `${questions.length}` },
          {
            label: 'Aussagen richtig',
            value: `${totalStatementsCorrect} / ${totalStatementsCount}`,
          },
        ]}
        onReplay={handleReplay}
        onBack={onBack}
      />
    );
  }

  return (
    <div className="max-w-5xl mx-auto pb-10">
      <GrammarArcadeHeader
        title="Text-Detektiv"
        subtitle={t('game.text-detektiv.case', {
          n: caseIndex + 1,
          total: questions.length,
          title: payload.title,
        })}
        badgeText="🔍 Beweis-Modus"
        currentStep={caseIndex}
        totalSteps={questions.length}
        combo={combo}
        xpEarned={xpEarned}
        elapsedSec={elapsedSec}
        accentGradient="from-sky-500 to-indigo-500"
        onBack={onBack}
      />

      {/* Split-Screen Case File Reader + Statements */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start animate-pop-in">
        {/* Left: Highlightable Case File */}
        <div className="lg:col-span-6 bg-amber-50/70 rounded-3xl border-2 border-amber-200 shadow-sm p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3 mb-4 border-b-2 border-amber-200/80">
            <div className="flex items-center gap-2">
              <div className="w-9 h-9 rounded-xl bg-amber-400 text-amber-950 flex items-center justify-center shadow-xs">
                <FileSearch className="w-5 h-5" />
              </div>
              <div>
                <div className="text-[11px] font-extrabold uppercase tracking-wider text-amber-700">
                  Fallakte #{caseIndex + 1}
                </div>
                <h3 className="font-display text-lg sm:text-xl font-bold text-slate-800">
                  {payload.title}
                </h3>
              </div>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => {
                  playTap();
                  speakGerman(`${payload.title}. ${payload.passage}`, 0.9);
                }}
                className="arcade-btn inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-white hover:bg-sky-50 text-sky-700 font-bold text-xs border-2 border-sky-200 border-b-4 border-b-sky-300 cursor-pointer"
              >
                <Volume2 className="w-3.5 h-3.5" />
                Vorlesen
              </button>
              <button
                type="button"
                onClick={() => stopSpeaking()}
                aria-label="Vorlesen stoppen"
                className="arcade-btn p-1.5 rounded-xl bg-white hover:bg-slate-100 text-slate-500 border-2 border-slate-200 border-b-4 border-b-slate-300 cursor-pointer"
              >
                <VolumeX className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          <div className="flex items-center justify-between gap-2 mb-3 text-xs font-bold text-amber-800 bg-amber-100/80 rounded-xl px-3 py-2 border border-amber-200">
            <span className="flex items-center gap-1.5">
              <Highlighter className="w-4 h-4 text-amber-600 shrink-0" />
              Klicke Sätze an, um Beweise neon-gelb zu markieren!
            </span>
            <span className="shrink-0 px-2 py-0.5 rounded-full bg-white text-amber-700">
              {highlightedSentences.size} markiert
            </span>
          </div>

          <div className="bg-white rounded-2xl border border-amber-200 p-4 sm:p-5 leading-8 text-base sm:text-[17px] font-medium text-slate-800 space-y-1">
            {sentences.map((sentence, sIdx) => {
              const isHighlighted = highlightedSentences.has(sIdx);
              return (
                <span
                  key={sIdx}
                  role="button"
                  tabIndex={0}
                  onClick={() => toggleHighlight(sIdx)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      toggleHighlight(sIdx);
                    }
                  }}
                  className={`inline cursor-pointer rounded-md px-1 py-0.5 mr-1 transition-colors select-none ${
                    isHighlighted
                      ? 'bg-yellow-300/90 text-slate-900 ring-2 ring-yellow-400 font-semibold'
                      : 'hover:bg-yellow-100/80'
                  }`}
                >
                  {sentence}
                </span>
              );
            })}
          </div>
        </div>

        {/* Right: Stampable Statements */}
        <div className="lg:col-span-6 space-y-3.5">
          {payload.statements.map((st, sIdx) => {
            const chosen = stamps[st.id];
            const isCorrect = checked && chosen === st.answer;
            const isWrong = checked && chosen !== st.answer;

            return (
              <div
                key={st.id}
                className={`relative bg-white rounded-2xl border-2 p-4 shadow-xs transition-all ${
                  isCorrect
                    ? 'border-emerald-300 bg-emerald-50/40'
                    : isWrong
                    ? 'border-rose-300 bg-rose-50/40'
                    : 'border-slate-200'
                }`}
              >
                {/* Animated Stamp Badge */}
                {chosen && (
                  <div
                    className={`pointer-events-none absolute -top-2.5 right-3 px-2.5 py-0.5 rounded-lg border-2 font-display font-extrabold text-xs uppercase tracking-wider shadow-xs -rotate-6 animate-pop-in ${
                      chosen === 'Richtig'
                        ? 'bg-emerald-100 border-emerald-500 text-emerald-700'
                        : 'bg-rose-100 border-rose-500 text-rose-700'
                    }`}
                  >
                    {chosen === 'Richtig' ? t('q.true') : t('q.false')}
                  </div>
                )}

                <div className="flex items-start gap-2.5 mb-3 pr-16">
                  <span className="w-6 h-6 shrink-0 rounded-lg bg-slate-100 text-slate-600 font-extrabold text-xs flex items-center justify-center mt-0.5">
                    {sIdx + 1}
                  </span>
                  <p className="font-bold text-slate-800 text-sm sm:text-base leading-snug">
                    {st.statement}
                  </p>
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    disabled={checked}
                    onClick={() => handleStamp(st.id, 'Richtig')}
                    className={`arcade-btn inline-flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl font-extrabold text-sm border-2 border-b-4 cursor-pointer ${
                      chosen === 'Richtig'
                        ? 'bg-emerald-500 text-white border-emerald-600 border-b-emerald-800'
                        : 'bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border-emerald-200 border-b-emerald-300'
                    }`}
                  >
                    <Stamp className="w-4 h-4" />
                    {t('q.true')}
                  </button>
                  <button
                    type="button"
                    disabled={checked}
                    onClick={() => handleStamp(st.id, 'Falsch')}
                    className={`arcade-btn inline-flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl font-extrabold text-sm border-2 border-b-4 cursor-pointer ${
                      chosen === 'Falsch'
                        ? 'bg-rose-500 text-white border-rose-600 border-b-rose-800'
                        : 'bg-rose-50 hover:bg-rose-100 text-rose-800 border-rose-200 border-b-rose-300'
                    }`}
                  >
                    <Stamp className="w-4 h-4" />
                    {t('q.false')}
                  </button>
                </div>

                {checked && (
                  <div
                    className={`mt-3 rounded-xl px-3 py-2 text-xs sm:text-sm font-semibold flex items-start gap-2 animate-pop-in ${
                      isCorrect
                        ? 'bg-emerald-100/80 text-emerald-900'
                        : 'bg-rose-100/80 text-rose-900'
                    }`}
                  >
                    {isCorrect ? (
                      <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                    ) : (
                      <XCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                    )}
                    <span>
                      <strong>{st.answer}</strong>
                      {st.reason ? ` — ${st.reason}` : ''}
                    </span>
                  </div>
                )}
              </div>
            );
          })}

          <div className="pt-2 flex justify-end">
            {!checked ? (
              <button
                type="button"
                disabled={!allStamped}
                onClick={handleCheckCase}
                className="arcade-btn w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-45 text-white font-extrabold text-base border-2 border-indigo-700 border-b-4 border-b-indigo-900 cursor-pointer"
              >
                <FileSearch className="w-5 h-5" />
                Fallakte prüfen!
              </button>
            ) : (
              <button
                type="button"
                onClick={handleNextCase}
                className="arcade-btn w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl bg-sky-500 hover:bg-sky-600 text-white font-extrabold text-base border-2 border-sky-600 border-b-4 border-b-sky-800 cursor-pointer"
              >
                {caseIndex + 1 >= questions.length ? 'Abschlussbericht' : 'Nächste Fallakte'}
                <ArrowRight className="w-5 h-5" />
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
