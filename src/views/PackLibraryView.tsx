import { useRef, useState } from 'react';
import {
  BookOpen,
  Clock,
  FileJson,
  GraduationCap,
  Play,
  Sparkles,
  Upload,
} from 'lucide-react';
import type { PracticePack } from '../types/practicePack';
import { loadPackFile } from '../utils/packLoader';
import { playTap } from '../utils/sfx';
import { computeReadinessScore, loadPackProgress } from '../utils/storage';

interface PackLibraryViewProps {
  packs: PracticePack[];
  loading: boolean;
  loadErrors: string[];
  onSelectPack: (pack: PracticePack) => void;
  onAddPacks: (newPacks: PracticePack[]) => void;
}

export function PackLibraryView({
  packs,
  loading,
  loadErrors,
  onSelectPack,
  onAddPacks,
}: PackLibraryViewProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [dragging, setDragging] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);

  const handleFiles = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setUploadError(null);
    const collected: PracticePack[] = [];
    for (const file of Array.from(files)) {
      try {
        const parsed = await loadPackFile(file);
        collected.push(...parsed);
      } catch (err) {
        setUploadError(err instanceof Error ? err.message : 'Datei konnte nicht gelesen werden.');
      }
    }
    if (collected.length > 0) {
      onAddPacks(collected);
    }
  };

  return (
    <div className="max-w-5xl mx-auto space-y-8 animate-pop-in">
      {/* Hero Banner */}
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-sky-500 via-indigo-500 to-amber-500 p-7 sm:p-10 text-white shadow-xl">
        <div className="relative z-10 max-w-2xl space-y-3">
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/20 backdrop-blur-xs text-xs font-extrabold uppercase tracking-wider">
            <Sparkles className="w-3.5 h-3.5" /> WortMon Practice Arcade
          </span>
          <h1 className="font-display text-3xl sm:text-5xl font-bold leading-tight">
            Trainiere schlau. Sammle WortMons. Bestehe deine Prüfung!
          </h1>
          <p className="text-white/90 font-semibold text-base sm:text-lg">
            Wähle ein Übungspaket aus oder ziehe eine exportierte{' '}
            <code className="px-1.5 py-0.5 rounded bg-black/20 text-sm">.practice-pack.json</code>{' '}
            Datei hierher.
          </p>
        </div>
      </div>

      {/* Errors if any */}
      {(loadErrors.length > 0 || uploadError) && (
        <div className="p-4 rounded-2xl bg-rose-50 border-2 border-rose-200 text-rose-800 text-sm font-bold space-y-1">
          {uploadError && <p>{uploadError}</p>}
          {loadErrors.map((e, i) => (
            <p key={i}>{e}</p>
          ))}
        </div>
      )}

      {/* Pack Grid */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-2xl font-bold text-slate-800">
            Verfügbare Übungspakete ({packs.length})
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
            Noch keine Pakete gefunden. Lade unten eine JSON-Datei hoch!
          </div>
        ) : (
          <div className="grid sm:grid-cols-2 gap-5">
            {packs.map((pack) => {
              const progress = loadPackProgress(pack.id);
              const readiness = computeReadinessScore(pack, progress);
              const isDeutsch = pack.subject === 'deutsch';

              return (
                <button
                  key={pack.id}
                  type="button"
                  onClick={() => {
                    playTap();
                    onSelectPack(pack);
                  }}
                  className="arcade-btn group text-left bg-white rounded-3xl border-2 border-slate-200 border-b-4 hover:border-sky-300 p-6 shadow-sm hover:shadow-md flex flex-col justify-between gap-4 cursor-pointer"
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
                        {isDeutsch ? 'Deutsch' : 'Mathematik'} · Klasse {pack.grade}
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
                        {pack.questionCount} Aufgaben
                      </span>
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-slate-100">
                        {pack.totalPoints} Punkte
                      </span>
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-slate-100">
                        <Clock className="w-3.5 h-3.5 text-amber-500" />
                        ~{pack.estimatedMinutes} Min.
                      </span>
                      {pack.vocabulary.length > 0 && (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-emerald-50 text-emerald-700">
                          {pack.vocabulary.length} Vokabeln
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="space-y-2 pt-2 border-t border-slate-100">
                    <div className="flex items-center justify-between text-xs font-extrabold">
                      <span className="text-slate-500">Prüfungs-Bereitschaft</span>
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
                      <span className="inline-flex items-center gap-1 text-sm font-extrabold text-sky-600 group-hover:translate-x-0.5 transition">
                        Starten <Play className="w-4 h-4 fill-current" />
                      </span>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </section>

      {/* Drag & Drop JSON Loader */}
      <section
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          void handleFiles(e.dataTransfer.files);
        }}
        className={`rounded-3xl border-2 border-dashed p-7 text-center transition ${
          dragging
            ? 'bg-sky-50 border-sky-400 scale-[1.01]'
            : 'bg-white/80 border-slate-300 hover:border-amber-400'
        }`}
      >
        <input
          ref={fileInputRef}
          type="file"
          accept=".json,application/json"
          multiple
          className="hidden"
          onChange={(e) => {
            void handleFiles(e.target.files);
            e.target.value = '';
          }}
        />
        <div className="w-12 h-12 mx-auto rounded-2xl bg-amber-100 text-amber-600 flex items-center justify-center mb-3">
          <FileJson className="w-6 h-6" />
        </div>
        <h3 className="font-display text-lg font-bold text-slate-800">
          Eigenes Übungspaket testen (JSON-Datei laden)
        </h3>
        <p className="text-sm font-semibold text-slate-500 mt-1 mb-4">
          Ziehe eine <code>.practice-pack.json</code> oder <code>.bundle.json</code> Datei hierher
          oder wähle sie aus.
        </p>
        <button
          type="button"
          onClick={() => {
            playTap();
            fileInputRef.current?.click();
          }}
          className="arcade-btn inline-flex items-center gap-2 px-5 py-2.5 rounded-2xl bg-amber-400 hover:bg-amber-300 text-slate-900 font-extrabold text-sm border-2 border-amber-500 border-b-4 cursor-pointer"
        >
          <Upload className="w-4 h-4" /> JSON-Datei laden
        </button>
      </section>
    </div>
  );
}
