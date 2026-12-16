import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Award,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Coins,
  Flame,
  Lock,
  Star,
  Volume2,
  X,
} from 'lucide-react';
import type { PracticePack, PracticeVocabItem } from '../types/practicePack';
import type { WortMonElement } from '../types/minigame';
import type { PackProgressData } from '../utils/storage';
import { useI18n } from '../i18n';
import { playTap } from '../utils/sfx';
import { speakGerman } from '../utils/tts';
import {
  ELEMENT_META,
  ELEMENT_ORDER,
  EVO_XP_STAGE_2,
  EVO_XP_STAGE_3,
  WORTMON_BADGES,
  WORTMON_LINES,
  type WortMonCreature,
  type WortMonLine,
} from './catalog';
import {
  formatUnlockRule,
  getActiveBuddyInfo,
  getCreatureProgress,
  getEggStatus,
  getLineEvoXp,
  getTrainerLevelInfo,
} from './progression';
import { creatureDescription } from './descriptionsEs';

export interface WortDexViewProps {
  pack: PracticePack;
  progress: PackProgressData;
  onSelectBuddy: (creatureId: string) => void;
  pane: 'worts' | 'stats';
}

type ElementFilter = 'all' | WortMonElement;

function getGuardedVocab(
  creature: WortMonCreature,
  pack: PracticePack
): PracticeVocabItem[] {
  if (creature.element === 'gram') {
    return pack.vocabulary.filter((v) => v.kind === 'verb' || v.kind === 'phrase').slice(0, 8);
  }
  const byArticle = pack.vocabulary.filter((v) => v.article === creature.element);
  if (byArticle.length > 0) return byArticle.slice(0, 8);
  return pack.vocabulary.slice(0, 6);
}

function getHighestUnlockedStageIndex(
  line: WortMonLine,
  unlockedSet: Set<string>
): number {
  if (unlockedSet.has(line.stages[2].id)) return 2;
  if (unlockedSet.has(line.stages[1].id)) return 1;
  if (unlockedSet.has(line.stages[0].id)) return 0;
  return -1;
}

interface LineCardProps {
  line: WortMonLine;
  unlockedSet: Set<string>;
  activeBuddyId: string | null;
  lineXp: number;
  onOpenModal: (line: WortMonLine, initialStageIdx: number) => void;
}

