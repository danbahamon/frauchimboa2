import { useCallback, useEffect, useRef, useState } from 'react';
import type { MinigameProps } from '../../types/minigame';
import type { PracticeVocabItem } from '../../types/practicePack';
import { UmlautBar } from '../../components/UmlautBar';
import { useI18n } from '../../i18n';
import { matchesAcceptedAnswer, normalizeText, takeRound } from '../../utils/grading';
import { playBoom, playCorrect, playFanfare, playTap, playWrong } from '../../utils/sfx';
import { speakGerman } from '../../utils/tts';
import {
  EmptyDataFallback,
  fitWordClass,
  GameHeader,
  GameSummaryCard,
  getArticleTheme,
  SpeakButton,
  useFreshDeck,
  vocabToElement,
} from './vocabShared';

const ROUND_SIZE = 8;
const PLAY_ALL_UP_TO = 20;
const MIN_FUSE_MS = 6500;
const FUSE_STEP_MS = 2500;
const MISS_BURN_MS = 1800;
const MAX_BLOWS = 2;
const SPEED_RATIO = 0.33;
const SPEED_BONUS_MS = 2000;

type Phase = 'burning' | 'snuff' | 'boom';

interface FuseCard {
  key: string;
  vocab: PracticeVocabItem;
  fuseMs: number;
  blows: number;
}

const BOMB_SRC = '/art/fuse/fuse-bomb.png';
const ROPE_SRC = '/art/fuse/fuse-rope.png';
const SPARK_SRC = '/art/fuse/fuse-spark.png';
const SMOKE_SRC = '/art/fuse/fuse-smoke.png';
const BOOM_SRC = '/art/fuse/fuse-boom.png';

function fuseFor(vocab: PracticeVocabItem): number {
  const len = vocab.de.trim().length;
  return Math.min(17000, 12000 + Math.max(0, len - 8) * 280);
}

function acceptedForms(vocab: PracticeVocabItem): string[] {
  const stripped = vocab.deFull
    .replace(/^(der|die|das)\s+/i, '')
    .replace(/\s*\(pl\.\)\s*/gi, ' ');
  const forms = [
    vocab.de,
    vocab.deFull,
    vocab.deFull.replace(/\s*\(pl\.\)\s*/gi, ' '),
    stripped,
  ];
  return forms.map((form) => normalizeText(form)).filter(Boolean);
}

function isCorrect(input: string, vocab: PracticeVocabItem): boolean {
  return matchesAcceptedAnswer(input, acceptedForms(vocab));
}

function buildQueue(
  pack: MinigameProps['pack'],
  recentIds: ReadonlySet<string>
): { items: FuseCard[]; bankSize: number } {
  const usable = pack.vocabulary.filter((v) => v.de.trim() && v.es.trim());
  const picked = takeRound(usable, recentIds, (vocab) => vocab.id, ROUND_SIZE, PLAY_ALL_UP_TO);
  return {
    bankSize: usable.length,
    items: picked.map((vocab, index) => ({
      key: `${vocab.id}-0-${index}`,
      vocab,
      fuseMs: fuseFor(vocab),
      blows: 0,
    })),
  };
}

