import { useMemo, useState } from 'react';
import { Award } from 'lucide-react';
import type { PracticePack } from '../types/practicePack';
import type { AppSettings, PackProgressData } from '../utils/storage';
import {
  computePackAnalytics,
  getMasteryStatusLabel,
  getModeDisplayName,
} from '../utils/analytics';

export interface PrintableStudyReportProps {
  pack: PracticePack;
  progress: PackProgressData;
  settings: AppSettings;
  previewMode?: boolean;
}

export function PrintableStudyReport({
  pack,
  progress,
  settings,
  previewMode = false,
}: PrintableStudyReportProps) {
  const [badgeImgFailed, setBadgeImgFailed] = useState(false);

  const analytics = useMemo(
    () => computePackAnalytics(pack, progress),
    [pack, progress]
  );

  const printedDate = useMemo(
    () =>
      new Date().toLocaleDateString('de-DE', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
      }),
    []
  );

  const studentDisplayName = settings.studentName.trim() || 'Nicht angegeben';
  const studentDisplayClass =
    settings.className.trim() || pack.className || `Klasse ${pack.grade}`;

  const readinessColor =
    analytics.readiness.totalScore >= 80
      ? 'text-emerald-700 bg-emerald-50 border-emerald-300'
      : analytics.readiness.totalScore >= 50
        ? 'text-amber-700 bg-amber-50 border-amber-300'
        : 'text-rose-700 bg-rose-50 border-rose-300';

  const writingExcerpt =
    analytics.writing.text.length > 520
      ? `${analytics.writing.text.slice(0, 520).trim()}…`
      : analytics.writing.text;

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
          .printable-study-report,
          .printable-study-report * {
            visibility: visible !important;
          }
          .printable-study-report {
            display: block !important;
            position: absolute !important;
            left: 0 !important;
            top: 0 !important;
            width: 100% !important;
            max-width: none !important;
            margin: 0 !important;
            padding: 0 !important;
            border: none !important;
            box-shadow: none !important;
            background: #ffffff !important;
            color: #0f172a !important;
            font-size: 11px !important;
            line-height: 1.35 !important;
          }
          .printable-avoid-break {
            break-inside: avoid !important;
            page-break-inside: avoid !important;
          }
        }
      `}</style>

      <section
        aria-label="Druckbarer Lernbericht"
        className={`printable-study-report ${
          previewMode
            ? 'block bg-white rounded-2xl border-2 border-slate-300 shadow-lg p-6 sm:p-8 max-w-[210mm] mx-auto text-slate-900'
            : 'hidden print:block bg-white text-slate-900'
        }`}
      >
        {/* 1. HEADER */}
        <div className="flex items-start justify-between gap-4 pb-3 border-b-2 border-slate-800">
          <div className="space-y-1 min-w-0">
            <div className="text-[10px] font-extrabold uppercase tracking-wider text-slate-500">
              WortMon Practice Arcade · Lernbericht für Lehrkraft & Eltern
            </div>
            <h1 className="font-display text-xl font-bold text-slate-900 leading-tight">
              {pack.title}
            </h1>
            <div className="flex flex-wrap gap-x-4 gap-y-0.5 text-xs text-slate-700 font-semibold">
              <span>
                <strong className="text-slate-900">Schüler/in:</strong> {studentDisplayName}
              </span>
              <span>
                <strong className="text-slate-900">Klasse:</strong> {studentDisplayClass}
              </span>
              {pack.school && (
                <span>
                  <strong className="text-slate-900">Schule:</strong> {pack.school}
                </span>
              )}
            </div>
            <div className="flex flex-wrap gap-x-4 gap-y-0.5 text-[11px] text-slate-500 font-semibold">
              <span>Gedruckt am: {printedDate}</span>
              <span>
                Lernzeit gesamt: <strong className="text-slate-700">{analytics.studyTime.formattedHuman}</strong>
              </span>
              <span>
                Durchläufe: <strong className="text-slate-700">{analytics.studyTime.sessionCount}</strong>
              </span>
            </div>
          </div>

          {/* Readiness Score + Gym Badge */}
          <div className="flex items-center gap-2.5 shrink-0">
            {analytics.hasGymBadge && (
              <div className="flex flex-col items-center justify-center px-2.5 py-1.5 rounded-xl border border-amber-300 bg-amber-50 text-center">
                {!badgeImgFailed ? (
                  <img
                    src="/badges/badge-exam.png"
                    alt="Prüfungs-Meister Orden"
                    className="w-11 h-11 object-contain mix-blend-multiply"
                    onError={() => setBadgeImgFailed(true)}
                  />
                ) : (
                  <Award className="w-8 h-8 text-amber-500 my-1" />
                )}
                <span className="text-[9px] font-extrabold text-amber-800 uppercase tracking-wide">
                  Prüfungs-Meister
                </span>
              </div>
            )}

            <div className={`px-3.5 py-2 rounded-xl border-2 text-center ${readinessColor}`}>
              <div className="text-[9px] font-extrabold uppercase tracking-wider opacity-80">
                Prüfungsreife
              </div>
              <div className="font-display text-2xl font-bold leading-none mt-0.5">
                {analytics.readiness.totalScore}%
              </div>
              <div className="text-[9px] font-bold opacity-80 mt-0.5">
                Skills {analytics.readiness.skillAvgPct}% · Vok. {analytics.readiness.vocabMasteredPct}%
              </div>
            </div>
          </div>
        </div>

        {/* 2. SKILL TAG MASTERY TABLE */}
        <div className="mt-4 printable-avoid-break">
          <div className="flex items-center justify-between mb-1.5">
            <h2 className="font-display text-sm font-bold text-slate-900 uppercase tracking-wide">
              1. Kompetenzen (Skill-Tags)
            </h2>
            <span className="text-[10px] font-bold text-slate-500">
              Durchschnitt: {analytics.readiness.skillAvgPct}% · Abdeckung:{' '}
              {analytics.questionCoverage.attemptedCount}/{analytics.questionCoverage.totalQuestions} Aufgaben
            </span>
          </div>

          <table className="w-full border-collapse text-xs">
            <thead>
              <tr className="bg-slate-100 text-slate-700 border-y border-slate-300">
                <th className="text-left py-1.5 px-2 font-extrabold">Kompetenz</th>
                <th className="text-center py-1.5 px-2 font-extrabold w-20">Versuche</th>
                <th className="text-center py-1.5 px-2 font-extrabold w-16">Quote</th>
                <th className="text-left py-1.5 px-2 font-extrabold w-36">Beherrschung</th>
                <th className="text-right py-1.5 px-2 font-extrabold w-24">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {analytics.skills.map((skill) => {
                const barColor =
                  skill.status === 'mastered'
                    ? 'bg-emerald-500'
                    : skill.status === 'in_progress'
                      ? 'bg-amber-400'
                      : 'bg-slate-200';
                const statusBadge =
                  skill.status === 'mastered'
                    ? 'text-emerald-700'
                    : skill.status === 'in_progress'
                      ? 'text-amber-700'
                      : 'text-slate-400';

                return (
                  <tr key={skill.id}>
                    <td className="py-1.5 px-2 font-bold text-slate-800">{skill.label}</td>
                    <td className="py-1.5 px-2 text-center font-semibold text-slate-600">
                      {skill.attempts > 0 ? `${skill.correct} / ${skill.attempts}` : '—'}
                    </td>
                    <td className="py-1.5 px-2 text-center font-extrabold text-slate-800">
                      {skill.attempts > 0 ? `${skill.accuracyPct}%` : '0%'}
                    </td>
                    <td className="py-1.5 px-2">
                      <div className="h-2 w-full rounded-full bg-slate-100 overflow-hidden border border-slate-200">
                        <div
                          className={`h-full rounded-full ${barColor}`}
                          style={{ width: `${skill.attempts > 0 ? skill.accuracyPct : 0}%` }}
                        />
                      </div>
                    </td>
                    <td className={`py-1.5 px-2 text-right font-extrabold text-[10px] ${statusBadge}`}>
                      {getMasteryStatusLabel(skill.status)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {/* 3. VOCABULARY HEATLIST & TOP "NOCH ÜBEN" */}
        {analytics.vocabSummary.total > 0 && (
          <div className="mt-4 printable-avoid-break">
            <div className="flex items-center justify-between mb-1.5">
              <h2 className="font-display text-sm font-bold text-slate-900 uppercase tracking-wide">
                2. Wortschatz &amp; „Noch üben“-Liste
              </h2>
              <div className="flex items-center gap-3 text-[10px] font-bold">
                <span className="text-emerald-700">
                  Sicher: {analytics.vocabSummary.masteredCount}/{analytics.vocabSummary.total}
                </span>
                <span className="text-amber-700">
                  Noch üben: {analytics.vocabSummary.needsReviewCount}
                </span>
                {analytics.vocabSummary.inTestTotal > 0 && (
                  <span className="text-slate-600">
                    Prüfungs-Wortschatz: {analytics.vocabSummary.inTestMasteredCount}/
                    {analytics.vocabSummary.inTestTotal}
                  </span>
                )}
              </div>
            </div>

            {analytics.topNeedsReviewVocab.length === 0 ? (
              <div className="px-3 py-2 rounded-lg bg-emerald-50 border border-emerald-200 text-xs font-bold text-emerald-800">
                Alle Vokabeln dieses Pakets sind sicher beherrscht (≥ 80%)!
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-x-4 gap-y-1 p-2.5 rounded-xl bg-slate-50 border border-slate-200">
                {analytics.topNeedsReviewVocab.slice(0, 10).map((item) => (
                  <div
                    key={item.vocab.id}
                    className="flex items-center justify-between gap-2 text-[11px] py-0.5 border-b border-slate-200/70 last:border-b-0"
                  >
                    <div className="truncate">
                      <span className="font-extrabold text-slate-900">{item.vocab.deFull}</span>
                      <span className="text-slate-400 mx-1">→</span>
                      <span className="font-semibold text-slate-600">{item.vocab.es}</span>
                    </div>
                    <span
                      className={`shrink-0 text-[10px] font-extrabold ${
                        item.seen === 0 ? 'text-slate-400' : 'text-rose-600'
                      }`}
                    >
                      {item.seen === 0 ? 'Neu' : `${item.accuracyPct}%`}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* 4. EXAM SIMULATION & WRITING STUDIO */}
        <div className="mt-4 grid grid-cols-2 gap-3 printable-avoid-break">
          {/* Exam Simulation Best Score */}
          <div className="p-3 rounded-xl border border-slate-300 bg-white space-y-1.5">
            <h2 className="font-display text-xs font-bold text-slate-900 uppercase tracking-wide">
              3. Prüfungssimulation &amp; Modi
            </h2>
            {analytics.examBest.taken ? (
              <div className="space-y-0.5">
                <div className="text-sm font-extrabold text-slate-900">
                  Bestes Ergebnis: {analytics.examBest.bestEarnedPoints} /{' '}
                  {analytics.examBest.bestTotalPoints} Punkte ({analytics.examBest.bestScorePct}%)
                </div>
                <div className="text-[10px] font-semibold text-slate-500">
                  {analytics.examBest.attemptsCount}{' '}
                  {analytics.examBest.attemptsCount === 1 ? 'Simulation' : 'Simulationen'} absolviert
                  {analytics.examBest.bestDate
                    ? ` · Bestleistung am ${new Date(analytics.examBest.bestDate).toLocaleDateString('de-DE')}`
                    : ''}
                </div>
              </div>
            ) : (
              <p className="text-xs font-semibold text-slate-500">
                Noch keine Prüfungssimulation absolviert.
              </p>
            )}

            <div className="pt-1 border-t border-slate-100 text-[10px] text-slate-600 font-semibold">
              <strong className="text-slate-800">Genutzte Modi:</strong>{' '}
              {analytics.studyTime.uniqueModes.length > 0
                ? analytics.studyTime.uniqueModes.map((mode) => getModeDisplayName(mode)).join(', ')
                : 'Noch keine abgeschlossenen Runden'}
            </div>
          </div>

          {/* Writing Studio Word Count & Draft */}
          <div className="p-3 rounded-xl border border-slate-300 bg-white space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-xs font-bold text-slate-900 uppercase tracking-wide">
                4. Schreib-Werkstatt (Entwurf)
              </h2>
              {analytics.writing.hasDraft && (
                <span className="text-[10px] font-extrabold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                  {analytics.writing.wordCount} Wörter
                </span>
              )}
            </div>

            {analytics.writing.hasDraft && writingExcerpt ? (
              <p className="text-[10.5px] text-slate-700 whitespace-pre-line leading-snug bg-slate-50 p-2 rounded-lg border border-slate-200">
                {writingExcerpt}
              </p>
            ) : (
              <p className="text-xs font-semibold text-slate-500">
                Noch kein Schreibentwurf in diesem Paket gespeichert.
              </p>
            )}
          </div>
        </div>

        {/* 5. FOOTER / SIGNATURE LINE */}
        <div className="mt-5 pt-3 border-t border-slate-300 flex items-end justify-between gap-6 text-[10px] text-slate-500 font-semibold printable-avoid-break">
          <div>
            WortMon Practice Arcade · Stand: {printedDate} · XP: {progress.wortmon.xp} · Best Combo:{' '}
            {progress.wortmon.comboBest}×
          </div>
          <div className="w-56 text-right">
            <div className="border-b border-slate-400 h-5 mb-1" />
            <span>Unterschrift Lehrkraft / Eltern</span>
          </div>
        </div>
      </section>
    </>
  );
}
