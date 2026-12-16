import { useEffect, useMemo, useRef, type ReactNode } from 'react';
import {
  ArrowLeft,
  Flame,
  RotateCcw,
  Sparkles,
  Trophy,
  Volume2,
} from 'lucide-react';
import type { PracticeVocabItem } from '../../types/practicePack';
import type { ActiveBuddyInfo, WortMonElement } from '../../types/minigame';
import { ConfettiBurst } from '../../components/ConfettiBurst';
import { useI18n } from '../../i18n';
import { rememberRound } from '../../utils/grading';
import { playTap } from '../../utils/sfx';
import { speakGerman } from '../../utils/tts';

/**
 * Builds one round from a word bank. `resetKey` (the active word list) clears
 * memory when the topic changes. Replay prefers words that were not just used.
 * `deps` must include every value `build` reads, including `resetKey`.
 */
export function useFreshDeck<T>(
  resetKey: string,
  build: (recentIds: ReadonlySet<string>) => { items: T[]; bankSize: number },
  deps: readonly unknown[],
  getId: (item: T) => string
): T[] {
  const recentRef = useRef(new Set<string>());
  const resetRef = useRef(resetKey);
  const bankSizeRef = useRef(0);
  const getIdRef = useRef(getId);
  getIdRef.current = getId;

  const deck = useMemo(() => {
    if (resetRef.current !== resetKey) {
      resetRef.current = resetKey;
      recentRef.current = new Set();
    }
    const built = build(recentRef.current);
    bankSizeRef.current = built.bankSize;
    return built.items;
    // `build` is re-read whenever `deps` change; callers list those inputs there.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [resetKey, ...deps]);

  useEffect(() => {
    rememberRound(
      recentRef.current,
      deck.map((item) => getIdRef.current(item)),
      bankSizeRef.current
    );
  }, [deck]);

  return deck;
}

export interface GrammarColorTheme {
  label: string;
  bg: string;
  bgSoft: string;
  border: string;
  borderBottom: string;
  text: string;
  badge: string;
  ring: string;
  element: WortMonElement;
}

export function getArticleTheme(article?: string): GrammarColorTheme {
  const norm = (article ?? '').trim().toLowerCase();
  if (norm === 'der') {
    return {
      label: 'der',
      bg: 'bg-sky-500 hover:bg-sky-600 text-white',
      bgSoft: 'bg-sky-50',
      border: 'border-sky-300',
      borderBottom: 'border-b-sky-700',
      text: 'text-sky-700',
      badge: 'bg-sky-100 text-sky-800 border-sky-200',
      ring: 'ring-sky-400',
      element: 'der',
    };
  }
  if (norm === 'die' || norm === 'die (pl.)') {
    return {
      label: norm === 'die (pl.)' ? 'die (Pl.)' : 'die',
      bg: 'bg-rose-500 hover:bg-rose-600 text-white',
      bgSoft: 'bg-rose-50',
      border: 'border-rose-300',
      borderBottom: 'border-b-rose-700',
      text: 'text-rose-700',
      badge: 'bg-rose-100 text-rose-800 border-rose-200',
      ring: 'ring-rose-400',
      element: 'die',
    };
  }
  if (norm === 'das') {
    return {
      label: 'das',
      bg: 'bg-emerald-500 hover:bg-emerald-600 text-white',
      bgSoft: 'bg-emerald-50',
      border: 'border-emerald-300',
      borderBottom: 'border-b-emerald-700',
      text: 'text-emerald-700',
      badge: 'bg-emerald-100 text-emerald-800 border-emerald-200',
      ring: 'ring-emerald-400',
      element: 'das',
    };
  }
  return {
    label: 'Wort',
    bg: 'bg-amber-500 hover:bg-amber-600 text-white',
    bgSoft: 'bg-amber-50',
    border: 'border-amber-300',
    borderBottom: 'border-b-amber-700',
    text: 'text-amber-800',
    badge: 'bg-amber-100 text-amber-800 border-amber-200',
    ring: 'ring-amber-400',
    element: 'gram',
  };
}

export function articleToElement(article?: string): WortMonElement {
  return getArticleTheme(article).element;
}

/**
 * Returns responsive font-size + wrapping classes so German words fit cleanly
 * without mid-word line breaks on mobile screens.
 */
export function fitWordClass(
  text: string,
  size: 'lg' | 'md' | 'sm' = 'md'
): string {
  const trimmed = text.trim();
  const words = trimmed.split(/\s+/);
  const longestWordLen = words.reduce((max, w) => Math.max(max, w.length), 0);
  const totalLen = trimmed.length;
  const singleWord = words.length === 1;
  const wrapClass = singleWord ? 'whitespace-nowrap' : 'break-normal';

  if (size === 'lg') {
    if (longestWordLen >= 16 || totalLen >= 24) {
      return `text-xl sm:text-3xl leading-tight ${wrapClass}`;
    }
    if (longestWordLen >= 12 || totalLen >= 18) {
      return `text-2xl sm:text-3xl leading-tight ${wrapClass}`;
    }
    return `text-3xl sm:text-4xl leading-tight ${wrapClass}`;
  }

  if (size === 'md') {
    if (longestWordLen >= 16 || totalLen >= 22) {
      return `text-xs sm:text-base leading-tight ${wrapClass}`;
    }
    if (longestWordLen >= 12 || totalLen >= 16) {
      return `text-sm sm:text-lg leading-tight ${wrapClass}`;
    }
    return `text-base sm:text-lg leading-tight ${wrapClass}`;
  }

  // 'sm' — narrow 3-column tiles, lanes, gates
  if (longestWordLen >= 15 || totalLen >= 20) {
    return `text-[10px] sm:text-sm leading-tight ${wrapClass}`;
  }
  if (longestWordLen >= 11 || totalLen >= 15) {
    return `text-[11px] sm:text-sm leading-tight ${wrapClass}`;
  }
  if (longestWordLen >= 8 || totalLen >= 11) {
    return `text-xs sm:text-base leading-tight ${wrapClass}`;
  }
  return `text-sm sm:text-base leading-tight ${wrapClass}`;
}

export function vocabToElement(item?: PracticeVocabItem): WortMonElement {
  if (!item) return 'der';
  if (item.article === 'der') return 'der';
  if (item.article === 'die' || item.article === 'die (Pl.)') return 'die';
  if (item.article === 'das') return 'das';
  const hash = item.id.split('').reduce((acc, ch) => acc + ch.charCodeAt(0), 0);
  const pool: WortMonElement[] = ['der', 'die', 'das'];
  return pool[hash % pool.length];
}

export function SpeakButton({
  text,
  size = 'md',
  label,
  className = '',
}: {
  text: string;
  size?: 'sm' | 'md' | 'lg';
  label?: string;
  className?: string;
}) {
  const { t } = useI18n();
  const sizeClass =
    size === 'sm'
      ? 'h-8 px-2.5 text-xs gap-1'
      : size === 'lg'
        ? 'h-11 px-4 text-sm gap-2'
        : 'h-9 px-3 text-xs gap-1.5';

  return (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation();
        speakGerman(text);
      }}
      title={t('common.listen')}
      aria-label={t('common.readAloud', { text })}
      className={`arcade-btn inline-flex items-center justify-center rounded-xl bg-white hover:bg-sky-50 text-sky-700 font-bold border-2 border-sky-200 border-b-4 border-b-sky-300 shadow-xs cursor-pointer ${sizeClass} ${className}`}
    >
      <Volume2 className={size === 'lg' ? 'w-5 h-5' : 'w-4 h-4'} />
      {label && <span>{label}</span>}
    </button>
  );
}

