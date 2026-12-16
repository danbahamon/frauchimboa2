import { useMemo, useState } from 'react';
import {
  Award,
  BookOpen,
  CheckCircle2,
  Clock,
  Eye,
  EyeOff,
  FileText,
  GraduationCap,
  Printer,
  Search,
  Sparkles,
  Swords,
  Target,
  TrendingUp,
  User,
  Volume2,
} from 'lucide-react';
import type { PracticePack } from '../types/practicePack';
import {
  formatDuration,
  saveSettings,
  type AppSettings,
  type PackProgressData,
} from '../utils/storage';
import {
  computePackAnalytics,
  getMasteryStatusLabel,
  getModeDisplayName,
} from '../utils/analytics';
import { playTap } from '../utils/sfx';
import { speakGerman } from '../utils/tts';
import { PrintableStudyReport } from '../components/PrintableStudyReport';

export interface AnalyticsViewProps {
  pack: PracticePack;
  progress: PackProgressData;
  settings: AppSettings;
  onUpdateSettings: (next: AppSettings) => void;
  onStartSmartDrill?: () => void;
}

type VocabFilter = 'all' | 'needs_review' | 'mastered' | 'in_test';

function getArticleBadgeClasses(article?: string): string {
  switch (article) {
    case 'der':
      return 'bg-sky-100 text-sky-800 border-sky-200';
    case 'die':
    case 'die (Pl.)':
      return 'bg-rose-100 text-rose-800 border-rose-200';
    case 'das':
      return 'bg-emerald-100 text-emerald-800 border-emerald-200';
    default:
      return 'bg-amber-100 text-amber-800 border-amber-200';
  }
}

