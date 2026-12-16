import { useMemo } from 'react';
import { Printer, X } from 'lucide-react';
import { ALL_FREE_A2_VOCAB } from '../data/freeVocabPack';
import { VOCAB_CATEGORIES } from '../data/germanVocab';
import { useI18n } from '../i18n';
import type { PracticePack } from '../types/practicePack';
import { playTap } from '../utils/sfx';
import {
  loadAllPackProgress,
  type AppSettings,
  type PackProgressData,
  type SkillMasteryRecord,
  type VocabMasteryRecord,
} from '../utils/storage';
import { getTrainerLevelInfo } from '../wortmon/progression';

interface GlobalProgressReportProps {
  packs: PracticePack[];
  settings: AppSettings;
  previewOpen: boolean;
  onClosePreview: () => void;
}

interface ProblemTypeRow {
  id: string;
  labelEs: string;
  labelDe: string;
  attempts: number;
  correct: number;
  accuracyPct: number;
}

interface CategoryStatRow {
  id: string;
  label: string;
  totalWords: number;
  practicedWords: number;
  masteredWords: number;
  accuracyPct: number;
}

/** A word is understood only after several correct answers, not a single sighting. */
const UNDERSTOOD_MIN_CORRECT = 3;
const UNDERSTOOD_MIN_ACCURACY = 0.8;

function isWordUnderstood(rec: VocabMasteryRecord | undefined): boolean {
  if (!rec || rec.correct < UNDERSTOOD_MIN_CORRECT || rec.seen <= 0) return false;
  return rec.correct / rec.seen >= UNDERSTOOD_MIN_ACCURACY;
}

const PROBLEM_TYPE_BUCKETS: Array<{
  id: string;
  labelEs: string;
  labelDe: string;
  match: (skillId: string) => boolean;
}> = [
  {
    id: 'article',
    labelEs: 'Artículos (der / die / das)',
    labelDe: 'Artikel (der / die / das)',
    match: (s) => s.includes('article'),
  },
  {
    id: 'plural',
    labelEs: 'Plurales',
    labelDe: 'Pluralformen',
    match: (s) => s.includes('plural'),
  },
  {
    id: 'translation',
    labelEs: 'Traducción (DE ↔ ES)',
    labelDe: 'Übersetzung (DE ↔ ES)',
    match: (s) => s.includes('translation'),
  },
  {
    id: 'matching',
    labelEs: 'Emparejar palabras',
    labelDe: 'Wort-Zuordnung',
    match: (s) => s.includes('matching'),
  },
  {
    id: 'context',
    labelEs: 'Vocabulario en contexto / Huecos',
    labelDe: 'Wortschatz im Kontext / Lückentext',
    match: (s) => s.includes('context') || s.includes('cloze'),
  },
  {
    id: 'categorization',
    labelEs: 'Categorías y familias de palabras',
    labelDe: 'Wortfelder & Kategorien',
    match: (s) => s.includes('categor') || s.includes('odd'),
  },
  {
    id: 'grammar',
    labelEs: 'Gramática (verbos, casos, frases)',
    labelDe: 'Grammatik (Verben, Fälle, Satzbau)',
    match: (s) => s.includes('grammar') || s.includes('verb') || s.includes('modal') || s.includes('perfekt') || s.includes('satz') || s.includes('capital'),
  },
  {
    id: 'reading',
    labelEs: 'Comprensión lectora',
    labelDe: 'Leseverstehen',
    match: (s) => s.includes('reading'),
  },
  {
    id: 'writing',
    labelEs: 'Expresión escrita / Oral',
    labelDe: 'Schreiben & Sprechen',
    match: (s) => s.includes('writing') || s.includes('oral'),
  },
];

function formatHumanDuration(totalSec: number, lang: 'es' | 'de'): string {
  const mins = Math.round(totalSec / 60);
  if (mins < 1) return lang === 'de' ? '< 1 Min.' : '< 1 min';
  if (mins < 60) return lang === 'de' ? `${mins} Min.` : `${mins} min`;
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return lang === 'de' ? `${h} Std. ${m} Min.` : `${h} h ${m} min`;
}