export function GameHeader({
  title,
  subtitle,
  combo,
  onBack,
  rightSlot,
  currentStep,
  totalSteps,
  progressGradient = 'from-sky-400 via-teal-400 to-emerald-500',
}: {
  title: string;
  subtitle?: string;
  combo: number;
  onBack: () => void;
  rightSlot?: ReactNode;
  currentStep?: number;
  totalSteps?: number;
  progressGradient?: string;
}) {
  const { t } = useI18n();
  const hasProgress =
    currentStep !== undefined && totalSteps !== undefined && totalSteps > 0;
  const clampedStep = hasProgress
    ? Math.min(Math.max(0, currentStep), totalSteps)
    : 0;
  const pct = hasProgress ? Math.round((clampedStep / totalSteps) * 100) : 0;

  return (
    <div className="mb-2 sm:mb-4 bg-white/95 backdrop-blur-xs rounded-2xl border-2 border-slate-200 px-2.5 py-1.5 sm:px-3.5 sm:py-2.5 shadow-xs">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <button
            type="button"
            onClick={() => {
              playTap();
              onBack();
            }}
            className="arcade-btn inline-flex items-center gap-1.5 px-2.5 py-1 sm:px-3 sm:py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs sm:text-sm border-2 border-slate-200 border-b-4 border-b-slate-300 cursor-pointer shrink-0"
          >
            <ArrowLeft className="w-4 h-4" />
            <span className="hidden sm:inline">{t('common.back')}</span>
          </button>
          <div className="min-w-0">
            <h2 className="font-display text-base sm:text-xl font-bold text-slate-800 truncate leading-tight">
              {title}
            </h2>
            {subtitle && (
              <p className="hidden sm:block text-xs font-semibold text-slate-500 truncate">{subtitle}</p>
            )}
          </div>
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          {combo >= 2 && (
            <div
              key={combo}
              className="animate-pop-in inline-flex items-center gap-1 px-2 py-0.5 sm:px-2.5 sm:py-1 rounded-xl bg-gradient-to-r from-amber-400 to-orange-500 text-white font-extrabold text-[11px] sm:text-sm shadow-xs"
            >
              <Flame className="w-3.5 h-3.5 sm:w-4 sm:h-4 fill-yellow-200 text-yellow-100" />
              <span>
                {combo}×
              </span>
            </div>
          )}
          {rightSlot}
        </div>
      </div>

      {hasProgress && totalSteps !== undefined && (
        <div className="mt-1.5 pt-1.5 sm:mt-2.5 sm:pt-2 border-t border-slate-100">
          <div className="flex items-center justify-between text-[10px] sm:text-[11px] font-extrabold text-slate-500 mb-0.5 sm:mb-1">
            <span>
              {t('common.taskProgress', {
                current: Math.min(clampedStep + 1, totalSteps),
                total: totalSteps,
              })}
            </span>
            <span className="tabular-nums text-sky-700">{pct}%</span>
          </div>
          <div className="h-1.5 sm:h-2.5 w-full rounded-full bg-slate-100 overflow-hidden border border-slate-200/80">
            <div
              className={`h-full rounded-full bg-gradient-to-r ${progressGradient} transition-all duration-300`}
              style={{ width: `${Math.max(4, pct)}%` }}
            />
          </div>
        </div>
      )}
    </div>
  );
}

