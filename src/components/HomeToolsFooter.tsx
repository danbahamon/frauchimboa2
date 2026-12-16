import { useEffect, useRef, useState } from 'react';
import {
  Check,
  Copy,
  Download,
  FileText,
  Printer,
  Share2,
  Smartphone,
  Upload,
} from 'lucide-react';
import { useI18n } from '../i18n';
import { playFanfare, playTap } from '../utils/sfx';
import {
  exportAllProgress,
  importAllProgress,
  type AppSettings,
} from '../utils/storage';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

interface HomeToolsFooterProps {
  settings: AppSettings;
  onProgressImported: (nextSettings: AppSettings) => void;
  onOpenReportPreview: () => void;
  onQuickPrintReport: () => void;
}

export function HomeToolsFooter({
  settings,
  onProgressImported,
  onOpenReportPreview,
  onQuickPrintReport,
}: HomeToolsFooterProps) {
  const { t } = useI18n();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [copied, setCopied] = useState(false);
  const [showPaste, setShowPaste] = useState(false);
  const [pasteText, setPasteText] = useState('');
  const [feedback, setFeedback] = useState<{ kind: 'ok' | 'err'; text: string } | null>(
    null
  );

  // PWA install detection
  const [isInstalled, setIsInstalled] = useState(() => {
    if (typeof window === 'undefined') return false;
    const standaloneMq = window.matchMedia?.('(display-mode: standalone)').matches;
    const iosStandalone = Boolean(
      (window.navigator as Navigator & { standalone?: boolean }).standalone
    );
    return standaloneMq || iosStandalone;
  });
  const [installPrompt, setInstallPrompt] = useState<BeforeInstallPromptEvent | null>(
    null
  );
  const [isIos] = useState(() => {
    if (typeof navigator === 'undefined') return false;
    return /iphone|ipad|ipod/i.test(navigator.userAgent);
  });

  useEffect(() => {
    const handleBeforeInstall = (e: Event) => {
      e.preventDefault();
      setInstallPrompt(e as BeforeInstallPromptEvent);
    };
    const handleInstalled = () => {
      setIsInstalled(true);
      setInstallPrompt(null);
    };
    window.addEventListener('beforeinstallprompt', handleBeforeInstall);
    window.addEventListener('appinstalled', handleInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstall);
      window.removeEventListener('appinstalled', handleInstalled);
    };
  }, []);

  const handleExportDownload = () => {
    playTap();
    const payload = exportAllProgress();
    const json = JSON.stringify(payload, null, 2);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const safeName = (settings.studentName.trim() || 'trainer')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-');
    const dateStr = new Date().toISOString().slice(0, 10);
    const a = document.createElement('a');
    a.href = url;
    a.download = `wortmon-backup-${safeName}-${dateStr}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleCopyCode = async () => {
    playTap();
    const json = JSON.stringify(exportAllProgress());
    try {
      await navigator.clipboard.writeText(json);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2500);
    } catch {
      handleExportDownload();
    }
  };

  const applyImportJson = (raw: string) => {
    const res = importAllProgress(raw);
    if (res.ok) {
      playFanfare();
      setFeedback({
        kind: 'ok',
        text: t('backup.importOk', { n: res.packCount }),
      });
      setPasteText('');
      setShowPaste(false);
      onProgressImported(res.settings);
    } else {
      setFeedback({ kind: 'err', text: t('backup.importErr') });
    }
  };

  const handleFileImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    applyImportJson(text);
    e.target.value = '';
  };

  const handleInstallClick = async () => {
    if (!installPrompt) return;
    playTap();
    await installPrompt.prompt();
    const choice = await installPrompt.userChoice;
    if (choice.outcome === 'accepted') {
      setIsInstalled(true);
      setInstallPrompt(null);
    }
  };

  return (
    <div className="space-y-4 print:hidden">
      {/* 1. Export / Import Progress + PDF Report Card */}
      <section className="rounded-3xl bg-white border-2 border-slate-200 p-5 sm:p-6 shadow-sm space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1 max-w-xl">
            <h2 className="font-display text-xl font-bold text-slate-800">
              {t('backup.title')}
            </h2>
            <p className="text-xs sm:text-sm font-semibold text-slate-500 leading-relaxed">
              {t('backup.body')}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                playTap();
                onOpenReportPreview();
              }}
              className="arcade-btn inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-900 font-extrabold text-xs border-2 border-amber-500 border-b-4 cursor-pointer"
            >
              <FileText className="w-4 h-4" />
              {t('backup.previewReport')}
            </button>
            <button
              type="button"
              onClick={() => {
                playTap();
                onQuickPrintReport();
              }}
              className="arcade-btn inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white hover:bg-amber-50 text-amber-800 font-extrabold text-xs border-2 border-amber-300 border-b-4 cursor-pointer"
            >
              <Printer className="w-4 h-4" />
              {t('backup.printReport')}
            </button>
          </div>
        </div>

        {/* Export & Import Buttons */}
        <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-100">
          <button
            type="button"
            onClick={handleExportDownload}
            className="arcade-btn inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-sky-50 hover:bg-sky-100 text-sky-800 font-extrabold text-xs border-2 border-sky-200 border-b-4 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            {t('backup.exportFile')}
          </button>

          <button
            type="button"
            onClick={handleCopyCode}
            className="arcade-btn inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-50 hover:bg-slate-100 text-slate-700 font-extrabold text-xs border-2 border-slate-200 border-b-4 cursor-pointer"
          >
            {copied ? (
              <Check className="w-3.5 h-3.5 text-emerald-600" />
            ) : (
              <Copy className="w-3.5 h-3.5" />
            )}
            {copied ? t('backup.copied') : t('backup.copyCode')}
          </button>

          <input
            ref={fileInputRef}
            type="file"
            accept=".json,application/json"
            onChange={handleFileImport}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => {
              playTap();
              fileInputRef.current?.click();
            }}
            className="arcade-btn inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-800 font-extrabold text-xs border-2 border-emerald-200 border-b-4 cursor-pointer"
          >
            <Upload className="w-3.5 h-3.5" />
            {t('backup.importFile')}
          </button>

          <button
            type="button"
            onClick={() => {
              playTap();
              setShowPaste((s) => !s);
            }}
            className="text-xs font-extrabold text-indigo-600 hover:text-indigo-700 px-2 py-1.5 cursor-pointer"
          >
            {t('backup.pasteToggle')}
          </button>
        </div>

        {showPaste && (
          <div className="flex flex-col sm:flex-row gap-2 pt-1">
            <textarea
              rows={2}
              value={pasteText}
              onChange={(e) => setPasteText(e.target.value)}
              placeholder={t('backup.pastePlaceholder')}
              className="flex-1 rounded-xl border-2 border-slate-200 bg-slate-50 px-3 py-2 text-xs font-mono text-slate-700 focus:border-indigo-400 focus:bg-white focus:outline-none"
            />
            <button
              type="button"
              disabled={!pasteText.trim()}
              onClick={() => applyImportJson(pasteText)}
              className="arcade-btn px-4 py-2 rounded-xl bg-indigo-500 hover:bg-indigo-400 disabled:opacity-50 text-white font-extrabold text-xs border-2 border-indigo-600 border-b-4 cursor-pointer shrink-0 self-end sm:self-stretch"
            >
              {t('backup.pasteApply')}
            </button>
          </div>
        )}

        {feedback && (
          <div
            className={`px-3.5 py-2 rounded-xl text-xs font-extrabold border ${
              feedback.kind === 'ok'
                ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                : 'bg-rose-50 text-rose-800 border-rose-200'
            }`}
          >
            {feedback.text}
          </div>
        )}
      </section>

      {/* 2. Install as PWA Banner — Only shown if NOT already installed */}
      {!isInstalled && (
        <section className="rounded-3xl bg-gradient-to-r from-sky-50 via-indigo-50 to-amber-50 border-2 border-sky-200 p-4 sm:p-5 flex flex-wrap items-center justify-between gap-4 shadow-xs">
          <div className="flex items-center gap-3.5 min-w-0 flex-1">
            <img
              src="/art/icon-192.png"
              alt="WortMon App"
              className="w-12 h-12 rounded-2xl shadow-sm ring-2 ring-white shrink-0 object-cover"
            />
            <div className="min-w-0 space-y-0.5">
              <div className="flex items-center gap-1.5 font-display text-base sm:text-lg font-bold text-slate-800">
                <Smartphone className="w-4 h-4 text-sky-600 shrink-0" />
                <span>{t('pwa.title')}</span>
              </div>
              <p className="text-xs font-semibold text-slate-600 leading-snug">
                {t('pwa.body')}
              </p>
              {!installPrompt && (
                <p className="inline-flex items-center gap-1 text-[11px] font-extrabold text-indigo-700 pt-0.5">
                  <Share2 className="w-3.5 h-3.5 shrink-0" />
                  <span>{isIos ? t('pwa.iosHint') : t('pwa.manualHint')}</span>
                </p>
              )}
            </div>
          </div>

          {installPrompt && (
            <button
              type="button"
              onClick={handleInstallClick}
              className="arcade-btn inline-flex items-center gap-2 px-4 py-2.5 rounded-2xl bg-sky-500 hover:bg-sky-400 text-white font-display font-bold text-sm border-2 border-sky-600 border-b-4 shadow-sm cursor-pointer shrink-0"
            >
              <Download className="w-4 h-4" />
              {t('pwa.installBtn')}
            </button>
          )}
        </section>
      )}
    </div>
  );
}