export function GlobalProgressReport({
  packs,
  settings,
  previewOpen,
  onClosePreview,
}: GlobalProgressReportProps) {
  const { lang, t } = useI18n();

  const summary = useMemo(() => {
    const allProgress: Record<string, PackProgressData> = loadAllPackProgress();
    const progressList = Object.values(allProgress);

    let totalXp = 0;
    let totalStudySec = 0;
    let totalSessions = 0;
    const uniqueCreatures = new Set<string>();
    const combinedSkills: Record<string, SkillMasteryRecord> = {};
    const combinedVocab: Record<string, VocabMasteryRecord> = {};

    for (const p of progressList) {
      totalXp += p.wortmon.xp;
      totalStudySec += p.totalStudySec;
      totalSessions += p.sessions.length;
      for (const cid of p.wortmon.unlockedCreatures) {
        uniqueCreatures.add(cid);
      }
      for (const [skillId, rec] of Object.entries(p.skills)) {
        const key = skillId.toLowerCase();
        const prev = combinedSkills[key];
        combinedSkills[key] = {
          attempts: (prev?.attempts ?? 0) + rec.attempts,
          correct: (prev?.correct ?? 0) + rec.correct,
        };
      }
      for (const [vocabId, rec] of Object.entries(p.vocab)) {
        const prev = combinedVocab[vocabId];
        combinedVocab[vocabId] = {
          seen: (prev?.seen ?? 0) + rec.seen,
          correct: (prev?.correct ?? 0) + rec.correct,
          streak: Math.max(prev?.streak ?? 0, rec.streak),
          box: Math.max(prev?.box ?? 1, rec.box) as 1 | 2 | 3 | 4,
        };
      }
    }

    // 1. Problem-type breakdown
    const problemTypes: ProblemTypeRow[] = PROBLEM_TYPE_BUCKETS.map((bucket) => {
      let attempts = 0;
      let correct = 0;
      for (const [skillId, rec] of Object.entries(combinedSkills)) {
        if (bucket.match(skillId)) {
          attempts += rec.attempts;
          correct += rec.correct;
        }
      }
      return {
        id: bucket.id,
        labelEs: bucket.labelEs,
        labelDe: bucket.labelDe,
        attempts,
        correct,
        accuracyPct: attempts > 0 ? Math.round((correct / attempts) * 100) : 0,
      };
    });

    // 2. Category breakdown (combine Free A2 Vocab + all loaded packs' vocab)
    const vocabCatalogByCat = new Map<
      string,
      { labelDe: string; labelEs: string; vocabIds: Set<string> }
    >();

    for (const cat of VOCAB_CATEGORIES) {
      vocabCatalogByCat.set(cat.id, {
        labelDe: cat.labelDe,
        labelEs: cat.labelEs,
        vocabIds: new Set<string>(),
      });
    }

    for (const item of ALL_FREE_A2_VOCAB) {
      const bucket = vocabCatalogByCat.get(item.category);
      if (bucket) bucket.vocabIds.add(item.id);
    }

    for (const pack of packs) {
      for (const item of pack.vocabulary) {
        let bucket = vocabCatalogByCat.get(item.category);
        if (!bucket) {
          bucket = {
            labelDe: item.categoryLabelDe || item.category,
            labelEs: item.categoryLabelDe || item.category,
            vocabIds: new Set<string>(),
          };
          vocabCatalogByCat.set(item.category, bucket);
        }
        bucket.vocabIds.add(item.id);
      }
    }

    const categories: CategoryStatRow[] = [];
    for (const [catId, info] of vocabCatalogByCat.entries()) {
      if (info.vocabIds.size === 0) continue;
      let practicedWords = 0;
      let masteredWords = 0;
      let totalSeen = 0;
      let totalCorrect = 0;
      for (const vid of info.vocabIds) {
        const rec = combinedVocab[vid];
        if (rec && rec.seen > 0) {
          practicedWords += 1;
          totalSeen += rec.seen;
          totalCorrect += rec.correct;
          if (isWordUnderstood(rec)) {
            masteredWords += 1;
          }
        }
      }
      categories.push({
        id: catId,
        label: lang === 'de' ? info.labelDe : info.labelEs,
        totalWords: info.vocabIds.size,
        practicedWords,
        masteredWords,
        accuracyPct: totalSeen > 0 ? Math.round((totalCorrect / totalSeen) * 100) : 0,
      });
    }

    // Sort practiced categories first, then alphabetically
    categories.sort((a, b) => {
      if (b.practicedWords !== a.practicedWords) return b.practicedWords - a.practicedWords;
      return a.label.localeCompare(b.label);
    });

    const levelInfo = getTrainerLevelInfo(totalXp);
    const catalogWords = categories.reduce((sum, cat) => sum + cat.totalWords, 0);
    const understoodWords = categories.reduce((sum, cat) => sum + cat.masteredWords, 0);
    const seenWords = categories.reduce((sum, cat) => sum + cat.practicedWords, 0);

    return {
      totalXp,
      level: levelInfo.level,
      catalogWords,
      understoodWords,
      seenWords,
      understoodPct: catalogWords > 0 ? Math.round((understoodWords / catalogWords) * 100) : 0,
      totalStudySec,
      totalSessions,
      uniqueCreaturesCount: uniqueCreatures.size,
      problemTypes,
      categories,
    };
  }, [packs, lang, previewOpen]);

  const printedDate = new Date().toLocaleDateString(lang === 'de' ? 'de-DE' : 'es-ES', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });

  const reportBody = (
    <div className="global-pdf-report bg-white text-slate-900 space-y-4">
      {/* Header */}
      <div className="flex items-start justify-between gap-4 pb-3 border-b-2 border-slate-800">
        <div className="space-y-1">
          <div className="text-[10px] font-extrabold uppercase tracking-wider text-slate-500">
            WortMon Practice Arcade · {t('report.subtitle')}
          </div>
          <h1 className="font-display text-xl font-bold text-slate-900 leading-tight">
            {t('report.title')}
          </h1>
          <div className="flex flex-wrap gap-x-4 gap-y-0.5 text-xs font-semibold text-slate-700">
            <span>
              <strong className="text-slate-900">{t('report.student')}:</strong>{' '}
              {settings.studentName.trim() || '—'}
            </span>
            {settings.className.trim() && (
              <span>
                <strong className="text-slate-900">{t('report.class')}:</strong>{' '}
                {settings.className.trim()}
              </span>
            )}
            <span>
              <strong className="text-slate-900">{t('report.date')}:</strong> {printedDate}
            </span>
          </div>
        </div>

        {/* Summary KPI Box */}
        <div className="grid grid-cols-2 gap-1.5 shrink-0 text-center">
          <div className="px-2.5 py-1.5 rounded-xl bg-amber-50 border border-amber-200">
            <div className="text-[9px] font-extrabold uppercase text-amber-800">
              {t('report.xp')}
            </div>
            <div className="font-display text-base font-bold text-slate-900">
              {summary.totalXp}
            </div>
          </div>
          <div className="px-2.5 py-1.5 rounded-xl bg-sky-50 border border-sky-200">
            <div className="text-[9px] font-extrabold uppercase text-sky-800">
              {t('report.wortmons')}
            </div>
            <div className="font-display text-base font-bold text-slate-900">
              {summary.uniqueCreaturesCount}/36
            </div>
          </div>
          <div className="px-2.5 py-1 rounded-xl bg-slate-50 border border-slate-200 text-[10px] font-bold text-slate-700">
            {t('report.studyTime')}: {formatHumanDuration(summary.totalStudySec, lang)}
          </div>
          <div className="px-2.5 py-1 rounded-xl bg-slate-50 border border-slate-200 text-[10px] font-bold text-slate-700">
            {t('report.sessions')}: {summary.totalSessions}
          </div>
        </div>
      </div>

      {/* 1. Problem Types Table */}
      <div className="printable-avoid-break">
        <h2 className="font-display text-sm font-bold text-slate-900 uppercase tracking-wide mb-1.5">
          {t('report.byProblemType')}
        </h2>
        <table className="w-full border-collapse text-xs">
          <thead>
            <tr className="bg-slate-100 text-slate-700 border-y border-slate-300">
              <th className="text-left py-1.5 px-2 font-extrabold">{t('report.colType')}</th>
              <th className="text-center py-1.5 px-2 font-extrabold w-24">
                {t('report.colAttempts')}
              </th>
              <th className="text-center py-1.5 px-2 font-extrabold w-16">
                {t('report.colAccuracy')}
              </th>
              <th className="text-left py-1.5 px-2 font-extrabold w-36">
                {t('report.colMastery')}
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200">
            {summary.problemTypes.map((row) => {
              const barColor =
                row.attempts === 0
                  ? 'bg-slate-200'
                  : row.accuracyPct >= 80
                    ? 'bg-emerald-500'
                    : row.accuracyPct >= 55
                      ? 'bg-amber-400'
                      : 'bg-rose-400';
              return (
                <tr key={row.id}>
                  <td className="py-1.5 px-2 font-bold text-slate-800">
                    {lang === 'de' ? row.labelDe : row.labelEs}
                  </td>
                  <td className="py-1.5 px-2 text-center font-semibold text-slate-600 tabular-nums">
                    {row.attempts > 0 ? `${row.correct} / ${row.attempts}` : '—'}
                  </td>
                  <td className="py-1.5 px-2 text-center font-extrabold text-slate-800 tabular-nums">
                    {row.attempts > 0 ? `${row.accuracyPct}%` : '—'}
                  </td>
                  <td className="py-1.5 px-2">
                    <div className="h-2 w-full rounded-full bg-slate-100 overflow-hidden border border-slate-200">
                      <div
                        className={`h-full rounded-full ${barColor}`}
                        style={{ width: `${row.attempts > 0 ? row.accuracyPct : 0}%` }}
                      />
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* 2. Categories Table */}
      <div className="printable-avoid-break">
        <h2 className="font-display text-sm font-bold text-slate-900 uppercase tracking-wide mb-1.5">
          {t('report.byCategory')}
        </h2>
        <div className="mb-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2">
          <div className="font-display text-sm font-bold text-emerald-950">
            {t('report.understoodHeadline', {
              pct: summary.understoodPct,
              n: summary.understoodWords,
              total: summary.catalogWords,
            })}
          </div>
          <p className="mt-0.5 text-[11px] font-semibold leading-snug text-emerald-900/80">
            {t('report.understoodSeen', { seen: summary.seenWords })}. {t('report.understoodRule')}
          </p>
        </div>
        <div className="grid grid-cols-2 gap-x-4 gap-y-1">
          {summary.categories.map((cat) => {
            const share =
              cat.totalWords > 0 ? Math.round((cat.masteredWords / cat.totalWords) * 100) : 0;
            const barColor =
              cat.masteredWords === 0
                ? 'bg-slate-300'
                : share >= 70
                  ? 'bg-emerald-500'
                  : share >= 30
                    ? 'bg-amber-400'
                    : 'bg-sky-400';
            return (
              <div
                key={cat.id}
                className="py-1 px-2 rounded-lg bg-slate-50 border border-slate-200/80 space-y-1"
              >
                <div className="flex items-center justify-between gap-2 text-[11px]">
                  <span className="font-bold text-slate-800 truncate">{cat.label}</span>
                  <span className="font-extrabold text-slate-700 tabular-nums shrink-0">
                    {t('report.catMastered', {
                      mastered: cat.masteredWords,
                      total: cat.totalWords,
                    })}
                  </span>
                </div>
                <div className="h-1.5 w-full rounded-full bg-white overflow-hidden border border-slate-200">
                  <div
                    className={`h-full rounded-full ${barColor}`}
                    style={{ width: `${share}%` }}
                  />
                </div>
                <div className="text-[10px] font-semibold text-slate-500">
                  {t('report.catMeta', {
                    seen: cat.practicedWords,
                    pct: cat.practicedWords > 0 ? cat.accuracyPct : 0,
                  })}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Signature Footer */}
      <div className="pt-3 border-t border-slate-300 flex items-end justify-between gap-6 text-[10px] text-slate-500 font-semibold printable-avoid-break">
        <div>
          WortMon Practice Arcade · Lv.{summary.level} · {printedDate}
        </div>
        <div className="w-56 text-right">
          <div className="border-b border-slate-400 h-5 mb-1" />
          <span>{t('report.signature')}</span>
        </div>
      </div>
    </div>
  );

  return (
    <>
      <style>{`
        @page {
          size: A4 portrait;
          margin: 10mm 12mm;
        }
        @media print {
          body {
            background: #ffffff !important;
            background-image: none !important;
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
          }
          body * {
            visibility: hidden !important;
          }
          .global-pdf-print-root,
          .global-pdf-print-root * {
            visibility: visible !important;
          }
          .global-pdf-print-root {
            display: block !important;
            position: absolute !important;
            left: 0 !important;
            top: 0 !important;
            width: 100% !important;
            padding: 0 !important;
            margin: 0 !important;
            background: #ffffff !important;
          }
          .printable-avoid-break {
            break-inside: avoid !important;
            page-break-inside: avoid !important;
          }
        }
      `}</style>

      {/* Hidden print-only mount when preview modal is closed */}
      {!previewOpen && (
        <div className="hidden print:block global-pdf-print-root">{reportBody}</div>
      )}

      {/* Interactive Preview Modal */}
      {previewOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-3 sm:p-6 backdrop-blur-sm print:static print:bg-white print:p-0"
          onClick={onClosePreview}
        >
          <div
            className="relative w-full max-w-3xl max-h-[90vh] flex flex-col overflow-hidden rounded-3xl border-2 border-white bg-white shadow-2xl print:max-h-none print:border-none print:shadow-none"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Action Bar */}
            <div className="flex items-center justify-between gap-3 px-5 py-3.5 bg-slate-900 text-white print:hidden">
              <div className="font-display font-bold text-base sm:text-lg truncate">
                {t('report.title')}
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    playTap();
                    window.print();
                  }}
                  className="arcade-btn inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-900 font-extrabold text-xs sm:text-sm border-2 border-amber-500 border-b-4 cursor-pointer"
                >
                  <Printer className="w-4 h-4" />
                  {t('report.printNow')}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    playTap();
                    onClosePreview();
                  }}
                  aria-label={t('dash.close')}
                  className="p-2 rounded-xl bg-white/15 hover:bg-white/25 text-white cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Scrollable Report Body */}
            <div className="p-5 sm:p-7 overflow-y-auto global-pdf-print-root">
              {reportBody}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