function WortMonLineCard({
  line,
  unlockedSet,
  activeBuddyId,
  lineXp,
  onOpenModal,
}: LineCardProps) {
  const { t } = useI18n();
  const highestIdx = getHighestUnlockedStageIndex(line, unlockedSet);
  const hatched = highestIdx >= 0;
  const maxViewIdx = Math.max(0, highestIdx);

  // Track optional swipe override; null means always show current (highest unlocked) form
  const [viewedStageIdx, setViewedStageIdx] = useState<number | null>(null);
  const touchStartXRef = useRef<number | null>(null);
  const swipedRef = useRef(false);

  const effectiveIdx =
    viewedStageIdx !== null && viewedStageIdx <= maxViewIdx
      ? viewedStageIdx
      : maxViewIdx;
  const creature = line.stages[effectiveIdx];
  const isBuddy = line.stages.some((st) => st.id === activeBuddyId);
  const theme = ELEMENT_META[line.element];
  const canSwipe = highestIdx > 0;

  const nextTargetXp =
    highestIdx === 0 ? EVO_XP_STAGE_2 : highestIdx === 1 ? EVO_XP_STAGE_3 : null;
  const evoPct =
    nextTargetXp !== null
      ? Math.min(100, Math.round((lineXp / nextTargetXp) * 100))
      : 100;

  const stepStage = (delta: number) => {
    if (!canSwipe) return;
    playTap();
    setViewedStageIdx((prev) => {
      const base = prev !== null && prev <= maxViewIdx ? prev : maxViewIdx;
      const next = (base + delta + (maxViewIdx + 1)) % (maxViewIdx + 1);
      return next === maxViewIdx ? null : next;
    });
  };

  return (
    <div
      role="button"
      tabIndex={0}
      onClick={() => {
        if (swipedRef.current) {
          swipedRef.current = false;
          return;
        }
        playTap();
        onOpenModal(line, effectiveIdx);
      }}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          playTap();
          onOpenModal(line, effectiveIdx);
        }
      }}
      onTouchStart={(e) => {
        touchStartXRef.current = e.touches[0]?.clientX ?? null;
        swipedRef.current = false;
      }}
      onTouchEnd={(e) => {
        if (touchStartXRef.current === null || !canSwipe) return;
        const endX = e.changedTouches[0]?.clientX ?? touchStartXRef.current;
        const dx = endX - touchStartXRef.current;
        touchStartXRef.current = null;
        if (Math.abs(dx) >= 32) {
          swipedRef.current = true;
          stepStage(dx < 0 ? 1 : -1);
        }
      }}
      className={`group relative flex flex-col items-center rounded-2xl border-2 p-3 text-center transition hover:-translate-y-0.5 hover:shadow-md cursor-pointer select-none ${
        hatched
          ? `${theme.cardBg} ${theme.cardBorder} ${
              isBuddy ? `ring-2 ${theme.ringClass} ring-offset-2` : ''
            }`
          : 'border-slate-200 bg-slate-50 hover:bg-slate-100/80'
      }`}
    >
      {/* Top Row: Line Dex # & Buddy / Lock */}
      <div className="flex w-full items-center justify-between text-[10px] font-extrabold">
        <span className="text-slate-400">
          #{String(line.lineDexNumber).padStart(2, '0')}
        </span>
        {isBuddy ? (
          <span className="inline-flex items-center gap-0.5 rounded-full bg-amber-400 px-1.5 py-0.5 text-[9px] font-black text-white shadow-sm">
            <Star className="h-2.5 w-2.5 fill-current" />
            BUDDY
          </span>
        ) : !hatched ? (
          <Lock className="h-3 w-3 text-slate-400" />
        ) : (
          <span
            className={`rounded-full px-1.5 py-0.5 text-[9px] font-black ${theme.badgeBg} ${theme.badgeText}`}
          >
            {line.element === 'gram' ? t('dex.short.gram') : theme.shortLabel}
          </span>
        )}
      </div>

      {/* Sprite with subtle swipe arrows when >1 form unlocked */}
      <div className="relative my-1.5 flex h-20 w-full items-center justify-center">
        {canSwipe && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              stepStage(-1);
            }}
            aria-label={t('dex.prevStage')}
            className="absolute left-0 z-10 flex h-6 w-6 items-center justify-center rounded-full bg-white/80 text-slate-500 shadow-xs transition hover:bg-white hover:text-slate-800"
          >
            <ChevronLeft className="h-3.5 w-3.5" />
          </button>
        )}

        <img
          src={creature.imagePath}
          alt={hatched ? creature.name : t('dex.unknown')}
          loading="lazy"
          className={`h-20 w-20 object-contain transition duration-200 group-hover:scale-105 ${
            hatched ? 'drop-shadow' : 'opacity-25 brightness-0'
          }`}
        />

        {canSwipe && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              stepStage(1);
            }}
            aria-label={t('dex.nextStage')}
            className="absolute right-0 z-10 flex h-6 w-6 items-center justify-center rounded-full bg-white/80 text-slate-500 shadow-xs transition hover:bg-white hover:text-slate-800"
          >
            <ChevronRight className="h-3.5 w-3.5" />
          </button>
        )}
      </div>

      {/* Name */}
      <div className="w-full truncate text-sm font-black text-slate-800">
        {hatched ? creature.name : '???'}
      </div>

      {/* Stage Dots (1..3) */}
      <div
        className="mt-1 flex items-center gap-1.5"
        title={hatched ? t('dex.stageOf', { stage: creature.stage }) : t('dex.stillEgg')}
      >
        {[0, 1, 2].map((idx) => {
          const isUnlockedStage = idx <= highestIdx;
          const isViewing = hatched && idx === effectiveIdx;
          return (
            <button
              key={idx}
              type="button"
              disabled={!isUnlockedStage}
              onClick={(e) => {
                e.stopPropagation();
                if (!isUnlockedStage) return;
                playTap();
                setViewedStageIdx(idx === maxViewIdx ? null : idx);
              }}
              aria-label={t('dex.stageN', { n: idx + 1 })}
              className={`rounded-full transition-all ${
                isViewing
                  ? `h-2 w-4 ${theme.barBg}`
                  : isUnlockedStage
                    ? `h-1.5 w-1.5 ${theme.barBg} opacity-45 hover:opacity-80`
                    : 'h-1.5 w-1.5 bg-slate-200'
              }`}
            />
          );
        })}
      </div>

      {/* Mini Evo XP Progress Bar for hatched non-maxed WortMons */}
      {hatched && nextTargetXp !== null && (
        <div className="mt-1.5 w-full">
          <div className="h-1 w-full overflow-hidden rounded-full bg-white/80">
            <div
              className={`h-full rounded-full transition-all duration-300 ${theme.barBg}`}
              style={{ width: `${Math.max(4, evoPct)}%` }}
            />
          </div>
        </div>
      )}
    </div>
  );
}