export function AnalyticsView({
  pack,
  progress,
  settings,
  onUpdateSettings,
  onStartSmartDrill,
}: AnalyticsViewProps) {
  const [vocabFilter, setVocabFilter] = useState<VocabFilter>('all');
  const [vocabQuery, setVocabQuery] = useState('');
  const [showPrintPreview, setShowPrintPreview] = useState(false);
  const [badgeImgFailed, setBadgeImgFailed] = useState(false);

  const analytics = useMemo(
    () => computePackAnalytics(pack, progress),
    [pack, progress]
  );

  const filteredVocab = useMemo(() => {
    const q = vocabQuery.trim().toLowerCase();
    return analytics.vocabHeatlist.filter((item) => {
      if (vocabFilter === 'needs_review' && item.status === 'mastered') return false;
      if (vocabFilter === 'mastered' && item.status !== 'mastered') return false;
      if (vocabFilter === 'in_test' && !item.vocab.inTest) return false;
      if (q) {
        const hay =
          `${item.vocab.deFull} ${item.vocab.es} ${item.vocab.categoryLabelDe}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [analytics.vocabHeatlist, vocabFilter, vocabQuery]);

  const handleFieldUpdate = (field: 'studentName' | 'className', value: string) => {
    const next = { ...settings, [field]: value };
    saveSettings(next);
    onUpdateSettings(next);
  };

  const handlePrint = () => {
    playTap();
    window.print();
  };

  const readinessHeadline =
    analytics.readiness.totalScore >= 80
      ? 'Prüfungsreif!'
      : analytics.readiness.totalScore >= 55
        ? 'Auf gutem Weg!'
        : analytics.readiness.totalScore > 0
          ? 'Weiter trainieren!'
          : 'Starte deine erste Runde!';

  return (
    <div className="space-y-6">
      {/* 1. STUDENT PROFILE & PRINT ACTION BAR */}
      <div className="bg-white rounded-3xl border-2 border-slate-200 p-5 sm:p-6 shadow-sm space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-sky-100 text-sky-800 text-xs font-extrabold mb-1.5">
              <TrendingUp className="w-3.5 h-3.5" /> Lernstand &amp; Lehrerbericht
            </span>
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-slate-800">
              Dein Fortschritt in „{pack.title}“
            </h2>
            <p className="text-sm font-semibold text-slate-500 mt-0.5">
              Trage deinen Namen und deine Klasse ein, um einen sauberen A4-Lernbericht zu drucken.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {onStartSmartDrill && (
              <button
                type="button"
                onClick={() => {
                  playTap();
                  onStartSmartDrill();
                }}
                className="arcade-btn inline-flex items-center gap-2 px-4 py-3 rounded-2xl bg-violet-500 hover:bg-violet-400 text-white font-extrabold text-sm border-2 border-violet-600 border-b-4 cursor-pointer"
              >
                <Target className="w-4 h-4" /> Schwächen-Trainer
              </button>
            )}

            <button
              type="button"
              onClick={() => {
                playTap();
                setShowPrintPreview((v) => !v);
              }}
              className="arcade-btn inline-flex items-center gap-1.5 px-4 py-3 rounded-2xl bg-white hover:bg-slate-50 text-slate-700 font-extrabold text-sm border-2 border-slate-200 border-b-4 cursor-pointer"
            >
              {showPrintPreview ? (
                <>
                  <EyeOff className="w-4 h-4" /> Vorschau schließen
                </>
              ) : (
                <>
                  <Eye className="w-4 h-4" /> Vorschau
                </>
              )}
            </button>

            <button
              type="button"
              onClick={handlePrint}
              className="arcade-btn inline-flex items-center gap-2 px-5 py-3 rounded-2xl bg-amber-400 hover:bg-amber-300 text-slate-900 font-extrabold text-sm border-2 border-amber-500 border-b-4 shadow-sm cursor-pointer"
            >
              <Printer className="w-4 h-4" /> Lernbericht drucken / PDF
            </button>
          </div>
        </div>

        {/* Student Name & Class Editor */}
        <div className="grid sm:grid-cols-2 gap-3 pt-1">
          <label className="block space-y-1">
            <span className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wide text-slate-500">
              <User className="w-3.5 h-3.5" /> Name (für den Lernbericht)
            </span>
            <input
              type="text"
              value={settings.studentName}
              onChange={(e) => handleFieldUpdate('studentName', e.target.value)}
              placeholder="Vor- und Nachname eingeben..."
              className="w-full px-4 py-2.5 rounded-2xl border-2 border-slate-200 focus:border-amber-400 focus:outline-none text-sm font-bold text-slate-800 bg-slate-50/60 focus:bg-white transition"
            />
          </label>

          <label className="block space-y-1">
            <span className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wide text-slate-500">
              <GraduationCap className="w-3.5 h-3.5" /> Klasse
            </span>
            <input
              type="text"
              value={settings.className}
              onChange={(e) => handleFieldUpdate('className', e.target.value)}
              placeholder={pack.className || `z.B. ${pack.grade}a`}
              className="w-full px-4 py-2.5 rounded-2xl border-2 border-slate-200 focus:border-amber-400 focus:outline-none text-sm font-bold text-slate-800 bg-slate-50/60 focus:bg-white transition"
            />
          </label>
        </div>
      </div>

      {/* Optional On-Screen Print Preview */}
      {showPrintPreview && (
        <div className="space-y-3 animate-pop-in">
          <div className="flex items-center justify-between px-1">
            <span className="text-xs font-extrabold uppercase tracking-wide text-slate-500">
              A4-Druckvorschau (1 Seite)
            </span>
            <button
              type="button"
              onClick={handlePrint}
              className="inline-flex items-center gap-1.5 text-xs font-extrabold text-amber-700 hover:underline cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" /> Jetzt drucken / als PDF speichern
            </button>
          </div>
          <PrintableStudyReport
            pack={pack}
            progress={progress}
            settings={settings}
            previewMode
          />
        </div>
      )}

      {/* Hidden Print-Only Mount when preview is closed */}
      {!showPrintPreview && (
        <PrintableStudyReport
          pack={pack}
          progress={progress}
          settings={settings}
          previewMode={false}
        />
      )}

      {/* 2. READINESS SCORE HERO & KPI STRIP */}
      <div className="grid lg:grid-cols-3 gap-4">
        {/* Readiness Score Card */}
        <div className="lg:col-span-2 bg-gradient-to-br from-emerald-50 via-white to-sky-50 rounded-3xl border-2 border-emerald-200 p-6 flex flex-col justify-between gap-5">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="space-y-1">
              <span className="inline-block px-3 py-1 rounded-full bg-emerald-500 text-white text-xs font-extrabold">
                {readinessHeadline}
              </span>
              <h3 className="font-display text-2xl font-bold text-slate-800">
                Prüfungsreife-Score
              </h3>
              <p className="text-xs font-semibold text-slate-500">
                Berechnet aus Kompetenzen (50%), Prüfungs-Vokabeln (30%) und Simulation (20%).
              </p>
            </div>

            <div className="flex items-center gap-3">
              {analytics.hasGymBadge && (
                <div className="flex flex-col items-center px-3 py-2 rounded-2xl bg-amber-50 border-2 border-amber-300">
                  {!badgeImgFailed ? (
                    <img
                      src="/badges/badge-exam.png"
                      alt="Prüfungs-Meister Orden"
                      className="w-12 h-12 object-contain mix-blend-multiply"
                      onError={() => setBadgeImgFailed(true)}
                    />
                  ) : (
                    <Award className="w-10 h-10 text-amber-500" />
                  )}
                  <span className="text-[10px] font-extrabold text-amber-800 mt-0.5">
                    Gym-Orden
                  </span>
                </div>
              )}

              <div className="w-24 h-24 rounded-3xl bg-white border-4 border-emerald-400 shadow-sm flex flex-col items-center justify-center">
                <span className="font-display text-3xl font-bold text-emerald-600 leading-none">
                  {analytics.readiness.totalScore}%
                </span>
                <span className="text-[10px] font-extrabold text-slate-400 uppercase mt-1">
                  Bereit
                </span>
              </div>
            </div>
          </div>

          {/* 3-Part Formula Bars */}
          <div className="grid sm:grid-cols-3 gap-3">
            <div className="p-3.5 rounded-2xl bg-white/90 border border-slate-200 space-y-1.5">
              <div className="flex items-center justify-between text-xs font-extrabold">
                <span className="text-slate-600">Kompetenzen (50%)</span>
                <span className="text-sky-700">{analytics.readiness.skillAvgPct}%</span>
              </div>
              <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
                <div
                  className="h-full rounded-full bg-sky-500 transition-all"
                  style={{ width: `${analytics.readiness.skillAvgPct}%` }}
                />
              </div>
            </div>

            <div className="p-3.5 rounded-2xl bg-white/90 border border-slate-200 space-y-1.5">
              <div className="flex items-center justify-between text-xs font-extrabold">
                <span className="text-slate-600">Vokabeln ≥80% (30%)</span>
                <span className="text-emerald-700">{analytics.readiness.vocabMasteredPct}%</span>
              </div>
              <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
                <div
                  className="h-full rounded-full bg-emerald-500 transition-all"
                  style={{ width: `${analytics.readiness.vocabMasteredPct}%` }}
                />
              </div>
            </div>

            <div className="p-3.5 rounded-2xl bg-white/90 border border-slate-200 space-y-1.5">
              <div className="flex items-center justify-between text-xs font-extrabold">
                <span className="text-slate-600">
                  {analytics.readiness.usedCoverageFallback ? 'Abdeckung (20%)' : 'Simulation (20%)'}
                </span>
                <span className="text-amber-700">{analytics.readiness.examOrCoveragePct}%</span>
              </div>
              <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
                <div
                  className="h-full rounded-full bg-amber-400 transition-all"
                  style={{ width: `${analytics.readiness.examOrCoveragePct}%` }}
                />
              </div>
            </div>
          </div>
        </div>

        {/* Study Time & Exam KPI Column */}
        <div className="grid grid-cols-2 lg:grid-cols-1 gap-3">
          <div className="bg-white rounded-3xl border-2 border-slate-200 p-4 flex items-center gap-3.5">
            <div className="w-12 h-12 rounded-2xl bg-sky-100 text-sky-600 flex items-center justify-center shrink-0">
              <Clock className="w-6 h-6" />
            </div>
            <div>
              <div className="text-xs font-extrabold text-slate-400 uppercase">Lernzeit gesamt</div>
              <div className="font-display text-2xl font-bold text-slate-800">
                {analytics.studyTime.formattedHuman}
              </div>
              <div className="text-xs font-semibold text-slate-500">
                {analytics.studyTime.sessionCount}{' '}
                {analytics.studyTime.sessionCount === 1 ? 'Runde' : 'Runden'} abgeschlossen
              </div>
            </div>
          </div>

          <div className="bg-white rounded-3xl border-2 border-slate-200 p-4 flex items-center gap-3.5">
            <div className="w-12 h-12 rounded-2xl bg-rose-100 text-rose-600 flex items-center justify-center shrink-0">
              <Swords className="w-6 h-6" />
            </div>
            <div>
              <div className="text-xs font-extrabold text-slate-400 uppercase">
                Beste Simulation
              </div>
              <div className="font-display text-2xl font-bold text-slate-800">
                {analytics.examBest.taken ? `${analytics.examBest.bestScorePct}%` : '—'}
              </div>
              <div className="text-xs font-semibold text-slate-500">
                {analytics.examBest.taken
                  ? `${analytics.examBest.bestEarnedPoints} / ${analytics.examBest.bestTotalPoints} Punkte`
                  : 'Noch nicht gestartet'}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* 3. PER-SKILL-TAG MASTERY BARS */}
      <div className="bg-white rounded-3xl border-2 border-slate-200 p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="font-display text-xl font-bold text-slate-800">
              Kompetenzen (Skill-Tags)
            </h3>
            <p className="text-xs font-semibold text-slate-500">
              Ab ≥ 80% Genauigkeit gilt ein Skill-Tag als „Sicher“.
            </p>
          </div>
          <span className="px-3 py-1 rounded-full bg-slate-100 text-slate-600 text-xs font-extrabold">
            {analytics.skills.filter((s) => s.status === 'mastered').length} /{' '}
            {analytics.skills.length} sicher
          </span>
        </div>

        {analytics.skills.length === 0 ? (
          <p className="text-sm font-semibold text-slate-500">
            Dieses Paket hat keine Skill-Tags definiert.
          </p>
        ) : (
          <div className="space-y-3.5">
            {analytics.skills.map((skill) => {
              const barColor =
                skill.status === 'mastered'
                  ? 'bg-emerald-500'
                  : skill.status === 'in_progress'
                    ? 'bg-amber-400'
                    : 'bg-slate-200';
              const pillCls =
                skill.status === 'mastered'
                  ? 'bg-emerald-100 text-emerald-800'
                  : skill.status === 'in_progress'
                    ? 'bg-amber-100 text-amber-800'
                    : 'bg-slate-100 text-slate-500';

              return (
                <div
                  key={skill.id}
                  className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-2"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="font-extrabold text-sm text-slate-800">{skill.label}</span>
                      <span className={`px-2 py-0.5 rounded-full text-[11px] font-extrabold ${pillCls}`}>
                        {getMasteryStatusLabel(skill.status)}
                      </span>
                    </div>
                    <div className="text-xs font-extrabold text-slate-600">
                      {skill.attempts > 0
                        ? `${skill.correct} / ${skill.attempts} richtig (${skill.accuracyPct}%)`
                        : `${skill.questionCount} Aufgaben · noch nicht geübt`}
                    </div>
                  </div>
                  <div className="h-2.5 rounded-full bg-white border border-slate-200 overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-300 ${barColor}`}
                      style={{ width: `${skill.attempts > 0 ? skill.accuracyPct : 0}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* 4. VOCABULARY MASTERY HEATLIST */}
      {analytics.vocabSummary.total > 0 && (
        <div className="bg-white rounded-3xl border-2 border-slate-200 p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="font-display text-xl font-bold text-slate-800 flex items-center gap-2">
                <BookOpen className="w-5 h-5 text-emerald-600" /> Wortschatz-Heatlist
              </h3>
              <p className="text-xs font-semibold text-slate-500">
                {analytics.vocabSummary.masteredCount} sicher ·{' '}
                {analytics.vocabSummary.inProgressCount} in Arbeit ·{' '}
                {analytics.vocabSummary.unpracticedCount} noch neu
              </p>
            </div>

            {/* Search Input */}
            <label className="relative flex items-center">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 pointer-events-none" />
              <input
                type="text"
                value={vocabQuery}
                onChange={(e) => setVocabQuery(e.target.value)}
                placeholder="Wort suchen..."
                className="pl-9 pr-3 py-2 rounded-xl border-2 border-slate-200 focus:border-amber-400 focus:outline-none text-xs font-bold text-slate-700 w-44 sm:w-56"
              />
            </label>
          </div>

          {/* Filter Pills */}
          <div className="flex flex-wrap gap-2">
            {(
              [
                { id: 'all', label: `Alle (${analytics.vocabSummary.total})` },
                {
                  id: 'needs_review',
                  label: `Noch üben (${analytics.vocabSummary.needsReviewCount})`,
                },
                { id: 'mastered', label: `Sicher (${analytics.vocabSummary.masteredCount})` },
                { id: 'in_test', label: `Im Test (${analytics.vocabSummary.inTestTotal})` },
              ] as const
            ).map((tab) => {
              const active = vocabFilter === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    playTap();
                    setVocabFilter(tab.id);
                  }}
                  className={`px-3.5 py-1.5 rounded-xl text-xs font-extrabold border-2 transition cursor-pointer ${
                    active
                      ? 'bg-slate-800 border-slate-900 text-white'
                      : 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          {/* Heatlist Grid */}
          {filteredVocab.length === 0 ? (
            <p className="text-sm font-semibold text-slate-500 py-4 text-center">
              Keine Vokabeln für diesen Filter gefunden.
            </p>
          ) : (
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-2.5 max-h-[26rem] overflow-y-auto pr-1">
              {filteredVocab.map((item) => {
                const statusBorder =
                  item.status === 'mastered'
                    ? 'border-emerald-200 bg-emerald-50/40'
                    : item.status === 'in_progress'
                      ? 'border-amber-200 bg-amber-50/40'
                      : 'border-slate-200 bg-slate-50/60';

                return (
                  <div
                    key={item.vocab.id}
                    className={`p-3 rounded-2xl border-2 flex items-start justify-between gap-2 ${statusBorder}`}
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        {item.vocab.article && (
                          <span
                            className={`px-1.5 py-0.5 rounded-md border text-[10px] font-extrabold ${getArticleBadgeClasses(
                              item.vocab.article
                            )}`}
                          >
                            {item.vocab.article}
                          </span>
                        )}
                        <span className="font-extrabold text-sm text-slate-800 truncate">
                          {item.vocab.article ? item.vocab.de : item.vocab.deFull}
                        </span>
                      </div>
                      <p className="text-xs font-semibold text-slate-500 truncate">
                        {item.vocab.es}
                      </p>
                      <div className="flex items-center gap-2 text-[10px] font-extrabold">
                        <span
                          className={
                            item.status === 'mastered'
                              ? 'text-emerald-700'
                              : item.status === 'in_progress'
                                ? 'text-amber-700'
                                : 'text-slate-400'
                          }
                        >
                          {item.seen > 0 ? `${item.accuracyPct}% (${item.correct}/${item.seen})` : 'Neu'}
                        </span>
                        <span className="text-slate-400">· Box {item.box}/4</span>
                        {item.vocab.inTest && (
                          <span className="px-1.5 py-0.2 rounded bg-sky-100 text-sky-700">
                            Test
                          </span>
                        )}
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => speakGerman(item.vocab.deFull)}
                      aria-label={`${item.vocab.deFull} anhören`}
                      className="p-2 rounded-xl bg-white border border-slate-200 text-sky-600 hover:bg-sky-50 shrink-0 cursor-pointer"
                    >
                      <Volume2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* 5. WRITING STUDIO DRAFT & RECENT SESSIONS */}
      <div className="grid md:grid-cols-2 gap-4">
        {/* Writing Studio Draft */}
        <div className="bg-white rounded-3xl border-2 border-slate-200 p-6 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="font-display text-lg font-bold text-slate-800 flex items-center gap-2">
              <FileText className="w-5 h-5 text-amber-500" /> Schreib-Werkstatt
            </h3>
            {analytics.writing.hasDraft && (
              <span className="px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-800 text-xs font-extrabold">
                {analytics.writing.wordCount} Wörter
              </span>
            )}
          </div>
          {analytics.writing.hasDraft ? (
            <div className="space-y-2">
              <p className="text-sm font-medium text-slate-700 whitespace-pre-line bg-slate-50 p-4 rounded-2xl border border-slate-200 max-h-48 overflow-y-auto">
                {analytics.writing.text || 'Entwurf gespeichert (ohne Textvorschau).'}
              </p>
              {analytics.writing.date && (
                <p className="text-xs font-semibold text-slate-400">
                  Gespeichert am {new Date(analytics.writing.date).toLocaleDateString('de-DE')}
                </p>
              )}
            </div>
          ) : (
            <p className="text-sm font-semibold text-slate-500">
              Noch kein Text gespeichert. Wenn du eine Schreibaufgabe im Training, in der Simulation
              oder in der Brief-Werkstatt erledigst, erscheint dein Text automatisch hier und auf
              dem Druckbericht.
            </p>
          )}
        </div>

        {/* Recent Session Log */}
        <div className="bg-white rounded-3xl border-2 border-slate-200 p-6 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="font-display text-lg font-bold text-slate-800 flex items-center gap-2">
              <Sparkles className="w-5 h-5 text-sky-500" /> Letzte Durchläufe
            </h3>
            <span className="text-xs font-extrabold text-slate-400">
              {progress.sessions.length} gesamt
            </span>
          </div>

          {progress.sessions.length === 0 ? (
            <p className="text-sm font-semibold text-slate-500">
              Noch keine abgeschlossenen Runden.
            </p>
          ) : (
            <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
              {progress.sessions.slice(0, 10).map((s, idx) => (
                <div
                  key={`${s.date}-${idx}`}
                  className="flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-2xl bg-slate-50 border border-slate-200 text-xs"
                >
                  <div className="min-w-0">
                    <div className="font-extrabold text-slate-800 truncate">
                      {getModeDisplayName(s.mode)}
                    </div>
                    <div className="text-slate-400 font-semibold">
                      {new Date(s.date).toLocaleDateString('de-DE')} · {formatDuration(s.durationSec)}
                    </div>
                  </div>
                  <span
                    className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-xl font-extrabold shrink-0 ${
                      s.scorePct >= 80
                        ? 'bg-emerald-100 text-emerald-800'
                        : s.scorePct >= 50
                          ? 'bg-amber-100 text-amber-800'
                          : 'bg-rose-100 text-rose-800'
                    }`}
                  >
                    {s.scorePct >= 80 && <CheckCircle2 className="w-3 h-3" />}
                    {s.scorePct}%
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
