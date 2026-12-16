import { useEffect } from 'react';
import { Award, Coins, Sparkles, TrendingUp, X, Zap } from 'lucide-react';
import { useI18n } from '../i18n';
import type { PackProgressData } from '../utils/storage';
import { playTap } from '../utils/sfx';
import { ELEMENT_META, ELEMENT_ORDER } from '../wortmon/catalog';
import { getEggStatus, getTrainerLevelInfo } from '../wortmon/progression';

interface ProgressInfoModalProps {
  progress: PackProgressData;
  onOpenWorts: () => void;
  onOpenStats: () => void;
  onClose: () => void;
}

export function ProgressInfoModal({
  progress,
  onOpenWorts,
  onOpenStats,
  onClose,
}: ProgressInfoModalProps) {
  const { t } = useI18n();
  const levelInfo = getTrainerLevelInfo(progress.wortmon.xp);
  const xpRemaining = Math.max(0, levelInfo.xpForNextLevel - levelInfo.xpIntoLevel);

  useEffect(() => {
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', handleKey);
    };
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-[80] flex items-center justify-center overflow-hidden p-4">
      <div className="absolute inset-0 bg-slate-950/65 backdrop-blur-sm" onClick={onClose} />
      <div
        role="dialog"
        aria-modal="true"
        className="relative z-10 flex max-h-full w-full max-w-lg flex-col overflow-hidden rounded-3xl border-2 border-white bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Header */}
        <div className="bg-gradient-to-r from-amber-400 via-orange-400 to-emerald-500 px-5 py-4 text-white flex items-center justify-between">
          <div className="flex items-center gap-2 font-display text-lg sm:text-xl font-bold">
            <Sparkles className="w-5 h-5" />
            {t('progress.modalTitle')}
          </div>
          <button
            type="button"
            onClick={() => {
              playTap();
              onClose();
            }}
            aria-label={t('dash.close')}
            className="rounded-full bg-white/25 hover:bg-white/35 p-1.5 text-white transition cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="min-h-0 flex-1 space-y-5 overflow-y-auto overscroll-contain p-5 sm:p-6">
          <div className="space-y-2">
            <p className="text-xs font-extrabold uppercase tracking-wide text-slate-500">
              {t('progress.choose')}
            </p>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => {
                  playTap();
                  onOpenWorts();
                  onClose();
                }}
                className="arcade-btn inline-flex items-center justify-center gap-1.5 rounded-2xl border-2 border-b-4 border-indigo-600 bg-indigo-500 px-3 py-3 text-xs font-extrabold text-white hover:bg-indigo-400 sm:text-sm cursor-pointer"
              >
                <Award className="h-4 w-4" />
                {t('dash.tabDex')}
              </button>
              <button
                type="button"
                onClick={() => {
                  playTap();
                  onOpenStats();
                  onClose();
                }}
                className="arcade-btn inline-flex items-center justify-center gap-1.5 rounded-2xl border-2 border-b-4 border-sky-600 bg-sky-500 px-3 py-3 text-xs font-extrabold text-white hover:bg-sky-400 sm:text-sm cursor-pointer"
              >
                <TrendingUp className="h-4 w-4" />
                {t('dash.analyticsLink')}
              </button>
            </div>
          </div>

          {/* XP Section with Live Level Progress Bar */}
          <div className="rounded-2xl bg-amber-50/90 border-2 border-amber-200 p-4 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="w-9 h-9 rounded-xl bg-amber-400 text-white flex items-center justify-center shadow-xs">
                  <Zap className="w-5 h-5 fill-current" />
                </span>
                <div>
                  <div className="font-display font-bold text-base text-slate-900 leading-tight">
                    {t('progress.xpTitle')}
                  </div>
                  <div className="text-xs font-extrabold text-amber-800">
                    {t('progress.levelLabel', { level: levelInfo.level })} · {progress.wortmon.xp} XP
                  </div>
                </div>
              </div>
              <span className="px-2.5 py-1 rounded-full bg-white text-amber-800 text-xs font-extrabold border border-amber-200 tabular-nums">
                {levelInfo.progressPct}%
              </span>
            </div>

            <p className="text-xs font-semibold text-slate-600 leading-relaxed">
              {t('progress.xpBody')}
            </p>

            {/* XP Progress Bar */}
            <div className="space-y-1">
              <div className="h-3 w-full rounded-full bg-white border border-amber-200 overflow-hidden">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-amber-400 to-orange-500 transition-all duration-500"
                  style={{ width: `${Math.max(4, levelInfo.progressPct)}%` }}
                />
              </div>
              <div className="flex items-center justify-between text-[11px] font-extrabold text-amber-900/80 tabular-nums">
                <span>
                  {levelInfo.xpIntoLevel} / {levelInfo.xpForNextLevel} XP
                </span>
                <span>
                  {t('progress.xpToNext', {
                    n: xpRemaining,
                    next: levelInfo.level + 1,
                  })}
                </span>
              </div>
            </div>
          </div>

          {/* Coins Section */}
          <div className="rounded-2xl bg-emerald-50/90 border-2 border-emerald-200 p-4 flex items-start gap-3">
            <span className="w-9 h-9 rounded-xl bg-emerald-500 text-white flex items-center justify-center shadow-xs shrink-0">
              <Coins className="w-5 h-5" />
            </span>
            <div className="space-y-1 min-w-0 flex-1">
              <div className="flex items-center justify-between gap-2">
                <div className="font-display font-bold text-base text-slate-900 leading-tight">
                  {t('progress.coinsTitle')}
                </div>
                <span className="px-2.5 py-0.5 rounded-full bg-white text-emerald-800 text-xs font-extrabold border border-emerald-200 tabular-nums">
                  {progress.wortmon.coins}
                </span>
              </div>
              <p className="text-xs font-semibold text-slate-600 leading-relaxed">
                {t('progress.coinsBody')}
              </p>
            </div>
          </div>

          {/* 4 Live Egg Hatching Progress Bars */}
          <div className="rounded-2xl bg-slate-50 border-2 border-slate-200 p-4 space-y-3">
            <div>
              <div className="font-display font-bold text-base text-slate-900">
                {t('progress.eggsTitle')}
              </div>
              <p className="text-xs font-semibold text-slate-600 mt-0.5 leading-relaxed">
                {t('progress.eggsBody')}
              </p>
            </div>

            <div className="grid sm:grid-cols-2 gap-2.5">
              {ELEMENT_ORDER.map((el) => {
                const status = getEggStatus(el, progress);
                const meta = ELEMENT_META[el];
                const elLabel =
                  el === 'der'
                    ? t('egg.elementDer')
                    : el === 'die'
                      ? t('egg.elementDie')
                      : el === 'das'
                        ? t('egg.elementDas')
                        : t('egg.elementGram');

                return (
                  <div
                    key={el}
                    className="rounded-2xl bg-white border border-slate-200 p-2.5 flex items-center gap-2.5"
                  >
                    <img
                      src={status.egg.imagePath}
                      alt={elLabel}
                      className="w-10 h-10 object-contain shrink-0"
                    />
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex items-center justify-between gap-1 text-[11px] font-extrabold">
                        <span className="text-slate-800 truncate">{elLabel}</span>
                        <span className="text-slate-500 tabular-nums shrink-0">
                          {status.allHatched
                            ? '100%'
                            : `${status.progressPct}%`}
                        </span>
                      </div>
                      <div className="h-2 w-full rounded-full bg-slate-100 overflow-hidden">
                        <div
                          className={`h-full rounded-full bg-gradient-to-r ${meta.gradientBg} transition-all duration-500`}
                          style={{ width: `${Math.max(5, status.progressPct)}%` }}
                        />
                      </div>
                      <div className="text-[10px] font-bold text-slate-500 tabular-nums">
                        {status.allHatched || status.nextThreshold === null
                          ? t('progress.eggAllDone')
                          : t('progress.eggRemaining', {
                              current: status.currentCount,
                              target: status.nextThreshold,
                            })}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={() => {
                playTap();
                onClose();
              }}
              className="arcade-btn px-4 py-2.5 rounded-2xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-extrabold text-xs sm:text-sm border-2 border-slate-200 border-b-4 cursor-pointer"
            >
              {t('dash.close')}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
