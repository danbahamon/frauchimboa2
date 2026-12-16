import { useEffect, useState } from 'react';
import { Sparkles, Star, X } from 'lucide-react';
import { useI18n } from '../i18n';
import { playFanfare, playTap } from '../utils/sfx';
import { ELEMENT_META, getEggByElement, type WortMonCreature } from './catalog';
import { creatureDescription } from './descriptionsEs';

export interface EggHatchModalProps {
  creature: WortMonCreature;
  onSetBuddy?: (creatureId: string) => void;
  onClose: () => void;
}

const CONFETTI_PIECES = [
  { left: '10%', delay: '0ms', color: 'bg-sky-400', rotate: '-18deg' },
  { left: '20%', delay: '80ms', color: 'bg-rose-400', rotate: '24deg' },
  { left: '32%', delay: '40ms', color: 'bg-amber-400', rotate: '-32deg' },
  { left: '45%', delay: '120ms', color: 'bg-emerald-400', rotate: '15deg' },
  { left: '58%', delay: '20ms', color: 'bg-violet-400', rotate: '-25deg' },
  { left: '70%', delay: '90ms', color: 'bg-sky-400', rotate: '30deg' },
  { left: '82%', delay: '50ms', color: 'bg-rose-400', rotate: '-14deg' },
  { left: '90%', delay: '140ms', color: 'bg-amber-400', rotate: '20deg' },
];

