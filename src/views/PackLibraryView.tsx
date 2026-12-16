import { useState } from 'react';
import {
  BookOpen,
  Clock,
  Compass,
  GraduationCap,
  Layers,
  MapPin,
  Play,
  Sparkles,
  Swords,
  Zap,
} from 'lucide-react';
import {
  ALL_FREE_A2_VOCAB,
  FREE_VOCAB_CATEGORY_COUNTS,
  FREE_VOCAB_PACK_ID,
} from '../data/freeVocabPack';
import { VOCAB_CATEGORIES, type VocabCategoryId } from '../data/germanVocab';
import { useI18n } from '../i18n';
import type { PracticePack } from '../types/practicePack';
import { playTap } from '../utils/sfx';
import { computeReadinessScore, loadPackProgress, type AppSettings } from '../utils/storage';
import { HomeToolsFooter } from '../components/HomeToolsFooter';

interface PackLibraryViewProps {
  packs: PracticePack[];
  loading: boolean;
  loadErrors: string[];
  settings: AppSettings;
  onSelectPack: (pack: PracticePack, destination: 'spiele' | 'pruefung') => void;
  onSelectFreeVocab: (category: VocabCategoryId) => void;
  onProgressImported: (nextSettings: AppSettings) => void;
  onOpenReportPreview: () => void;
  onQuickPrintReport: () => void;
}

const STARTER_EGGS = [
  { src: '/creatures/egg-der.png', alt: 'der' },
  { src: '/creatures/egg-die.png', alt: 'die' },
  { src: '/creatures/egg-das.png', alt: 'das' },
  { src: '/creatures/egg-gram.png', alt: 'gram' },
];

