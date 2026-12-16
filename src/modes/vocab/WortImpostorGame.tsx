import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  Grid2X2,
  Heart,
  Shuffle,
  Sparkles,
  UserX,
  XCircle,
} from 'lucide-react';
import { useI18n } from '../../i18n';
import type { MinigameProps } from '../../types/minigame';
import { flattenQuestions } from '../../utils/packLoader';
import { normalizeText, rememberRound, shuffleArray } from '../../utils/grading';
import { playCorrect, playFanfare, playTap, playWrong } from '../../utils/sfx';
import { speakGerman } from '../../utils/tts';
import {
  EmptyDataFallback,
  fitWordClass,
  GameHeader,
  GameSummaryCard,
  SpeakButton,
} from './vocabShared';

interface ImpostorRound {
  id: string;
  options: string[];
  intruder: string;
  mainCategory: string;
  intruderCategory: string;
  questionId?: string;
  vocabIds: string[];
}

interface ConnectionsGroup {
  categoryId: string;
  labelDe: string;
  labelEs: string;
  words: { id: string; label: string; vocabId: string }[];
  tierIndex: number; // 0..3 color tier
}

const TIER_STYLES = [
  'bg-sky-100 border-sky-300 text-sky-900',
  'bg-emerald-100 border-emerald-300 text-emerald-900',
  'bg-amber-100 border-amber-300 text-amber-900',
  'bg-rose-100 border-rose-300 text-rose-900',
];

const SUSPECT_ACCENTS = [
  'border-sky-300 hover:bg-sky-50',
  'border-rose-300 hover:bg-rose-50',
  'border-emerald-300 hover:bg-emerald-50',
  'border-amber-300 hover:bg-amber-50',
];

function freshFirst<T extends { id: string }>(items: T[], recentIds: ReadonlySet<string>): T[] {
  const fresh = shuffleArray(items.filter((item) => !recentIds.has(item.id)));
  const recycled = shuffleArray(items.filter((item) => recentIds.has(item.id)));
  return [...fresh, ...recycled];
}

function buildImpostorRounds(
  pack: MinigameProps['pack'],
  recentIds: ReadonlySet<string>
): ImpostorRound[] {
  const rounds: ImpostorRound[] = [];

  for (const { question } of flattenQuestions(pack)) {
    if (question.interactive.type === 'odd_one_out') {
      const p = question.interactive;
      rounds.push({
        id: `q_${question.id}`,
        options: shuffleArray(p.options),
        intruder: p.intruder,
        mainCategory: p.mainCategory,
        intruderCategory: p.intruderCategory,
        questionId: question.id,
        vocabIds: question.tags.vocabIds,
      });
    }
  }

  // Synthesize extra rounds from vocabulary categories if fewer than 6 rounds
  const byCat = new Map<string, typeof pack.vocabulary>();
  for (const v of pack.vocabulary) {
    const arr = byCat.get(v.category) ?? [];
    arr.push(v);
    byCat.set(v.category, arr);
  }
  const eligibleCats = Array.from(byCat.entries()).filter(([, list]) => list.length >= 3);

  if (rounds.length < 6 && eligibleCats.length >= 2) {
    const needed = 6 - rounds.length;
    const shuffledCats = shuffleArray(eligibleCats);
    for (let i = 0; i < Math.min(needed, shuffledCats.length); i += 1) {
      const [mainCatId, mainWords] = shuffledCats[i];
      const otherCats = shuffledCats.filter(([cid]) => cid !== mainCatId);
      const [, intruderWords] = otherCats[i % otherCats.length];
      const trio = freshFirst(mainWords, recentIds).slice(0, 3);
      const intruder = shuffleArray(intruderWords)[0];
      if (trio.length === 3 && intruder) {
        rounds.push({
          id: `syn_${mainCatId}_${i}`,
          options: shuffleArray([...trio.map((w) => w.deFull), intruder.deFull]),
          intruder: intruder.deFull,
          mainCategory: trio[0].categoryLabelDe,
          intruderCategory: intruder.categoryLabelDe,
          vocabIds: [...trio.map((w) => w.id), intruder.id],
        });
      }
    }
  }

  return shuffleArray(rounds);
}

