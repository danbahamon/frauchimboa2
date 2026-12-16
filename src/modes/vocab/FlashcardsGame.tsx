import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  Layers,
  RotateCcw,
  RotateCw,
  Volume2,
  VolumeX,
  XCircle,
} from 'lucide-react';
import { useI18n } from '../../i18n';
import type { MinigameProps } from '../../types/minigame';
import type { PracticeVocabItem } from '../../types/practicePack';
import { shuffleArray } from '../../utils/grading';
import { playCorrect, playFanfare, playTap, playWrong } from '../../utils/sfx';
import { loadPackProgress } from '../../utils/storage';
import { speakGerman } from '../../utils/tts';
import {
  EmptyDataFallback,
  GameHeader,
  GameSummaryCard,
  getArticleTheme,
  SpeakButton,
  vocabToElement,
} from './vocabShared';

type ScopeFilter = 'all' | 'inTest' | 'bonus';

const BOX_COLORS: Record<number, string> = {
  1: 'bg-rose-100 text-rose-800 border-rose-200',
  2: 'bg-amber-100 text-amber-800 border-amber-200',
  3: 'bg-sky-100 text-sky-800 border-sky-200',
  4: 'bg-emerald-100 text-emerald-800 border-emerald-200',
};

export function FlashcardsGame({
  pack,
  activeBuddy,
  onRecordAttempt,
  onCompleteSession,
  onBack,
}: MinigameProps) {
  const { t } = useI18n();
  const [scope, setScope] = useState<ScopeFilter>(() =>
    pack.vocabulary.some((v) => v.inTest) ? 'inTest' : 'all'
  );
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [autoSpeak, setAutoSpeak] = useState(true);
  const [boxes, setBoxes] = useState<Record<string, 1 | 2 | 3 | 4>>(() => {
    const progress = loadPackProgress(pack.id);
    const map: Record<string, 1 | 2 | 3 | 4> = {};
    for (const [id, rec] of Object.entries(progress.vocab)) {
      map[id] = rec.box;
    }
    return map;
  });

  const categories = useMemo(() => {
    const map = new Map<string, string>();
    for (const v of pack.vocabulary) {
      if (!map.has(v.category)) map.set(v.category, v.categoryLabelDe);
    }
    return Array.from(map.entries());
  }, [pack.vocabulary]);

  const filteredVocab = useMemo(() => {
    return pack.vocabulary.filter((v) => {
      if (scope === 'inTest' && !v.inTest) return false;
      if (scope === 'bonus' && v.inTest) return false;
      if (categoryFilter !== 'all' && v.category !== categoryFilter) return false;
      return true;
    });
  }, [categoryFilter, pack.vocabulary, scope]);

  const [queue, setQueue] = useState<PracticeVocabItem[]>(() =>
    shuffleArray(filteredVocab)
  );
  const [flipped, setFlipped] = useState(false);
  const [combo, setCombo] = useState(0);
  const [bestCombo, setBestCombo] = useState(0);
  const [knewCount, setKnewCount] = useState(0);
  const [reviewedCount, setReviewedCount] = useState(0);
  const [xpEarned, setXpEarned] = useState(0);
  const [finished, setFinished] = useState(false);

  const startTimeRef = useRef(Date.now());
  const cardStartRef = useRef(Date.now());
  const sessionCompletedRef = useRef(false);

  // Rebuild deck when filters change
  useEffect(() => {
    // Prioritize lower Leitner boxes first (Box 1 before Box 4)
    const sorted = shuffleArray(filteredVocab).sort(
      (a, b) => (boxes[a.id] ?? 1) - (boxes[b.id] ?? 1)
    );
    setQueue(sorted);
    setFlipped(false);
    cardStartRef.current = Date.now();
  }, [filteredVocab]);

  const currentCard = queue[0];

  // Auto-speak German word when a new card appears
  useEffect(() => {
    if (!finished && autoSpeak && currentCard) {
      speakGerman(currentCard.deFull);
    }
  }, [autoSpeak, currentCard, finished]);

  const finishSession = useCallback(
    (finalKnew: number, finalReviewed: number) => {
      if (sessionCompletedRef.current) return;
      sessionCompletedRef.current = true;
      setFinished(true);
      const total = Math.max(1, finalReviewed);
      const scorePct = Math.round((finalKnew / total) * 100);
      if (scorePct >= 80) playFanfare();
      onCompleteSession({
        mode: 'flashcards',
        durationSec: Math.max(1, Math.round((Date.now() - startTimeRef.current) / 1000)),
        scorePct,
        earnedPoints: finalKnew,
        totalPoints: total,
      });
    },
    [onCompleteSession]
  );

  const handleRate = useCallback(
    (knewIt: boolean) => {
      if (!currentCard || finished) return;
      const nextReviewed = reviewedCount + 1;
      const nextKnew = knewCount + (knewIt ? 1 : 0);
      const nextCombo = knewIt ? combo + 1 : 0;

      const prevBox = boxes[currentCard.id] ?? 1;
      const nextBox = (knewIt ? Math.min(4, prevBox + 1) : 1) as 1 | 2 | 3 | 4;
      setBoxes((prev) => ({ ...prev, [currentCard.id]: nextBox }));

      setReviewedCount(nextReviewed);
      setKnewCount(nextKnew);
      setCombo(nextCombo);
      setBestCombo((b) => Math.max(b, nextCombo));

      if (knewIt) {
        playCorrect(nextCombo);
        setXpEarned((x) => x + 15 + Math.min(nextCombo, 10) * 2);
      } else {
        playWrong();
        setXpEarned((x) => x + 3);
      }

      onRecordAttempt({
        vocabIds: [currentCard.id],
        skillIds: ['vocab:translation'],
        correct: knewIt,
        pointsEarned: knewIt ? 1 : 0,
        pointsPossible: 1,
        timeMs: Date.now() - cardStartRef.current,
        element: vocabToElement(currentCard),
      });

      const rest = queue.slice(1);
      // If "Nochmal üben", re-insert card 3 slots later in the Leitner queue
      const nextQueue = knewIt
        ? rest
        : [
            ...rest.slice(0, Math.min(3, rest.length)),
            currentCard,
            ...rest.slice(Math.min(3, rest.length)),
          ];

      setFlipped(false);
      cardStartRef.current = Date.now();

      if (nextQueue.length === 0) {
        setQueue([]);
        finishSession(nextKnew, nextReviewed);
      } else {
        setQueue(nextQueue);
      }
    },
    [
      boxes,
      combo,
      currentCard,
      finishSession,
      finished,
      knewCount,
      onRecordAttempt,
      queue,
      reviewedCount,
    ]
  );

  // Keyboard shortcuts
  useEffect(() => {
    if (finished || !currentCard) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === ' ' || e.key === 'Enter') {
        e.preventDefault();
        playTap();
        setFlipped((f) => !f);
      } else if (e.key.toLowerCase() === 'a') {
        e.preventDefault();
        speakGerman(currentCard.deFull);
      } else if (flipped && (e.key === '1' || e.key === 'ArrowLeft')) {
        e.preventDefault();
        handleRate(false);
      } else if (flipped && (e.key === '2' || e.key === 'ArrowRight')) {
        e.preventDefault();
        handleRate(true);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [currentCard, finished, flipped, handleRate]);

  const handleRestart = () => {
    sessionCompletedRef.current = false;
    startTimeRef.current = Date.now();
    cardStartRef.current = Date.now();
    setQueue(shuffleArray(filteredVocab));
    setFlipped(false);
    setCombo(0);
    setBestCombo(0);
    setKnewCount(0);
    setReviewedCount(0);
    setXpEarned(0);
    setFinished(false);
  };

  if (pack.vocabulary.length === 0) {
    return (
      <EmptyDataFallback
        title="Karteikarten + Audio"
        message="Dieses Paket enthält keine Vokabeln."
        onBack={onBack}
      />
    );
  }

  if (finished) {
    return (
      <GameSummaryCard
        title="Karteikarten + Audio"
        scorePct={reviewedCount > 0 ? (knewCount / reviewedCount) * 100 : 0}
        correctCount={knewCount}
        totalCount={reviewedCount}
        bestCombo={bestCombo}
        xpEarned={xpEarned}
        activeBuddy={activeBuddy}
        onRestart={handleRestart}
        onBack={onBack}
      />
    );
  }

  const inTestCount = pack.vocabulary.filter((v) => v.inTest).length;
  const bonusCount = pack.vocabulary.length - inTestCount;
  const artTheme = currentCard ? getArticleTheme(currentCard.article) : getArticleTheme();
  const currentBox = currentCard ? (boxes[currentCard.id] ?? 1) : 1;

  return (
    <div className="max-w-2xl mx-auto">
      <GameHeader
        title="Karteikarten + Audio"
        subtitle={t('game.flashcards.how')}
        combo={combo}
        onBack={onBack}
        currentStep={reviewedCount}
        totalSteps={Math.max(filteredVocab.length, 1)}
        progressGradient="from-emerald-400 to-teal-500"
        rightSlot={
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                playTap();
                setAutoSpeak((s) => !s);
              }}
              className={`arcade-btn inline-flex items-center gap-1 px-2.5 py-1 rounded-xl font-bold text-xs border-2 border-b-4 cursor-pointer ${
                autoSpeak
                  ? 'bg-sky-50 text-sky-800 border-sky-200 border-b-sky-300'
                  : 'bg-slate-100 text-slate-500 border-slate-200 border-b-slate-300'
              }`}
              title="Automatisch vorlesen"
            >
              {autoSpeak ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
              Auto-Audio
            </button>
            {reviewedCount > 0 && (
              <button
                type="button"
                onClick={() => finishSession(knewCount, reviewedCount)}
                className="arcade-btn px-2.5 py-1 rounded-xl bg-emerald-50 text-emerald-800 font-bold text-xs border-2 border-emerald-200 border-b-4 border-b-emerald-300 cursor-pointer"
              >
                Abschließen
              </button>
            )}
          </div>
        }
      />

      {/* Filter Bar: In-Test / Bonus / All + Category */}
      <div className="bg-white rounded-2xl border-2 border-slate-200 p-3 mb-4 shadow-xs flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex items-center gap-1.5 flex-wrap">
          {(
            [
              { id: 'inTest', label: `Im Test (${inTestCount})` },
              { id: 'bonus', label: `Bonus (${bonusCount})` },
              { id: 'all', label: `Alle (${pack.vocabulary.length})` },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                playTap();
                setScope(tab.id);
              }}
              className={`arcade-btn px-3 py-1.5 rounded-xl font-extrabold text-xs border-2 border-b-4 cursor-pointer ${
                scope === tab.id
                  ? 'bg-sky-500 text-white border-sky-600 border-b-sky-700'
                  : 'bg-slate-50 text-slate-600 border-slate-200 border-b-slate-300 hover:bg-slate-100'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <select
            value={categoryFilter}
            onChange={(e) => {
              playTap();
              setCategoryFilter(e.target.value);
            }}
            aria-label="Kategorie filtern"
            className="rounded-xl border-2 border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-bold text-slate-700 focus:outline-none focus:border-sky-400"
          >
            <option value="all">Alle Kategorien</option>
            {categories.map(([id, label]) => (
              <option key={id} value={id}>
                {label}
              </option>
            ))}
          </select>
          <span className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-slate-100 text-slate-700 font-bold text-xs">
            <Layers className="w-3.5 h-3.5" />
            {queue.length} übrig
          </span>
        </div>
      </div>

      {!currentCard ? (
        <div className="bg-white rounded-3xl border-2 border-slate-200 p-8 text-center">
          <p className="font-bold text-slate-600 mb-4">
            Keine Karten für diesen Filter gefunden.
          </p>
          <button
            type="button"
            onClick={() => {
              playTap();
              setScope('all');
              setCategoryFilter('all');
            }}
            className="arcade-btn inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-sky-500 text-white font-bold text-sm border-2 border-sky-600 border-b-4 border-b-sky-700 cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" />
            Alle Karten anzeigen
          </button>
        </div>
      ) : (
        <>
          {/* 3D Flip Card */}
          <div
            className="mb-5 cursor-pointer select-none"
            style={{ perspective: '1000px' }}
            onClick={() => {
              playTap();
              setFlipped((f) => !f);
            }}
          >
            <div
              className="relative w-full min-h-[290px] sm:min-h-[320px] transition-transform duration-500"
              style={{
                transformStyle: 'preserve-3d',
                transform: flipped ? 'rotateY(180deg)' : 'rotateY(0deg)',
              }}
            >
              {/* FRONT FACE (German) */}
              <div
                className={`absolute inset-0 rounded-3xl border-2 border-b-4 bg-white shadow-md p-6 flex flex-col justify-between ${artTheme.border} ${artTheme.borderBottom}`}
                style={{ backfaceVisibility: 'hidden' }}
              >
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span
                      className={`px-2.5 py-0.5 rounded-lg text-xs font-extrabold border ${BOX_COLORS[currentBox]}`}
                    >
                      Leitner Box {currentBox}/4
                    </span>
                    <span className="px-2.5 py-0.5 rounded-lg bg-slate-100 text-slate-600 text-xs font-bold">
                      {currentCard.categoryLabelDe}
                    </span>
                    {currentCard.inTest && (
                      <span className="px-2 py-0.5 rounded-lg bg-amber-100 text-amber-800 text-xs font-extrabold">
                        {t('tip.inTest')}
                      </span>
                    )}
                  </div>
                  <SpeakButton text={currentCard.deFull} size="md" label={t('common.listenShort')} />
                </div>

                <div className="text-center my-auto py-6">
                  {currentCard.article && (
                    <span
                      className={`inline-block mb-2 px-3 py-0.5 rounded-full text-xs font-extrabold border ${artTheme.badge}`}
                    >
                      {currentCard.article}
                    </span>
                  )}
                  <div className="font-display text-3xl sm:text-4xl font-bold text-slate-900 break-words">
                    {currentCard.deFull}
                  </div>
                </div>

                <div className="text-center text-xs font-bold text-slate-400 flex items-center justify-center gap-1.5">
                  <RotateCw className="w-3.5 h-3.5" />
                  {t('tip.flashFlip')}
                </div>
              </div>

              {/* BACK FACE (Spanish + Plural) */}
              <div
                className="absolute inset-0 rounded-3xl border-2 border-b-4 border-amber-300 border-b-amber-500 bg-gradient-to-b from-amber-50 to-white shadow-md p-6 flex flex-col justify-between"
                style={{
                  backfaceVisibility: 'hidden',
                  transform: 'rotateY(180deg)',
                }}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="px-2.5 py-0.5 rounded-lg bg-amber-100 text-amber-800 text-xs font-extrabold border border-amber-200">
                    Spanisch · {currentCard.categoryLabelEs}
                  </span>
                  <SpeakButton text={currentCard.deFull} size="sm" label="DE" />
                </div>

                <div className="text-center my-auto py-4">
                  <div className="text-sm font-bold text-slate-400 mb-1">
                    {currentCard.deFull}
                  </div>
                  <div className="font-display text-3xl sm:text-4xl font-bold text-slate-900 break-words">
                    {currentCard.es}
                  </div>
                  {currentCard.plural && currentCard.plural !== '-' && (
                    <div className="mt-3 inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-sm font-bold">
                      <span>Plural:</span>
                      <span className="font-extrabold">
                        {currentCard.plural.startsWith('die ')
                          ? currentCard.plural
                          : `die ${currentCard.plural}`}
                      </span>
                    </div>
                  )}
                </div>

                <div className="text-center text-xs font-bold text-slate-400">
                  Wie gut wusstest du dieses Wort?
                </div>
              </div>
            </div>
          </div>

          {/* Leitner Rating Controls */}
          {flipped ? (
            <div className="grid grid-cols-2 gap-3 animate-pop-in">
              <button
                type="button"
                onClick={() => handleRate(false)}
                className="arcade-btn flex items-center justify-center gap-2 py-4 px-4 rounded-2xl bg-rose-500 hover:bg-rose-600 text-white font-extrabold text-base border-2 border-rose-600 border-b-4 border-b-rose-700 cursor-pointer"
              >
                <XCircle className="w-5 h-5" />
                Nochmal üben (1)
              </button>
              <button
                type="button"
                onClick={() => handleRate(true)}
                className="arcade-btn flex items-center justify-center gap-2 py-4 px-4 rounded-2xl bg-emerald-500 hover:bg-emerald-600 text-white font-extrabold text-base border-2 border-emerald-600 border-b-4 border-b-emerald-700 cursor-pointer"
              >
                <CheckCircle2 className="w-5 h-5" />
                Gewusst! (2)
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => {
                playTap();
                setFlipped(true);
              }}
              className="arcade-btn w-full py-4 rounded-2xl bg-sky-500 hover:bg-sky-600 text-white font-extrabold text-base border-2 border-sky-600 border-b-4 border-b-sky-700 cursor-pointer"
            >
              Antwort umdrehen (Leertaste)
            </button>
          )}
        </>
      )}
    </div>
  );
}