export function EggHatchModal({ creature, onSetBuddy, onClose }: EggHatchModalProps) {
  const { lang, t } = useI18n();
  const [phase, setPhase] = useState<'egg' | 'cracking' | 'hatched'>('egg');
  const [buddySelected, setBuddySelected] = useState(false);

  const egg = getEggByElement(creature.element);
  const theme = ELEMENT_META[creature.element];
  const elementLabel =
    creature.element === 'der'
      ? t('egg.elementDer')
      : creature.element === 'die'
        ? t('egg.elementDie')
        : creature.element === 'das'
          ? t('egg.elementDas')
          : t('egg.elementGram');

  const triggerHatch = () => {
    if (phase !== 'egg') return;
    playTap();
    setPhase('cracking');
    window.setTimeout(() => {
      setPhase('hatched');
      playFanfare();
    }, 650);
  };

  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && phase === 'hatched') {
        onClose();
      } else if ((e.key === 'Enter' || e.key === ' ') && phase === 'egg') {
        e.preventDefault();
        triggerHatch();
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, onClose]);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4 backdrop-blur-sm">
      <style>{`
        @keyframes wm-egg-wobble {
          0%, 100% { transform: rotate(0deg) scale(1); }
          20% { transform: rotate(-10deg) scale(1.04); }
          40% { transform: rotate(10deg) scale(1.06); }
          60% { transform: rotate(-8deg) scale(1.04); }
          80% { transform: rotate(8deg) scale(1.02); }
        }
        @keyframes wm-pop-in {
          0% { transform: scale(0.35); opacity: 0; }
          70% { transform: scale(1.1); opacity: 1; }
          100% { transform: scale(1); opacity: 1; }
        }
        @keyframes wm-confetti-fall {
          0% { transform: translateY(-20px) scale(0.9); opacity: 1; }
          100% { transform: translateY(220px) rotate(220deg) scale(0.7); opacity: 0; }
        }
      `}</style>

      <div className="relative w-full max-w-md overflow-hidden rounded-3xl border-2 border-white/80 bg-white shadow-2xl">
        {/* Top Element Header */}
        <div className={`relative bg-gradient-to-r ${theme.gradientBg} px-6 py-4 text-white`}>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-sm font-extrabold uppercase tracking-wider">
              <Sparkles className="h-4 w-4" />
              {phase === 'hatched' ? t('egg.headerHatched') : t('egg.headerHatching')}
            </div>
            {phase === 'hatched' && (
              <button
                type="button"
                onClick={onClose}
                className="rounded-full bg-white/20 p-1.5 text-white transition hover:bg-white/30 cursor-pointer"
                aria-label={t('dash.close')}
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>
        </div>

        {/* Confetti Layer */}
        {phase === 'hatched' && (
          <div className="pointer-events-none absolute inset-x-0 top-14 h-56 overflow-hidden">
            {CONFETTI_PIECES.map((piece, idx) => (
              <span
                key={idx}
                className={`absolute top-0 h-3 w-2 rounded-sm ${piece.color}`}
                style={{
                  left: piece.left,
                  transform: `rotate(${piece.rotate})`,
                  animation: `wm-confetti-fall 1.35s ease-out ${piece.delay} forwards`,
                }}
              />
            ))}
          </div>
        )}

        {/* Center Stage */}
        <div className={`flex flex-col items-center px-6 py-7 text-center ${theme.cardBg}`}>
          {phase !== 'hatched' ? (
            <>
              <button
                type="button"
                onClick={triggerHatch}
                className="group relative flex h-52 w-52 items-center justify-center rounded-full bg-white/80 shadow-inner ring-4 ring-white transition hover:scale-105 focus:outline-none"
                aria-label={t('egg.aria')}
              >
                <img
                  src={egg.imagePath}
                  alt={egg.name}
                  className="h-44 w-44 object-contain drop-shadow-lg"
                  style={{
                    animation:
                      phase === 'cracking'
                        ? 'wm-egg-wobble 0.3s ease-in-out infinite'
                        : 'wm-egg-wobble 1.8s ease-in-out infinite',
                  }}
                />
                {phase === 'cracking' && (
                  <div className="absolute inset-0 animate-ping rounded-full bg-white/60" />
                )}
              </button>

              <h3 className="mt-5 text-2xl font-black text-slate-800">{egg.name}</h3>
              <p className="mt-1 text-sm font-medium text-slate-600">
                {phase === 'cracking' ? t('egg.crack') : t('egg.tap')}
              </p>

              <button
                type="button"
                onClick={triggerHatch}
                disabled={phase === 'cracking'}
                className={`mt-6 w-full rounded-2xl border-b-4 px-6 py-3.5 text-base font-extrabold text-white shadow-md transition active:translate-y-0.5 active:border-b-0 disabled:opacity-60 ${theme.buttonBg}`}
              >
                {phase === 'cracking' ? t('egg.hatching') : t('egg.hatch')}
              </button>
            </>
          ) : (
            <>
              <div
                className="relative flex h-56 w-56 items-center justify-center rounded-full bg-white/90 shadow-lg ring-4 ring-white"
                style={{ animation: 'wm-pop-in 0.55s cubic-bezier(0.22, 1, 0.36, 1) forwards' }}
              >
                <img
                  src={creature.imagePath}
                  alt={creature.name}
                  className="h-48 w-48 object-contain drop-shadow-xl"
                />
              </div>

              <div className="mt-4 flex items-center gap-2">
                <span className="rounded-full bg-slate-800 px-2.5 py-0.5 text-xs font-extrabold text-white">
                  #{String(creature.lineDexNumber).padStart(2, '0')}
                </span>
                <span
                  className={`rounded-full px-3 py-0.5 text-xs font-extrabold ${theme.badgeBg} ${theme.badgeText}`}
                >
                  {elementLabel}
                </span>
                <span className="rounded-full bg-white px-2.5 py-0.5 text-xs font-bold text-slate-600 shadow-sm">
                  {t('egg.stageBadge', { stage: creature.stage })}
                </span>
              </div>

              <h3 className="mt-2 font-display text-3xl font-bold tracking-tight text-slate-900">
                {creature.name}
              </h3>
              <p className="mt-2 max-w-sm text-sm leading-relaxed text-slate-600">
                {creatureDescription(creature, lang)}
              </p>

              <div className="mt-4 inline-flex items-center gap-2 rounded-xl bg-amber-100/90 px-3.5 py-1.5 text-xs font-extrabold text-amber-800">
                <Sparkles className="h-3.5 w-3.5" />
                {t('egg.reward')}
              </div>

              <div className="mt-6 flex w-full flex-col gap-2.5 sm:flex-row">
                {onSetBuddy && (
                  <button
                    type="button"
                    onClick={() => {
                      playTap();
                      onSetBuddy(creature.id);
                      setBuddySelected(true);
                    }}
                    disabled={buddySelected}
                    className={`flex flex-1 items-center justify-center gap-2 rounded-2xl border-b-4 px-4 py-3 text-sm font-extrabold text-white transition active:translate-y-0.5 active:border-b-0 disabled:opacity-75 ${theme.buttonBg}`}
                  >
                    <Star className="h-4 w-4 fill-current" />
                    {buddySelected ? t('egg.buddyOn') : t('egg.pickBuddy')}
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
                  {t('common.next')}
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
