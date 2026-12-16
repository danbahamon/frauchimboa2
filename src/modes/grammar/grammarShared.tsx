import type { ReactNode } from 'react';
import {
  ArrowLeft,
  Award,
  Flame,
  RotateCcw,
  Sparkles,
  Trophy,
} from 'lucide-react';
import type { ActiveBuddyInfo } from '../../types/minigame';
import { ConfettiBurst } from '../../components/ConfettiBurst';
import { useI18n } from '../../i18n';
import { playTap } from '../../utils/sfx';
import { formatDuration } from '../../utils/storage';

interface GrammarArcadeHeaderProps {
  title: string;
  subtitle?: string;
  badgeText?: string;
  currentStep?: number;
  totalSteps?: number;
  combo?: number;
  xpEarned?: number;
  elapsedSec?: number;
  accentGradient?: string;
  onBack: () => void;
  rightSlot?: ReactNode;
}

export function GrammarArcadeHeader({
  title,
  subtitle,
  badgeText,
  currentStep,
  totalSteps,
  combo = 0,
  xpEarned = 0,
  elapsedSec,
  accentGradient = 'from-amber-500 to-orange-500',
  onBack,
  rightSlot,
}: GrammarArcadeHeaderProps) {
  const { t } = useI18n();
  const pct =
    currentStep !== undefined && totalSteps && totalSteps > 0
      ? Math.min(100, Math.round((currentStep / totalSteps) * 100))
      : null;

  return (
    <div className="bg-white/95 backdrop-blur rounded-2xl border-2 border-slate-200/90 shadow-sm p-2.5 sm:p-4 mb-2.5 sm:mb-5">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 sm:gap-3 min-w-0">
          <button
            type="button"
            onClick={() => {
              playTap();
              onBack();
            }}
            className="arcade-btn shrink-0 inline-flex items-center gap-1.5 px-2.5 py-1 sm:px-3 sm:py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs sm:text-sm border-2 border-slate-200 border-b-4 border-b-slate-300 cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span className="hidden sm:inline">{t('common.back')}</span>
          </button>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h2 className="font-display text-base sm:text-2xl font-bold text-slate-800 truncate">
                {title}
              </h2>
              {badgeText && (
                <span
                  className={`hidden sm:inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-extrabold text-white bg-gradient-to-r ${accentGradient} shadow-xs shrink-0`}
                >
                  {badgeText}
                </span>
              )}
            </div>
            {subtitle && (
              <p className="hidden sm:block text-xs sm:text-sm text-slate-500 font-semibold truncate">
                {subtitle}
              </p>
            )}
          </div>
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          {combo > 0 && (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 sm:px-2.5 sm:py-1 rounded-xl bg-orange-100 text-orange-700 font-extrabold text-[11px] sm:text-xs border border-orange-200 animate-pop-in">
              <Flame className="w-3.5 h-3.5 text-orange-500 fill-orange-500" />
              {combo}×
            </span>
          )}
          {xpEarned > 0 && (
            <span className="hidden sm:inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-amber-100 text-amber-800 font-extrabold text-xs border border-amber-200">
              <Sparkles className="w-3.5 h-3.5 text-amber-500" />+{xpEarned} XP
            </span>
          )}
          {elapsedSec !== undefined && (
            <span className="inline-flex items-center px-2 py-0.5 sm:px-2.5 sm:py-1 rounded-xl bg-slate-100 text-slate-600 font-bold text-[11px] sm:text-xs border border-slate-200 tabular-nums">
              {formatDuration(elapsedSec)}
            </span>
          )}
          {rightSlot}
        </div>
      </div>

      {pct !== null && totalSteps !== undefined && currentStep !== undefined && (
        <div className="mt-1.5 sm:mt-3">
          <div className="flex items-center justify-between text-[10px] sm:text-xs font-bold text-slate-500 mb-0.5 sm:mb-1">
            <span>
              {t('common.taskProgress', {
                current: Math.min(currentStep + 1, totalSteps),
                total: totalSteps,
              })}
            </span>
            <span>{pct}%</span>
          </div>
          <div className="h-1.5 sm:h-2.5 w-full rounded-full bg-slate-100 overflow-hidden border border-slate-200/80">
            <div
              className={`h-full rounded-full bg-gradient-to-r ${accentGradient} transition-all duration-300`}
              style={{ width: `${Math.max(4, pct)}%` }}
            />
          </div>
        </div>
      )}
    </div>
  );
}

interface GrammarEmptyStateProps {
  title: string;
  message: string;
  onBack: () => void;
}

export function GrammarEmptyState({ title, message, onBack }: GrammarEmptyStateProps) {
  const { t } = useI18n();
  return (
    <div className="max-w-xl mx-auto mt-8 bg-white rounded-2xl border-2 border-slate-200 shadow-sm p-8 text-center animate-pop-in">
      <div className="w-16 h-16 mx-auto mb-4 rounded-2xl bg-amber-100 text-amber-600 flex items-center justify-center">
        <Sparkles className="w-8 h-8" />
      </div>
      <h2 className="font-display text-2xl font-bold text-slate-800 mb-2">{title}</h2>
      <p className="text-slate-600 font-medium mb-6">{message}</p>
      <button
        type="button"
        onClick={() => {
          playTap();
          onBack();
        }}
        className="arcade-btn inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-amber-500 hover:bg-amber-600 text-white font-extrabold border-2 border-amber-600 border-b-4 border-b-amber-700 cursor-pointer"
      >
        <ArrowLeft className="w-4 h-4" />
        {t('common.backOverview')}
      </button>
    </div>
  );
}

