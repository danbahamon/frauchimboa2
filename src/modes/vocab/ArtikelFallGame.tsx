import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Heart, Pause, Play, Volume2, Zap } from 'lucide-react';
import type { MinigameProps } from '../../types/minigame';
import { flattenQuestions } from '../../utils/packLoader';
import { useI18n } from '../../i18n';
import { playCorrect, playFanfare, playTap, playWrong } from '../../utils/sfx';
import { speakGerman } from '../../utils/tts';
import { takeRound } from '../../utils/grading';
import {
  EmptyDataFallback,
  fitWordClass,
  GameHeader,
  GameSummaryCard,
  getArticleTheme,
  useFreshDeck,
} from './vocabShared';

type ArticleChoice = 'der' | 'die' | 'das' | 'none';

interface FallingNounItem {
  id: string;
  noun: string;
  article: ArticleChoice;
  es: string;
  questionId?: string;
  vocabId?: string;
  inTest: boolean;
}

interface LaneDef {
  article: ArticleChoice;
  keyHint: string;
  labelKey: 'common.laneM' | 'common.laneF' | 'common.laneN' | 'common.laneNone';
}

const CORE_LANES: LaneDef[] = [
  { article: 'der', keyHint: '← / 1', labelKey: 'common.laneM' },
  { article: 'die', keyHint: '↓ / 2', labelKey: 'common.laneF' },
  { article: 'das', keyHint: '→ / 3', labelKey: 'common.laneN' },
];

const NONE_LANE: LaneDef = {
  article: 'none',
  keyHint: '↑ / 4',
  labelKey: 'common.laneNone',
};

const ROUND_SIZE = 15;
const PLAY_ALL_UP_TO = 20;
const MAX_LIVES = 3;

function normalizeArticle(raw: string | undefined): ArticleChoice | null {
  const art = (raw ?? '').trim().toLowerCase();
  if (art === 'der') return 'der';
  if (art === 'die' || art === 'die (pl.)') return 'die';
  if (art === 'das') return 'das';
  return null;
}

function answerPhrase(article: ArticleChoice, noun: string, noArticleLabel: string): string {
  return article === 'none' ? `${noArticleLabel} ${noun}` : `${article} ${noun}`;
}

function collectNouns(pack: MinigameProps['pack']): FallingNounItem[] {
  const seen = new Set<string>();
  const items: FallingNounItem[] = [];

  for (const { question } of flattenQuestions(pack)) {
    if (question.interactive.type !== 'article_plural') continue;
    const article = normalizeArticle(question.interactive.article);
    const noun = question.interactive.noun.trim();
    const key = noun.toLowerCase();
    if (!article || !noun || seen.has(key)) continue;
    seen.add(key);
    items.push({
      id: `q_${question.id}`,
      noun,
      article,
      es: question.interactive.es,
      questionId: question.id,
      vocabId: question.tags.vocabIds[0],
      inTest: true,
    });
  }

  for (const vocab of pack.vocabulary) {
    if (vocab.kind !== 'noun') continue;
    const noun = vocab.de.replace(/^(der|die|das)\s+/i, '').trim();
    const key = noun.toLowerCase();
    if (!noun || seen.has(key)) continue;
    seen.add(key);
    items.push({
      id: `v_${vocab.id}`,
      noun,
      article: normalizeArticle(vocab.article) ?? 'none',
      es: vocab.es,
      vocabId: vocab.id,
      inTest: vocab.inTest,
    });
  }

  return items;
}

function buildNounPool(
  pack: MinigameProps['pack'],
  recentIds: ReadonlySet<string>
): { items: FallingNounItem[]; bankSize: number } {
  const nouns = collectNouns(pack);
  return {
    items: takeRound(nouns, recentIds, (item) => item.id, ROUND_SIZE, PLAY_ALL_UP_TO),
    bankSize: nouns.length,
  };
}