export function GameSummaryCard({
  title,
  scorePct,
  correctCount,
  totalCount,
  bestCombo,
  xpEarned,
  extraStat,
  activeBuddy,
  onRestart,
  onBack,
}: {
  title: string;
  scorePct: number;
  correctCount: number;
  totalCount: number;
  bestCombo: number;
  xpEarned: number;
  extraStat?: { label: string; value: string };
  activeBuddy: ActiveBuddyInfo | null;
  onRestart: () => void;
  onBack: () => void;
}) {
  const { t } = useI18n();
  const isGreat = scorePct >= 80;
  const headline =
    scorePct >= 90
      ? t('common.headline90')
      : scorePct >= 80
        ? t('common.headline80')
        : scorePct >= 55
          ? t('common.headline55')
          : t('common.headlineLow');

  return (
    <div className="max-w-xl mx-auto animate-pop-in">
      <ConfettiBurst active={isGreat} />
      <div className="bg-white rounded-3xl border-2 border-slate-200 shadow-md p-6 sm:p-8 text-center">
        <div className="flex items-center justify-center gap-4 mb-4">
          {activeBuddy ? (
            <img
              src={activeBuddy.imagePath}
              alt={activeBuddy.name}
              className="w-20 h-20 object-contain mix-blend-multiply drop-shadow-xs"
            />
          ) : (
            <div className="w-16 h-16 rounded-2xl bg-amber-100 border-2 border-amber-300 flex items-center justify-center text-amber-600">
              <Trophy className="w-9 h-9" />
            </div>
          )}
        </div>

        <p className="text-xs font-extrabold uppercase tracking-wider text-sky-600 mb-1">
          {title}
        </p>
        <h2 className="font-display text-2xl sm:text-3xl font-bold text-slate-800 mb-2">
          {headline}
        </h2>
        {activeBuddy && (
          <p className="text-sm font-semibold text-slate-500 mb-5">
            {t('common.buddyCheers', { name: activeBuddy.name })}
          </p>
        )}

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-6">
          <div className="rounded-2xl bg-sky-50 border-2 border-sky-200 p-3">
            <div className="text-xs font-bold text-sky-600 uppercase">{t('common.quote')}</div>
            <div className="font-display text-2xl font-bold text-sky-800">
              {Math.round(scorePct)}%
            </div>
          </div>
          <div className="rounded-2xl bg-emerald-50 border-2 border-emerald-200 p-3">
            <div className="text-xs font-bold text-emerald-600 uppercase">{t('common.correct')}</div>
            <div className="font-display text-2xl font-bold text-emerald-800">
              {correctCount}/{totalCount}
            </div>
          </div>
          <div className="rounded-2xl bg-amber-50 border-2 border-amber-200 p-3">
            <div className="text-xs font-bold text-amber-600 uppercase">{t('common.bestCombo')}</div>
            <div className="font-display text-2xl font-bold text-amber-800">
              {bestCombo}×
            </div>
          </div>
          <div className="rounded-2xl bg-violet-50 border-2 border-violet-200 p-3">
            <div className="text-xs font-bold text-violet-600 uppercase">
              {extraStat ? extraStat.label : 'XP'}
            </div>
            <div className="font-display text-2xl font-bold text-violet-800 flex items-center justify-center gap-1">
              {extraStat ? (
                extraStat.value
              ) : (
                <>
                  <Sparkles className="w-4 h-4" />+{xpEarned}
                </>
              )}
            </div>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
          <button
            type="button"
            onClick={() => {
              playTap();
              onRestart();
            }}
            className="arcade-btn w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3 rounded-2xl bg-sky-500 hover:bg-sky-600 text-white font-extrabold text-base border-2 border-sky-600 border-b-4 border-b-sky-700 cursor-pointer"
          >
            <RotateCcw className="w-5 h-5" />
            {t('common.playAgain')}
          </button>
          <button
            type="button"
            onClick={() => {
              playTap();
              onBack();
            }}
            className="arcade-btn w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3 rounded-2xl bg-slate-100 hover:bg-slate-200 text-slate-800 font-extrabold text-base border-2 border-slate-300 border-b-4 border-b-slate-400 cursor-pointer"
          >
            <ArrowLeft className="w-5 h-5" />
            {t('common.backArcade')}
          </button>
        </div>
      </div>
    </div>
  );
}

export function EmptyDataFallback({
  title,
  message,
  onBack,
}: {
  title: string;
  message: string;
  onBack: () => void;
}) {
  const { t } = useI18n();
  return (
    <div className="max-w-lg mx-auto bg-white rounded-3xl border-2 border-slate-200 p-8 text-center shadow-sm">
      <h2 className="font-display text-2xl font-bold text-slate-800 mb-2">{title}</h2>
      <p className="text-slate-600 font-medium mb-6">{message}</p>
      <button
        type="button"
        onClick={() => {
          playTap();
          onBack();
        }}
        className="arcade-btn inline-flex items-center gap-2 px-5 py-2.5 rounded-2xl bg-sky-500 hover:bg-sky-600 text-white font-bold border-2 border-sky-600 border-b-4 border-b-sky-700 cursor-pointer"
      >
        <ArrowLeft className="w-4 h-4" />
        {t('common.back')}
      </button>
    </div>
  );
}