interface GrammarSummaryCardProps {
  title: string;
  subtitle?: string;
  scorePct: number;
  earnedPoints: number;
  totalPoints: number;
  xpEarned: number;
  bestCombo?: number;
  durationSec: number;
  activeBuddy: ActiveBuddyInfo | null;
  extraStats?: { label: string; value: string }[];
  onReplay: () => void;
  onBack: () => void;
}

export function GrammarSummaryCard({
  title,
  subtitle,
  scorePct,
  earnedPoints,
  totalPoints,
  xpEarned,
  bestCombo,
  durationSec,
  activeBuddy,
  extraStats,
  onReplay,
  onBack,
}: GrammarSummaryCardProps) {
  const { t } = useI18n();
  const isGreat = scorePct >= 80;

  return (
    <div className="max-w-2xl mx-auto animate-pop-in">
      <ConfettiBurst active={isGreat} />
      <div className="bg-white rounded-3xl border-2 border-slate-200 shadow-lg overflow-hidden">
        <div
          className={`p-6 sm:p-8 text-center text-white bg-gradient-to-br ${
            isGreat
              ? 'from-amber-400 via-orange-500 to-rose-500'
              : 'from-sky-500 via-indigo-500 to-violet-500'
          }`}
        >
          <div className="flex items-center justify-center gap-4 mb-3">
            {activeBuddy?.imagePath ? (
              <img
                src={activeBuddy.imagePath}
                alt={activeBuddy.name}
                className="w-20 h-20 rounded-2xl bg-white/90 p-1.5 object-contain shadow-md"
              />
            ) : (
              <div className="w-16 h-16 rounded-2xl bg-white/20 flex items-center justify-center">
                {isGreat ? (
                  <Trophy className="w-9 h-9 text-yellow-200" />
                ) : (
                  <Award className="w-9 h-9 text-white" />
                )}
              </div>
            )}
          </div>
          <h2 className="font-display text-3xl font-bold mb-1">{title}</h2>
          <p className="text-white/90 font-semibold text-sm sm:text-base">
            {subtitle ?? (isGreat ? t('common.summaryGreat') : t('common.summaryOk'))}
          </p>
        </div>

        <div className="p-6 sm:p-8">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-6">
            <div className="rounded-2xl bg-amber-50 border-2 border-amber-200 p-3 text-center">
              <div className="text-xs font-bold uppercase text-amber-700">{t('common.score')}</div>
              <div className="font-display text-2xl font-bold text-amber-600">{scorePct}%</div>
            </div>
            <div className="rounded-2xl bg-emerald-50 border-2 border-emerald-200 p-3 text-center">
              <div className="text-xs font-bold uppercase text-emerald-700">{t('common.points')}</div>
              <div className="font-display text-2xl font-bold text-emerald-600">
                {earnedPoints} / {totalPoints}
              </div>
            </div>
            <div className="rounded-2xl bg-sky-50 border-2 border-sky-200 p-3 text-center">
              <div className="text-xs font-bold uppercase text-sky-700">XP</div>
              <div className="font-display text-2xl font-bold text-sky-600">+{xpEarned}</div>
            </div>
            <div className="rounded-2xl bg-violet-50 border-2 border-violet-200 p-3 text-center">
              <div className="text-xs font-bold uppercase text-violet-700">
                {bestCombo !== undefined ? t('common.maxCombo') : t('common.time')}
              </div>
              <div className="font-display text-2xl font-bold text-violet-600">
                {bestCombo !== undefined ? `${bestCombo}×` : formatDuration(durationSec)}
              </div>
            </div>
          </div>

          {extraStats && extraStats.length > 0 && (
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 mb-6">
              {extraStats.map((st) => (
                <div
                  key={st.label}
                  className="rounded-xl bg-slate-50 border border-slate-200 px-3 py-2 text-center"
                >
                  <div className="text-[11px] font-bold uppercase text-slate-400">
                    {st.label}
                  </div>
                  <div className="font-bold text-slate-700 text-sm">{st.value}</div>
                </div>
              ))}
            </div>
          )}

          <div className="flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => {
                playTap();
                onReplay();
              }}
              className="arcade-btn inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-amber-500 hover:bg-amber-600 text-white font-extrabold border-2 border-amber-600 border-b-4 border-b-amber-700 cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              {t('common.playAgain')}
            </button>
            <button
              type="button"
              onClick={() => {
                playTap();
                onBack();
              }}
              className="arcade-btn inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 font-extrabold border-2 border-slate-200 border-b-4 border-b-slate-300 cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
              {t('common.backArcade')}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
