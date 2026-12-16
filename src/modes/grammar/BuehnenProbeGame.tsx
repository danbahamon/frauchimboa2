import { useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Mic,
  Pause,
  Play,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Square,
  Trash2,
  Volume2,
} from 'lucide-react';
import { useI18n } from '../../i18n';
import type { MinigameProps } from '../../types/minigame';
import type { PracticeQuestion } from '../../types/practicePack';
import { UmlautBar } from '../../components/UmlautBar';
import { roundPoints } from '../../utils/grading';
import { flattenQuestions } from '../../utils/packLoader';
import { playCorrect, playFanfare, playTap } from '../../utils/sfx';
import { formatDuration } from '../../utils/storage';
import { speakGerman, stopSpeaking } from '../../utils/tts';
import {
  GrammarArcadeHeader,
  GrammarEmptyState,
  GrammarSummaryCard,
} from './grammarShared';

type OralPayload = Extract<
  PracticeQuestion['interactive'],
  { type: 'oral_presentation' }
>;

const TIMER_PRESETS = [60, 120, 180, 300] as const;

const STAGE_REDEMITTEL = [
  'Hallo zusammen! Heute möchte ich euch ... präsentieren.',
  'Das Land liegt in ... und die Hauptstadt heißt ...',
  'Dort sprechen die Menschen ... und es leben etwa ... Millionen Menschen.',
  'Besonders bekannt sind ... und das typische Essen ist ...',
  'Ein tolles Reiseziel / eine Sehenswürdigkeit ist ...',
  'Mir gefällt besonders gut, dass ...',
  'Vielen Dank für eure Aufmerksamkeit! Habt ihr noch Fragen?',
];

