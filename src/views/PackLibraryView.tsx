import { useState } from 'react';
import {
  BookOpen,
  Clock,
  GraduationCap,
  Layers,
  Play,
  Sparkles,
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
import { computeReadinessScore, loadPackProgress } from '../utils/storage';

interface PackLibraryViewProps {
  packs: PracticePack[];
  loading: boolean;
  loadErrors: string[];
  onSelectPack: (pack: PracticePack, destination: 'spiele' | 'pruefung') => void;
  onSelectFreeVocab: (category: VocabCategoryId) => void;
}

export function PackLibraryView({
  packs,
  loading,
  loadErrors,
  onSelectPack,
  onSelectFreeVocab,
}: PackLibraryViewProps) {
  const { lang, t } = useI18n();
  const [selectedCategory, setSelectedCategory] = useState<VocabCategoryId>('all');

  const freeVocabProgress = loadPackProgress(FREE_VOCAB_PACK_ID);
  const selectedWordCount =
    selectedCategory === 'all'
      ? ALL_FREE_A2_VOCAB.length
      : (FREE_VOCAB_CATEGORY_COUNTS[selectedCategory] ?? 0);

  return (
    <div className="max-w-5xl mx-auto space-y-8 animate-pop-in">
      {/* Hero Banner */}
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-sky-500 via-indigo-500 to-amber-500 p-7 sm:p-10 text-white shadow-xl">
        <div className="relative z-10 max-w-2xl space-y-3">
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/20 backdrop-blur-xs text-xs font-extrabold uppercase tracking-wider">
            <Sparkles className="w-3.5 h-3.5" /> {t('lib.kicker')}
          </span>
          <h1 className="font-display text-3xl sm:text-5xl font-bold leading-tight">
            {t('lib.heroTitle')}
          </h1>
          <p className="text-white/90 font-semibold text-base sm:text-lg">{t('lib.heroBody')}</p>
        </div>
      </div>

      {/* Errors if any */}
      {loadErrors.length > 0 && (
        <div className="p-4 rounded-2xl bg-rose-50 border-2 border-rose-200 text-rose-800 text-sm font-bold space-y-1">
          {loadErrors.map((e, i) => (
            <p key={i}>{e}</p>
          ))}
        </div>
      )}

      {/* Pack Grid */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-2xl font-bold text-slate-800">
            {t('lib.packsTitle', { n: packs.length })}
          </h2>
        </div>

        {loading ? (
          <div className="grid sm:grid-cols-2 gap-4">
            {[1, 2].map((n) => (
              <div
                key={n}
                className="h-52 rounded-3xl bg-white/80 border-2 border-slate-200 animate-pulse"
              />
            ))}
          </div>
        ) : packs.length === 0 ? (
          <div className="p-8 rounded-3xl bg-white border-2 border-slate-200 text-center text-slate-500 font-bold">
            {t('lib.empty')}
          </div>
        ) : (
          <div className="grid sm:grid-cols-2 gap-5">
            {packs.map((pack) => {
              const progress = loadPackProgress(pack.id);
              const readiness = computeReadinessScore(pack, progress);
              const isDeutsch = pack.subject === 'deutsch';

              return (
                <article
                  key={pack.id}
                  className="group text-left bg-white rounded-3xl border-2 border-slate-200 border-b-4 hover:border-sky-300 p-6 shadow-sm hover:shadow-md flex flex-col justify-between gap-4"
                >
                  <div className="space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-extrabold ${
                          isDeutsch
                            ? 'bg-amber-100 text-amber-800'
                            : 'bg-sky-100 text-sky-800'
                        }`}
                      >
                        <GraduationCap className="w-3.5 h-3.5" />
                        {isDeutsch ? t('lib.subjectDeutsch') : t('lib.subjectMath')} ·{' '}
                        {t('lib.grade', { n: pack.grade })}
                      </span>
                      <span className="text-xs font-bold text-slate-400">{pack.date}</span>
                    </div>

                    <div>
                      <h3 className="font-display text-2xl font-bold text-slate-800 group-hover:text-sky-600 transition">
                        {pack.title}
                      </h3>
                      {pack.subtitle && (
                        <p className="text-sm font-semibold text-slate-500 mt-0.5">
                          {pack.subtitle}
                        </p>
                      )}
                    </div>

                    <div className="flex flex-wrap gap-2 text-xs font-bold text-slate-600">
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-slate-100">
                        <BookOpen className="w-3.5 h-3.5 text-sky-500" />
                        {t('lib.tasks', { n: pack.questionCount })}
                      </span>
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-slate-100">
                        {t('lib.points', { n: pack.totalPoints })}
                      </span>
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-slate-100">
                        <Clock className="w-3.5 h-3.5 text-amber-500" />
                        {t('lib.minutes', { n: pack.estimatedMinutes })}
                      </span>
                      {pack.vocabulary.length > 0 && (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-emerald-50 text-emerald-700">
                          {t('lib.vocab', { n: pack.vocabulary.length })}
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="space-y-2 pt-2 border-t border-slate-100">
                    <div className="flex items-center justify-between text-xs font-extrabold">
                      <span className="text-slate-500">{t('lib.readiness')}</span>
                      <span className="text-emerald-600">{readiness}%</span>
                    </div>
                    <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
                      <div
                        className="h-full bg-gradient-to-r from-sky-400 to-emerald-500 rounded-full transition-all"
                        style={{ width: `${readiness}%` }}
                      />
                    </div>
                    <div className="flex items-center justify-between pt-1">
                      <span className="text-xs font-bold text-slate-400">{pack.school}</span>
                    </div>
                    <div className="grid grid-cols-2 gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => {
                          playTap();
                          onSelectPack(pack, 'spiele');
                        }}
                        className="arcade-btn inline-flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl bg-sky-500 hover:bg-sky-400 text-white font-extrabold text-sm border-2 border-sky-600 border-b-4 cursor-pointer"
                      >
                        <Play className="w-4 h-4 fill-current" /> {t('lib.startPlay')}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          playTap();
                          onSelectPack(pack, 'pruefung');
                        }}
                        className="arcade-btn inline-flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl bg-white hover:bg-rose-50 text-rose-700 font-extrabold text-sm border-2 border-rose-200 border-b-4 cursor-pointer"
                      >
                        {t('lib.startExam')}
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* Free A2 Vocabulary Arcade Card */}
      <section className="rounded-3xl bg-gradient-to-br from-emerald-50 via-white to-sky-50 border-2 border-emerald-200 border-b-4 p-6 sm:p-7 shadow-sm space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-2 max-w-2xl">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-100 text-emerald-800 text-xs font-extrabold">
                <Layers className="w-3.5 h-3.5" />
                {t('lib.freeVocabKicker', { cats: VOCAB_CATEGORIES.length })}
              </span>
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-sky-100 text-sky-800 text-xs font-extrabold">
                {t('lib.vocab', { n: ALL_FREE_A2_VOCAB.length })}
              </span>
              {(freeVocabProgress.wortmon.xp > 0 ||
                freeVocabProgress.wortmon.unlockedCreatures.length > 0) && (
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-amber-100 text-amber-800 text-xs font-extrabold">
                  <Zap className="w-3.5 h-3.5 text-amber-500 fill-amber-500" />
                  {t('lib.freeVocabProgress', {
                    xp: freeVocabProgress.wortmon.xp,
                    hatched: freeVocabProgress.wortmon.unlockedCreatures.length,
                  })}
                </span>
              )}
            </div>
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-slate-800">
              {t('lib.freeVocabTitle')}
            </h2>
            <p className="text-sm font-semibold text-slate-600">{t('lib.freeVocabBody')}</p>
          </div>

          <button
            type="button"
            onClick={() => {
              playTap();
              onSelectFreeVocab(selectedCategory);
            }}
            className="arcade-btn inline-flex items-center justify-center gap-2 px-5 py-3 rounded-2xl bg-emerald-500 hover:bg-emerald-400 text-white font-extrabold text-sm border-2 border-emerald-600 border-b-4 cursor-pointer shrink-0"
          >
            <Play className="w-4 h-4 fill-current" />
            {t('lib.freeVocabStart', { n: selectedWordCount })}
          </button>
        </div>

        {/* 17-Category Picker */}
        <div className="space-y-2.5 pt-2 border-t border-emerald-100">
          <div className="text-xs font-extrabold uppercase tracking-wider text-slate-500">
            {t('lib.freeVocabPickLabel')}
          </div>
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
              const secondaryLabel = lang === 'de' ? cat.labelEs : cat.labelDe;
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
                    className={`hidden sm:inline font-semibold ${
                      active ? 'text-white/80' : 'text-slate-400'
                    }`}
                  >
                    · {secondaryLabel}
                  </span>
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
    </div>
  );
}