export function PackLibraryView({
  packs,
  loading,
  loadErrors,
  settings,
  onSelectPack,
  onSelectFreeVocab,
  onProgressImported,
  onOpenReportPreview,
  onQuickPrintReport,
}: PackLibraryViewProps) {
  const { lang, t } = useI18n();
  const [selectedCategory, setSelectedCategory] = useState<VocabCategoryId>('all');

  const freeVocabProgress = loadPackProgress(FREE_VOCAB_PACK_ID);
  const selectedWordCount =
    selectedCategory === 'all'
      ? ALL_FREE_A2_VOCAB.length
      : (FREE_VOCAB_CATEGORY_COUNTS[selectedCategory] ?? 0);

  const primaryPack = packs[0] ?? null;

  return (
    <div className="max-w-5xl mx-auto space-y-8 animate-pop-in">
      {/* Interactive WortMon World Map Hero */}
      <section className="relative overflow-hidden rounded-[2rem] border-4 border-white shadow-xl bg-sky-200">
        <div className="relative aspect-[16/10] sm:aspect-[16/9] min-h-[300px] sm:min-h-[380px] w-full overflow-hidden">
          <img
            src="/art/world-map-hero.png"
            alt={t('lib.mapTitle')}
            className="w-full h-full object-cover object-center select-none"
          />

          {/* Subtle bottom scrim only so the artwork stays bright and vivid */}
          <div className="pointer-events-none absolute inset-x-0 bottom-0 h-36 sm:h-40 bg-gradient-to-t from-slate-950/75 via-slate-900/30 to-transparent" />

          {/* Top-right floating Egg Squad pill (over open sky so castle stays clear) */}
          <div className="absolute top-3 right-3 sm:top-4 sm:right-4 z-10 inline-flex items-center gap-2 px-3 py-1.5 rounded-2xl bg-white/90 backdrop-blur-md shadow-md border-2 border-white">
            <div className="flex -space-x-1.5">
              {STARTER_EGGS.map((egg) => (
                <img
                  key={egg.alt}
                  src={egg.src}
                  alt={egg.alt}
                  className="w-6 h-6 sm:w-7 sm:h-7 object-contain drop-shadow-xs"
                />
              ))}
            </div>
            <span className="text-xs font-extrabold text-slate-800">
              {t('lib.mapPinLagoon')}
            </span>
          </div>

          {/* Interactive Map Pin 1: Castle / Primary Pack */}
          {primaryPack && (
            <button
              type="button"
              onClick={() => {
                playTap();
                onSelectPack(primaryPack, 'spiele');
              }}
              className="group absolute left-[4%] sm:left-[6%] top-[35%] sm:top-[37%] z-10 flex items-center gap-1.5 sm:gap-2 px-2.5 sm:px-3.5 py-1.5 sm:py-2 rounded-2xl bg-white/95 hover:bg-amber-50 text-slate-900 border-2 border-amber-400 border-b-4 shadow-lg transition-transform hover:scale-105 cursor-pointer"
            >
              <img
                src="/creatures/gram-a1.png"
                alt="WortMon"
                className="w-8 h-8 sm:w-11 sm:h-11 object-contain -my-2 drop-shadow-md animate-float-slow"
              />
              <div className="text-left leading-tight">
                <div className="flex items-center gap-1 text-[10px] font-extrabold uppercase tracking-wide text-amber-600">
                  <MapPin className="w-3 h-3 fill-amber-400 text-amber-600" />
                  {t('lib.mapPinCastle')}
                </div>
                <div className="font-display font-bold text-xs sm:text-sm text-slate-800">
                  {primaryPack.title}
                </div>
              </div>
            </button>
          )}

          {/* Lagoon Floating Mascots (ambient life on the map) */}
          <div className="pointer-events-none hidden sm:flex items-end gap-1 absolute left-[48%] top-[44%] -translate-x-1/2 z-10">
            <img
              src="/creatures/der-a1.png"
              alt="der WortMon"
              className="w-12 h-12 md:w-14 md:h-14 object-contain drop-shadow-lg animate-float-gentle"
            />
            <img
              src="/creatures/das-a1.png"
              alt="das WortMon"
              className="w-11 h-11 md:w-13 md:h-13 object-contain drop-shadow-lg animate-float-slow"
              style={{ animationDelay: '0.8s' }}
            />
          </div>

          {/* Interactive Map Pin 2: Balloon Pavilion / Vocab Arcade */}
          <button
            type="button"
            onClick={() => {
              playTap();
              onSelectFreeVocab(selectedCategory);
            }}
            className="group absolute right-[4%] sm:right-[5%] top-[49%] sm:top-[50%] z-10 flex items-center gap-1.5 sm:gap-2 px-2.5 sm:px-3.5 py-1.5 sm:py-2 rounded-2xl bg-white/95 hover:bg-emerald-50 text-slate-900 border-2 border-emerald-400 border-b-4 shadow-lg transition-transform hover:scale-105 cursor-pointer"
          >
            <img
              src="/creatures/die-a1.png"
              alt="WortMon"
              className="w-8 h-8 sm:w-11 sm:h-11 object-contain -my-2 drop-shadow-md animate-float-gentle"
            />
            <div className="text-left leading-tight">
              <div className="flex items-center gap-1 text-[10px] font-extrabold uppercase tracking-wide text-emerald-600">
                <Sparkles className="w-3 h-3" />
                {t('lib.mapPinArcade')}
              </div>
              <div className="font-display font-bold text-xs sm:text-sm text-slate-800">
                {t('lib.vocab', { n: ALL_FREE_A2_VOCAB.length })}
              </div>
            </div>
          </button>

          {/* Compact Bottom Overlay Dock */}
          <div className="absolute inset-x-0 bottom-0 z-10 p-4 sm:p-6 flex flex-wrap items-end justify-between gap-3">
            <div className="space-y-0.5 text-white drop-shadow-sm">
              <h1 className="font-display text-2xl sm:text-4xl font-bold leading-none tracking-tight">
                {t('lib.mapTitle')}
              </h1>
              <p className="text-white/95 font-bold text-xs sm:text-base">
                {t('lib.mapSubtitle')}
              </p>
            </div>

            {primaryPack && (
              <button
                type="button"
                onClick={() => {
                  playTap();
                  onSelectPack(primaryPack, 'spiele');
                }}
                className="arcade-btn inline-flex items-center gap-2 px-5 py-2.5 sm:px-6 sm:py-3 rounded-2xl bg-amber-400 hover:bg-amber-300 text-slate-900 font-display font-bold text-sm sm:text-base border-2 border-amber-500 border-b-4 shadow-lg cursor-pointer"
              >
                <Play className="w-4 h-4 sm:w-5 sm:h-5 fill-current" />
                {t('lib.mapQuickPlay')}
              </button>
            )}
          </div>
        </div>
      </section>

      {/* Errors if any */}
      {loadErrors.length > 0 && (
        <div className="p-4 rounded-2xl bg-rose-50 border-2 border-rose-200 text-rose-800 text-sm font-bold space-y-1">
          {loadErrors.map((e, i) => (
            <p key={i}>{e}</p>
          ))}
        </div>
      )}

      {/* Adventure Islands (Practice Packs) */}
      <section className="space-y-4">
        <div className="flex items-center gap-2.5">
          <span className="w-9 h-9 rounded-2xl bg-sky-100 text-sky-600 flex items-center justify-center">
            <Compass className="w-5 h-5" />
          </span>
          <h2 className="font-display text-2xl font-bold text-slate-800">
            {t('lib.packsTitle', { n: packs.length })}
          </h2>
        </div>

        {loading ? (
          <div className="grid sm:grid-cols-2 gap-5">
            {[1, 2].map((n) => (
              <div
                key={n}
                className="h-80 rounded-3xl bg-white/80 border-2 border-slate-200 animate-pulse"
              />
            ))}
          </div>
        ) : packs.length === 0 ? (
          <div className="p-8 rounded-3xl bg-white border-2 border-slate-200 text-center text-slate-500 font-bold">
            {t('lib.empty')}
          </div>
        ) : (
          <div className={`grid gap-6 ${packs.length === 1 ? 'grid-cols-1' : 'sm:grid-cols-2'}`}>
            {packs.map((pack, idx) => {
              const progress = loadPackProgress(pack.id);
              const readiness = computeReadinessScore(pack, progress);
              const isDeutsch = pack.subject === 'deutsch';
              const isSingle = packs.length === 1;
              const mascotSrc =
                idx % 2 === 0 ? '/creatures/gram-a1.png' : '/creatures/der-a1.png';

              return (
                <article
                  key={pack.id}
                  className={`group overflow-hidden bg-white rounded-[1.75rem] border-2 border-slate-200 border-b-4 hover:border-sky-300 shadow-sm hover:shadow-xl transition-all flex flex-col justify-between ${
                    isSingle ? 'sm:flex-row' : ''
                  }`}
                >
                  {/* Illustrated Level Artwork Header */}
                  <div
                    className={`relative overflow-hidden bg-sky-100 shrink-0 ${
                      isSingle ? 'h-48 sm:h-auto sm:w-1/2 min-h-[220px]' : 'h-44 sm:h-48 w-full'
                    }`}
                  >
                    <img
                      src="/art/island-exam-quest.png"
                      alt={pack.title}
                      className="w-full h-full object-cover object-center transition-transform duration-500 group-hover:scale-105"
                    />
                    <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-slate-900/45 via-transparent to-slate-900/15" />

                    {/* Top badges */}
                    <div className="absolute top-3 inset-x-3 flex items-center justify-between gap-2">
                      <span
                        className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-extrabold shadow-sm backdrop-blur-xs ${
                          isDeutsch
                            ? 'bg-amber-100/95 text-amber-900'
                            : 'bg-sky-100/95 text-sky-900'
                        }`}
                      >
                        <GraduationCap className="w-3.5 h-3.5" />
                        {isDeutsch ? t('lib.subjectDeutsch') : t('lib.subjectMath')} ·{' '}
                        {t('lib.grade', { n: pack.grade })}
                      </span>

                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white/95 text-emerald-700 text-xs font-extrabold shadow-sm">
                        <Sparkles className="w-3 h-3 text-emerald-500" />
                        {readiness}%
                      </span>
                    </div>

                    {/* Floating Mascot */}
                    <img
                      src={mascotSrc}
                      alt="WortMon"
                      className="pointer-events-none absolute right-3 bottom-1 w-20 h-20 sm:w-24 sm:h-24 object-contain drop-shadow-lg animate-float-slow"
                    />
                  </div>

                  {/* Clean, Scannable Body */}
                  <div className="p-5 sm:p-6 flex-1 flex flex-col justify-between gap-4">
                    <div className="space-y-3">
                      <div>
                        <h3 className="font-display text-2xl font-bold text-slate-800 group-hover:text-sky-600 transition leading-tight">
                          {pack.title}
                        </h3>
                        {pack.subtitle && (
                          <p className="text-sm font-semibold text-slate-500 mt-0.5">
                            {pack.subtitle}
                          </p>
                        )}
                      </div>

                      <div className="flex flex-wrap gap-2 text-xs font-extrabold text-slate-600">
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-sky-50 text-sky-800">
                          <BookOpen className="w-3.5 h-3.5 text-sky-500" />
                          {t('lib.tasks', { n: pack.questionCount })}
                        </span>
                        {pack.vocabulary.length > 0 && (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-emerald-50 text-emerald-800">
                            <Sparkles className="w-3.5 h-3.5 text-emerald-500" />
                            {t('lib.vocab', { n: pack.vocabulary.length })}
                          </span>
                        )}
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-amber-50 text-amber-800">
                          <Clock className="w-3.5 h-3.5 text-amber-500" />
                          {t('lib.minutes', { n: pack.estimatedMinutes })}
                        </span>
                      </div>
                    </div>

                    <div className="space-y-3">
                      {/* Progress bar */}
                      <div className="space-y-1">
                        <div className="flex items-center justify-between text-xs font-extrabold">
                          <span className="text-slate-400">{t('lib.readiness')}</span>
                          <span className="text-emerald-600">{readiness}%</span>
                        </div>
                        <div className="h-2.5 rounded-full bg-slate-100 overflow-hidden">
                          <div
                            className="h-full bg-gradient-to-r from-sky-400 via-teal-400 to-emerald-500 rounded-full transition-all"
                            style={{ width: `${readiness}%` }}
                          />
                        </div>
                      </div>

                      {/* Action Buttons */}
                      <div className="grid grid-cols-2 gap-2.5">
                        <button
                          type="button"
                          onClick={() => {
                            playTap();
                            onSelectPack(pack, 'spiele');
                          }}
                          className="arcade-btn inline-flex items-center justify-center gap-1.5 py-3 px-4 rounded-2xl bg-sky-500 hover:bg-sky-400 text-white font-display font-bold text-base border-2 border-sky-600 border-b-4 cursor-pointer shadow-sm"
                        >
                          <Play className="w-4 h-4 fill-current" /> {t('lib.startPlay')}
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            playTap();
                            onSelectPack(pack, 'pruefung');
                          }}
                          className="arcade-btn inline-flex items-center justify-center gap-1.5 py-3 px-4 rounded-2xl bg-white hover:bg-rose-50 text-rose-700 font-display font-bold text-base border-2 border-rose-200 border-b-4 cursor-pointer"
                        >
                          <Swords className="w-4 h-4" /> {t('lib.startExam')}
                        </button>
                      </div>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* Free A2 Vocabulary Treasure Island */}
      <section className="overflow-hidden rounded-[1.75rem] bg-white border-2 border-emerald-200 border-b-4 shadow-sm">
        {/* Illustrated Vocab Market Banner */}
        <div className="relative h-44 sm:h-52 w-full overflow-hidden bg-emerald-100">
          <img
            src="/art/island-vocab-arcade.png"
            alt={t('lib.freeVocabTitle')}
            className="w-full h-full object-cover object-center"
          />
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-slate-950/70 via-slate-900/15 to-transparent" />

          {/* Top badges */}
          <div className="absolute top-3 left-3 sm:top-4 sm:left-5 flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/95 text-emerald-800 text-xs font-extrabold shadow-sm">
              <Layers className="w-3.5 h-3.5 text-emerald-600" />
              {t('lib.freeVocabKicker', { cats: VOCAB_CATEGORIES.length })}
            </span>
            {(freeVocabProgress.wortmon.xp > 0 ||
              freeVocabProgress.wortmon.unlockedCreatures.length > 0) && (
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-amber-100/95 text-amber-900 text-xs font-extrabold shadow-sm">
                <Zap className="w-3.5 h-3.5 text-amber-500 fill-amber-500" />
                {t('lib.freeVocabProgress', {
                  xp: freeVocabProgress.wortmon.xp,
                  hatched: freeVocabProgress.wortmon.unlockedCreatures.length,
                })}
              </span>
            )}
          </div>

          {/* Floating WortMon Duo */}
          <div className="pointer-events-none hidden sm:flex items-end gap-1 absolute right-5 top-3">
            <img
              src="/creatures/das-a1.png"
              alt="das WortMon"
              className="w-20 h-20 object-contain drop-shadow-lg animate-float-slow"
            />
            <img
              src="/creatures/die-a1.png"
              alt="die WortMon"
              className="w-20 h-20 object-contain drop-shadow-lg animate-float-gentle"
            />
          </div>

          {/* Bottom title + Play CTA */}
          <div className="absolute inset-x-0 bottom-0 p-4 sm:p-5 flex flex-wrap items-end justify-between gap-3">
            <div className="text-white drop-shadow-sm">
              <h2 className="font-display text-2xl sm:text-3xl font-bold leading-tight">
                {t('lib.freeVocabTitle')}
              </h2>
            </div>

            <button
              type="button"
              onClick={() => {
                playTap();
                onSelectFreeVocab(selectedCategory);
              }}
              className="arcade-btn inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-2xl bg-emerald-500 hover:bg-emerald-400 text-white font-display font-bold text-sm sm:text-base border-2 border-emerald-600 border-b-4 cursor-pointer shadow-lg shrink-0"
            >
              <Play className="w-4 h-4 fill-current" />
              {t('lib.freeVocabStart', { n: selectedWordCount })}
            </button>
          </div>
        </div>

        {/* Clean Single-Language 17-Category Picker */}
        <div className="p-5 sm:p-6 bg-gradient-to-br from-emerald-50/50 via-white to-sky-50/50 space-y-3">
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => {
                playTap();
                setSelectedCategory('all');
              }}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-extrabold border-2 transition cursor-pointer ${
                selectedCategory === 'all'
                  ? 'bg-emerald-500 text-white border-emerald-600 shadow-xs'
                  : 'bg-white text-slate-700 border-slate-200 hover:border-emerald-300 hover:bg-emerald-50/50'
              }`}
            >
              <span>{t('lib.freeVocabAll')}</span>
              <span
                className={`px-1.5 py-0.5 rounded-md text-[10px] ${
                  selectedCategory === 'all'
                    ? 'bg-white/25 text-white'
                    : 'bg-slate-100 text-slate-500'
                }`}
              >
                {ALL_FREE_A2_VOCAB.length}
              </span>
            </button>

            {VOCAB_CATEGORIES.map((cat) => {
              const active = selectedCategory === cat.id;
              const count = FREE_VOCAB_CATEGORY_COUNTS[cat.id] ?? 0;
              const primaryLabel = lang === 'de' ? cat.labelDe : cat.labelEs;
              return (
                <button
                  key={cat.id}
                  type="button"
                  title={`${cat.labelDe} · ${cat.labelEs}`}
                  onClick={() => {
                    playTap();
                    setSelectedCategory(cat.id);
                  }}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-extrabold border-2 transition cursor-pointer ${
                    active
                      ? 'bg-emerald-500 text-white border-emerald-600 shadow-xs'
                      : 'bg-white text-slate-700 border-slate-200 hover:border-emerald-300 hover:bg-emerald-50/50'
                  }`}
                >
                  <span>{primaryLabel}</span>
                  <span
                    className={`px-1.5 py-0.5 rounded-md text-[10px] ${
                      active
                        ? 'bg-white/25 text-white'
                        : 'bg-slate-100 text-slate-500'
                    }`}
                  >
                    {count}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </section>
      {/* Export / Import Progress, PDF Report & PWA Install Banner */}
      <HomeToolsFooter
        settings={settings}
        onProgressImported={onProgressImported}
        onOpenReportPreview={onOpenReportPreview}
        onQuickPrintReport={onQuickPrintReport}
      />

      <p className="flex items-center justify-center gap-2 pt-1 pb-2 text-xs font-semibold text-slate-400 select-none print:hidden">
        <img
          src="/art/frau-chimbo.png"
          alt=""
          className="h-9 w-auto object-contain"
        />
        <span>
          Powered by <span className="font-extrabold text-slate-500">Frau Chimbo</span>
        </span>
      </p>
    </div>
  );
}
