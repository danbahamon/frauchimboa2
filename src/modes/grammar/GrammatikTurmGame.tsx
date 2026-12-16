import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  Heart,
  Keyboard,
  MousePointerClick,
  Shield,
  Sparkles,
  Swords,
  Volume2,
  Zap,
} from 'lucide-react';
import { useI18n } from '../../i18n';
import type { MinigameProps } from '../../types/minigame';
import type { PracticeQuestion } from '../../types/practicePack';
import { UmlautBar } from '../../components/UmlautBar';
import {
  matchesAcceptedAnswer,
  roundPoints,
  shuffleArray,
} from '../../utils/grading';
import { flattenQuestions } from '../../utils/packLoader';
import { playCorrect, playFanfare, playTap, playWrong } from '../../utils/sfx';
import { speakGerman, stopSpeaking } from '../../utils/tts';
import {
  GrammarArcadeHeader,
  GrammarEmptyState,
  GrammarSummaryCard,
} from './grammarShared';

interface MonsterProfile {
  name: string;
  title: string;
  emoji: string;
  bg: string;
}

const TOWER_MONSTERS: MonsterProfile[] = [
  { name: 'Konjugations-Golem', title: 'Turm-Wächter', emoji: '🗿', bg: 'from-amber-400 to-orange-500' },
  { name: 'Modal-Drache', title: 'Feuer-Wächter', emoji: '🐉', bg: 'from-rose-400 to-red-500' },
  { name: 'Kasus-Schleim', title: 'Sumpf-Schreck', emoji: '👾', bg: 'from-violet-400 to-purple-600' },
  { name: 'Zeit-Gespenst', title: 'Schatten-Geist', emoji: '👻', bg: 'from-sky-400 to-indigo-500' },
  { name: 'Präpositions-Troll', title: 'Brücken-Boss', emoji: '👹', bg: 'from-emerald-400 to-teal-600' },
];

type FillBlankPayload = Extract<PracticeQuestion['interactive'], { type: 'fill_blank' }>;

interface FeedbackState {
  correct: boolean;
  isCrit: boolean;
  userDisplay: string;
  correctDisplay: string;
  completedSentence: string;
  damageDealt: number;
}

function fillSentenceBlank(sentence: string, answer: string, secondary?: string): string {
  let replaced = sentence.replace(/_+/, answer);
  if (secondary) {
    replaced = replaced.replace(/_+/, secondary);
  }
  return replaced;
}