export function ZuendschnurGame({
  pack,
  activeBuddy,
  onRecordAttempt,
  onCompleteSession,
  onBack,
}: MinigameProps) {
  const { t, lang } = useI18n();
  const [roundToken, setRoundToken] = useState(0);
  const wordKey = pack.vocabulary.map((word) => word.id).join('|');
  const dealt = useFreshDeck(
    wordKey,
    (recentIds) => buildQueue(pack, recentIds),
    [pack, roundToken, wordKey],
    (card) => card.vocab.id
  );
  const [queue, setQueue] = useState<FuseCard[]>(dealt);
  const [remainingMs, setRemainingMs] = useState(() => queue[0]?.fuseMs ?? 0);
  const [phase, setPhase] = useState<Phase>('burning');
  const [draft, setDraft] = useState('');
  const [shake, setShake] = useState(false);
  const [showBonus, setShowBonus] = useState(false);
  const [combo, setCombo] = useState(0);
  const [bestCombo, setBestCombo] = useState(0);
  const [defused, setDefused] = useState(0);
  const [retired, setRetired] = useState(0);
  const [xpEarned, setXpEarned] = useState(0);
  const [finished, setFinished] = useState(false);

  const roundSizeRef = useRef(queue.length);
  const queueRef = useRef(queue);
  const phaseRef = useRef<Phase>('burning');
  const remainingRef = useRef(queue[0]?.fuseMs ?? 0);
  const resolvingRef = useRef(false);
  const finishedRef = useRef(false);
  const comboRef = useRef(0);
  const bestRef = useRef(0);
  const defusedRef = useRef(0);
  const retiredRef = useRef(0);
  const xpRef = useRef(0);
  const waitRef = useRef<number | null>(null);
  const wordStartRef = useRef(Date.now());
  const sessionStartRef = useRef(Date.now());
  const sessionDoneRef = useRef(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const packRef = useRef(pack);
  packRef.current = pack;

  queueRef.current = queue;
  phaseRef.current = phase;

  const card = queue[0];
  const resolved = defused + retired;

  const clearWait = () => {
    if (waitRef.current != null) {
      window.clearTimeout(waitRef.current);
      waitRef.current = null;
    }
  };

  const finishSession = useCallback(() => {
    if (sessionDoneRef.current) return;
    sessionDoneRef.current = true;
    finishedRef.current = true;
    clearWait();
    setFinished(true);
    const total = Math.max(1, roundSizeRef.current);
    const scorePct = Math.round((defusedRef.current / total) * 100);
    if (scorePct >= 80) playFanfare();
    onCompleteSession({
      mode: 'zuendschnur',
      durationSec: Math.max(1, Math.round((Date.now() - sessionStartRef.current) / 1000)),
      scorePct,
      earnedPoints: defusedRef.current,
      totalPoints: roundSizeRef.current,
    });
  }, [onCompleteSession]);

  const beginCard = useCallback((next: FuseCard[]) => {
    if (finishedRef.current) return;
    if (next.length === 0) {
      finishSession();
      return;
    }
    queueRef.current = next;
    setQueue(next);
    const ms = next[0].fuseMs;
    remainingRef.current = ms;
    setRemainingMs(ms);
    setDraft('');
    setShake(false);
    phaseRef.current = 'burning';
    setPhase('burning');
    resolvingRef.current = false;
    wordStartRef.current = Date.now();
  }, [finishSession]);

  const scheduleAdvance = useCallback(
    (next: FuseCard[], delay: number) => {
      clearWait();
      waitRef.current = window.setTimeout(() => beginCard(next), delay);
    },
    [beginCard]
  );

  const boom = useCallback(() => {
    if (resolvingRef.current || phaseRef.current !== 'burning') return;
    const current = queueRef.current[0];
    if (!current) return;
    resolvingRef.current = true;
    comboRef.current = 0;
    setCombo(0);
    setShowBonus(false);
    playBoom();
    speakGerman(current.vocab.deFull);
    onRecordAttempt({
      vocabIds: [current.vocab.id],
      skillIds: ['vocab:translation'],
      correct: false,
      pointsEarned: 0,
      pointsPossible: 1,
      timeMs: Date.now() - wordStartRef.current,
      element: vocabToElement(current.vocab),
      xpBonus: 0,
    });

    const blows = current.blows + 1;
    let rest = queueRef.current.slice(1);
    if (blows >= MAX_BLOWS) {
      retiredRef.current += 1;
      setRetired(retiredRef.current);
    } else {
      rest = [
        ...rest,
        {
          ...current,
          key: `${current.vocab.id}-b${blows}`,
          fuseMs: Math.max(MIN_FUSE_MS, current.fuseMs - FUSE_STEP_MS),
          blows,
        },
      ];
    }
    phaseRef.current = 'boom';
    setPhase('boom');
    scheduleAdvance(rest, 1600);
  }, [onRecordAttempt, scheduleAdvance]);

  const snuff = useCallback(() => {
    if (resolvingRef.current || phaseRef.current !== 'burning') return;
    const current = queueRef.current[0];
    if (!current) return;
    resolvingRef.current = true;

    const ratio = current.fuseMs > 0 ? remainingRef.current / current.fuseMs : 0;
    const nextCombo = comboRef.current + 1;
    comboRef.current = nextCombo;
    setCombo(nextCombo);
    setBestCombo((prev) => {
      const next = Math.max(prev, nextCombo);
      bestRef.current = next;
      return next;
    });
    defusedRef.current += 1;
    setDefused(defusedRef.current);
    const gain = 12 + nextCombo * 3;
    xpRef.current += gain;
    setXpEarned(xpRef.current);
    playCorrect(nextCombo);
    speakGerman(current.vocab.deFull);
    onRecordAttempt({
      vocabIds: [current.vocab.id],
      skillIds: ['vocab:translation'],
      correct: true,
      pointsEarned: 1,
      pointsPossible: 1,
      timeMs: Date.now() - wordStartRef.current,
      element: vocabToElement(current.vocab),
      xpBonus: 8 + nextCombo,
    });

    let rest = queueRef.current.slice(1);
    if (ratio >= SPEED_RATIO && rest.length > 0) {
      setShowBonus(true);
      const cap = fuseFor(rest[0].vocab) + 4000;
      rest = [
        { ...rest[0], fuseMs: Math.min(cap, rest[0].fuseMs + SPEED_BONUS_MS) },
        ...rest.slice(1),
      ];
    } else {
      setShowBonus(false);
    }
    phaseRef.current = 'snuff';
    setPhase('snuff');
    scheduleAdvance(rest, 1100);
  }, [onRecordAttempt, scheduleAdvance]);

  const boomRef = useRef(boom);
  boomRef.current = boom;

  useEffect(() => {
    return () => clearWait();
  }, []);

  useEffect(() => {
    if (phase !== 'burning' || finished || !card) return;
    let frame = 0;
    let last = performance.now();
    const loop = (now: number) => {
      if (phaseRef.current !== 'burning' || resolvingRef.current) return;
      const dt = Math.min(120, now - last);
      last = now;
      const next = remainingRef.current - dt;
      if (next <= 0) {
        remainingRef.current = 0;
        setRemainingMs(0);
        boomRef.current();
        return;
      }
      remainingRef.current = next;
      setRemainingMs(next);
      frame = requestAnimationFrame(loop);
    };
    frame = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(frame);
  }, [phase, card?.key, finished]);

  useEffect(() => {
    if (phase === 'burning' && !finished) {
      inputRef.current?.focus();
    }
  }, [phase, card?.key, finished]);

  const handleSubmit = (event?: { preventDefault: () => void }) => {
    event?.preventDefault();
    if (phaseRef.current !== 'burning' || resolvingRef.current || !card) return;
    if (!draft.trim()) {
      playTap();
      setShake(true);
      window.setTimeout(() => setShake(false), 380);
      return;
    }
    if (isCorrect(draft, card.vocab)) {
      snuff();
      return;
    }
    playWrong();
    setShake(true);
    window.setTimeout(() => setShake(false), 380);
    const next = Math.max(0, remainingRef.current - MISS_BURN_MS);
    remainingRef.current = next;
    setRemainingMs(next);
    if (next <= 0) boom();
  };

  const insertChar = (char: string) => {
    const el = inputRef.current;
    const start = el?.selectionStart ?? draft.length;
    const end = el?.selectionEnd ?? draft.length;
    const next = draft.slice(0, start) + char + draft.slice(end);
    setDraft(next);
    window.requestAnimationFrame(() => {
      el?.focus();
      const pos = start + char.length;
      el?.setSelectionRange(pos, pos);
    });
  };

  const loadedStampRef = useRef<string | null>(null);
  useEffect(() => {
    const stamp = `${wordKey}:${roundToken}`;
    if (loadedStampRef.current === stamp) return;
    const isFirstLoad = loadedStampRef.current === null;
    loadedStampRef.current = stamp;
    roundSizeRef.current = dealt.length;
    if (isFirstLoad) return;
    beginCard(dealt);
  }, [beginCard, dealt, roundToken, wordKey]);

  const handleRestart = () => {
    clearWait();
    sessionDoneRef.current = false;
    finishedRef.current = false;
    resolvingRef.current = false;
    comboRef.current = 0;
    bestRef.current = 0;
    defusedRef.current = 0;
    retiredRef.current = 0;
    xpRef.current = 0;
    sessionStartRef.current = Date.now();
    setCombo(0);
    setBestCombo(0);
    setDefused(0);
    setRetired(0);
    setXpEarned(0);
    setShowBonus(false);
    setFinished(false);
    setRoundToken((token) => token + 1);
  };

  if (roundSizeRef.current === 0) {
    return (
      <EmptyDataFallback
        title={t('game.zuendschnur.title')}
        message={t('game.zuendschnur.noVocab')}
        onBack={onBack}
      />
    );
  }

  if (finished) {
    const total = Math.max(1, roundSizeRef.current);
    return (
      <GameSummaryCard
        title={t('game.zuendschnur.title')}
        scorePct={(defused / total) * 100}
        correctCount={defused}
        totalCount={total}
        bestCombo={bestCombo}
        xpEarned={xpEarned}
        activeBuddy={activeBuddy}
        onRestart={handleRestart}
        onBack={onBack}
      />
    );
  }

  if (!card) return null;

  const ratio = card.fuseMs > 0 ? Math.max(0, Math.min(1, remainingMs / card.fuseMs)) : 0;
  const litPct = ratio * 100;
  const panic = phase === 'burning' && ratio < 0.28;
  const seconds = Math.max(0, Math.ceil(remainingMs / 1000));
  const secondsClass = panic
    ? 'text-rose-600'
    : ratio < 0.5
      ? 'text-amber-600'
      : 'text-emerald-600';
  const artTheme = card.vocab.article ? getArticleTheme(card.vocab.article) : null;
  const category =
    lang === 'es' ? card.vocab.categoryLabelEs : card.vocab.categoryLabelDe;

  return (
    <div className="max-w-xl mx-auto">
      <GameHeader
        title={t('game.zuendschnur.title')}
        subtitle={t('game.zuendschnur.how')}
        combo={combo}
        onBack={onBack}
        currentStep={resolved}
        totalSteps={roundSizeRef.current}
        progressGradient="from-amber-400 via-orange-500 to-rose-500"
        rightSlot={
          resolved > 0 ? (
            <button
              type="button"
              onClick={() => {
                playTap();
                finishSession();
              }}
              className="arcade-btn px-2.5 py-1 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs border-2 border-slate-200 border-b-4 border-b-slate-300 cursor-pointer"
            >
              {t('game.zuendschnur.finish')}
            </button>
          ) : null
        }
      />

      <div className="bg-gradient-to-b from-amber-50 to-orange-100/80 rounded-3xl border-2 border-orange-200 p-3 sm:p-4 shadow-sm">
        <div className="relative flex items-center gap-1 min-h-[6.5rem] sm:min-h-[7.5rem]">
          {phase === 'boom' ? (
            <img
              src={BOOM_SRC}
              alt=""
              className="mx-auto h-28 w-28 sm:h-32 sm:w-32 object-contain animate-pop-in"
            />
          ) : (
            <>
              <div className={`relative shrink-0 ${panic ? 'animate-fuse-shake' : ''}`}>
                <img
                  src={BOMB_SRC}
                  alt=""
                  className="h-[5.5rem] w-[5.5rem] sm:h-28 sm:w-28 object-contain drop-shadow-sm"
                />
                {phase === 'snuff' && (
                  <img
                    src={SMOKE_SRC}
                    alt=""
                    className="absolute -inset-2 h-[calc(100%+1rem)] w-[calc(100%+1rem)] object-contain animate-pop-in pointer-events-none"
                  />
                )}
              </div>
              <div className="relative flex-1 h-7 sm:h-9 -ml-1">
                <div className="absolute inset-x-0 top-1/2 h-[3px] -translate-y-1/2 rounded-full bg-stone-400/80" />
                <img
                  src={ROPE_SRC}
                  alt=""
                  className="absolute inset-0 h-full w-full object-fill"
                  style={{ clipPath: `inset(0 ${100 - litPct}% 0 0)` }}
                />
                {phase === 'burning' && litPct > 1 && (
                  <img
                    src={SPARK_SRC}
                    alt=""
                    className="fuse-spark absolute w-9 h-12 sm:w-10 sm:h-14 object-contain pointer-events-none"
                    style={{ left: `${litPct}%`, top: '55%', marginLeft: '-1.1rem', marginTop: '-2.4rem' }}
                  />
                )}
              </div>
              <div
                className={`shrink-0 w-11 text-right font-display text-3xl font-bold tabular-nums leading-none ${secondsClass}`}
              >
                {seconds}
              </div>
            </>
          )}
          {showBonus && phase === 'snuff' && (
            <span className="absolute right-0 -top-1 px-2 py-0.5 rounded-full bg-emerald-500 text-white text-[11px] font-extrabold animate-pop-in">
              {t('game.zuendschnur.bonus')}
            </span>
          )}
        </div>

        <div className="mt-1 mb-2">
          <div className="flex items-center gap-1.5 flex-wrap">
            <span className="text-[11px] font-extrabold uppercase tracking-wider text-orange-700/80">
              {t('game.zuendschnur.prompt')}
            </span>
            {category && (
              <span className="px-2 py-0.5 rounded-lg bg-white/80 text-slate-600 text-[11px] font-bold border border-orange-100">
                {category}
              </span>
            )}
            {artTheme && (
              <span className={`px-2 py-0.5 rounded-lg text-[11px] font-extrabold border ${artTheme.badge}`}>
                {card.vocab.article}
              </span>
            )}
            {card.blows > 0 && phase === 'burning' && (
              <span className="px-2 py-0.5 rounded-lg bg-rose-100 text-rose-800 text-[11px] font-extrabold border border-rose-200">
                {t('game.zuendschnur.returns')}
              </span>
            )}
            {phase === 'burning' && <SpeakButton text={card.vocab.deFull} size="sm" />}
          </div>
          <div className={`mt-0.5 font-display font-bold text-slate-900 ${fitWordClass(card.vocab.es, 'lg')}`}>
            {card.vocab.es}
          </div>
        </div>

        {phase === 'snuff' && (
          <div className="rounded-2xl bg-emerald-50 border-2 border-emerald-300 px-3 py-2 text-emerald-900 font-extrabold text-sm animate-pop-in">
            {t('game.zuendschnur.snuff')} {card.vocab.deFull}
          </div>
        )}

        {phase === 'boom' && (
          <div className="rounded-2xl bg-rose-50 border-2 border-rose-300 px-3 py-2 flex items-center justify-between gap-2 animate-pop-in">
            <div className="min-w-0">
              <div className="text-xs font-extrabold text-rose-700">{t('game.zuendschnur.boom')}</div>
              <div className={`font-display font-bold text-rose-950 ${fitWordClass(card.vocab.deFull, 'md')}`}>
                {card.vocab.deFull}
              </div>
            </div>
            <SpeakButton text={card.vocab.deFull} size="sm" />
          </div>
        )}

        {phase === 'burning' && (
          <form onSubmit={handleSubmit} className="space-y-2">
            <div className={`flex items-center gap-2 ${shake ? 'animate-wiggle' : ''}`}>
              <input
                ref={inputRef}
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                placeholder={t('game.zuendschnur.placeholder')}
                autoCapitalize="off"
                autoCorrect="off"
                spellCheck={false}
                enterKeyHint="done"
                aria-label={t('game.zuendschnur.prompt')}
                className="min-w-0 flex-1 h-12 px-3 rounded-2xl bg-white border-2 border-orange-200 border-b-4 border-b-orange-300 font-display font-bold text-lg text-slate-900 outline-none focus:border-orange-400"
              />
              <button
                type="submit"
                className="arcade-btn h-12 px-3 sm:px-4 rounded-2xl bg-orange-500 hover:bg-orange-600 text-white font-extrabold text-sm border-2 border-orange-600 border-b-4 border-b-orange-800 cursor-pointer shrink-0"
              >
                {t('game.zuendschnur.submit')}
              </button>
            </div>
            <UmlautBar onInsert={insertChar} />
          </form>
        )}
      </div>
    </div>
  );
}
