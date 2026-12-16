import { useCallback, useEffect, useRef, useState } from 'react';
import { FastForward, Heart, Pause, Play, Sparkles, Zap } from 'lucide-react';
import type { MinigameProps } from '../../types/minigame';
import type { WortMonElement } from '../../types/minigame';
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
  useFreshDeck,
  vocabToElement,
} from './vocabShared';

interface RunnerGateRound {
  id: string;
  prompt: string;
  correctLabel: string;
  germanSpeech: string;
  lanes: string[]; // length 3
  correctLane: 0 | 1 | 2;
  questionId?: string;
  vocabId?: string;
  element: WortMonElement;
}

const ROUND_SIZE = 12;
const MAX_LIVES = 3;

function buildRunnerRounds(
  pack: MinigameProps['pack'],
  direction: 'es_to_de' | 'de_to_es'
): RunnerGateRound[] {
  const rounds: RunnerGateRound[] = [];
  const usedKeys = new Set<string>();

  // 1. Translation questions from pack
  for (const { question } of flattenQuestions(pack)) {
    if (question.interactive.type === 'translation') {
      const p = question.interactive;
      const prompt = direction === 'es_to_de' ? p.es : p.deFull;
      const correctLabel = direction === 'es_to_de' ? p.deFull : p.es;
      const key = prompt.toLowerCase();
      if (usedKeys.has(key)) continue;

      let dists = p.distractors.filter(
        (d) => d.trim().toLowerCase() !== correctLabel.trim().toLowerCase()
      );
      if (direction !== p.direction || dists.length < 2) {
        const pool = pack.vocabulary
          .map((v) => (direction === 'es_to_de' ? v.deFull : v.es))
          .filter((t) => t.toLowerCase() !== correctLabel.toLowerCase());
        dists = shuffleArray(Array.from(new Set(pool))).slice(0, 2);
      } else {
        dists = shuffleArray(dists).slice(0, 2);
      }

      if (dists.length === 2) {
        usedKeys.add(key);
        const lanes = shuffleArray([correctLabel, dists[0], dists[1]]);
        const correctLane = lanes.indexOf(correctLabel) as 0 | 1 | 2;
        const vocab = pack.vocabulary.find((v) => v.id === question.tags.vocabIds[0]);
        rounds.push({
          id: `q_${question.id}`,
          prompt,
          correctLabel,
          germanSpeech: p.deFull,
          lanes,
          correctLane,
          questionId: question.id,
          vocabId: question.tags.vocabIds[0],
          element: vocabToElement(vocab),
        });
      }
    }
  }

  // 2. Fill remaining from vocabulary
  const sortedVocab = shuffleArray(pack.vocabulary);

  for (const vocab of sortedVocab) {
    const prompt = direction === 'es_to_de' ? vocab.es : vocab.deFull;
    const correctLabel = direction === 'es_to_de' ? vocab.deFull : vocab.es;
    const key = prompt.toLowerCase();
    if (usedKeys.has(key)) continue;

    // Prefer distractors from same kind/category
    const sameKind = pack.vocabulary.filter(
      (v) => v.id !== vocab.id && v.kind === vocab.kind
    );
    const fallback = pack.vocabulary.filter((v) => v.id !== vocab.id);
    const candidatePool = (sameKind.length >= 2 ? sameKind : fallback)
      .map((v) => (direction === 'es_to_de' ? v.deFull : v.es))
      .filter((t) => t.toLowerCase() !== correctLabel.toLowerCase());

    const dists = shuffleArray(Array.from(new Set(candidatePool))).slice(0, 2);
    if (dists.length < 2) continue;

    usedKeys.add(key);
    const lanes = shuffleArray([correctLabel, dists[0], dists[1]]);
    const correctLane = lanes.indexOf(correctLabel) as 0 | 1 | 2;
    rounds.push({
      id: `v_${vocab.id}`,
      prompt,
      correctLabel,
      germanSpeech: vocab.deFull,
      lanes,
      correctLane,
      vocabId: vocab.id,
      element: vocabToElement(vocab),
    });
  }

  return rounds;
}