export function BuehnenProbeGame({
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
        .filter((q) => q.interactive.type === 'oral_presentation'),
    [pack]
  );

  const [promptIndex, setPromptIndex] = useState(0);
  const [cardIndex, setCardIndex] = useState(0);
  const [rehearsedCards, setRehearsedCards] = useState<Set<number>>(new Set());
  const [cardNotes, setCardNotes] = useState<Record<number, string>>({});
  const [rubricScores, setRubricScores] = useState<Record<number, number>>({});

  // Countdown Timer state
  const [timerPreset, setTimerPreset] = useState<number>(180);
  const [remainingSec, setRemainingSec] = useState<number>(180);
  const [timerRunning, setTimerRunning] = useState(false);

  // Local MediaRecorder state
  const [isRecording, setIsRecording] = useState(false);
  const [recordingSec, setRecordingSec] = useState(0);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [micError, setMicError] = useState<string | null>(null);

  const [elapsedSec, setElapsedSec] = useState(0);
  const [finished, setFinished] = useState(false);
  const [finalStats, setFinalStats] = useState<{
    scorePct: number;
    earnedPoints: number;
    totalPoints: number;
    xpEarned: number;
    rehearsedCount: number;
  } | null>(null);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const touchStartXRef = useRef<number | null>(null);
  const noteInputRef = useRef<HTMLTextAreaElement | null>(null);
  const sessionStartRef = useRef<number>(Date.now());

  const currentQuestion = questions[promptIndex];
  const payload = currentQuestion?.interactive as OralPayload | undefined;
  const cards = payload?.checklist ?? [];
  const activeCard = cards[cardIndex];

  // Overall session timer
  useEffect(() => {
    if (finished || questions.length === 0) return;
    const id = window.setInterval(() => setElapsedSec((s) => s + 1), 1000);
    return () => window.clearInterval(id);
  }, [finished, questions.length]);

  // Countdown stage timer
  useEffect(() => {
    if (!timerRunning) return;
    const id = window.setInterval(() => {
      setRemainingSec((prev) => {
        if (prev <= 1) {
          setTimerRunning(false);
          playFanfare();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [timerRunning]);

  // Recording duration counter
  useEffect(() => {
    if (!isRecording) return;
    const id = window.setInterval(() => setRecordingSec((s) => s + 1), 1000);
    return () => window.clearInterval(id);
  }, [isRecording]);

  // Reset rubric defaults on prompt change
  useEffect(() => {
    if (!payload) return;
    const defaults: Record<number, number> = {};
    payload.rubric.forEach((r, idx) => {
      defaults[idx] = Math.ceil(r.maxPoints * 0.8);
    });
    setRubricScores(defaults);
    setCardIndex(0);
    setRehearsedCards(new Set());
    setCardNotes({});
  }, [promptIndex, payload]);

  // Keyboard arrow navigation for cue cards
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (finished || cards.length === 0) return;
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'TEXTAREA' || tag === 'INPUT') return;
      if (e.key === 'ArrowRight') {
        e.preventDefault();
        setCardIndex((i) => Math.min(cards.length - 1, i + 1));
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        setCardIndex((i) => Math.max(0, i - 1));
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [finished, cards.length]);

  // Cleanup audio URL, microphone stream, and TTS on unmount
  useEffect(() => {
    return () => {
      stopSpeaking();
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
        mediaRecorderRef.current.stop();
      }
      mediaStreamRef.current?.getTracks().forEach((t) => t.stop());
      if (audioUrl) {
        URL.revokeObjectURL(audioUrl);
      }
    };
  }, [audioUrl]);

  if (questions.length === 0 || !currentQuestion || !payload || cards.length === 0) {
    return (
      <GrammarEmptyState
        title="Bühnen-Probe"
        message="Dieses Übungspaket enthält keine mündlichen Präsentations-Aufgaben (oral_presentation)."
        onBack={onBack}
      />
    );
  }

  const startRecording = async () => {
    setMicError(null);
    if (
      typeof navigator === 'undefined' ||
      !navigator.mediaDevices?.getUserMedia ||
      typeof MediaRecorder === 'undefined'
    ) {
      setMicError('Dein Browser unterstützt keine lokale Audio-Aufnahme (MediaRecorder).');
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      mediaStreamRef.current = stream;
      chunksRef.current = [];
      const recorder = new MediaRecorder(stream);
      mediaRecorderRef.current = recorder;

      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) {
          chunksRef.current.push(ev.data);
        }
      };

      recorder.onstop = () => {
        const blob = new Blob(chunksRef.current, { type: recorder.mimeType || 'audio/webm' });
        if (audioUrl) URL.revokeObjectURL(audioUrl);
        const nextUrl = URL.createObjectURL(blob);
        setAudioUrl(nextUrl);
        stream.getTracks().forEach((t) => t.stop());
        mediaStreamRef.current = null;
      };

      recorder.start();
      setRecordingSec(0);
      setIsRecording(true);
      playTap();
    } catch {
      setMicError('Mikrofon-Zugriff wurde abgelehnt oder kein Mikrofon gefunden.');
    }
  };

  const stopRecording = () => {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop();
    }
    setIsRecording(false);
    playTap();
  };

  const clearRecording = () => {
    playTap();
    if (audioUrl) {
      URL.revokeObjectURL(audioUrl);
      setAudioUrl(null);
    }
    setRecordingSec(0);
  };

  const toggleRehearsed = (idx: number) => {
    setRehearsedCards((prev) => {
      const next = new Set(prev);
      if (next.has(idx)) {
        next.delete(idx);
        playTap();
      } else {
        next.add(idx);
        playCorrect(next.size);
      }
      return next;
    });
  };

  const handleFinishRehearsal = () => {
    if (isRecording) stopRecording();
    setTimerRunning(false);
    const durationSec = Math.max(1, Math.round((Date.now() - sessionStartRef.current) / 1000));
    const maxRubric = payload.rubric.reduce((s, r) => s + r.maxPoints, 0);
    const selfRubric = payload.rubric.reduce(
      (s, r, idx) => s + Math.min(r.maxPoints, rubricScores[idx] ?? 0),
      0
    );

    const cardRatio = cards.length > 0 ? rehearsedCards.size / cards.length : 1;
    const rubricRatio = maxRubric > 0 ? selfRubric / maxRubric : 1;
    const recordingBonus = audioUrl ? 0.1 : 0;
    const combinedRatio = Math.min(1, cardRatio * 0.65 + rubricRatio * 0.35 + recordingBonus);

    const totalPoints = currentQuestion.points || maxRubric || 10;
    const earnedPoints = roundPoints(totalPoints * combinedRatio);
    const scorePct = Math.round(combinedRatio * 100);
    const xpEarned = 25 + rehearsedCards.size * 6 + (audioUrl ? 15 : 0);

    onRecordAttempt({
      questionId: currentQuestion.id,
      skillIds: currentQuestion.tags.skills,
      vocabIds: currentQuestion.tags.vocabIds,
      correct: scorePct >= 70,
      pointsEarned: earnedPoints,
      pointsPossible: totalPoints,
      timeMs: durationSec * 1000,
      element: 'gram',
      xpBonus: audioUrl ? 15 : 0,
    });

    onCompleteSession({
      mode: 'oral-studio',
      durationSec,
      scorePct,
      earnedPoints,
      totalPoints,
    });

    setFinalStats({
      scorePct,
      earnedPoints,
      totalPoints,
      xpEarned,
      rehearsedCount: rehearsedCards.size,
    });
    setFinished(true);
    playFanfare();
  };

  const handleReplay = () => {
    setCardIndex(0);
    setRehearsedCards(new Set());
    setRemainingSec(timerPreset);
    setTimerRunning(false);
    setElapsedSec(0);
    setFinished(false);
    setFinalStats(null);
    sessionStartRef.current = Date.now();
  };

  if (finished && finalStats) {
    return (
      <GrammarSummaryCard
        title="Bühnen-Probe erfolgreich!"
        subtitle={t('game.buehnen-probe.ready', { country: payload.country })}
        scorePct={finalStats.scorePct}
        earnedPoints={finalStats.earnedPoints}
        totalPoints={finalStats.totalPoints}
        xpEarned={finalStats.xpEarned}
        durationSec={elapsedSec}
        activeBuddy={activeBuddy}
        extraStats={[
          { label: 'Karten geübt', value: `${finalStats.rehearsedCount} / ${cards.length}` },
          { label: 'Audio-Probe', value: audioUrl ? 'Aufgenommen ✓' : 'Ohne Audio' },
        ]}
        onReplay={handleReplay}
        onBack={onBack}
      />
    );
  }

  const timerPct = timerPreset > 0 ? Math.round((remainingSec / timerPreset) * 100) : 0;
  const redemittelHint = STAGE_REDEMITTEL[cardIndex % STAGE_REDEMITTEL.length];

  return (
    <div className="max-w-5xl mx-auto pb-10">
      <GrammarArcadeHeader
        title="Bühnen-Probe"
        subtitle={t('game.buehnen-probe.progress', {
          country: payload.country,
          done: rehearsedCards.size,
          total: cards.length,
        })}
        badgeText="🎤 Stage Cards"
        currentStep={cardIndex}
        totalSteps={cards.length}
        xpEarned={rehearsedCards.size * 6 + (audioUrl ? 15 : 0)}
        elapsedSec={elapsedSec}
        accentGradient="from-rose-500 to-amber-500"
        onBack={onBack}
        rightSlot={
          questions.length > 1 ? (
            <select
              value={promptIndex}
              onChange={(e) => setPromptIndex(Number(e.target.value))}
              className="px-2.5 py-1 rounded-xl bg-slate-100 border border-slate-200 text-xs font-bold text-slate-700"
            >
              {questions.map((q, idx) => (
                <option key={q.id} value={idx}>
                  Thema {idx + 1}
                </option>
              ))}
            </select>
          ) : undefined
        }
      />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start animate-pop-in">
        {/* Left: Swipeable Cue Cards (8 cols) */}
        <div className="lg:col-span-8 space-y-4">
          {/* Card Indicator Strip */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
            {cards.map((c, idx) => {
              const active = idx === cardIndex;
              const done = rehearsedCards.has(idx);
              return (
                <button
                  key={c.number}
                  type="button"
                  onClick={() => {
                    playTap();
                    setCardIndex(idx);
                  }}
                  className={`arcade-btn shrink-0 px-3 py-1.5 rounded-xl text-xs font-extrabold border-2 border-b-4 cursor-pointer ${
                    active
                      ? 'bg-rose-500 text-white border-rose-600 border-b-rose-800'
                      : done
                      ? 'bg-emerald-100 text-emerald-800 border-emerald-300 border-b-emerald-400'
                      : 'bg-white text-slate-600 border-slate-200 border-b-slate-300 hover:bg-slate-50'
                  }`}
                >
                  #{c.number} {done ? '✓' : ''}
                </button>
              );
            })}
          </div>

          {/* Active Swipeable Cue Card */}
          {activeCard && (
            <div
              onTouchStart={(e) => {
                touchStartXRef.current = e.touches[0]?.clientX ?? null;
              }}
              onTouchEnd={(e) => {
                const startX = touchStartXRef.current;
                const endX = e.changedTouches[0]?.clientX ?? null;
                if (startX === null || endX === null) return;
                const delta = endX - startX;
                if (delta < -50 && cardIndex < cards.length - 1) {
                  playTap();
                  setCardIndex((i) => i + 1);
                } else if (delta > 50 && cardIndex > 0) {
                  playTap();
                  setCardIndex((i) => i - 1);
                }
                touchStartXRef.current = null;
              }}
              className="bg-white rounded-3xl border-2 border-slate-200 shadow-md p-6 sm:p-7 animate-pop-in"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-rose-100 text-rose-800 font-extrabold text-xs border border-rose-200">
                  Karte {cardIndex + 1} / {cards.length} · {payload.country}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    playTap();
                    speakGerman(`${activeCard.topic}. ${activeCard.prompt}`);
                  }}
                  className="arcade-btn inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-sky-50 hover:bg-sky-100 text-sky-700 font-bold text-xs border-2 border-sky-200 border-b-4 border-b-sky-300 cursor-pointer"
                >
                  <Volume2 className="w-3.5 h-3.5" />
                  Karte anhören
                </button>
              </div>

              <h3 className="font-display text-2xl sm:text-3xl font-bold text-slate-800 mb-2">
                {activeCard.number}. {activeCard.topic}
              </h3>
              <p className="text-slate-700 font-semibold text-base sm:text-lg leading-relaxed mb-4">
                {activeCard.prompt}
              </p>

              {/* Redemittel Starter */}
              <div className="rounded-2xl bg-amber-50 border border-amber-200 px-4 py-3 mb-4 flex items-start justify-between gap-2">
                <div className="text-xs sm:text-sm font-semibold text-amber-900">
                  <span className="inline-flex items-center gap-1 font-extrabold text-amber-700 mr-1.5">
                    <Sparkles className="w-3.5 h-3.5" /> Redemittel:
                  </span>
                  „{redemittelHint}“
                </div>
                <button
                  type="button"
                  onClick={() => speakGerman(redemittelHint)}
                  className="shrink-0 p-1.5 rounded-lg bg-white border border-amber-200 text-amber-700 hover:bg-amber-100 cursor-pointer"
                  aria-label="Redemittel anhören"
                >
                  <Volume2 className="w-3.5 h-3.5" />
                </button>
              </div>

              {/* Personal Cue Notes */}
              <div className="mb-4">
                <label className="block text-xs font-extrabold uppercase text-slate-500 mb-1">
                  Deine Stichpunkte für Karte #{activeCard.number}
                </label>
                <textarea
                  ref={noteInputRef}
                  rows={3}
                  value={cardNotes[cardIndex] ?? ''}
                  onChange={(e) =>
                    setCardNotes((prev) => ({ ...prev, [cardIndex]: e.target.value }))
                  }
                  placeholder="Schreibe 2–3 Stichwörter für deine freie Rede..."
                  className="w-full rounded-2xl border-2 border-slate-200 focus:border-rose-400 focus:outline-none p-3 text-sm sm:text-base font-medium text-slate-800 bg-slate-50/50"
                />
                <UmlautBar
                  className="mt-2"
                  onInsert={(ch) => {
                    setCardNotes((prev) => ({
                      ...prev,
                      [cardIndex]: (prev[cardIndex] ?? '') + ch,
                    }));
                    noteInputRef.current?.focus();
                  }}
                />
              </div>

              {/* Card Navigation & Rehearsed Toggle */}
              <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  disabled={cardIndex === 0}
                  onClick={() => {
                    playTap();
                    setCardIndex((i) => Math.max(0, i - 1));
                  }}
                  className="arcade-btn inline-flex items-center gap-1 px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 disabled:opacity-40 text-slate-700 font-extrabold text-sm border-2 border-slate-200 border-b-4 border-b-slate-300 cursor-pointer"
                >
                  <ChevronLeft className="w-4 h-4" />
                  {t('common.back')}
                </button>

                <button
                  type="button"
                  onClick={() => toggleRehearsed(cardIndex)}
                  className={`arcade-btn inline-flex items-center gap-1.5 px-4 py-2 rounded-xl font-extrabold text-sm border-2 border-b-4 cursor-pointer ${
                    rehearsedCards.has(cardIndex)
                      ? 'bg-emerald-500 text-white border-emerald-600 border-b-emerald-800'
                      : 'bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border-emerald-200 border-b-emerald-300'
                  }`}
                >
                  <CheckCircle2 className="w-4 h-4" />
                  {rehearsedCards.has(cardIndex) ? 'Geübt! ✓' : 'Als geübt markieren'}
                </button>

                <button
                  type="button"
                  disabled={cardIndex >= cards.length - 1}
                  onClick={() => {
                    playTap();
                    setCardIndex((i) => Math.min(cards.length - 1, i + 1));
                  }}
                  className="arcade-btn inline-flex items-center gap-1 px-4 py-2 rounded-xl bg-rose-500 hover:bg-rose-600 disabled:opacity-40 text-white font-extrabold text-sm border-2 border-rose-600 border-b-4 border-b-rose-800 cursor-pointer"
                >
                  {t('common.next')}
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}

          {/* Rubric Self-Check */}
          {payload.rubric.length > 0 && (
            <div className="bg-white rounded-3xl border-2 border-slate-200 shadow-sm p-5">
              <h4 className="font-display text-lg font-bold text-slate-800 mb-3">
                Präsentations-Checkliste
              </h4>
              <div className="space-y-2.5">
                {payload.rubric.map((r, rIdx) => {
                  const val = rubricScores[rIdx] ?? 0;
                  return (
                    <div
                      key={r.label}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-slate-50 border border-slate-200 px-3.5 py-2"
                    >
                      <span className="text-sm font-bold text-slate-700">{r.label}</span>
                      <div className="flex items-center gap-1">
                        {Array.from({ length: r.maxPoints + 1 }).map((_, pts) => (
                          <button
                            key={pts}
                            type="button"
                            onClick={() => {
                              playTap();
                              setRubricScores((prev) => ({ ...prev, [rIdx]: pts }));
                            }}
                            className={`w-7 h-7 rounded-lg font-extrabold text-xs border-2 cursor-pointer ${
                              val === pts
                                ? 'bg-rose-500 text-white border-rose-600'
                                : 'bg-white text-slate-600 border-slate-200 hover:bg-rose-50'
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
            </div>
          )}

          <div className="flex justify-end">
            <button
              type="button"
              onClick={handleFinishRehearsal}
              className="arcade-btn inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-white font-extrabold text-base border-2 border-emerald-600 border-b-4 border-b-emerald-800 cursor-pointer"
            >
              <CheckCircle2 className="w-5 h-5" />
              Bühnen-Probe abschließen
            </button>
          </div>
        </div>

        {/* Right: Countdown Timer & Local Audio Recorder (4 cols) */}
        <div className="lg:col-span-4 space-y-4">
          {/* Countdown Timer */}
          <div className="bg-white rounded-3xl border-2 border-slate-200 shadow-sm p-5">
            <div className="flex items-center justify-between mb-3">
              <h4 className="font-display text-lg font-bold text-slate-800 flex items-center gap-1.5">
                <Clock className="w-5 h-5 text-amber-500" />
                Bühnen-Timer
              </h4>
              <div className="flex gap-1">
                {TIMER_PRESETS.map((sec) => (
                  <button
                    key={sec}
                    type="button"
                    onClick={() => {
                      playTap();
                      setTimerRunning(false);
                      setTimerPreset(sec);
                      setRemainingSec(sec);
                    }}
                    className={`px-2 py-0.5 rounded-lg text-xs font-extrabold border cursor-pointer ${
                      timerPreset === sec
                        ? 'bg-amber-500 text-white border-amber-600'
                        : 'bg-slate-50 text-slate-600 border-slate-200'
                    }`}
                  >
                    {sec / 60}m
                  </button>
                ))}
              </div>
            </div>

            <div className="text-center py-3">
              <div
                className={`font-display text-4xl font-bold tabular-nums ${
                  remainingSec <= 15 && timerRunning ? 'text-rose-600 animate-pulse' : 'text-slate-800'
                }`}
              >
                {formatDuration(remainingSec)}
              </div>
              <div className="mt-3 h-2.5 w-full rounded-full bg-slate-100 overflow-hidden border border-slate-200">
                <div
                  className="h-full bg-gradient-to-r from-rose-500 to-amber-400 transition-all duration-300"
                  style={{ width: `${timerPct}%` }}
                />
              </div>
            </div>

            <div className="flex items-center justify-center gap-2 mt-2">
              <button
                type="button"
                onClick={() => {
                  playTap();
                  setTimerRunning((r) => !r);
                }}
                className="arcade-btn flex-1 inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-white font-extrabold text-sm border-2 border-amber-600 border-b-4 border-b-amber-800 cursor-pointer"
              >
                {timerRunning ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                {timerRunning ? 'Pause' : 'Start'}
              </button>
              <button
                type="button"
                onClick={() => {
                  playTap();
                  setTimerRunning(false);
                  setRemainingSec(timerPreset);
                }}
                aria-label="Timer zurücksetzen"
                className="arcade-btn px-3 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 border-2 border-slate-200 border-b-4 border-b-slate-300 cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Local MediaRecorder Audio Self-Check */}
          <div className="bg-white rounded-3xl border-2 border-slate-200 shadow-sm p-5">
            <h4 className="font-display text-lg font-bold text-slate-800 flex items-center gap-1.5 mb-1">
              <Mic className="w-5 h-5 text-rose-500" />
              Selbst-Aufnahme
            </h4>
            <p className="text-[11px] font-bold text-emerald-700 inline-flex items-center gap-1 mb-3">
              <ShieldCheck className="w-3.5 h-3.5" />
              100% lokal im Browser — wird nie hochgeladen
            </p>

            {micError && (
              <div className="mb-3 rounded-xl bg-rose-50 border border-rose-200 px-3 py-2 text-xs font-bold text-rose-700">
                {micError}
              </div>
            )}

            <div className="flex items-center gap-2 mb-3">
              {!isRecording ? (
                <button
                  type="button"
                  onClick={startRecording}
                  className="arcade-btn w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-rose-500 hover:bg-rose-600 text-white font-extrabold text-sm border-2 border-rose-600 border-b-4 border-b-rose-800 cursor-pointer"
                >
                  <Mic className="w-4 h-4" />
                  Aufnahme starten
                </button>
              ) : (
                <button
                  type="button"
                  onClick={stopRecording}
                  className="arcade-btn w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-900 text-white font-extrabold text-sm border-2 border-slate-900 border-b-4 border-b-black cursor-pointer animate-pulse"
                >
                  <Square className="w-4 h-4 fill-rose-500 text-rose-500" />
                  Stopp ({formatDuration(recordingSec)})
                </button>
              )}
            </div>

            {audioUrl && (
              <div className="rounded-2xl bg-slate-50 border border-slate-200 p-3 space-y-2 animate-pop-in">
                <div className="flex items-center justify-between text-xs font-extrabold text-slate-600">
                  <span>Deine Probe-Aufnahme</span>
                  <button
                    type="button"
                    onClick={clearRecording}
                    className="inline-flex items-center gap-1 text-rose-600 hover:text-rose-700 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    Löschen
                  </button>
                </div>
                <audio controls src={audioUrl} className="w-full h-10" />
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
