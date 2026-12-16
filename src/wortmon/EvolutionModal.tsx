import { useEffect, useState } from 'react';
import { ArrowRight, Sparkles, Star, X } from 'lucide-react';
import { playFanfare, playTap } from '../utils/sfx';
import { ELEMENT_META, type WortMonCreature } from './catalog';

export interface EvolutionModalProps {
  from: WortMonCreature;
  to: WortMonCreature;
  onSetBuddy?: (creatureId: string) => void;
  onClose: () => void;
}

export function EvolutionModal({ from, to, onSetBuddy, onClose }: EvolutionModalProps) {
  const [evolved, setEvolved] = useState(false);
  const [buddySelected, setBuddySelected] = useState(false);

  const theme = ELEMENT_META[to.element];

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setEvolved(true);
      playFanfare();
    }, 1150);
    return () => window.clearTimeout(timer);
  }, []);

  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && evolved) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [evolved, onClose]);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-4 backdrop-blur-sm">
      <style>{`
        @keyframes wm-evo-pulse {
          0%, 100% { transform: scale(1); filter: brightness(1); }
          50% { transform: scale(1.12); filter: brightness(2.2); }
        }
        @keyframes wm-evo-reveal {
          0% { transform: scale(0.4); opacity: 0; filter: brightness(2.4); }
          70% { transform: scale(1.1); opacity: 1; filter: brightness(1.1); }
          100% { transform: scale(1); opacity: 1; filter: brightness(1); }
        }
      `}</style>

      <div className="relative w-full max-w-md overflow-hidden rounded-3xl border-2 border-white/80 bg-white shadow-2xl">
        {/* Header */}
        <div className={`bg-gradient-to-r ${theme.gradientBg} px-6 py-4 text-white`}>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-sm font-extrabold uppercase tracking-wider">
              <Sparkles className="h-4 w-4" />
              {evolved ? 'Entwicklung abgeschlossen!' : 'Entwicklung startet...'}
            </div>
            {evolved && (
              <button
                type="button"
                onClick={onClose}
                className="rounded-full bg-white/20 p-1.5 text-white transition hover:bg-white/30"
                aria-label="Schließen"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>
        </div>

        {/* Body */}
        <div className={`flex flex-col items-center px-6 py-7 text-center ${theme.cardBg}`}>
          <div className="relative flex h-56 w-56 items-center justify-center rounded-full bg-white/90 shadow-lg ring-4 ring-white">
            {!evolved ? (
              <>
                <img
                  src={from.imagePath}
                  alt={from.name}
                  className="h-44 w-44 object-contain drop-shadow-lg"
                  style={{ animation: 'wm-evo-pulse 0.45s ease-in-out infinite' }}
                />
                <div className="pointer-events-none absolute inset-0 animate-ping rounded-full bg-amber-200/40" />
              </>
            ) : (
              <img
                src={to.imagePath}
                alt={to.name}
                className="h-48 w-48 object-contain drop-shadow-xl"
                style={{ animation: 'wm-evo-reveal 0.65s cubic-bezier(0.22, 1, 0.36, 1) forwards' }}
              />
            )}
          </div>

          {!evolved ? (
            <>
              <h3 className="mt-5 text-2xl font-black text-slate-900">
                Was passiert mit {from.name}?!
              </h3>
              <p className="mt-1 text-sm font-medium text-slate-600">
                Deine Sprach-Power lässt {from.name} leuchten!
              </p>
            </>
          ) : (
            <>
              {/* Stage Transition Pill */}
              <div className="mt-4 inline-flex items-center gap-2 rounded-full bg-white px-3.5 py-1 text-xs font-extrabold text-slate-700 shadow-sm">
                <span>
                  {from.name} (Stufe {from.stage})
                </span>
                <ArrowRight className="h-3.5 w-3.5 text-amber-500" />
                <span className={theme.badgeText}>
                  {to.name} (Stufe {to.stage} / 3)
                </span>
              </div>

              <h3 className="mt-3 text-3xl font-black tracking-tight text-slate-900">
                {to.name}
              </h3>
              <p className="mt-2 max-w-sm text-sm leading-relaxed text-slate-600">
                {to.descriptionDe}
              </p>

              <div className="mt-3 rounded-xl border border-white bg-white/80 px-3.5 py-2 text-xs font-semibold text-slate-600">
                Meilenstein erreicht: <span className="font-extrabold text-slate-800">{to.unlockRuleText}</span>
              </div>

              <div className="mt-3 inline-flex items-center gap-2 rounded-xl bg-amber-100/90 px-3.5 py-1.5 text-xs font-extrabold text-amber-800">
                <Sparkles className="h-3.5 w-3.5" />
                +75 Bonus-XP &amp; +35 Münzen!
              </div>

              <div className="mt-6 flex w-full flex-col gap-2.5 sm:flex-row">
                {onSetBuddy && (
                  <button
                    type="button"
                    onClick={() => {
                      playTap();
                      onSetBuddy(to.id);
                      setBuddySelected(true);
                    }}
                    disabled={buddySelected}
                    className={`flex flex-1 items-center justify-center gap-2 rounded-2xl border-b-4 px-4 py-3 text-sm font-extrabold text-white transition active:translate-y-0.5 active:border-b-0 disabled:opacity-75 ${theme.buttonBg}`}
                  >
                    <Star className="h-4 w-4 fill-current" />
                    {buddySelected ? 'Aktiver Buddy!' : 'Als Buddy wählen'}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    playTap();
                    onClose();
                  }}
                  className="flex-1 rounded-2xl border-2 border-slate-200 border-b-4 bg-white px-4 py-3 text-sm font-extrabold text-slate-700 transition hover:bg-slate-50 active:translate-y-0.5 active:border-b-2"
                >
                  Weiter
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
