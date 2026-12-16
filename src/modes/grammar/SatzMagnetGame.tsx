import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Keyboard,
  Magnet,
  MousePointerClick,
  RotateCcw,
  Undo2,
  Volume2,
  XCircle,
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

type SentencePayload = Extract<
  PracticeQuestion['interactive'],
  { type: 'sentence_combine' | 'sentence_rewrite' }
>;

interface IndexedToken {
  uid: number;
  text: string;
}

const NEBENSATZ_CONNECTORS = new Set([
  'weil',
  'dass',
  'wenn',
  'ob',
  'obwohl',
  'bevor',
  'nachdem',
  'damit',
  'als',
  'während',
  'seit',
  'seitdem',
  'sobald',
]);

function formatTokensToSentence(tokens: string[]): string {
  return tokens
    .join(' ')
    .replace(/\s+([,.;:!?])/g, '$1')
    .trim();
}

export function SatzMagnetGame({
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
        .filter(
          (q) =>
            q.interactive.type === 'sentence_combine' ||
            q.interactive.type === 'sentence_rewrite'
        ),
    [pack]
  );

  const [index, setIndex] = useState(0);
  const [inputMode, setInputMode] = useState<'tiles' | 'typing'>('tiles');
  const [shuffledBank, setShuffledBank] = useState<IndexedToken[]>([]);
  const [selectedUids, setSelectedUids] = useState<number[]>([]);
  const [typedSentence, setTypedSentence] = useState('');
  const [magnetPulse, setMagnetPulse] = useState(false);
  const [checked, setChecked] = useState<{
    correct: boolean;
    target: string;
    userSentence: string;
  } | null>(null);
  const [combo, setCombo] = useState(0);
  const [bestCombo, setBestCombo] = useState(0);
  const [xpEarned, setXpEarned] = useState(0);
  const [earnedPoints, setEarnedPoints] = useState(0);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [finished, setFinished] = useState(false);

  const inputRef = useRef<HTMLInputElement | null>(null);
  const startRef = useRef<number>(Date.now());
  const sessionStartRef = useRef<number>(Date.now());

  const currentQuestion = questions[index];
  const payload = currentQuestion?.interactive as SentencePayload | undefined;
  const totalPoints = useMemo(
    () => questions.reduce((sum, q) => sum + q.points, 0),
    [questions]
  );

  const connectorWord = useMemo(() => {
    if (!payload) return null;
    if (payload.type === 'sentence_combine') {
      return payload.connector;
    }
    const found = payload.wordTokens.find((t) =>
      NEBENSATZ_CONNECTORS.has(t.toLowerCase().replace(/[,.;:!?]/g, ''))
    );
    return found ?? null;
  }, [payload]);

  const hasVerbEndMagnet = Boolean(
    connectorWord &&
      NEBENSATZ_CONNECTORS.has(connectorWord.toLowerCase().replace(/[,.;:!?]/g, ''))
  );

  useEffect(() => {
    if (finished || questions.length === 0) return;
    const id = window.setInterval(() => setElapsedSec((s) => s + 1), 1000);
    return () => window.clearInterval(id);
  }, [finished, questions.length]);

  useEffect(() => {
    if (!payload) return;
    const baseTokens =
      payload.wordTokens.length > 0
        ? payload.wordTokens
        : payload.targetSentence.split(/\s+/).filter(Boolean);
    const indexed: IndexedToken[] = baseTokens.map((text, uid) => ({ uid, text }));
    setShuffledBank(shuffleArray(indexed));
    setSelectedUids([]);
    setTypedSentence('');
    setChecked(null);
    setMagnetPulse(false);
    startRef.current = Date.now();
  }, [index, payload]);

  useEffect(() => () => stopSpeaking(), []);

  if (questions.length === 0 || !currentQuestion || !payload) {
    return (
      <GrammarEmptyState
        title="Satz-Magnet"
        message="Dieses Übungspaket enthält keine Satzbau- oder Nebensatz-Aufgaben (sentence_combine / sentence_rewrite)."
        onBack={onBack}
      />
    );
  }

  const selectedTokens = selectedUids
    .map((uid) => shuffledBank.find((t) => t.uid === uid))
    .filter((t): t is IndexedToken => Boolean(t));

  const builtSentence =
    inputMode === 'tiles'
      ? formatTokensToSentence(selectedTokens.map((t) => t.text))
      : typedSentence.trim();

  const connectorPlaced = selectedTokens.some((t) =>
    NEBENSATZ_CONNECTORS.has(t.text.toLowerCase().replace(/[,.;:!?]/g, ''))
  );

  const handleAddTile = (token: IndexedToken) => {
    if (checked || selectedUids.includes(token.uid)) return;
    playTap();
    setSelectedUids((prev) => [...prev, token.uid]);
    if (NEBENSATZ_CONNECTORS.has(token.text.toLowerCase().replace(/[,.;:!?]/g, ''))) {
      setMagnetPulse(true);
      setTimeout(() => setMagnetPulse(false), 900);
    }
  };

  const handleRemoveTile = (uid: number) => {
    if (checked) return;
    playTap();
    setSelectedUids((prev) => prev.filter((id) => id !== uid));
  };

  const handleUndo = () => {
    if (checked || selectedUids.length === 0) return;
    playTap();
    setSelectedUids((prev) => prev.slice(0, -1));
  };

  const handleResetTiles = () => {
    if (checked) return;
    playTap();
    setSelectedUids([]);
  };

  const handleCheck = (e?: React.FormEvent) => {
    e?.preventDefault();
    if (checked || !builtSentence) return;

    const accepted = [payload.targetSentence, ...currentQuestion.acceptedAnswers];
    const isCorrect = matchesAcceptedAnswer(builtSentence, accepted);
    const pts = isCorrect ? roundPoints(currentQuestion.points) : 0;

    const nextCombo = isCorrect ? combo + 1 : 0;
    setCombo(nextCombo);
    if (nextCombo > bestCombo) setBestCombo(nextCombo);

    if (isCorrect) {
      setEarnedPoints((p) => roundPoints(p + pts));
      setXpEarned((x) => x + (inputMode === 'typing' ? 28 : 18) + Math.min(nextCombo, 8) * 2);
      setMagnetPulse(true);
      playCorrect(nextCombo);
      speakGerman(payload.targetSentence);
    } else {
      setXpEarned((x) => x + 4);
      playWrong();
    }

    setChecked({
      correct: isCorrect,
      target: payload.targetSentence,
      userSentence: builtSentence,
    });

    onRecordAttempt({
      questionId: currentQuestion.id,
      skillIds: currentQuestion.tags.skills,
      vocabIds: currentQuestion.tags.vocabIds,
      correct: isCorrect,
      pointsEarned: pts,
      pointsPossible: currentQuestion.points,
      timeMs: Date.now() - startRef.current,
      element: 'gram',
      xpBonus: isCorrect && inputMode === 'typing' ? 10 : 0,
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
        mode: 'sentence-builder',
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
        title="Satz-Magnet gemeistert!"
        subtitle={t('game.satz-magnet.done')}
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
        title="Satz-Magnet"
        subtitle={
          payload.type === 'sentence_combine'
            ? t('game.satz-magnet.howCombine')
            : t('game.satz-magnet.howRewrite')
        }
        badgeText={hasVerbEndMagnet ? t('game.satz-magnet.badgeMagnet') : t('game.satz-magnet.badge')}
        currentStep={index}
        totalSteps={questions.length}
        combo={combo}
        xpEarned={xpEarned}
        elapsedSec={elapsedSec}
        accentGradient="from-violet-500 to-amber-500"
        onBack={onBack}
      />

      <div className="bg-white rounded-3xl border-2 border-slate-200 shadow-sm p-5 sm:p-7 animate-pop-in">
        {/* Top Controls */}
        <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
          <div className="inline-flex rounded-xl bg-slate-100 p-1 border border-slate-200">
            <button
              type="button"
              disabled={Boolean(checked)}
              onClick={() => {
                playTap();
                setInputMode('tiles');
              }}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs sm:text-sm font-extrabold cursor-pointer ${
                inputMode === 'tiles'
                  ? 'bg-white text-slate-800 shadow-xs'
                  : 'text-slate-500'
              }`}
            >
              <MousePointerClick className="w-4 h-4 text-violet-500" />
              {t('common.modeTiles')}
            </button>
            <button
              type="button"
              disabled={Boolean(checked)}
              onClick={() => {
                playTap();
                setInputMode('typing');
                setTimeout(() => inputRef.current?.focus(), 40);
              }}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs sm:text-sm font-extrabold cursor-pointer ${
                inputMode === 'typing'
                  ? 'bg-amber-500 text-white shadow-xs'
                  : 'text-slate-500'
              }`}
            >
              <Keyboard className="w-4 h-4" />
              {t('common.modeTypeBonus')}
            </button>
          </div>

          <button
            type="button"
            onClick={() => {
              playTap();
              speakGerman(
                payload.type === 'sentence_combine'
                  ? `${payload.sentence1} ${payload.sentence2}`
                  : payload.sourceSentence
              );
            }}
            className="arcade-btn inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-sky-50 hover:bg-sky-100 text-sky-700 font-bold text-xs sm:text-sm border-2 border-sky-200 border-b-4 border-b-sky-300 cursor-pointer"
          >
            <Volume2 className="w-4 h-4" />
            Vorlage hören
          </button>
        </div>

        {/* Source Prompt Box */}
        {payload.type === 'sentence_combine' ? (
          <div className="rounded-2xl bg-slate-50 border-2 border-slate-200 p-4 mb-4 space-y-2">
            <div className="text-sm sm:text-base font-bold text-slate-700">
              <span className="text-slate-400 mr-2">1.</span>
              {payload.sentence1}
            </div>
            <div className="flex items-center gap-2">
              <span
                className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full font-extrabold text-xs sm:text-sm bg-gradient-to-r from-violet-500 to-amber-500 text-white shadow-xs transition-transform ${
                  magnetPulse ? 'scale-110' : ''
                }`}
              >
                <Magnet className="w-4 h-4" />
                Konnektor: „{payload.connector}“
              </span>
              {hasVerbEndMagnet && (
                <span className="text-xs font-extrabold text-violet-600 animate-pulse">
                  → zieht das Verb ans Satzende!
                </span>
              )}
            </div>
            <div className="text-sm sm:text-base font-bold text-slate-700">
              <span className="text-slate-400 mr-2">2.</span>
              {payload.sentence2}
            </div>
          </div>
        ) : (
          <div className="rounded-2xl bg-slate-50 border-2 border-slate-200 p-4 mb-4">
            <div className="text-xs font-extrabold uppercase text-slate-400 mb-1">
              Ausgangssatz
            </div>
            <div className="font-display text-lg sm:text-xl font-bold text-slate-800">
              {payload.sourceSentence}
            </div>
            {payload.cue && (
              <div className="mt-2 inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-100 text-amber-800 font-extrabold text-xs border border-amber-200">
                Hinweis: {payload.cue}
              </div>
            )}
          </div>
        )}

        {/* Animated Verb-End Magnet Track */}
        {hasVerbEndMagnet && (
          <div
            className={`mb-4 rounded-xl px-3.5 py-2 border-2 flex items-center justify-between gap-2 text-xs font-extrabold transition-all ${
              connectorPlaced || magnetPulse
                ? 'bg-violet-100 border-violet-400 text-violet-800 shadow-sm'
                : 'bg-violet-50/70 border-violet-200 text-violet-700'
            }`}
          >
            <span className="flex items-center gap-1.5">
              <Magnet
                className={`w-4 h-4 text-violet-600 ${
                  connectorPlaced || magnetPulse ? 'animate-bounce' : ''
                }`}
              />
              {t('game.satz-magnet.magnet', { word: connectorWord ?? '' })}
            </span>
            <span className="hidden sm:inline-block px-2 py-0.5 rounded-md bg-white text-violet-700 border border-violet-200">
              ..., {connectorWord} ... VERB.
            </span>
          </div>
        )}

        {/* Tiles Mode */}
        {inputMode === 'tiles' && (
          <div>
            {/* Drop / Assembly Zone */}
            <div className="min-h-[84px] rounded-2xl border-2 border-dashed border-violet-300 bg-violet-50/40 p-3.5 mb-4 flex flex-wrap items-center gap-2">
              {selectedTokens.length === 0 ? (
                <span className="text-sm font-bold text-slate-400">
                  {t('tip.tiles')}
                </span>
              ) : (
                selectedTokens.map((tok, idx) => {
                  const isConnector = NEBENSATZ_CONNECTORS.has(
                    tok.text.toLowerCase().replace(/[,.;:!?]/g, '')
                  );
                  const isLast =
                    hasVerbEndMagnet &&
                    connectorPlaced &&
                    idx === selectedTokens.length - 1;
                  return (
                    <button
                      key={tok.uid}
                      type="button"
                      disabled={Boolean(checked)}
                      onClick={() => handleRemoveTile(tok.uid)}
                      className={`arcade-btn px-3 py-2 rounded-xl font-extrabold text-sm sm:text-base border-2 border-b-4 cursor-pointer animate-pop-in ${
                        isConnector
                          ? 'bg-violet-500 text-white border-violet-600 border-b-violet-800'
                          : isLast
                          ? 'bg-amber-400 text-slate-900 border-amber-500 border-b-amber-700'
                          : 'bg-white text-slate-800 border-slate-300 border-b-slate-400 hover:bg-rose-50'
                      }`}
                    >
                      {tok.text}
                    </button>
                  );
                })
              )}
            </div>

            {/* Tile Controls */}
            {!checked && (
              <>
                <div className="flex flex-wrap gap-2 mb-4">
                  {shuffledBank.map((tok) => {
                    const used = selectedUids.includes(tok.uid);
                    const isConnector = NEBENSATZ_CONNECTORS.has(
                      tok.text.toLowerCase().replace(/[,.;:!?]/g, '')
                    );
                    return (
                      <button
                        key={tok.uid}
                        type="button"
                        disabled={used}
                        onClick={() => handleAddTile(tok)}
                        className={`arcade-btn px-3.5 py-2 rounded-xl font-extrabold text-sm sm:text-base border-2 border-b-4 transition ${
                          used
                            ? 'opacity-25 bg-slate-100 text-slate-400 border-slate-200 border-b-slate-200 cursor-default'
                            : isConnector
                            ? 'bg-violet-100 hover:bg-violet-200 text-violet-800 border-violet-300 border-b-violet-400 cursor-pointer'
                            : 'bg-slate-50 hover:bg-amber-50 text-slate-800 border-slate-200 border-b-slate-300 cursor-pointer'
                        }`}
                      >
                        {tok.text}
                      </button>
                    );
                  })}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={selectedUids.length === 0}
                      onClick={handleUndo}
                      className="arcade-btn inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 disabled:opacity-40 text-slate-700 font-bold text-xs sm:text-sm border-2 border-slate-200 border-b-4 border-b-slate-300 cursor-pointer"
                    >
                      <Undo2 className="w-4 h-4" />
                      Rückgängig
                    </button>
                    <button
                      type="button"
                      disabled={selectedUids.length === 0}
                      onClick={handleResetTiles}
                      className="arcade-btn inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 disabled:opacity-40 text-slate-700 font-bold text-xs sm:text-sm border-2 border-slate-200 border-b-4 border-b-slate-300 cursor-pointer"
                    >
                      <RotateCcw className="w-4 h-4" />
                      Leeren
                    </button>
                  </div>

                  <button
                    type="button"
                    disabled={selectedUids.length === 0}
                    onClick={() => handleCheck()}
                    className="arcade-btn inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-violet-600 hover:bg-violet-700 disabled:opacity-40 text-white font-extrabold border-2 border-violet-700 border-b-4 border-b-violet-900 cursor-pointer"
                  >
                    <Magnet className="w-4 h-4" />
                    Satz prüfen
                  </button>
                </div>
              </>
            )}
          </div>
        )}

        {/* Typing Mode */}
        {inputMode === 'typing' && !checked && (
          <form onSubmit={handleCheck} className="space-y-4">
            <input
              ref={inputRef}
              type="text"
              value={typedSentence}
              onChange={(e) => setTypedSentence(e.target.value)}
              placeholder="Schreibe den vollständigen deutschen Satz..."
              className="w-full px-4 py-3 rounded-xl border-2 border-violet-300 focus:border-violet-500 focus:outline-none font-bold text-base sm:text-lg bg-violet-50/30"
            />
            <UmlautBar
              onInsert={(ch) => {
                setTypedSentence((prev) => prev + ch);
                inputRef.current?.focus();
              }}
            />
            <div className="flex justify-end">
              <button
                type="submit"
                disabled={!typedSentence.trim()}
                className="arcade-btn inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-600 disabled:opacity-40 text-white font-extrabold border-2 border-amber-600 border-b-4 border-b-amber-800 cursor-pointer"
              >
                Satz prüfen (+Bonus XP)
              </button>
            </div>
          </form>
        )}

        {/* Feedback */}
        {checked && (
          <div
            className={`mt-5 rounded-2xl p-4 sm:p-5 border-2 animate-pop-in ${
              checked.correct
                ? 'bg-emerald-50 border-emerald-300'
                : 'bg-rose-50 border-rose-300'
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
              <div className="flex items-center gap-2 font-display text-lg font-bold">
                {checked.correct ? (
                  <>
                    <CheckCircle2 className="w-5 h-5 text-emerald-600" />
                    <span className="text-emerald-700">Perfekte Wortstellung! 🧲</span>
                  </>
                ) : (
                  <>
                    <XCircle className="w-5 h-5 text-rose-500" />
                    <span className="text-rose-700">Noch nicht ganz!</span>
                  </>
                )}
              </div>
              <button
                type="button"
                onClick={() => speakGerman(checked.target)}
                className="inline-flex items-center gap-1 px-3 py-1 rounded-lg bg-white border border-slate-200 text-xs font-bold text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                <Volume2 className="w-3.5 h-3.5 text-sky-500" />
                Lösung hören
              </button>
            </div>

            <div className="rounded-xl bg-white/90 border border-slate-200 px-3.5 py-2.5 text-sm sm:text-base font-bold text-slate-800 mb-2">
              <span className="text-xs uppercase font-extrabold text-slate-400 block mb-0.5">
                Richtiger Satz:
              </span>
              {checked.target}
            </div>

            {currentQuestion.explanation && (
              <div className="flex items-start gap-2 rounded-xl bg-amber-50 border border-amber-200 px-3.5 py-2.5 text-sm font-semibold text-slate-700">
                <BookOpen className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />
                <span>{currentQuestion.explanation}</span>
              </div>
            )}

            <div className="mt-4 flex justify-end">
              <button
                type="button"
                onClick={handleNext}
                className="arcade-btn inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-violet-600 hover:bg-violet-700 text-white font-extrabold border-2 border-violet-700 border-b-4 border-b-violet-900 cursor-pointer"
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
