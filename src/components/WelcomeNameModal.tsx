import { useRef, useState } from 'react';
import { Sparkles, Upload, User } from 'lucide-react';
import { useI18n, type UiLang } from '../i18n';
import { playFanfare, playTap } from '../utils/sfx';
import { importAllProgress, type AppSettings } from '../utils/storage';

interface WelcomeNameModalProps {
  initialClassName?: string;
  onComplete: (studentName: string, className: string) => void;
  onImported: (settings: AppSettings) => void;
}

export function WelcomeNameModal({
  initialClassName = '',
  onComplete,
  onImported,
}: WelcomeNameModalProps) {
  const { lang, setLang, t } = useI18n();
  const [name, setName] = useState('');
  const [className, setClassName] = useState(initialClassName);
  const [importMsg, setImportMsg] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = name.trim();
    if (!cleaned) return;
    playFanfare();
    onComplete(cleaned, className.trim());
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    const res = importAllProgress(text);
    if (res.ok) {
      playFanfare();
      onImported(res.settings);
    } else {
      setImportMsg(t('backup.importErr'));
    }
    e.target.value = '';
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4 backdrop-blur-sm animate-pop-in">
      <div className="relative w-full max-w-md overflow-hidden rounded-[2rem] border-4 border-white bg-white shadow-2xl">
        {/* Illustrated playful header */}
        <div className="relative bg-gradient-to-br from-sky-500 via-indigo-500 to-amber-400 px-6 pt-6 pb-8 text-white text-center">
          {/* Quick Language Switcher */}
          <div className="absolute top-3 right-3 inline-flex rounded-xl bg-white/20 p-0.5 backdrop-blur-xs">
            {(['es', 'de'] as UiLang[]).map((code) => (
              <button
                key={code}
                type="button"
                onClick={() => {
                  playTap();
                  setLang(code);
                }}
                className={`px-2.5 py-1 rounded-lg text-xs font-extrabold cursor-pointer transition ${
                  lang === code ? 'bg-white text-indigo-700 shadow-xs' : 'text-white/90'
                }`}
              >
                {code.toUpperCase()}
              </button>
            ))}
          </div>

          <div className="flex items-center justify-center gap-2 mb-3">
            <img
              src="/art/app-icon.png"
              alt="WortMon"
              className="w-16 h-16 rounded-2xl shadow-lg ring-4 ring-white/90 object-cover animate-float-slow"
            />
            <img
              src="/creatures/der-a1.png"
              alt="WortMon"
              className="w-14 h-14 object-contain drop-shadow-lg animate-float-gentle"
            />
          </div>

          <div className="inline-flex items-center gap-1 px-3 py-0.5 rounded-full bg-white/20 text-[11px] font-extrabold uppercase tracking-wider mb-1">
            <Sparkles className="w-3 h-3" /> {t('welcome.kicker')}
          </div>
          <h2 className="font-display text-2xl sm:text-3xl font-bold leading-tight">
            {t('welcome.title')}
          </h2>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <p className="text-xs sm:text-sm font-semibold text-slate-600 text-center leading-relaxed">
            {t('welcome.body')}
          </p>

          <div className="space-y-3">
            <label className="block space-y-1">
              <span className="text-xs font-extrabold text-slate-700">
                {t('welcome.nameLabel')} *
              </span>
              <div className="flex items-center gap-2 px-3.5 py-2.5 rounded-2xl bg-slate-50 border-2 border-slate-200 focus-within:border-sky-400 focus-within:bg-white transition">
                <User className="w-4 h-4 text-slate-400 shrink-0" />
                <input
                  type="text"
                  required
                  autoFocus
                  maxLength={32}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder={t('welcome.namePlaceholder')}
                  className="w-full bg-transparent text-base font-bold text-slate-900 placeholder:text-slate-400 focus:outline-none"
                />
              </div>
            </label>

            <label className="block space-y-1">
              <span className="text-xs font-extrabold text-slate-700">
                {t('welcome.classLabel')}
              </span>
              <input
                type="text"
                maxLength={20}
                value={className}
                onChange={(e) => setClassName(e.target.value)}
                placeholder={t('welcome.classPlaceholder')}
                className="w-full px-3.5 py-2.5 rounded-2xl bg-slate-50 border-2 border-slate-200 focus:border-sky-400 focus:bg-white text-sm font-bold text-slate-900 placeholder:text-slate-400 focus:outline-none transition"
              />
            </label>
          </div>

          <button
            type="submit"
            disabled={!name.trim()}
            className="arcade-btn w-full py-3.5 px-5 rounded-2xl bg-sky-500 hover:bg-sky-400 disabled:opacity-50 text-white font-display font-bold text-lg border-2 border-sky-600 border-b-4 shadow-md cursor-pointer"
          >
            {t('welcome.start')}
          </button>

          {/* Optional restore from another device */}
          <div className="pt-2 border-t border-slate-100 text-center space-y-1.5">
            <input
              ref={fileInputRef}
              type="file"
              accept=".json,application/json"
              onChange={handleFileChange}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => {
                playTap();
                fileInputRef.current?.click();
              }}
              className="inline-flex items-center gap-1.5 text-xs font-extrabold text-indigo-600 hover:text-indigo-700 cursor-pointer"
            >
              <Upload className="w-3.5 h-3.5" />
              {t('welcome.importLink')}
            </button>
            {importMsg && (
              <p className="text-xs font-bold text-rose-600">{importMsg}</p>
            )}
          </div>
        </form>
      </div>
    </div>
  );
}