export function WortRunnerGame({
  pack,
  activeBuddy,
  onRecordAttempt,
  onCompleteSession,
  onBack,
}: MinigameProps) {
  const { t } = useI18n();
  const [direction, setDirection] = useState<'es_to_de' | 'de_to_es'>('es_to_de');
  const [seed, setSeed] = useState(0);
  const wordKey = `${direction}:${pack.vocabulary.map((word) => word.id).join('|')}`;
  const rounds = useFreshDeck(
    wordKey,
    (recentIds) => {
      const all = buildRunnerRounds(pack, direction);
      return {
        items: takeRound(all, recentIds, (round) => round.id, ROUND_SIZE, 20),
        bankSize: all.length,
      };
    },
    [pack, direction, seed, wordKey],
    (round) => round.id
  );

  const [index, setIndex] = useState(0);
  const [playerLane, setPlayerLane] = useState<0 | 1 | 2>(1);
  const [gateY, setGateY] = useState(0);
  const [lives, setLives] = useState(MAX_LIVES);
  const [combo, setCombo] = useState(0);
  const [bestCombo, setBestCombo] = useState(0);
  const [correctCount, setCorrectCount] = useState(0);
  const [answeredCount, setAnsweredCount] = useState(0);
  const [xpEarned, setXpEarned] = useState(0);
  const [paused, setPaused] = useState(false);
  const [finished, setFinished] = useState(false);
  const [crashState, setCrashState] = useState<{
    ok: boolean;
    hitLane: number;
    correctLabel: string;
  } | null>(null);

  const startTimeRef = useRef(Date.now());
  const roundStartRef = useRef(Date.now());
  const gateYRef = useRef(0);
  const laneRef = useRef<0 | 1 | 2>(1);
  const resolvingRef = useRef(false);
  const sessionCompletedRef = useRef(false);

  const currentRound = rounds[index];

  const finishRun = useCallback(
    (finalCorrect: number, finalTotal: number) => {
      if (sessionCompletedRef.current) return;
      sessionCompletedRef.current = true;
      setFinished(true);
      const total = Math.max(1, finalTotal);
      const scorePct = Math.round((finalCorrect / total) * 100);
      if (scorePct >= 80) playFanfare();
      onCompleteSession({
        mode: 'flashcards',
        durationSec: Math.max(1, Math.round((Date.now() - startTimeRef.current) / 1000)),
        scorePct,
        earnedPoints: finalCorrect,
        totalPoints: total,
      });
    },
    [onCompleteSession]
  );

  const resolveGate = useCallback(
    (chosenLane: 0 | 1 | 2) => {
      if (resolvingRef.current || finished || !currentRound) return;
      resolvingRef.current = true;

      const isCorrect = chosenLane === currentRound.correctLane;
      const nextCorrect = correctCount + (isCorrect ? 1 : 0);
      const nextAnswered = answeredCount + 1;
      const nextCombo = isCorrect ? combo + 1 : 0;
      const nextLives = isCorrect ? lives : Math.max(0, lives - 1);

      setPlayerLane(chosenLane);
      laneRef.current = chosenLane;
      setCorrectCount(nextCorrect);
      setAnsweredCount(nextAnswered);
      setCombo(nextCombo);
      setBestCombo((b) => Math.max(b, nextCombo));
      setLives(nextLives);
      setCrashState({
        ok: isCorrect,
        hitLane: chosenLane,
        correctLabel: currentRound.correctLabel,
      });

      if (isCorrect) {
        playCorrect(nextCombo);
        setXpEarned((x) => x + 15 + Math.min(nextCombo, 10) * 2);
        speakGerman(currentRound.germanSpeech);
      } else {
        playWrong();
        setXpEarned((x) => x + 3);
      }

      onRecordAttempt({
        questionId: currentRound.questionId,
        vocabIds: currentRound.vocabId ? [currentRound.vocabId] : undefined,
        skillIds: ['vocab:translation'],
        correct: isCorrect,
        pointsEarned: isCorrect ? 1 : 0,
        pointsPossible: 1,
        timeMs: Date.now() - roundStartRef.current,
        element: currentRound.element,
      });

      window.setTimeout(() => {
        setCrashState(null);
        const isLast = index + 1 >= rounds.length;
        if (nextLives <= 0 || isLast) {
          finishRun(nextCorrect, nextAnswered);
        } else {
          setIndex((i) => i + 1);
          gateYRef.current = 0;
          setGateY(0);
          roundStartRef.current = Date.now();
        }
        resolvingRef.current = false;
      }, isCorrect ? 550 : 1100);
    },
    [
      answeredCount,
      combo,
      correctCount,
      currentRound,
      finishRun,
      finished,
      index,
      lives,
      onRecordAttempt,
      rounds.length,
    ]
  );

  // Runner loop
  useEffect(() => {
    if (finished || paused || !currentRound || crashState) return;
    let rafId = 0;
    let lastTs = performance.now();

    const durationMs = Math.max(2800, 6200 - combo * 280);

    const tick = (now: number) => {
      const dt = Math.min(64, now - lastTs);
      lastTs = now;
      const nextY = gateYRef.current + (dt / durationMs) * 100;
      if (nextY >= 80) {
        gateYRef.current = 80;
        setGateY(80);
        resolveGate(laneRef.current);
        return;
      }
      gateYRef.current = nextY;
      setGateY(nextY);
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [combo, crashState, currentRound, finished, paused, resolveGate]);

  // Keyboard controls
  useEffect(() => {
    if (finished) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'p' || e.key === 'P') {
        setPaused((p) => !p);
        return;
      }
      if (paused || crashState) return;
      if (e.key === 'ArrowLeft' || e.key.toLowerCase() === 'a') {
        e.preventDefault();
        playTap();
        const next = Math.max(0, laneRef.current - 1) as 0 | 1 | 2;
        laneRef.current = next;
        setPlayerLane(next);
      } else if (e.key === 'ArrowRight' || e.key.toLowerCase() === 'd') {
        e.preventDefault();
        playTap();
        const next = Math.min(2, laneRef.current + 1) as 0 | 1 | 2;
        laneRef.current = next;
        setPlayerLane(next);
      } else if (e.key === '1' || e.key === '2' || e.key === '3') {
        e.preventDefault();
        playTap();
        const target = (Number(e.key) - 1) as 0 | 1 | 2;
        laneRef.current = target;
        setPlayerLane(target);
      } else if (e.key === ' ' || e.key === 'Enter' || e.key === 'ArrowUp') {
        e.preventDefault();
        resolveGate(laneRef.current);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [crashState, finished, paused, resolveGate]);

  const resetRun = (nextDir?: 'es_to_de' | 'de_to_es') => {
    if (nextDir) setDirection(nextDir);
    sessionCompletedRef.current = false;
    resolvingRef.current = false;
    startTimeRef.current = Date.now();
    roundStartRef.current = Date.now();
    gateYRef.current = 0;
    laneRef.current = 1;
    setSeed((s) => s + 1);
    setIndex(0);
    setPlayerLane(1);
    setGateY(0);
    setLives(MAX_LIVES);
    setCombo(0);
    setBestCombo(0);
    setCorrectCount(0);
    setAnsweredCount(0);
    setXpEarned(0);
    setPaused(false);
    setFinished(false);
    setCrashState(null);
  };

  if (rounds.length === 0) {
    return (
      <EmptyDataFallback
        title="Wort-Runner"
        message="Für Wort-Runner werden mindestens 3 Vokabeln im Paket benötigt."
        onBack={onBack}
      />
    );
  }

  if (finished) {
    const scorePct = answeredCount > 0 ? (correctCount / answeredCount) * 100 : 0;
    return (
      <GameSummaryCard
        title="Wort-Runner"
        scorePct={scorePct}
        correctCount={correctCount}
        totalCount={answeredCount}
        bestCombo={bestCombo}
        xpEarned={xpEarned}
        activeBuddy={activeBuddy}
        onRestart={() => resetRun()}
        onBack={onBack}
      />
    );
  }

  return (
    <div className="max-w-2xl mx-auto">
      <GameHeader
        title="Wort-Runner"
        subtitle={t('game.wort-runner.how')}
        combo={combo}
        onBack={onBack}
        currentStep={index}
        totalSteps={rounds.length}
        rightSlot={
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                playTap();
                resetRun(direction === 'es_to_de' ? 'de_to_es' : 'es_to_de');
              }}
              className="arcade-btn px-2.5 py-1 rounded-xl bg-sky-50 text-sky-800 font-extrabold text-xs border-2 border-sky-200 border-b-4 border-b-sky-300 cursor-pointer"
              title="Richtung wechseln"
            >
              {direction === 'es_to_de' ? 'ES → DE' : 'DE → ES'}
            </button>
            <span className="px-2.5 py-1 rounded-xl bg-slate-100 text-slate-700 font-bold text-xs border border-slate-200">
              {index + 1}/{rounds.length}
            </span>
            <div className="inline-flex items-center gap-0.5 px-2 py-1 rounded-xl bg-rose-50 border border-rose-200">
              {Array.from({ length: MAX_LIVES }).map((_, i) => (
                <Heart
                  key={i}
                  className={`w-4 h-4 ${
                    i < lives ? 'fill-rose-500 text-rose-500' : 'text-rose-200'
                  }`}
                />
              ))}
            </div>
            <button
              type="button"
              onClick={() => {
                playTap();
                setPaused((p) => !p);
              }}
              className="arcade-btn p-1.5 rounded-xl bg-white border-2 border-slate-200 border-b-4 border-b-slate-300 text-slate-700 cursor-pointer"
              aria-label={paused ? 'Weiter' : 'Pause'}
            >
              {paused ? <Play className="w-4 h-4" /> : <Pause className="w-4 h-4" />}
            </button>
          </div>
        }
      />

      {/* Prompt Banner */}
      <div className="mb-2 sm:mb-3 rounded-2xl bg-gradient-to-r from-sky-500 via-blue-500 to-indigo-500 text-white px-3 py-2 sm:p-4 text-center shadow-md border-2 border-sky-600">
        <div className="text-[10px] sm:text-[11px] font-extrabold uppercase tracking-wider text-sky-100">
          {direction === 'es_to_de' ? 'Finde das deutsche Wort für:' : 'Finde die spanische Übersetzung für:'}
        </div>
        <div className={`font-display font-bold mt-0.5 ${fitWordClass(currentRound.prompt, 'lg')}`}>
          {currentRound.prompt}
        </div>
      </div>

      {/* 3-Lane Arcade Track */}
      <div className="relative rounded-3xl border-2 border-slate-300 bg-gradient-to-b from-slate-800 via-slate-700 to-slate-800 shadow-lg overflow-hidden select-none">
        <div className="relative grid grid-cols-3 h-[275px] sm:h-[380px]">
          {[0, 1, 2].map((laneIdx) => {
            const isActive = playerLane === laneIdx;
            return (
              <button
                key={laneIdx}
                type="button"
                onClick={() => {
                  if (paused || crashState) return;
                  playTap();
                  if (laneRef.current === laneIdx) {
                    resolveGate(laneIdx as 0 | 1 | 2);
                  } else {
                    laneRef.current = laneIdx as 0 | 1 | 2;
                    setPlayerLane(laneIdx as 0 | 1 | 2);
                  }
                }}
                className={`relative border-r last:border-r-0 border-dashed border-slate-500/70 transition-colors cursor-pointer focus:outline-none ${
                  isActive ? 'bg-sky-500/15' : 'hover:bg-white/5'
                }`}
              >
                <span className="absolute bottom-2 left-1/2 -translate-x-1/2 text-[11px] font-extrabold text-slate-400">
                  Spur {laneIdx + 1}
                </span>
              </button>
            );
          })}

          {/* Approaching 3-Gate Row */}
          <div
            className="pointer-events-none absolute inset-x-0 grid grid-cols-3 gap-1.5 sm:gap-2.5 px-1.5 sm:px-3"
            style={{
              top: `${Math.min(72, gateY * 0.86)}%`,
            }}
          >
            {currentRound.lanes.map((label, idx) => {
              const isHitGate = crashState && crashState.hitLane === idx;
              const isRightGate = idx === currentRound.correctLane;
              let gateClass =
                'bg-white text-slate-900 border-amber-400 border-b-amber-600';
              if (crashState) {
                if (isRightGate) {
                  gateClass =
                    'bg-emerald-500 text-white border-emerald-600 border-b-emerald-700 scale-105';
                } else if (isHitGate) {
                  gateClass =
                    'bg-rose-500 text-white border-rose-600 border-b-rose-700 animate-wiggle';
                } else {
                  gateClass = 'bg-slate-200 text-slate-500 border-slate-300 opacity-60';
                }
              }

              return (
                <div
                  key={`${currentRound.id}_${idx}`}
                  className={`rounded-2xl border-2 border-b-4 px-1 sm:px-1.5 py-2 sm:py-3 text-center shadow-md transition-transform ${gateClass}`}
                >
                  <div className={`font-display font-bold ${fitWordClass(label, 'sm')}`}>
                    {label}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Player / WortMon Runner Sprite */}
          <div
            className="pointer-events-none absolute bottom-7 w-1/3 flex justify-center transition-[left] duration-120 ease-out"
            style={{ left: `${playerLane * 33.3333}%` }}
          >
            <div
              className={`relative flex items-center justify-center rounded-2xl p-1.5 ${
                crashState
                  ? crashState.ok
                    ? 'scale-110 transition-transform'
                    : 'animate-wiggle'
                  : ''
              }`}
            >
              {activeBuddy ? (
                <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl bg-white/95 border-2 border-sky-300 shadow-lg flex items-center justify-center p-1">
                  <img
                    src={activeBuddy.imagePath}
                    alt={activeBuddy.name}
                    className="w-full h-full object-contain mix-blend-multiply"
                  />
                </div>
              ) : (
                <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-2xl bg-gradient-to-br from-amber-400 to-orange-500 border-2 border-white shadow-lg flex items-center justify-center text-white">
                  <Zap className="w-8 h-8 fill-yellow-100" />
                </div>
              )}
              {crashState?.ok && (
                <Sparkles className="w-6 h-6 text-amber-300 absolute -top-2 -right-2 animate-ping" />
              )}
            </div>
          </div>

          {/* Crash Feedback Toast */}
          {crashState && (
            <div className="pointer-events-none absolute inset-x-4 top-3 flex justify-center">
              <div
                className={`animate-pop-in px-4 py-1.5 rounded-2xl font-extrabold text-sm shadow-lg border-2 ${
                  crashState.ok
                    ? 'bg-emerald-500 text-white border-emerald-600'
                    : 'bg-rose-500 text-white border-rose-600'
                }`}
              >
                {crashState.ok
                  ? `Volltreffer! ${crashState.correctLabel}`
                  : `Richtig war: ${crashState.correctLabel}`}
              </div>
            </div>
          )}

          {paused && (
            <div className="absolute inset-0 bg-slate-900/50 backdrop-blur-[2px] flex items-center justify-center z-20">
              <button
                type="button"
                onClick={() => {
                  playTap();
                  setPaused(false);
                }}
                className="arcade-btn inline-flex items-center gap-2 px-6 py-3 rounded-2xl bg-sky-500 hover:bg-sky-600 text-white font-extrabold text-lg border-2 border-sky-600 border-b-4 border-b-sky-700 cursor-pointer"
              >
                <Play className="w-5 h-5" />
                Weiter laufen
              </button>
            </div>
          )}
        </div>

        {/* Controls Bar */}
        <div className="flex items-center justify-between gap-2 p-3 bg-slate-900/90 border-t border-slate-700">
          <div className="flex items-center gap-2 flex-1">
            {[0, 1, 2].map((idx) => (
              <button
                key={idx}
                type="button"
                disabled={paused || !!crashState}
                onClick={() => {
                  playTap();
                  laneRef.current = idx as 0 | 1 | 2;
                  setPlayerLane(idx as 0 | 1 | 2);
                }}
                className={`arcade-btn flex-1 py-2.5 rounded-xl font-extrabold text-sm border-2 border-b-4 cursor-pointer ${
                  playerLane === idx
                    ? 'bg-sky-500 text-white border-sky-400 border-b-sky-700'
                    : 'bg-slate-700 text-slate-200 border-slate-600 border-b-slate-900 hover:bg-slate-600'
                }`}
              >
                {t('common.lane', { n: idx + 1 })}
              </button>
            ))}
          </div>
          <button
            type="button"
            disabled={paused || !!crashState}
            onClick={() => resolveGate(laneRef.current)}
            className="arcade-btn inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-500 text-slate-900 font-extrabold text-sm border-2 border-amber-500 border-b-4 border-b-amber-600 cursor-pointer shrink-0"
          >
            <FastForward className="w-4 h-4" />
            Boost!
          </button>
        </div>
      </div>

      <p className="text-center text-xs font-semibold text-slate-500 mt-3">
        {t('tip.runner')}{' '}
        <kbd className="px-1.5 py-0.5 rounded bg-white border border-slate-300 font-bold">←</kbd>{' '}
        <kbd className="px-1.5 py-0.5 rounded bg-white border border-slate-300 font-bold">→</kbd> +{' '}
        <kbd className="px-1.5 py-0.5 rounded bg-white border border-slate-300 font-bold">{t('common.space')}</kbd>.
      </p>
    </div>
  );
}