function buildConnectionsGroups(
  pack: MinigameProps['pack'],
  recentIds: ReadonlySet<string>
): ConnectionsGroup[] {
  const byCat = new Map<string, typeof pack.vocabulary>();
  for (const v of pack.vocabulary) {
    const list = byCat.get(v.category) ?? [];
    // Deduplicate display labels
    if (!list.some((x) => x.deFull.toLowerCase() === v.deFull.toLowerCase())) {
      list.push(v);
    }
    byCat.set(v.category, list);
  }

  const eligible = Array.from(byCat.entries()).filter(([, list]) => list.length >= 4);
  if (eligible.length < 4) return [];

  const chosen = shuffleArray(eligible).slice(0, 4);
  return chosen.map(([catId, list], idx) => {
    const picked = freshFirst(list, recentIds).slice(0, 4);
    return {
      categoryId: catId,
      labelDe: picked[0].categoryLabelDe,
      labelEs: picked[0].categoryLabelEs,
      words: picked.map((v) => ({
        id: `${catId}_${v.id}`,
        label: v.deFull,
        vocabId: v.id,
      })),
      tierIndex: idx,
    };
  });
}

export function WortImpostorGame({
  pack,
  activeBuddy,
  onRecordAttempt,
  onCompleteSession,
  onBack,
}: MinigameProps) {
  const { t } = useI18n();
  const [seed, setSeed] = useState(0);
  const recentIdsRef = useRef(new Set<string>());
  const impostorRounds = useMemo(
    () => buildImpostorRounds(pack, recentIdsRef.current),
    [pack, seed]
  );
  const connectionGroups = useMemo(
    () => buildConnectionsGroups(pack, recentIdsRef.current),
    [pack, seed]
  );
  useEffect(() => {
    const ids = [
      ...impostorRounds.flatMap((round) => round.vocabIds),
      ...connectionGroups.flatMap((group) => group.words.map((word) => word.vocabId)),
    ];
    rememberRound(recentIdsRef.current, ids, pack.vocabulary.length);
  }, [connectionGroups, impostorRounds, pack.vocabulary.length]);
  const hasConnections = connectionGroups.length === 4;

  const [subMode, setSubMode] = useState<'impostor' | 'connections'>(() =>
    impostorRounds.length > 0 ? 'impostor' : 'connections'
  );

  // Shared stats
  const [combo, setCombo] = useState(0);
  const [bestCombo, setBestCombo] = useState(0);
  const [correctCount, setCorrectCount] = useState(0);
  const [totalCount, setTotalCount] = useState(0);
  const [xpEarned, setXpEarned] = useState(0);
  const [finished, setFinished] = useState(false);

  // Impostor mode state
  const [impIdx, setImpIdx] = useState(0);
  const [impPicked, setImpPicked] = useState<string | null>(null);

  // Connections mode state
  const [connTiles, setConnTiles] = useState<
    { id: string; label: string; categoryId: string; vocabId: string }[]
  >(() =>
    shuffleArray(
      connectionGroups.flatMap((g) =>
        g.words.map((w) => ({
          id: w.id,
          label: w.label,
          categoryId: g.categoryId,
          vocabId: w.vocabId,
        }))
      )
    )
  );
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [solvedCategories, setSolvedCategories] = useState<string[]>([]);
  const [mistakesLeft, setMistakesLeft] = useState(4);
  const [connToast, setConnToast] = useState<string | null>(null);
  const [connShake, setConnShake] = useState(false);

  const startTimeRef = useRef(Date.now());
  const roundStartRef = useRef(Date.now());
  const sessionCompletedRef = useRef(false);

  useEffect(() => {
    setConnTiles(
      shuffleArray(
        connectionGroups.flatMap((g) =>
          g.words.map((w) => ({
            id: w.id,
            label: w.label,
            categoryId: g.categoryId,
            vocabId: w.vocabId,
          }))
        )
      )
    );
    setSelectedIds([]);
    setSolvedCategories([]);
    setMistakesLeft(4);
    setConnToast(null);
  }, [connectionGroups]);

  const finishSession = useCallback(
    (finalCorrect: number, finalTotal: number) => {
      if (sessionCompletedRef.current) return;
      sessionCompletedRef.current = true;
      setFinished(true);
      const total = Math.max(1, finalTotal);
      const scorePct = Math.round((finalCorrect / total) * 100);
      if (scorePct >= 80) playFanfare();
      onCompleteSession({
        mode: 'odd-one-out',
        durationSec: Math.max(1, Math.round((Date.now() - startTimeRef.current) / 1000)),
        scorePct,
        earnedPoints: finalCorrect,
        totalPoints: total,
      });
    },
    [onCompleteSession]
  );

  // Impostor choice handler
  const currentImpostor = impostorRounds[impIdx];

  const handlePickImpostor = useCallback(
    (option: string) => {
      if (impPicked || !currentImpostor || finished) return;
      const isCorrect =
        normalizeText(option) === normalizeText(currentImpostor.intruder);
      const nextCorrect = correctCount + (isCorrect ? 1 : 0);
      const nextTotal = totalCount + 1;
      const nextCombo = isCorrect ? combo + 1 : 0;

      setImpPicked(option);
      setCorrectCount(nextCorrect);
      setTotalCount(nextTotal);
      setCombo(nextCombo);
      setBestCombo((b) => Math.max(b, nextCombo));

      if (isCorrect) {
        playCorrect(nextCombo);
        setXpEarned((x) => x + 15 + Math.min(nextCombo, 10) * 2);
      } else {
        playWrong();
        setXpEarned((x) => x + 3);
      }
      speakGerman(currentImpostor.intruder);

      onRecordAttempt({
        questionId: currentImpostor.questionId,
        vocabIds: currentImpostor.vocabIds,
        skillIds: ['vocab:categorization'],
        correct: isCorrect,
        pointsEarned: isCorrect ? 1 : 0,
        pointsPossible: 1,
        timeMs: Date.now() - roundStartRef.current,
        element: 'das',
      });

      window.setTimeout(() => {
        setImpPicked(null);
        if (impIdx + 1 >= impostorRounds.length) {
          finishSession(nextCorrect, nextTotal);
        } else {
          setImpIdx((i) => i + 1);
          roundStartRef.current = Date.now();
        }
      }, isCorrect ? 1150 : 1750);
    },
    [
      combo,
      correctCount,
      currentImpostor,
      finishSession,
      finished,
      impIdx,
      impPicked,
      impostorRounds.length,
      onRecordAttempt,
      totalCount,
    ]
  );

  // Keyboard 1-4 for Impostor mode
  useEffect(() => {
    if (finished || subMode !== 'impostor' || !currentImpostor || impPicked) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const num = Number(e.key);
      if (num >= 1 && num <= currentImpostor.options.length) {
        e.preventDefault();
        playTap();
        handlePickImpostor(currentImpostor.options[num - 1]);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [currentImpostor, finished, handlePickImpostor, impPicked, subMode]);

  // Connections handlers
  const toggleConnTile = (id: string) => {
    if (finished) return;
    playTap();
    setConnToast(null);
    setSelectedIds((prev) => {
      if (prev.includes(id)) return prev.filter((x) => x !== id);
      if (prev.length >= 4) return prev;
      return [...prev, id];
    });
  };

  const handleCheckConnection = () => {
    if (selectedIds.length !== 4 || finished) return;
    const pickedTiles = connTiles.filter((t) => selectedIds.includes(t.id));
    const counts = new Map<string, number>();
    for (const t of pickedTiles) {
      counts.set(t.categoryId, (counts.get(t.categoryId) ?? 0) + 1);
    }

    const entries = Array.from(counts.entries()).sort((a, b) => b[1] - a[1]);
    const [topCat, topCount] = entries[0];

    if (topCount === 4) {
      const nextSolved = [...solvedCategories, topCat];
      const nextCombo = combo + 1;
      const nextCorrect = correctCount + 1;
      const nextTotal = totalCount + 1;

      setSolvedCategories(nextSolved);
      setConnTiles((prev) => prev.filter((t) => t.categoryId !== topCat));
      setSelectedIds([]);
      setCombo(nextCombo);
      setBestCombo((b) => Math.max(b, nextCombo));
      setCorrectCount(nextCorrect);
      setTotalCount(nextTotal);
      setXpEarned((x) => x + 25 + nextCombo * 3);
      playCorrect(nextCombo);

      const grp = connectionGroups.find((g) => g.categoryId === topCat);
      if (grp) {
        speakGerman(grp.labelDe);
        onRecordAttempt({
          vocabIds: grp.words.map((w) => w.vocabId),
          skillIds: ['vocab:categorization'],
          correct: true,
          pointsEarned: 1,
          pointsPossible: 1,
          element: 'das',
          xpBonus: 10,
        });
      }

      if (nextSolved.length === 4) {
        window.setTimeout(() => {
          finishSession(nextCorrect, nextTotal);
        }, 900);
      }
    } else {
      playWrong();
      const nextMistakes = mistakesLeft - 1;
      const nextTotal = totalCount + 1;
      setMistakesLeft(nextMistakes);
      setTotalCount(nextTotal);
      setCombo(0);
      setConnShake(true);
      window.setTimeout(() => setConnShake(false), 380);

      onRecordAttempt({
        vocabIds: pickedTiles.map((t) => t.vocabId),
        skillIds: ['vocab:categorization'],
        correct: false,
        pointsEarned: 0,
        pointsPossible: 1,
        element: 'das',
      });

      if (topCount === 3) {
        setConnToast('Fast! 3 Wörter gehören zusammen — nur 1 Wort passt nicht.');
      } else {
        setConnToast('Das passt noch nicht zusammen. Probiere eine andere Gruppe!');
      }

      if (nextMistakes <= 0) {
        // Reveal remaining groups briefly then finish
        setSolvedCategories(connectionGroups.map((g) => g.categoryId));
        setConnTiles([]);
        setSelectedIds([]);
        window.setTimeout(() => {
          finishSession(correctCount, nextTotal);
        }, 1600);
      }
    }
  };

  const handleRestart = (nextSubMode?: 'impostor' | 'connections') => {
    if (nextSubMode) setSubMode(nextSubMode);
    sessionCompletedRef.current = false;
    startTimeRef.current = Date.now();
    roundStartRef.current = Date.now();
    setSeed((s) => s + 1);
    setImpIdx(0);
    setImpPicked(null);
    setCombo(0);
    setBestCombo(0);
    setCorrectCount(0);
    setTotalCount(0);
    setXpEarned(0);
    setFinished(false);
  };

  if (impostorRounds.length === 0 && !hasConnections) {
    return (
      <EmptyDataFallback
        title="Wort-Impostor"
        message="In diesem Paket wurden keine Kuckucksei-Aufgaben oder genügend Wortkategorien gefunden."
        onBack={onBack}
      />
    );
  }

  if (finished) {
    return (
      <GameSummaryCard
        title={subMode === 'connections' ? '4×4 Connections' : 'Wort-Impostor'}
        scorePct={totalCount > 0 ? (correctCount / totalCount) * 100 : 0}
        correctCount={correctCount}
        totalCount={totalCount}
        bestCombo={bestCombo}
        xpEarned={xpEarned}
        activeBuddy={activeBuddy}
        onRestart={() => handleRestart()}
        onBack={onBack}
      />
    );
  }

  return (
    <div className="max-w-2xl mx-auto">
      <GameHeader
        title={subMode === 'connections' ? '4×4 Connections' : 'Wort-Impostor'}
        subtitle={
          subMode === 'connections'
            ? t('game.wort-impostor.howGroups')
            : t('game.wort-impostor.how')
        }
        combo={combo}
        onBack={onBack}
        currentStep={subMode === 'impostor' ? impIdx : undefined}
        totalSteps={subMode === 'impostor' ? impostorRounds.length : undefined}
        progressGradient="from-rose-400 to-pink-500"
        rightSlot={
          subMode === 'impostor' ? (
            <span className="px-2.5 py-1 rounded-xl bg-rose-50 text-rose-800 font-bold text-xs border border-rose-200">
              {impIdx + 1} / {impostorRounds.length}
            </span>
          ) : (
            <div className="inline-flex items-center gap-0.5 px-2.5 py-1 rounded-xl bg-rose-50 border border-rose-200">
              {Array.from({ length: 4 }).map((_, i) => (
                <Heart
                  key={i}
                  className={`w-4 h-4 ${
                    i < mistakesLeft ? 'fill-rose-500 text-rose-500' : 'text-rose-200'
                  }`}
                />
              ))}
            </div>
          )
        }
      />

      {/* Mode Switcher when 4x4 Connections is unlocked */}
      {hasConnections && impostorRounds.length > 0 && (
        <div className="grid grid-cols-2 gap-2 mb-4 bg-white p-1.5 rounded-2xl border-2 border-slate-200 shadow-xs">
          <button
            type="button"
            onClick={() => {
              playTap();
              handleRestart('impostor');
            }}
            className={`arcade-btn flex items-center justify-center gap-2 py-2.5 rounded-xl font-extrabold text-sm cursor-pointer ${
              subMode === 'impostor'
                ? 'bg-rose-500 text-white border-b-4 border-rose-700'
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            <UserX className="w-4 h-4" />
            Impostor-Lineup
          </button>
          <button
            type="button"
            onClick={() => {
              playTap();
              handleRestart('connections');
            }}
            className={`arcade-btn flex items-center justify-center gap-2 py-2.5 rounded-xl font-extrabold text-sm cursor-pointer ${
              subMode === 'connections'
                ? 'bg-sky-500 text-white border-b-4 border-sky-700'
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            <Grid2X2 className="w-4 h-4" />
            4×4 Connections (Bonus)
          </button>
        </div>
      )}

      {/* MODE A: IMPOSTOR LINEUP */}
      {subMode === 'impostor' && currentImpostor && (
        <div className="bg-white rounded-3xl border-2 border-slate-200 shadow-md p-5 sm:p-6">
          <div className="text-center mb-5">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-rose-50 border border-rose-200 text-rose-700 text-xs font-extrabold uppercase tracking-wide">
              <UserX className="w-3.5 h-3.5" />
              Verdächtige im Lineup · 3 passen zusammen, 1 ist der Impostor
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            {currentImpostor.options.map((opt, idx) => {
              const isIntruder =
                normalizeText(opt) === normalizeText(currentImpostor.intruder);
              const isPicked = impPicked === opt;

              let cardClass = `bg-white text-slate-900 border-b-slate-300 ${SUSPECT_ACCENTS[idx % SUSPECT_ACCENTS.length]}`;
              if (impPicked) {
                if (isIntruder) {
                  cardClass =
                    'bg-emerald-500 text-white border-emerald-600 border-b-emerald-700 scale-[1.02]';
                } else if (isPicked) {
                  cardClass =
                    'bg-rose-500 text-white border-rose-600 border-b-rose-700 animate-wiggle';
                } else {
                  cardClass =
                    'bg-slate-50 text-slate-400 border-slate-200 border-b-slate-200 opacity-65';
                }
              }

              return (
                <div
                  key={opt}
                  className={`arcade-btn relative rounded-2xl border-2 border-b-4 p-4 transition-all ${cardClass}`}
                >
                  <button
                    type="button"
                    disabled={!!impPicked}
                    onClick={() => handlePickImpostor(opt)}
                    className="w-full text-left flex items-center justify-between gap-3 cursor-pointer disabled:cursor-default"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span
                        className={`w-9 h-9 rounded-xl font-display font-bold text-base flex items-center justify-center shrink-0 ${
                          impPicked && (isIntruder || isPicked)
                            ? 'bg-white/25 text-white'
                            : 'bg-slate-100 text-slate-700'
                        }`}
                      >
                        {idx + 1}
                      </span>
                      <span className="font-display text-lg sm:text-xl font-bold break-words">
                        {opt}
                      </span>
                    </div>
                    {impPicked && isIntruder && <CheckCircle2 className="w-6 h-6 shrink-0" />}
                    {impPicked && isPicked && !isIntruder && (
                      <XCircle className="w-6 h-6 shrink-0" />
                    )}
                  </button>

                  {!impPicked && (
                    <div className="absolute top-2.5 right-2.5">
                      <SpeakButton text={opt} size="sm" />
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {impPicked && (
            <div className="animate-pop-in mt-5 rounded-2xl bg-slate-50 border-2 border-slate-200 p-4 text-center">
              <div className="inline-flex items-center gap-1.5 font-extrabold text-sm text-slate-800 mb-1">
                <Sparkles className="w-4 h-4 text-amber-500" />
                {normalizeText(impPicked) === normalizeText(currentImpostor.intruder)
                  ? 'Impostor enttarnt!'
                  : `Das war ein Unschuldiger! Impostor: ${currentImpostor.intruder}`}
              </div>
              <p className="text-xs sm:text-sm font-semibold text-slate-600">
                Die anderen 3 gehören zu{' '}
                <span className="font-extrabold text-sky-700">
                  {currentImpostor.mainCategory}
                </span>
                , aber <span className="font-extrabold text-rose-700">{currentImpostor.intruder}</span>{' '}
                gehört zu{' '}
                <span className="font-extrabold text-rose-700">
                  {currentImpostor.intruderCategory}
                </span>
                .
              </p>
            </div>
          )}
        </div>
      )}

      {/* MODE B: 4×4 CONNECTIONS */}
      {subMode === 'connections' && hasConnections && (
        <div className="bg-white rounded-3xl border-2 border-slate-200 shadow-md p-3 sm:p-6">
          {/* Solved Group Banners */}
          {solvedCategories.length > 0 && (
            <div className="space-y-2 mb-3">
              {solvedCategories.map((catId) => {
                const grp = connectionGroups.find((g) => g.categoryId === catId);
                if (!grp) return null;
                return (
                  <div
                    key={catId}
                    className={`animate-pop-in rounded-2xl border-2 p-3 text-center ${
                      TIER_STYLES[grp.tierIndex % TIER_STYLES.length]
                    }`}
                  >
                    <div className="font-display font-bold text-base">
                      {grp.labelDe}{' '}
                      <span className="font-sans text-xs font-bold opacity-75">
                        ({grp.labelEs})
                      </span>
                    </div>
                    <div className="text-xs sm:text-sm font-semibold mt-0.5">
                      {grp.words.map((w) => w.label).join(' · ')}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {connToast && (
            <div className="animate-pop-in mb-3 px-4 py-2 rounded-xl bg-amber-50 border border-amber-300 text-amber-900 font-bold text-xs sm:text-sm text-center">
              {connToast}
            </div>
          )}

          {/* Remaining 4x4 Grid */}
          {connTiles.length > 0 && (
            <div
              className={`grid grid-cols-2 sm:grid-cols-4 gap-2 sm:gap-2.5 mb-3 sm:mb-4 ${
                connShake ? 'animate-wiggle' : ''
              }`}
            >
              {connTiles.map((tile) => {
                const isSel = selectedIds.includes(tile.id);
                return (
                  <button
                    key={tile.id}
                    type="button"
                    onClick={() => toggleConnTile(tile.id)}
                    className={`arcade-btn min-h-[3.1rem] sm:min-h-[4.5rem] px-1.5 sm:px-2.5 py-2 sm:py-3 rounded-2xl border-2 border-b-4 font-display font-bold cursor-pointer transition-all ${fitWordClass(tile.label, 'sm')} ${
                      isSel
                        ? 'bg-slate-800 text-white border-slate-900 border-b-black scale-[1.02]'
                        : 'bg-slate-50 hover:bg-sky-50 text-slate-800 border-slate-200 border-b-slate-300'
                    }`}
                  >
                    {tile.label}
                  </button>
                );
              })}
            </div>
          )}

          {/* Controls */}
          {connTiles.length > 0 && (
            <div className="flex flex-wrap items-center justify-center gap-2.5">
              <button
                type="button"
                onClick={() => {
                  playTap();
                  setConnTiles((prev) => shuffleArray(prev));
                }}
                className="arcade-btn inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-sm border-2 border-slate-200 border-b-4 border-b-slate-300 cursor-pointer"
              >
                <Shuffle className="w-4 h-4" />
                Mischen
              </button>
              <button
                type="button"
                disabled={selectedIds.length === 0}
                onClick={() => {
                  playTap();
                  setSelectedIds([]);
                }}
                className="arcade-btn px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-sm border-2 border-slate-200 border-b-4 border-b-slate-300 cursor-pointer disabled:opacity-45"
              >
                Abwählen
              </button>
              <button
                type="button"
                disabled={selectedIds.length !== 4}
                onClick={handleCheckConnection}
                className="arcade-btn px-6 py-2.5 rounded-xl bg-sky-500 hover:bg-sky-600 text-white font-extrabold text-sm border-2 border-sky-600 border-b-4 border-b-sky-700 cursor-pointer disabled:opacity-45"
              >
                Prüfen ({selectedIds.length}/4)
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
