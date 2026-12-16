import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Clock, Flame, Sparkles, Zap } from 'lucide-react';
import type { MinigameProps, WortMonElement } from '../../types/minigame';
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
  getArticleTheme,
  useFreshDeck,
  vocabToElement,
} from './vocabShared';

interface MatchPair {
  pairId: string;
  de: string;
  es: string;
  article?: string;
  vocabId?: string;
  questionId?: string;
  element: WortMonElement;
}

interface TileCard {
  tileId: string;
  pairId: string;
  side: 'de' | 'es';
  label: string;
  article?: string;
}

const PAIRS_PER_WAVE = 6;
const MAX_WAVES = 3;
const INITIAL_SECONDS = 90;

function buildPairPool(pack: MinigameProps['pack']): MatchPair[] {
  const seen = new Set<string>();
  const pairs: MatchPair[] = [];

  for (const { question } of flattenQuestions(pack)) {
    if (question.interactive.type === 'matching') {
      for (const p of question.interactive.pairs) {
        const key = p.left.trim().toLowerCase();
        if (!key || seen.has(key)) continue;
        seen.add(key);
        const vocab = p.vocabId
          ? pack.vocabulary.find((v) => v.id === p.vocabId)
          : pack.vocabulary.find(
              (v) =>
                v.deFull.toLowerCase() === key || v.de.toLowerCase() === key
            );
        pairs.push({
          pairId: `q_${question.id}_${p.id}`,
          de: p.left.trim(),
          es: p.right.trim(),
          article: vocab?.article,
          vocabId: vocab?.id ?? p.vocabId,
          questionId: question.id,
          element: vocabToElement(vocab),
        });
      }
    }
  }

  const vocabOrdered = shuffleArray(pack.vocabulary);

  for (const vocab of vocabOrdered) {
    const key = vocab.deFull.trim().toLowerCase();
    if (!key || seen.has(key)) continue;
    seen.add(key);
    pairs.push({
      pairId: `v_${vocab.id}`,
      de: vocab.deFull,
      es: vocab.es,
      article: vocab.article,
      vocabId: vocab.id,
      element: vocabToElement(vocab),
    });
  }

  return pairs;
}

function makeWaveTiles(wavePairs: MatchPair[]): TileCard[] {
  const tiles: TileCard[] = [];
  for (const p of wavePairs) {
    tiles.push({
      tileId: `${p.pairId}_de`,
      pairId: p.pairId,
      side: 'de',
      label: p.de,
      article: p.article,
    });
    tiles.push({
      tileId: `${p.pairId}_es`,
      pairId: p.pairId,
      side: 'es',
      label: p.es,
    });
  }
  return shuffleArray(tiles);
}

function getFeverMultiplier(streak: number): number {
  if (streak >= 6) return 5;
  if (streak >= 4) return 3;
  if (streak >= 2) return 2;
  return 1;
}