export function WortDexView({ pack, progress, onSelectBuddy, pane }: WortDexViewProps) {
  const { lang, t } = useI18n();
  const [elementFilter, setElementFilter] = useState<ElementFilter>('all');
  const [onlyUnlocked, setOnlyUnlocked] = useState(false);
  const [selectedModal, setSelectedModal] = useState<{
    line: WortMonLine;
    stageIdx: number;
  } | null>(null);

  const modalTouchStartXRef = useRef<number | null>(null);

  useEffect(() => {
    if (!selectedModal) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setSelectedModal(null);
    };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', onKey);
    };
  }, [selectedModal]);

  const unlockedSet = useMemo(
    () => new Set(progress.wortmon.unlockedCreatures),
    [progress.wortmon.unlockedCreatures]
  );
  const earnedBadgesSet = useMemo(
    () => new Set(progress.wortmon.badges),
    [progress.wortmon.badges]
  );

  const activeBuddy = useMemo(() => getActiveBuddyInfo(progress), [progress]);
  const levelInfo = useMemo(
    () => getTrainerLevelInfo(progress.wortmon.xp),
    [progress.wortmon.xp]
  );

  const eggStatuses = useMemo(
    () => ELEMENT_ORDER.map((el) => getEggStatus(el, progress)),
    [progress]
  );

  const hatchedLineCount = useMemo(
    () => WORTMON_LINES.filter((l) => unlockedSet.has(l.stages[0].id)).length,
    [unlockedSet]
  );

  const filteredLines = useMemo(() => {
    return WORTMON_LINES.filter((line) => {
      if (elementFilter !== 'all' && line.element !== elementFilter) return false;
      if (onlyUnlocked && !unlockedSet.has(line.stages[0].id)) return false;
      return true;
    });
  }, [elementFilter, onlyUnlocked, unlockedSet]);

  const selectedCreature = selectedModal
    ? selectedModal.line.stages[selectedModal.stageIdx]
    : null;

  const selectedProgress = useMemo(
    () =>
      selectedCreature ? getCreatureProgress(selectedCreature, pack, progress, lang) : null,
    [selectedCreature, pack, progress, lang]
  );

  const selectedGuardedVocab = useMemo(
    () => (selectedCreature ? getGuardedVocab(selectedCreature, pack) : []),
    [selectedCreature, pack]
  );

  const totalLines = WORTMON_LINES.length;

  const shiftModalStage = (delta: number) => {
    setSelectedModal((prev) => {
      if (!prev) return null;
      const nextIdx = (prev.stageIdx + delta + 3) % 3;
      return { ...prev, stageIdx: nextIdx };
    });
  };

  return (
    <div className="space-y-6">
      {pane === 'worts' && (
      <section className="overflow-hidden rounded-3xl border-2 border-slate-200 bg-white shadow-sm">
        <div className="p-5 md:p-6">
          <div className="flex items-center gap-4">
            <div className="relative flex h-24 w-24 shrink-0 items-center justify-center rounded-2xl border-2 border-slate-200 bg-gradient-to-br from-sky-50 via-white to-amber-50 shadow-inner sm:h-28 sm:w-28">
              {activeBuddy ? (
                <>
                  <img
                    src={activeBuddy.imagePath}
                    alt={activeBuddy.name}
                    className="h-20 w-20 object-contain drop-shadow-md sm:h-24 sm:w-24"
                  />
                  <span className="absolute -right-2 -top-2 flex h-7 w-7 items-center justify-center rounded-full border-2 border-white bg-amber-400 text-white shadow">
                    <Star className="h-3.5 w-3.5 fill-current" />
                  </span>
                </>
              ) : (
                <img
                  src="/creatures/egg-der.png"
                  alt="Wort-Ei"
                  className="h-20 w-20 object-contain opacity-80"
                />
              )}
            </div>

            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-full bg-indigo-100 px-2.5 py-0.5 text-xs font-extrabold text-indigo-700">
                  {t(`dex.rank.${levelInfo.titleIndex}`)}
                </span>
                {activeBuddy && (
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-xs font-extrabold ${ELEMENT_META[activeBuddy.element].badgeBg} ${ELEMENT_META[activeBuddy.element].badgeText}`}
                  >
                    {t('header.buddyTitle', { name: activeBuddy.name, stage: activeBuddy.stage })}
                  </span>
                )}
              </div>

              <h2 className="mt-1.5 text-xl font-black text-slate-900 sm:text-2xl">
                {t('dex.title', { have: hatchedLineCount, total: totalLines })}
              </h2>

              {!activeBuddy ? (
                <p className="mt-1 text-xs font-medium text-slate-500">
                  {t('dex.noBuddy')}
                </p>
              ) : (
                <p className="mt-1 text-xs font-medium text-slate-500">
                  {t('dex.hasBuddy')}
                </p>
              )}

            </div>
          </div>
        </div>
      </section>
      )}

      {pane === 'stats' && (
      <>
      <section className="overflow-hidden rounded-3xl border-2 border-slate-200 bg-white p-5 shadow-sm md:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <span className="rounded-full bg-indigo-100 px-2.5 py-0.5 text-xs font-extrabold text-indigo-700">
            Level {levelInfo.level} · {t(`dex.rank.${levelInfo.titleIndex}`)}
          </span>
          <span className="text-xs font-bold text-slate-500">
            {t('dex.xpTo', {
              have: levelInfo.xpIntoLevel,
              need: levelInfo.xpForNextLevel,
              level: levelInfo.level + 1,
            })}
          </span>
        </div>
        <div className="mt-3 h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
          <div
            className="h-full rounded-full bg-gradient-to-r from-indigo-500 to-sky-500 transition-all duration-500"
            style={{ width: `${levelInfo.progressPct}%` }}
          />
        </div>
        <div className="mt-4 grid grid-cols-3 gap-2.5">
            <div className="rounded-2xl border border-amber-200 bg-amber-50/80 p-3 text-center">
              <Coins className="mx-auto h-5 w-5 text-amber-500" />
              <div className="mt-1 text-lg font-black text-slate-900">
                {progress.wortmon.coins}
              </div>
              <div className="text-[11px] font-bold text-amber-800">{t('dex.coins')}</div>
            </div>
            <div className="rounded-2xl border border-rose-200 bg-rose-50/80 p-3 text-center">
              <Flame className="mx-auto h-5 w-5 text-rose-500" />
              <div className="mt-1 text-lg font-black text-slate-900">
                {progress.wortmon.comboBest}
              </div>
              <div className="text-[11px] font-bold text-rose-800">{t('dex.bestCombo')}</div>
            </div>
            <div className="rounded-2xl border border-emerald-200 bg-emerald-50/80 p-3 text-center">
              <Award className="mx-auto h-5 w-5 text-emerald-600" />
              <div className="mt-1 text-lg font-black text-slate-900">
                {earnedBadgesSet.size} / {WORTMON_BADGES.length}
              </div>
              <div className="text-[11px] font-bold text-emerald-800">{t('dex.badges')}</div>
            </div>
          </div>
      </section>

      {/* Element Egg Incubators */}
      <section className="rounded-3xl border-2 border-slate-200 bg-white p-5 shadow-sm">
        <div className="mb-3.5 flex items-center justify-between">
          <div>
            <h3 className="text-base font-black text-slate-900">{t('dex.eggsTitle')}</h3>
            <p className="text-xs font-medium text-slate-500">{t('dex.eggsBody')}</p>
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {eggStatuses.map((status) => {
            const theme = ELEMENT_META[status.egg.element];
            return (
              <div
                key={status.egg.id}
                className={`flex flex-col rounded-2xl border-2 p-3.5 ${theme.cardBg} ${theme.cardBorder}`}
              >
                <div className="flex items-center gap-3">
                  <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl bg-white/85 shadow-sm">
                    <img
                      src={status.egg.imagePath}
                      alt={t(`dex.egg.${status.egg.element}`)}
                      className={`h-12 w-12 object-contain ${
                        !status.allHatched && status.progressPct >= 75 ? 'animate-bounce' : ''
                      }`}
                    />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-sm font-black text-slate-900">
                      {t(`dex.egg.${status.egg.element}`)}
                    </div>
                    <div className="text-[11px] font-bold text-slate-600">
                      {t('dex.hatchedCount', {
                        have: status.hatchedCount,
                        total: status.totalCount,
                      })}
                    </div>
                  </div>
                </div>

                <div className="mt-3">
                  <div className="flex items-center justify-between text-[11px] font-bold text-slate-700">
                    <span>
                      {status.allHatched ? t('dex.allHatched') : t('dex.randomMon')}
                    </span>
                    <span className="tabular-nums">
                      {status.allHatched
                        ? '100 %'
                        : `${status.currentCount} / ${status.nextThreshold}`}
                    </span>
                  </div>
                  <div className="mt-1 h-2 w-full overflow-hidden rounded-full bg-white/80">
                    <div
                      className={`h-full rounded-full transition-all duration-500 ${theme.barBg}`}
                      style={{ width: `${status.progressPct}%` }}
                    />
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Gym Badges / Orden */}
      <section className="rounded-3xl border-2 border-slate-200 bg-white p-5 shadow-sm">
        <h3 className="text-base font-black text-slate-900">{t('dex.badgesTitle')}</h3>
        <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {WORTMON_BADGES.map((badge) => {
            const earned = earnedBadgesSet.has(badge.id);
            return (
              <div
                key={badge.id}
                className={`flex items-center gap-3 rounded-2xl border-2 p-3 transition ${
                  earned
                    ? `bg-gradient-to-br ${badge.accentClass}`
                    : 'border-slate-200 bg-slate-50/80'
                }`}
              >
                <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl bg-white/90 shadow-sm">
                  <img
                    src={badge.imagePath}
                    alt={t(`dex.badge.${badge.id.replace('badge-', '')}.name`)}
                    className={`h-12 w-12 object-contain transition ${
                      earned ? '' : 'opacity-25 brightness-0'
                    }`}
                  />
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span className="truncate text-sm font-black text-slate-900">
                      {t(`dex.badge.${badge.id.replace('badge-', '')}.name`)}
                    </span>
                    {earned && (
                      <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
                    )}
                  </div>
                  <p className="mt-0.5 text-[11px] leading-snug text-slate-600">
                    {t(`dex.badge.${badge.id.replace('badge-', '')}.desc`)}
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      </section>
      </>
      )}

      {/* Wort-Dex Filter & 1-Slot-Per-WortMon Grid */}
      {pane === 'worts' && (
      <section className="rounded-3xl border-2 border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap gap-2">
            {(
              [
                { id: 'all', label: t('dex.filterAll', { n: totalLines }) },
                { id: 'der', label: t('dex.filterDer') },
                { id: 'die', label: t('dex.filterDie') },
                { id: 'das', label: t('dex.filterDas') },
                { id: 'gram', label: t('dex.filterGram') },
              ] as { id: ElementFilter; label: string }[]
            ).map((tab) => {
              const active = elementFilter === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    playTap();
                    setElementFilter(tab.id);
                  }}
                  className={`rounded-xl border-b-2 px-3.5 py-1.5 text-xs font-extrabold transition cursor-pointer ${
                    active
                      ? 'border-indigo-700 bg-indigo-600 text-white shadow-sm'
                      : 'border-slate-200 bg-slate-100 text-slate-700 hover:bg-slate-200'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-bold text-slate-600">
            <input
              type="checkbox"
              checked={onlyUnlocked}
              onChange={(e) => setOnlyUnlocked(e.target.checked)}
              className="h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
            />
            {t('dex.onlyUnlocked', { n: hatchedLineCount })}
          </label>
        </div>

        {filteredLines.length === 0 ? (
          <div className="mt-6 rounded-2xl border-2 border-dashed border-slate-200 bg-slate-50 px-6 py-10 text-center">
            <p className="text-sm font-bold text-slate-600">
              {t('dex.emptyTitle')}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              {t('dex.emptyBody')}
            </p>
          </div>
        ) : (
          <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
            {filteredLines.map((line) => (
              <WortMonLineCard
                key={line.lineId}
                line={line}
                unlockedSet={unlockedSet}
                activeBuddyId={activeBuddy?.id ?? null}
                lineXp={getLineEvoXp(line.lineId, progress)}
                onOpenModal={(openedLine, stageIdx) =>
                  setSelectedModal({ line: openedLine, stageIdx })
                }
              />
            ))}
          </div>
        )}
      </section>
      )}

      {/* Wort-Dex detail dialog: portaled so it stays in the viewport */}
      {selectedModal && selectedCreature && selectedProgress && createPortal(
        <div className="fixed inset-0 z-[80] flex items-center justify-center overflow-hidden p-4">
          <div
            className="absolute inset-0 bg-slate-950/65 backdrop-blur-sm"
            onClick={() => setSelectedModal(null)}
          />
          <div
            role="dialog"
            aria-modal="true"
            className="relative z-10 max-h-full w-full max-w-lg overflow-y-auto overscroll-contain rounded-3xl border-2 border-white bg-white shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            {(() => {
              const { line, stageIdx } = selectedModal;
              const unlocked = unlockedSet.has(selectedCreature.id);
              const isBuddy = activeBuddy?.id === selectedCreature.id;
              const theme = ELEMENT_META[selectedCreature.element];

              return (
                <>
                  {/* Modal Header */}
                  <div className={`sticky top-0 z-10 bg-gradient-to-r ${theme.gradientBg} px-5 py-4 text-white`}>
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <span className="rounded-full bg-white/20 px-2.5 py-0.5 text-xs font-extrabold">
                          #{String(line.lineDexNumber).padStart(2, '0')}
                        </span>
                        <span className="text-xs font-extrabold uppercase tracking-wider">
                          {t(`dex.element.${selectedCreature.element}`)} · {t('dex.stageSlash', { stage: selectedCreature.stage })}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => setSelectedModal(null)}
                        className="rounded-full bg-white/20 p-1.5 text-white transition hover:bg-white/30 cursor-pointer"
                        aria-label={t('dash.close')}
                      >
                        <X className="h-4 w-4" />
                      </button>
                    </div>
                  </div>

                  {/* Swipeable Hero Carousel */}
                  <div
                    className={`relative flex flex-col items-center px-6 py-5 text-center select-none ${theme.cardBg}`}
                    onTouchStart={(e) => {
                      modalTouchStartXRef.current = e.touches[0]?.clientX ?? null;
                    }}
                    onTouchEnd={(e) => {
                      if (modalTouchStartXRef.current === null) return;
                      const endX = e.changedTouches[0]?.clientX ?? modalTouchStartXRef.current;
                      const dx = endX - modalTouchStartXRef.current;
                      modalTouchStartXRef.current = null;
                      if (Math.abs(dx) >= 36) {
                        playTap();
                        shiftModalStage(dx < 0 ? 1 : -1);
                      }
                    }}
                  >
                    <div className="relative flex w-full items-center justify-center">
                      <button
                        type="button"
                        onClick={() => {
                          playTap();
                          shiftModalStage(-1);
                        }}
                        aria-label={t('dex.prevStage')}
                        className="absolute left-0 flex h-10 w-10 items-center justify-center rounded-full border border-slate-200 bg-white/90 text-slate-600 shadow-sm transition hover:bg-white hover:text-slate-900 cursor-pointer"
                      >
                        <ChevronLeft className="h-5 w-5" />
                      </button>

                      <div className="flex h-44 w-44 items-center justify-center rounded-full bg-white/90 shadow-inner ring-4 ring-white">
                        <img
                          src={selectedCreature.imagePath}
                          alt={unlocked ? selectedCreature.name : t('dex.unknown')}
                          className={`h-36 w-36 object-contain transition-all duration-200 ${
                            unlocked ? 'drop-shadow-lg' : 'opacity-25 brightness-0'
                          }`}
                        />
                      </div>

                      <button
                        type="button"
                        onClick={() => {
                          playTap();
                          shiftModalStage(1);
                        }}
                        aria-label={t('dex.nextStage')}
                        className="absolute right-0 flex h-10 w-10 items-center justify-center rounded-full border border-slate-200 bg-white/90 text-slate-600 shadow-sm transition hover:bg-white hover:text-slate-900 cursor-pointer"
                      >
                        <ChevronRight className="h-5 w-5" />
                      </button>
                    </div>

                    {/* Stage Indicator Pills */}
                    <div className="mt-3 flex items-center gap-2">
                      {line.stages.map((st, idx) => {
                        const stUnlocked = unlockedSet.has(st.id);
                        const active = idx === stageIdx;
                        return (
                          <button
                            key={st.id}
                            type="button"
                            onClick={() => {
                              playTap();
                              setSelectedModal({ line, stageIdx: idx });
                            }}
                            className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-extrabold transition cursor-pointer ${
                              active
                                ? `${theme.barBg} text-white shadow-xs`
                                : stUnlocked
                                  ? 'bg-white/90 text-slate-700 hover:bg-white'
                                  : 'bg-white/60 text-slate-400 hover:bg-white/80'
                            }`}
                          >
                            {!stUnlocked && <Lock className="h-3 w-3" />}
                            <span>{t('dex.stageN', { n: st.stage })}</span>
                          </button>
                        );
                      })}
                    </div>

                    <h3 className="mt-3 text-2xl font-black text-slate-900">
                      {unlocked ? selectedCreature.name : t('dex.lockedName')}
                    </h3>
                    <p className="mt-1.5 max-w-sm text-sm text-slate-600">
                      {unlocked
                        ? creatureDescription(selectedCreature, lang)
                        : t('dex.lockedHint')}
                    </p>

                    {/* Active Buddy Button */}
                    {unlocked && (
                      <button
                        type="button"
                        onClick={() => {
                          playTap();
                          onSelectBuddy(selectedCreature.id);
                        }}
                        disabled={isBuddy}
                        className={`mt-4 inline-flex items-center gap-2 rounded-2xl border-b-4 px-5 py-2.5 text-sm font-extrabold text-white transition active:translate-y-0.5 active:border-b-0 disabled:opacity-75 cursor-pointer ${theme.buttonBg}`}
                      >
                        <Star className="h-4 w-4 fill-current" />
                        {isBuddy ? t('dex.buddyActive') : t('dex.buddyPick')}
                      </button>
                    )}
                  </div>

                  {/* Details Section */}
                  <div className="space-y-5 p-5">
                    {/* Unlock / Evolution Progress */}
                    <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
                      <div className="flex items-center justify-between text-xs font-extrabold text-slate-700">
                        <span>
                          {selectedCreature.stage === 1
                            ? t('dex.hatchRule')
                            : t('dex.evoProgress')}
                        </span>
                        <span className={unlocked ? 'text-emerald-600' : 'text-indigo-600'}>
                          {unlocked ? t('dex.unlockedBang') : `${selectedProgress.currentPct} %`}
                        </span>
                      </div>
                      <p className="mt-1 text-xs font-semibold text-slate-600">
                        {formatUnlockRule(selectedCreature, lang)}
                      </p>
                      <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-slate-200">
                        <div
                          className={`h-full rounded-full transition-all ${
                            unlocked ? 'bg-emerald-500' : theme.barBg
                          }`}
                          style={{ width: `${selectedProgress.currentPct}%` }}
                        />
                      </div>
                      <div className="mt-1.5 text-[11px] font-bold text-slate-500">
                        {selectedProgress.progressText}
                        {!selectedProgress.prerequisiteMet && selectedCreature.stage > 1
                          ? ` · ${t('dex.needPrev')}`
                          : ''}
                      </div>
                    </div>

                    {/* Guarded Words / Skills */}
                    {selectedGuardedVocab.length > 0 && (
                      <div>
                        <div className="mb-2 text-xs font-extrabold uppercase tracking-wider text-slate-500">
                          {t('dex.guardedWords')}
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                          {selectedGuardedVocab.map((word) => {
                            const rec = progress.vocab[word.id];
                            const mastered =
                              rec && rec.seen > 0 && rec.correct / rec.seen >= 0.8;
                            return (
                              <button
                                key={word.id}
                                type="button"
                                onClick={() => speakGerman(word.deFull)}
                                className={`inline-flex items-center gap-1.5 rounded-xl border px-2.5 py-1 text-xs font-bold transition hover:shadow-sm cursor-pointer ${
                                  mastered
                                    ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                                    : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                                }`}
                                title={t('dex.listen', { de: word.deFull, es: word.es })}
                              >
                                <Volume2 className="h-3 w-3 opacity-70" />
                                <span>{word.deFull}</span>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </div>
                </>
              );
            })()}
          </div>
        </div>,
        document.body
      )}
    </div>
  );
}