export function ArtikelFallGame({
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
    (recentIds) => buildNounPool(pack, recentIds),
    [pack, seed, wordKey],
    (item) => item.id
  );
  const lanes = useMemo(
    () => (deck.some((item) => item.article === 'none') ? [...CORE_LANES, NONE_LANE] : CORE_LANES),
    [deck]
  );

  const [index, setIndex] = useState(0);
  const [lane, setLane] = useState(1);
  const [dropY, setDropY] = useState(0);
  const [lives, setLives] = useState(MAX_LIVES);
  const [combo, setCombo] = useState(0);
  const [bestCombo, setBestCombo] = useState(0);
  const [correctCount, setCorrectCount] = useState(0);
  const [answeredCount, setAnsweredCount] = useState(0);
  const [xpEarned, setXpEarned] = useState(0);
  const [paused, setPaused] = useState(false);
  const [finished, setFinished] = useState(false);
  const [feedback, setFeedback] = useState<{
    ok: boolean;
    article: ArticleChoice;
    noun: string;
    es: string;
    chosenLane: number;
  } | null>(null);

  const startTimeRef = useRef(Date.now());
  const itemStartRef = useRef(Date.now());
  const dropYRef = useRef(0);
  const laneRef = useRef(1);
  const resolvingRef = useRef(false);
  const sessionCompletedRef = useRef(false);

  const currentItem = deck[index];

  const finishGame = useCallback(
    (finalCorrect: number, finalTotal: number) => {
      if (sessionCompletedRef.current) return;
      sessionCompletedRef.current = true;
      setFinished(true);
      const total = Math.max(1, finalTotal);
      const scorePct = Math.round((finalCorrect / total) * 100);
      if (scorePct >= 80) playFanfare();
      onCompleteSession({
        mode: 'article-swipe',
        durationSec: Math.max(1, Math.round((Date.now() - startTimeRef.current) / 1000)),
        scorePct,
        earnedPoints: finalCorrect,
        totalPoints: total,
      });
    },
    [onCompleteSession]
  );

  const resolveDrop = useCallback(
    (targetLane: number) => {
      if (resolvingRef.current || finished || !currentItem) return;
      if (targetLane < 0 || targetLane >= lanes.length) return;
      resolvingRef.current = true;

      const chosenArticle = lanes[targetLane].article;
      const isCorrect = chosenArticle === currentItem.article;
      const nextCorrect = correctCount + (isCorrect ? 1 : 0);
      const nextAnswered = answeredCount + 1;
      const nextCombo = isCorrect ? combo + 1 : 0;
      const nextLives = isCorrect ? lives : Math.max(0, lives - 1);

      setLane(targetLane);
      laneRef.current = targetLane;
      setCorrectCount(nextCorrect);
      setAnsweredCount(nextAnswered);
      setCombo(nextCombo);
      setBestCombo((b) => Math.max(b, nextCombo));
      setLives(nextLives);
      setFeedback({
        ok: isCorrect,
        article: currentItem.article,
        noun: currentItem.noun,
        es: currentItem.es,
        chosenLane: targetLane,
      });

      if (isCorrect) {
        playCorrect(nextCombo);
        setXpEarned((x) => x + 15 + Math.min(nextCombo, 10) * 2);
        speakGerman(
          currentItem.article === 'none'
            ? currentItem.noun
            : `${currentItem.article} ${currentItem.noun}`
        );
      } else {
        playWrong();
        setXpEarned((x) => x + 3);
      }

      onRecordAttempt({
        questionId: currentItem.questionId,
        vocabIds: currentItem.vocabId ? [currentItem.vocabId] : undefined,
        skillIds: ['vocab:article'],
        correct: isCorrect,
        pointsEarned: isCorrect ? 1 : 0,
        pointsPossible: 1,
        timeMs: Date.now() - itemStartRef.current,
        element: currentItem.article === 'none' ? 'gram' : currentItem.article,
      });

      const delay = isCorrect ? 520 : 1050;
      window.setTimeout(() => {
        setFeedback(null);
        const isLast = index + 1 >= deck.length;
        if (nextLives <= 0 || isLast) {
          finishGame(nextCorrect, nextAnswered);
        } else {
          setIndex((i) => i + 1);
          dropYRef.current = 0;
          setDropY(0);
          laneRef.current = 1;
          setLane(1);
          itemStartRef.current = Date.now();
        }
        resolvingRef.current = false;
      }, delay);
    },
    [
      answeredCount,
      combo,
      correctCount,
      currentItem,
      deck.length,
      finishGame,
      finished,
      index,
      lanes,
      lives,
      onRecordAttempt,
    ]
  );

  // Falling animation loop
  useEffect(() => {
    if (finished || paused || !currentItem || feedback) return;
    let rafId = 0;
    let lastTs = performance.now();

    // Speed scales with combo (5.6s down to 2.5s)
    const fallDurationMs = Math.max(2500, 5600 - combo * 280);

    const step = (now: number) => {
      const dt = Math.min(64, now - lastTs);
      lastTs = now;
      const nextY = dropYRef.current + (dt / fallDurationMs) * 100;
      if (nextY >= 96) {
        dropYRef.current = 96;
        setDropY(96);
        resolveDrop(laneRef.current);
        return;
      }
      dropYRef.current = nextY;
      setDropY(nextY);
      rafId = requestAnimationFrame(step);
    };

    rafId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(rafId);
  }, [combo, currentItem, feedback, finished, paused, resolveDrop]);

  // Keyboard controls
  useEffect(() => {
    if (finished) return;
    const onKeyDown = (e: KeyboardEvent) => {
      // Prevent browser scroll on arrow keys and space even during pause/feedback
      if (
        e.key === 'ArrowDown' ||
        e.key === 'ArrowUp' ||
        e.key === 'ArrowLeft' ||
        e.key === 'ArrowRight' ||
        e.key === ' '
      ) {
        e.preventDefault();
      }
      if (e.key === 'p' || e.key === 'P') {
        setPaused((p) => !p);
        return;
      }
      if (paused || feedback) return;
      if (e.key === 'ArrowLeft' || e.key === '1' || e.key.toLowerCase() === 'a') {
        playTap();
        laneRef.current = 0;
        setLane(0);
        if (e.key === '1') resolveDrop(0);
      } else if (e.key === 'ArrowDown' || e.key === '2' || e.key.toLowerCase() === 's') {
        playTap();
        laneRef.current = 1;
        setLane(1);
        if (e.key === '2') resolveDrop(1);
      } else if (e.key === 'ArrowRight' || e.key === '3' || e.key.toLowerCase() === 'd') {
        playTap();
        laneRef.current = 2;
        setLane(2);
        if (e.key === '3') resolveDrop(2);
      } else if (
        lanes.length > 3 &&
        (e.key === 'ArrowUp' || e.key === '4' || e.key.toLowerCase() === 'w')
      ) {
        playTap();
        laneRef.current = 3;
        setLane(3);
        if (e.key === '4') resolveDrop(3);
      } else if (e.key === ' ' || e.key === 'Enter') {
        e.preventDefault();
        resolveDrop(laneRef.current);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [feedback, finished, lanes.length, paused, resolveDrop]);

  const handleRestart = () => {
    sessionCompletedRef.current = false;
    resolvingRef.current = false;
    startTimeRef.current = Date.now();
    itemStartRef.current = Date.now();
    dropYRef.current = 0;
    laneRef.current = 1;
    setSeed((s) => s + 1);
    setIndex(0);
    setLane(1);
    setDropY(0);
    setLives(MAX_LIVES);
    setCombo(0);
    setBestCombo(0);
    setCorrectCount(0);
    setAnsweredCount(0);
    setXpEarned(0);
    setPaused(false);
    setFinished(false);
    setFeedback(null);
  };

  if (deck.length === 0) {
    return (
      <EmptyDataFallback
        title="Artikel-Fall"
        message="In diesem Paket wurden keine Nomen mit der/die/das gefunden."
        onBack={onBack}
      />
    );
  }

  if (finished) {
    const scorePct = answeredCount > 0 ? (correctCount / answeredCount) * 100 : 0;
    return (
      <GameSummaryCard
        title="Artikel-Fall"
        scorePct={scorePct}
        correctCount={correctCount}
        totalCount={answeredCount}
        bestCombo={bestCombo}
        xpEarned={xpEarned}
        activeBuddy={activeBuddy}
        onRestart={handleRestart}
        onBack={onBack}
      />
    );
  }

  const speedLevel = Math.min(8, 1 + Math.floor(combo / 2));

  return (
    <div className="max-w-2xl mx-auto [overflow-anchor:none]">
      <GameHeader
        title="Artikel-Fall"
        subtitle={t('game.artikel-fall.how')}
        combo={combo}
        onBack={onBack}
        currentStep={index}
        totalSteps={deck.length}
        rightSlot={
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-slate-100 text-slate-700 font-bold text-xs border border-slate-200">
              {index + 1}/{deck.length}
            </span>
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-amber-50 text-amber-700 font-bold text-xs border border-amber-200">
              <Zap className="w-3.5 h-3.5" />
              Lv.{speedLevel}
            </span>
            <div className="inline-flex items-center gap-0.5 px-2 py-1 rounded-xl bg-rose-50 border border-rose-200">
              {Array.from({ length: MAX_LIVES }).map((_, i) => (
                <Heart
                  key={i}
                  className={`w-4 h-4 transition-transform ${
                    i < lives
                      ? 'fill-rose-500 text-rose-500 scale-100'
                      : 'text-rose-200 scale-90'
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

      {/* Playfield */}
      <div className="relative bg-white rounded-3xl border-2 border-slate-200 shadow-md overflow-hidden select-none">
        <div
          className="relative grid h-[285px] sm:h-[380px]"
          style={{ gridTemplateColumns: `repeat(${lanes.length}, minmax(0, 1fr))` }}
        >
          {lanes.map((laneInfo, idx) => {
            const theme = getArticleTheme(laneInfo.article === 'none' ? undefined : laneInfo.article);
            const isSelected = lane === idx;
            const isFeedbackHit =
              feedback && feedback.chosenLane === idx && feedback.ok;
            const isFeedbackMiss =
              feedback && feedback.chosenLane === idx && !feedback.ok;

            return (
              <button
                key={laneInfo.article}
                type="button"
                onClick={() => {
                  if (!paused && !feedback) resolveDrop(idx);
                }}
                className={`relative border-r last:border-r-0 border-slate-100 transition-colors cursor-pointer focus:outline-none ${
                  isFeedbackHit
                    ? 'bg-emerald-100/80'
                    : isFeedbackMiss
                      ? 'bg-rose-100/80'
                      : isSelected
                        ? `${theme.bgSoft} ring-2 ring-inset ${theme.ring}`
                        : 'bg-slate-50/40 hover:bg-slate-50'
                }`}
              >
                {/* Vertical guide stripes */}
                <div className="absolute inset-y-0 left-1/2 -translate-x-1/2 w-0.5 border-l-2 border-dashed border-slate-200/70 pointer-events-none" />
                <div
                  className={`absolute top-2.5 inset-x-0 text-center text-xs font-extrabold uppercase tracking-wider opacity-60 ${theme.text}`}
                >
                  {laneInfo.article === 'none' ? '—' : laneInfo.article}
                </div>
              </button>
            );
          })}

          {/* Falling Noun Block */}
          {currentItem && (
            <div
              className="pointer-events-none absolute top-0 px-1.5 sm:px-3 transition-[left] duration-100 ease-out"
              style={{
                left: `${(lane * 100) / lanes.length}%`,
                width: `${100 / lanes.length}%`,
                transform: `translateY(${Math.min(80, dropY * 0.78)}%)`,
                height: '100%',
              }}
            >
              <div
                className={`mx-auto max-w-[190px] rounded-2xl border-2 border-b-4 px-1.5 sm:px-2.5 py-2 sm:py-3 text-center shadow-md ${
                  feedback
                    ? feedback.ok
                      ? 'bg-emerald-500 border-emerald-600 text-white scale-105 transition-transform'
                      : 'bg-rose-500 border-rose-600 text-white animate-wiggle'
                    : 'bg-white border-slate-300 border-b-slate-400 text-slate-900'
                }`}
              >
                <div className={`font-display font-bold ${fitWordClass(currentItem.noun, 'sm')}`}>
                  {currentItem.noun}
                </div>
                <div
                  className={`text-[11px] sm:text-xs font-bold mt-0.5 truncate ${
                    feedback ? 'text-white/90' : 'text-slate-500'
                  }`}
                >
                  {currentItem.es}
                </div>
              </div>
            </div>
          )}

          {/* Feedback Banner Overlay */}
          {feedback && (
            <div className="pointer-events-none absolute inset-x-4 bottom-4 flex justify-center">
              <div
                className={`animate-pop-in inline-flex items-center gap-2 px-4 py-2 rounded-2xl font-extrabold text-sm sm:text-base shadow-lg border-2 ${
                  feedback.ok
                    ? 'bg-emerald-500 text-white border-emerald-600'
                    : 'bg-white text-slate-800 border-rose-300'
                }`}
              >
                {feedback.ok ? (
                  <>
                    <Volume2 className="w-4 h-4" />
                    <span>
                      Richtig! {answerPhrase(feedback.article, feedback.noun, t('common.noArticle'))}
                    </span>
                  </>
                ) : (
                  <>
                    <span className="text-rose-600">Richtig ist:</span>
                    <span
                      className={`px-2 py-0.5 rounded-lg border ${
                        getArticleTheme(feedback.article === 'none' ? undefined : feedback.article).badge
                      }`}
                    >
                      {answerPhrase(feedback.article, feedback.noun, t('common.noArticle'))}
                    </span>
                  </>
                )}
              </div>
            </div>
          )}

          {/* Pause Overlay */}
          {paused && (
            <div className="absolute inset-0 bg-slate-900/40 backdrop-blur-[2px] flex items-center justify-center z-20">
              <button
                type="button"
                onClick={() => {
                  playTap();
                  setPaused(false);
                }}
                className="arcade-btn inline-flex items-center gap-2 px-6 py-3 rounded-2xl bg-sky-500 hover:bg-sky-600 text-white font-extrabold text-lg border-2 border-sky-600 border-b-4 border-b-sky-700 cursor-pointer"
              >
                <Play className="w-5 h-5" />
                Weiter spielen
              </button>
            </div>
          )}
        </div>

        <div
          className="grid gap-2.5 p-3 bg-slate-100 border-t-2 border-slate-200"
          style={{ gridTemplateColumns: `repeat(${lanes.length}, minmax(0, 1fr))` }}
        >
          {lanes.map((laneInfo, idx) => {
            const theme = getArticleTheme(laneInfo.article === 'none' ? undefined : laneInfo.article);
            return (
              <button
                key={laneInfo.article}
                type="button"
                disabled={paused || !!feedback}
                onClick={() => resolveDrop(idx)}
                className={`arcade-btn flex flex-col items-center justify-center py-3 px-1 rounded-2xl font-display font-bold border-2 border-b-4 cursor-pointer disabled:opacity-60 ${theme.bg} ${theme.border} ${theme.borderBottom}`}
              >
                <span className="text-xl sm:text-2xl leading-none">
                  {laneInfo.article === 'none' ? '—' : laneInfo.article}
                </span>
                <span className="text-[10px] sm:text-[11px] font-sans font-bold opacity-85 mt-1 text-center leading-tight">
                  {t(laneInfo.labelKey)} ({laneInfo.keyHint})
                </span>
              </button>
            );
          })}
        </div>
      </div>

      <p className="text-center text-xs font-semibold text-slate-500 mt-3">
        {t('tip.artikel')} <kbd className="px-1.5 py-0.5 rounded bg-white border border-slate-300 font-bold">←</kbd>{' '}
        <kbd className="px-1.5 py-0.5 rounded bg-white border border-slate-300 font-bold">↓</kbd>{' '}
        <kbd className="px-1.5 py-0.5 rounded bg-white border border-slate-300 font-bold">→</kbd>
        {lanes.length > 3 && (
          <>
            {' '}
            <kbd className="px-1.5 py-0.5 rounded bg-white border border-slate-300 font-bold">↑</kbd>
          </>
        )}{' '}
        + <kbd className="px-1.5 py-0.5 rounded bg-white border border-slate-300 font-bold">{t('common.space')}</kbd>{' '}
        {lanes.length > 3 ? t('tip.artikelKeys4') : t('tip.artikelKeys')}
      </p>
    </div>
  );
}