export function PaarBlitzGame({
  pack,
  activeBuddy,
  onRecordAttempt,
  onCompleteSession,
  onBack,
}: MinigameProps) {
  const { t } = useI18n();
  const [seed, setSeed] = useState(0);
  const wordKey = pack.vocabulary.map((word) => word.id).join('|');
  const allPairs = useFreshDeck(
    wordKey,
    (recentIds) => {
      const pairs = buildPairPool(pack);
      return {
        items: takeRound(pairs, recentIds, (pair) => pair.pairId, PAIRS_PER_WAVE * MAX_WAVES, 24),
        bankSize: pairs.length,
      };
    },
    [pack, seed, wordKey],
    (pair) => pair.pairId
  );

  const waves = useMemo(() => {
    const chunks: MatchPair[][] = [];
    for (let i = 0; i < allPairs.length; i += PAIRS_PER_WAVE) {
      chunks.push(allPairs.slice(i, i + PAIRS_PER_WAVE));
    }
    return chunks;
  }, [allPairs]);

  const [waveIdx, setWaveIdx] = useState(0);
  const [tiles, setTiles] = useState<TileCard[]>(() =>
    waves[0] ? makeWaveTiles(waves[0]) : []
  );
  const [selectedTileId, setSelectedTileId] = useState<string | null>(null);
  const [matchedPairIds, setMatchedPairIds] = useState<string[]>([]);
  const [wrongTileIds, setWrongTileIds] = useState<string[]>([]);
  const [timeLeft, setTimeLeft] = useState(INITIAL_SECONDS);
  const [score, setScore] = useState(0);
  const [combo, setCombo] = useState(0);
  const [bestCombo, setBestCombo] = useState(0);
  const [correctCount, setCorrectCount] = useState(0);
  const [attemptsCount, setAttemptsCount] = useState(0);
  const [xpEarned, setXpEarned] = useState(0);
  const [finished, setFinished] = useState(false);

  const startTimeRef = useRef(Date.now());
  const sessionCompletedRef = useRef(false);

  // Sync tiles when seed/waves reset
  useEffect(() => {
    setTiles(waves[0] ? makeWaveTiles(waves[0]) : []);
  }, [waves]);

  const finishGame = useCallback(
    (finalCorrect: number, finalAttempts: number) => {
      if (sessionCompletedRef.current) return;
      sessionCompletedRef.current = true;
      setFinished(true);
      const total = Math.max(1, finalAttempts);
      const scorePct = Math.round((finalCorrect / total) * 100);
      if (scorePct >= 80) playFanfare();
      onCompleteSession({
        mode: 'matching-board',
        durationSec: Math.max(1, Math.round((Date.now() - startTimeRef.current) / 1000)),
        scorePct,
        earnedPoints: finalCorrect,
        totalPoints: Math.max(allPairs.length, finalCorrect),
      });
    },
    [allPairs.length, onCompleteSession]
  );

  // Countdown timer
  useEffect(() => {
    if (finished || allPairs.length === 0) return;
    const id = window.setInterval(() => {
      setTimeLeft((t) => {
        if (t <= 1) {
          window.clearInterval(id);
          return 0;
        }
        return t - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [allPairs.length, finished]);

  useEffect(() => {
    if (timeLeft === 0 && !finished && allPairs.length > 0) {
      finishGame(correctCount, attemptsCount);
    }
  }, [allPairs.length, attemptsCount, correctCount, finishGame, finished, timeLeft]);

  const currentWavePairs = waves[waveIdx] ?? [];

  const handleTileClick = (tile: TileCard) => {
    if (finished || matchedPairIds.includes(tile.pairId) || wrongTileIds.length > 0) {
      return;
    }

    if (selectedTileId === tile.tileId) {
      playTap();
      setSelectedTileId(null);
      return;
    }

    if (!selectedTileId) {
      playTap();
      setSelectedTileId(tile.tileId);
      if (tile.side === 'de') {
        speakGerman(tile.label);
      }
      return;
    }

    const firstTile = tiles.find((t) => t.tileId === selectedTileId);
    if (!firstTile) {
      setSelectedTileId(tile.tileId);
      return;
    }

    // If same side clicked, just switch selection smoothly
    if (firstTile.side === tile.side) {
      playTap();
      setSelectedTileId(tile.tileId);
      if (tile.side === 'de') speakGerman(tile.label);
      return;
    }

    const isMatch = firstTile.pairId === tile.pairId;
    const nextAttempts = attemptsCount + 1;
    setAttemptsCount(nextAttempts);

    const pairObj =
      currentWavePairs.find((p) => p.pairId === tile.pairId) ??
      currentWavePairs.find((p) => p.pairId === firstTile.pairId);

    if (isMatch) {
      const nextCombo = combo + 1;
      const mult = getFeverMultiplier(nextCombo);
      const nextCorrect = correctCount + 1;
      const nextMatched = [...matchedPairIds, tile.pairId];

      setCombo(nextCombo);
      setBestCombo((b) => Math.max(b, nextCombo));
      setCorrectCount(nextCorrect);
      setScore((s) => s + 100 * mult);
      setXpEarned((x) => x + 15 + mult * 3);
      setMatchedPairIds(nextMatched);
      setSelectedTileId(null);

      playCorrect(nextCombo);
      if (pairObj) {
        speakGerman(pairObj.de);
        onRecordAttempt({
          questionId: pairObj.questionId,
          vocabIds: pairObj.vocabId ? [pairObj.vocabId] : undefined,
          skillIds: ['vocab:matching'],
          correct: true,
          pointsEarned: 1,
          pointsPossible: 1,
          element: pairObj.element,
          xpBonus: mult >= 3 ? 5 : 0,
        });
      }

      // Check wave clear
      if (nextMatched.length >= currentWavePairs.length) {
        if (waveIdx + 1 >= waves.length) {
          window.setTimeout(() => {
            finishGame(nextCorrect, nextAttempts);
          }, 500);
        } else {
          window.setTimeout(() => {
            const nextWave = waveIdx + 1;
            setWaveIdx(nextWave);
            setMatchedPairIds([]);
            setTiles(makeWaveTiles(waves[nextWave]));
            setTimeLeft((t) => t + 8);
            playFanfare();
          }, 550);
        }
      }
    } else {
      playWrong();
      setCombo(0);
      setXpEarned((x) => x + 3);
      setWrongTileIds([firstTile.tileId, tile.tileId]);
      setSelectedTileId(null);

      if (pairObj) {
        onRecordAttempt({
          questionId: pairObj.questionId,
          vocabIds: pairObj.vocabId ? [pairObj.vocabId] : undefined,
          skillIds: ['vocab:matching'],
          correct: false,
          pointsEarned: 0,
          pointsPossible: 1,
          element: pairObj.element,
        });
      }

      window.setTimeout(() => {
        setWrongTileIds([]);
      }, 450);
    }
  };

  const handleRestart = () => {
    sessionCompletedRef.current = false;
    startTimeRef.current = Date.now();
    setSeed((s) => s + 1);
    setWaveIdx(0);
    setSelectedTileId(null);
    setMatchedPairIds([]);
    setWrongTileIds([]);
    setTimeLeft(INITIAL_SECONDS);
    setScore(0);
    setCombo(0);
    setBestCombo(0);
    setCorrectCount(0);
    setAttemptsCount(0);
    setXpEarned(0);
    setFinished(false);
  };

  if (allPairs.length < 2) {
    return (
      <EmptyDataFallback
        title="Paar-Blitz"
        message="Für Paar-Blitz werden mindestens 2 Vokabelpaare im Paket benötigt."
        onBack={onBack}
      />
    );
  }

  if (finished) {
    const scorePct = attemptsCount > 0 ? (correctCount / attemptsCount) * 100 : 0;
    return (
      <GameSummaryCard
        title="Paar-Blitz"
        scorePct={scorePct}
        correctCount={correctCount}
        totalCount={allPairs.length}
        bestCombo={bestCombo}
        xpEarned={xpEarned}
        extraStat={{ label: 'Punkte', value: score.toLocaleString('de-DE') }}
        activeBuddy={activeBuddy}
        onRestart={handleRestart}
        onBack={onBack}
      />
    );
  }

  const multiplier = getFeverMultiplier(combo);
  const isFever = multiplier >= 3;

  return (
    <div className="max-w-3xl mx-auto">
      <GameHeader
        title="Paar-Blitz"
        subtitle={t('game.paar-blitz.how')}
        combo={combo}
        onBack={onBack}
        currentStep={waveIdx}
        totalSteps={waves.length}
        progressGradient="from-amber-400 to-orange-500"
        rightSlot={
          <div className="flex items-center gap-2">
            <span className="px-2.5 py-1 rounded-xl bg-slate-100 text-slate-700 font-bold text-xs border border-slate-200">
              Welle {waveIdx + 1}/{waves.length}
            </span>
            <span
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-xl font-extrabold text-xs border ${
                timeLeft <= 15
                  ? 'bg-rose-100 text-rose-700 border-rose-300 animate-pulse'
                  : 'bg-sky-50 text-sky-800 border-sky-200'
              }`}
            >
              <Clock className="w-3.5 h-3.5" />
              {timeLeft}s
            </span>
          </div>
        }
      />

      {/* Score & Fever Bar */}
      <div
        className={`mb-2 sm:mb-4 rounded-2xl border-2 px-3 py-2 sm:p-3 flex items-center justify-between gap-2 transition-colors ${
          isFever
            ? 'bg-gradient-to-r from-amber-400 via-orange-500 to-rose-500 text-white border-orange-500 shadow-md'
            : 'bg-white text-slate-800 border-slate-200 shadow-xs'
        }`}
      >
        <div className="flex items-center gap-2">
          <div
            className={`px-2.5 py-0.5 sm:px-3 sm:py-1 rounded-xl font-display font-bold text-xs sm:text-base flex items-center gap-1 ${
              isFever
                ? 'bg-white/25 text-white'
                : 'bg-amber-100 text-amber-800'
            }`}
          >
            {isFever ? <Flame className="w-3.5 h-3.5 sm:w-4 sm:h-4 fill-yellow-200" /> : <Zap className="w-3.5 h-3.5 sm:w-4 sm:h-4" />}
            ×{multiplier} {multiplier === 5 ? 'FEVER!' : multiplier >= 2 ? 'MULTI' : 'NORMAL'}
          </div>
          <span className={`text-[11px] sm:text-xs font-bold ${isFever ? 'text-white/90' : 'text-slate-500'}`}>
            {matchedPairIds.length}/{currentWavePairs.length}
          </span>
        </div>

        <div className="flex items-center gap-1 font-display text-base sm:text-xl font-bold">
          <Sparkles className="w-4 h-4 sm:w-5 sm:h-5" />
          <span>{score.toLocaleString('de-DE')}</span>
        </div>
      </div>

      {/* Tile Grid — 3 cols on mobile (4 compact rows) so all 12 tiles fit with zero scroll */}
      <div className="grid grid-cols-3 md:grid-cols-4 gap-2 sm:gap-3">
        {tiles.map((tile) => {
          const isMatched = matchedPairIds.includes(tile.pairId);
          const isSelected = selectedTileId === tile.tileId;
          const isWrong = wrongTileIds.includes(tile.tileId);
          const artTheme = tile.article ? getArticleTheme(tile.article) : null;

          if (isMatched) {
            return (
              <div
                key={tile.tileId}
                className="h-[4.75rem] sm:h-28 rounded-2xl border-2 border-dashed border-emerald-200 bg-emerald-50/40 flex items-center justify-center text-emerald-500 font-bold text-xs"
              >
                ✓
              </div>
            );
          }

          let cardClass =
            tile.side === 'de'
              ? artTheme
                ? `bg-white hover:${artTheme.bgSoft} text-slate-900 ${artTheme.border} border-b-slate-300`
                : 'bg-white hover:bg-sky-50 text-slate-900 border-sky-200 border-b-sky-300'
              : 'bg-amber-50/60 hover:bg-amber-50 text-slate-800 border-amber-200 border-b-amber-300';

          if (isSelected) {
            cardClass =
              'bg-sky-500 text-white border-sky-600 border-b-sky-700 ring-4 ring-sky-200 scale-[1.02]';
          } else if (isWrong) {
            cardClass =
              'bg-rose-500 text-white border-rose-600 border-b-rose-700 animate-wiggle';
          }

          return (
            <button
              key={tile.tileId}
              type="button"
              onClick={() => handleTileClick(tile)}
              className={`arcade-btn relative h-[4.75rem] sm:h-28 px-1.5 py-2 sm:p-3 rounded-2xl border-2 border-b-4 flex flex-col items-center justify-center text-center cursor-pointer transition-all ${cardClass}`}
            >
              <span
                className={`absolute top-1.5 left-1.5 sm:top-2 sm:left-2.5 text-[9px] sm:text-[10px] font-extrabold uppercase tracking-wider px-1 sm:px-1.5 py-0.5 rounded-md ${
                  isSelected || isWrong
                    ? 'bg-white/25 text-white'
                    : tile.side === 'de'
                      ? artTheme
                        ? artTheme.badge
                        : 'bg-sky-100 text-sky-700'
                      : 'bg-amber-100 text-amber-800'
                }`}
              >
                {tile.side === 'de' ? 'DE' : 'ES'}
              </span>
              <span className={`font-display font-bold mt-2.5 sm:mt-2 ${fitWordClass(tile.label, 'sm')}`}>
                {tile.label}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