export function GrammatikTurmGame({
  pack,
  activeBuddy,
  onRecordAttempt,
  onCompleteSession,
  onBack,
}: MinigameProps) {
  const { t } = useI18n();
  const questions = useMemo(() => {
    const flat = flattenQuestions(pack)
      .map((f) => f.question)
      .filter((q) => q.interactive.type === 'fill_blank');
    const nonPerfekt = flat.filter(
      (q) => q.interactive.type === 'fill_blank' && !q.interactive.secondaryBlank
    );
    return nonPerfekt.length > 0 ? nonPerfekt : flat;
  }, [pack]);

  const [index, setIndex] = useState(0);
  const [inputMode, setInputMode] = useState<'choice' | 'typing'>('choice');
  const [typedPrimary, setTypedPrimary] = useState('');
  const [typedSecondary, setTypedSecondary] = useState('');
  const [activeField, setActiveField] = useState<'primary' | 'secondary'>('primary');
  const [feedback, setFeedback] = useState<FeedbackState | null>(null);
  const [playerHearts, setPlayerHearts] = useState(3);
  const [monsterShake, setMonsterShake] = useState(false);
  const [playerShake, setPlayerShake] = useState(false);
  const [combo, setCombo] = useState(0);
  const [bestCombo, setBestCombo] = useState(0);
  const [xpEarned, setXpEarned] = useState(0);
  const [critHits, setCritHits] = useState(0);
  const [earnedPoints, setEarnedPoints] = useState(0);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [finished, setFinished] = useState(false);

  const primaryInputRef = useRef<HTMLInputElement | null>(null);
  const secondaryInputRef = useRef<HTMLInputElement | null>(null);
  const startTimeRef = useRef<number>(Date.now());
  const sessionStartRef = useRef<number>(Date.now());

  const currentQuestion = questions[index];
  const payload = currentQuestion?.interactive as FillBlankPayload | undefined;
  const monster = TOWER_MONSTERS[index % TOWER_MONSTERS.length];

  const totalPoints = useMemo(
    () => questions.reduce((sum, q) => sum + q.points, 0),
    [questions]
  );

  // Build 4 unique shuffled choice options for current question
  const choices = useMemo(() => {
    if (!payload) return [];
    const correctVal = payload.secondaryBlank
      ? `${payload.blankAnswer} ... ${payload.secondaryBlank.answer}`
      : payload.blankAnswer;

    const pool = new Set<string>([correctVal]);
    for (const d of payload.distractors) {
      if (d && d.trim()) {
        pool.add(d.trim());
      }
      if (pool.size >= 4) break;
    }

    // Fallback distractors from other fill_blank questions if fewer than 4
    if (pool.size < 4) {
      for (const q of questions) {
        if (q.interactive.type === 'fill_blank') {
          const cand = q.interactive.secondaryBlank
            ? `${q.interactive.blankAnswer} ... ${q.interactive.secondaryBlank.answer}`
            : q.interactive.blankAnswer;
          pool.add(cand);
          if (pool.size >= 4) break;
        }
      }
    }

    return shuffleArray(Array.from(pool)).slice(0, 4);
  }, [payload, questions]);

  useEffect(() => {
    if (finished || questions.length === 0) return;
    const id = window.setInterval(() => setElapsedSec((s) => s + 1), 1000);
    return () => window.clearInterval(id);
  }, [finished, questions.length]);

  useEffect(() => {
    startTimeRef.current = Date.now();
    setTypedPrimary('');
    setTypedSecondary('');
    setActiveField('primary');
    setFeedback(null);
    if (inputMode === 'typing') {
      setTimeout(() => primaryInputRef.current?.focus(), 40);
    }
  }, [index, inputMode]);

  useEffect(() => {
    return () => stopSpeaking();
  }, []);

  // Keyboard shortcuts: 1-4 for choices, Enter to advance
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (finished || !currentQuestion) return;
      if (feedback) {
        if (e.key === 'Enter') {
          e.preventDefault();
          handleNext();
        }
        return;
      }
      if (inputMode === 'choice') {
        const num = Number(e.key);
        if (num >= 1 && num <= choices.length) {
          e.preventDefault();
          handleSelectChoice(choices[num - 1]);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  if (questions.length === 0 || !currentQuestion || !payload) {
    return (
      <GrammarEmptyState
        title="Grammatik-Turm"
        message="Dieses Übungspaket enthält keine Lücken-Grammatikaufgaben (fill_blank)."
        onBack={onBack}
      />
    );
  }

  const monsterHpPct = feedback?.correct ? 0 : 100;

  const evaluateAndApply = (isCorrect: boolean, isCrit: boolean, userDisplay: string) => {
    const timeMs = Date.now() - startTimeRef.current;
    const correctDisplay = payload.secondaryBlank
      ? `${payload.blankAnswer} ... ${payload.secondaryBlank.answer}`
      : payload.blankAnswer;
    const completedSentence = fillSentenceBlank(
      payload.sentenceWithBlank,
      payload.blankAnswer,
      payload.secondaryBlank?.answer
    );

    const nextCombo = isCorrect ? combo + 1 : 0;
    setCombo(nextCombo);
    if (nextCombo > bestCombo) setBestCombo(nextCombo);

    const pts = isCorrect ? roundPoints(currentQuestion.points) : 0;
    if (isCorrect) {
      setEarnedPoints((p) => roundPoints(p + pts));
      const gainedXp = (isCrit ? 30 : 15) + Math.min(nextCombo, 8) * 3;
      setXpEarned((x) => x + gainedXp);
      if (isCrit) setCritHits((c) => c + 1);
      setMonsterShake(true);
      setTimeout(() => setMonsterShake(false), 450);
      playCorrect(isCrit ? nextCombo + 2 : nextCombo);
    } else {
      setPlayerHearts((h) => Math.max(1, h - 1));
      setPlayerShake(true);
      setTimeout(() => setPlayerShake(false), 450);
      setXpEarned((x) => x + 3);
      playWrong();
    }

    setFeedback({
      correct: isCorrect,
      isCrit: isCorrect && isCrit,
      userDisplay,
      correctDisplay,
      completedSentence,
      damageDealt: isCorrect ? (isCrit ? 200 : 100) : 0,
    });

    onRecordAttempt({
      questionId: currentQuestion.id,
      skillIds: currentQuestion.tags.skills,
      vocabIds: currentQuestion.tags.vocabIds,
      correct: isCorrect,
      pointsEarned: pts,
      pointsPossible: currentQuestion.points,
      timeMs,
      element: 'gram',
      xpBonus: isCorrect && isCrit ? 15 : 0,
    });
  };

  const handleSelectChoice = (option: string) => {
    if (feedback) return;
    const expected = payload.secondaryBlank
      ? `${payload.blankAnswer} ... ${payload.secondaryBlank.answer}`
      : payload.blankAnswer;
    const accepted = [expected, payload.blankAnswer, ...currentQuestion.acceptedAnswers];
    const isCorrect = matchesAcceptedAnswer(option, accepted);
    evaluateAndApply(isCorrect, false, option);
  };

  const handleSubmitTyping = (e?: React.FormEvent) => {
    e?.preventDefault();
    if (feedback) return;
    if (!typedPrimary.trim()) return;

    if (payload.secondaryBlank) {
      const ok1 = matchesAcceptedAnswer(typedPrimary, [payload.blankAnswer]);
      const ok2 = matchesAcceptedAnswer(typedSecondary, [payload.secondaryBlank.answer]);
      evaluateAndApply(
        ok1 && ok2,
        true,
        `${typedPrimary.trim()} ... ${typedSecondary.trim()}`
      );
    } else {
      const accepted = [payload.blankAnswer, ...currentQuestion.acceptedAnswers];
      const ok = matchesAcceptedAnswer(typedPrimary, accepted);
      evaluateAndApply(ok, true, typedPrimary.trim());
    }
  };

  const handleInsertUmlaut = (char: string) => {
    if (activeField === 'secondary' && payload.secondaryBlank) {
      setTypedSecondary((prev) => prev + char);
      secondaryInputRef.current?.focus();
    } else {
      setTypedPrimary((prev) => prev + char);
      primaryInputRef.current?.focus();
    }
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
        mode: 'fill-blank-sprint',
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
    setCritHits(0);
    setEarnedPoints(0);
    setPlayerHearts(3);
    setElapsedSec(0);
    setFeedback(null);
    setFinished(false);
    sessionStartRef.current = Date.now();
  };

  if (finished) {
    const scorePct = totalPoints > 0 ? Math.round((earnedPoints / totalPoints) * 100) : 100;
    return (
      <GrammarSummaryCard
        title="Grammatik-Turm bezwungen!"
        scorePct={scorePct}
        earnedPoints={earnedPoints}
        totalPoints={totalPoints}
        xpEarned={xpEarned}
        bestCombo={bestCombo}
        durationSec={elapsedSec}
        activeBuddy={activeBuddy}
        extraStats={[
          { label: 'Etagen', value: `${questions.length} / ${questions.length}` },
          { label: '2× Kritische Treffer', value: `${critHits}` },
        ]}
        onReplay={handleReplay}
        onBack={onBack}
      />
    );
  }

  return (
    <div className="max-w-3xl mx-auto pb-10">
      <GrammarArcadeHeader
        title="Grammatik-Turm"
        subtitle={t('game.grammatik-turm.how')}
        badgeText="Monster-Kampf"
        currentStep={index}
        totalSteps={questions.length}
        combo={combo}
        xpEarned={xpEarned}
        elapsedSec={elapsedSec}
        accentGradient="from-amber-500 to-orange-500"
        onBack={onBack}
      />

      {/* Battle Arena */}
      <div className="bg-gradient-to-br from-slate-900 via-indigo-950 to-slate-900 rounded-3xl p-3 sm:p-6 mb-2.5 sm:mb-5 border-2 border-indigo-800 shadow-lg text-white">
        <div className="grid grid-cols-2 gap-2.5 sm:gap-4 items-center">
          {/* Player Buddy */}
          <div
            className={`flex flex-col items-center text-center p-2 sm:p-3 rounded-2xl bg-white/10 border border-white/15 ${
              playerShake ? 'animate-wiggle' : ''
            }`}
          >
            <div className="flex items-center gap-1 mb-1 sm:mb-2">
              {[0, 1, 2].map((h) => (
                <Heart
                  key={h}
                  className={`w-3.5 h-3.5 sm:w-4 sm:h-4 ${
                    h < playerHearts
                      ? 'text-rose-400 fill-rose-400'
                      : 'text-slate-600'
                  }`}
                />
              ))}
            </div>
            {activeBuddy?.imagePath ? (
              <img
                src={activeBuddy.imagePath}
                alt={activeBuddy.name}
                className="w-12 h-12 sm:w-20 sm:h-20 rounded-2xl bg-white/95 p-1 object-contain shadow-md mb-1 sm:mb-2"
              />
            ) : (
              <div className="w-12 h-12 sm:w-20 sm:h-20 rounded-2xl bg-gradient-to-br from-amber-400 to-yellow-500 flex items-center justify-center shadow-md mb-1 sm:mb-2">
                <Shield className="w-7 h-7 sm:w-9 sm:h-9 text-white" />
              </div>
            )}
            <div className="font-display font-bold text-xs sm:text-base">
              {activeBuddy?.name ?? 'Dein WortMon'}
            </div>
            <div className="hidden sm:block text-[11px] font-bold text-amber-300">
              {inputMode === 'typing' ? '⚡ 2× Krit-Modus aktiv' : 'Zauber-Auswahl'}
            </div>
          </div>

          {/* Wild Grammar Monster */}
          <div
            className={`flex flex-col items-center text-center p-3 rounded-2xl bg-white/10 border border-white/15 relative ${
              monsterShake ? 'animate-wiggle' : ''
            }`}
          >
            {feedback?.correct && (
              <div className="absolute -top-3 right-2 px-2.5 py-0.5 rounded-full bg-amber-400 text-slate-900 font-extrabold text-xs shadow animate-pop-in">
                {feedback.isCrit ? '⚡ KRIT! -200 HP' : '-100 HP!'}
              </div>
            )}
            <div className="w-full max-w-[140px] mb-2">
              <div className="flex justify-between text-[10px] font-extrabold text-slate-300 mb-0.5">
                <span>BOSS HP</span>
                <span>{monsterHpPct}%</span>
              </div>
              <div className="h-2 rounded-full bg-slate-700 overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-rose-500 to-amber-400 transition-all duration-300"
                  style={{ width: `${monsterHpPct}%` }}
                />
              </div>
            </div>
            <div
              className={`w-16 h-16 sm:w-20 sm:h-20 rounded-2xl bg-gradient-to-br ${monster.bg} flex items-center justify-center text-4xl shadow-md mb-2 ${
                feedback?.correct ? 'opacity-40 scale-90 transition-all' : ''
              }`}
            >
              {monster.emoji}
            </div>
            <div className="font-display font-bold text-sm sm:text-base">{monster.name}</div>
            <div className="text-[11px] font-semibold text-indigo-200">{monster.title}</div>
          </div>
        </div>
      </div>

      {/* Question & Input Card */}
      <div className="bg-white rounded-3xl border-2 border-slate-200 shadow-sm p-5 sm:p-7 animate-pop-in">
        {/* Mode Toggle */}
        <div className="flex flex-wrap items-center justify-between gap-2 mb-5">
          <div className="inline-flex rounded-xl bg-slate-100 p-1 border border-slate-200">
            <button
              type="button"
              disabled={Boolean(feedback)}
              onClick={() => {
                playTap();
                setInputMode('choice');
              }}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs sm:text-sm font-extrabold transition cursor-pointer ${
                inputMode === 'choice'
                  ? 'bg-white text-slate-800 shadow-xs'
                  : 'text-slate-500 hover:text-slate-700'
              }`}
            >
              <MousePointerClick className="w-4 h-4 text-sky-500" />
              {t('common.modeChoice')}
            </button>
            <button
              type="button"
              disabled={Boolean(feedback)}
              onClick={() => {
                playTap();
                setInputMode('typing');
              }}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs sm:text-sm font-extrabold transition cursor-pointer ${
                inputMode === 'typing'
                  ? 'bg-amber-500 text-white shadow-xs'
                  : 'text-slate-500 hover:text-slate-700'
              }`}
            >
              <Zap className="w-4 h-4" />
              {t('common.modeTypeCrit')}
            </button>
          </div>

          <button
            type="button"
            onClick={() => {
              playTap();
              speakGerman(
                feedback
                  ? feedback.completedSentence
                  : payload.sentenceWithBlank
              );
            }}
            className="arcade-btn inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-sky-50 hover:bg-sky-100 text-sky-700 font-bold text-xs sm:text-sm border-2 border-sky-200 border-b-4 border-b-sky-300 cursor-pointer"
          >
            <Volume2 className="w-4 h-4" />
            Anhören
          </button>
        </div>

        {/* Cue badge */}
        {(payload.cue || currentQuestion.hint) && (
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-100 text-amber-800 font-extrabold text-xs mb-3 border border-amber-200">
            <Sparkles className="w-3.5 h-3.5" />
            {payload.cue ? `Grundform / Hinweis: ${payload.cue}` : currentQuestion.hint}
          </div>
        )}

        {/* Sentence Display */}
        <p className="font-display text-lg sm:text-2xl font-bold text-slate-800 leading-snug sm:leading-relaxed mb-3.5 sm:mb-6">
          {feedback ? (
            <span>{feedback.completedSentence}</span>
          ) : (
            payload.sentenceWithBlank.split(/(_+)/g).map((part, idx) =>
              /^_+$/.test(part) ? (
                <span
                  key={idx}
                  className="inline-block min-w-[4rem] sm:min-w-[5rem] mx-1 px-2.5 sm:px-3 py-0.5 rounded-xl bg-amber-100 border-2 border-dashed border-amber-400 text-amber-700 text-center"
                >
                  ???
                </span>
              ) : (
                <span key={idx}>{part}</span>
              )
            )
          )}
        </p>

        {/* Choice Mode */}
        {inputMode === 'choice' && !feedback && (
          <div className="grid grid-cols-2 gap-2 sm:gap-3">
            {choices.map((opt, i) => (
              <button
                key={opt}
                type="button"
                onClick={() => handleSelectChoice(opt)}
                className="arcade-btn group flex items-center justify-between gap-3 px-4 py-3.5 rounded-2xl bg-slate-50 hover:bg-amber-50 text-slate-800 font-extrabold text-base sm:text-lg border-2 border-slate-200 hover:border-amber-400 border-b-4 border-b-slate-300 hover:border-b-amber-500 text-left cursor-pointer"
              >
                <span className="flex items-center gap-2.5">
                  <span className="w-7 h-7 rounded-lg bg-white border border-slate-200 text-slate-500 font-bold text-xs flex items-center justify-center group-hover:bg-amber-500 group-hover:text-white group-hover:border-amber-500 transition">
                    {i + 1}
                  </span>
                  <span>{opt}</span>
                </span>
                <Swords className="w-4 h-4 text-slate-300 group-hover:text-amber-500 transition" />
              </button>
            ))}
          </div>
        )}

        {/* Typing 2x Critical Mode */}
        {inputMode === 'typing' && !feedback && (
          <form onSubmit={handleSubmitTyping} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className={payload.secondaryBlank ? '' : 'sm:col-span-2'}>
                <label className="block text-xs font-extrabold uppercase text-slate-500 mb-1">
                  {payload.secondaryBlank ? '1. Lücke' : 'Deine Antwort (2× Krit-Schaden!)'}
                </label>
                <input
                  ref={primaryInputRef}
                  type="text"
                  value={typedPrimary}
                  onFocus={() => setActiveField('primary')}
                  onChange={(e) => setTypedPrimary(e.target.value)}
                  placeholder="Grammatikform eingeben..."
                  autoComplete="off"
                  className="w-full px-4 py-3 rounded-xl border-2 border-amber-300 focus:border-amber-500 focus:outline-none text-lg font-bold text-slate-800 bg-amber-50/40"
                />
              </div>
              {payload.secondaryBlank && (
                <div>
                  <label className="block text-xs font-extrabold uppercase text-slate-500 mb-1">
                    2. Lücke ({payload.secondaryBlank.label})
                  </label>
                  <input
                    ref={secondaryInputRef}
                    type="text"
                    value={typedSecondary}
                    onFocus={() => setActiveField('secondary')}
                    onChange={(e) => setTypedSecondary(e.target.value)}
                    placeholder="Zweite Form..."
                    autoComplete="off"
                    className="w-full px-4 py-3 rounded-xl border-2 border-amber-300 focus:border-amber-500 focus:outline-none text-lg font-bold text-slate-800 bg-amber-50/40"
                  />
                </div>
              )}
            </div>

            <UmlautBar onInsert={handleInsertUmlaut} />

            <button
              type="submit"
              disabled={!typedPrimary.trim()}
              className="arcade-btn w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl bg-amber-500 hover:bg-amber-600 disabled:opacity-50 text-white font-extrabold text-base border-2 border-amber-600 border-b-4 border-b-amber-700 cursor-pointer"
            >
              <Keyboard className="w-5 h-5" />
              2× Kritischer Angriff!
            </button>
          </form>
        )}

        {/* Feedback & Grammar Explanation */}
        {feedback && (
          <div
            className={`mt-4 rounded-2xl p-4 sm:p-5 border-2 animate-pop-in ${
              feedback.correct
                ? 'bg-emerald-50 border-emerald-300'
                : 'bg-rose-50 border-rose-300'
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
              <div
                className={`font-display text-lg font-bold ${
                  feedback.correct ? 'text-emerald-700' : 'text-rose-700'
                }`}
              >
                {feedback.correct
                  ? feedback.isCrit
                    ? '⚡ KRITISCHER TREFFER! (2× Bonus XP!)'
                    : '🎯 Volltreffer! Monster besiegt!'
                  : `Fast! Richtige Lösung: ${feedback.correctDisplay}`}
              </div>
              <button
                type="button"
                onClick={() => speakGerman(feedback.completedSentence)}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white text-slate-700 font-bold text-xs border border-slate-200 hover:bg-slate-50 cursor-pointer"
              >
                <Volume2 className="w-3.5 h-3.5 text-sky-500" />
                Satz hören
              </button>
            </div>

            {currentQuestion.explanation && (
              <div className="mt-2 flex items-start gap-2 rounded-xl bg-white/85 border border-amber-200 px-3.5 py-2.5 text-sm text-slate-700 font-semibold">
                <BookOpen className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />
                <span>
                  <strong className="text-amber-700">Grammatik-Tipp: </strong>
                  {currentQuestion.explanation}
                </span>
              </div>
            )}

            <div className="mt-4 flex justify-end">
              <button
                type="button"
                onClick={handleNext}
                className="arcade-btn inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-white font-extrabold border-2 border-amber-600 border-b-4 border-b-amber-700 cursor-pointer"
              >
                {index + 1 >= questions.length ? 'Turm abschließen' : 'Nächste Etage'}
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
