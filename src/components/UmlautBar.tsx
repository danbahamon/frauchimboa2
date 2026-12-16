import { playTap } from '../utils/sfx';

const UMLAUTS = ['ä', 'ö', 'ü', 'ß', 'Ä', 'Ö', 'Ü'] as const;

interface UmlautBarProps {
  onInsert: (char: string) => void;
  className?: string;
}

export function UmlautBar({ onInsert, className = '' }: UmlautBarProps) {
  return (
    <div
      className={`flex flex-wrap items-center gap-1.5 ${className}`}
      role="group"
      aria-label="Deutsche Sonderzeichen"
    >
      <span className="text-xs font-bold uppercase tracking-wide text-slate-400 mr-1">
        Umlaute:
      </span>
      {UMLAUTS.map((char) => (
        <button
          key={char}
          type="button"
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => {
            playTap();
            onInsert(char);
          }}
          className="arcade-btn min-w-[2.2rem] h-9 px-2 rounded-xl bg-white hover:bg-amber-50 text-slate-800 font-bold text-base border-2 border-slate-200 border-b-4 border-b-slate-300 shadow-xs cursor-pointer"
        >
          {char}
        </button>
      ))}
    </div>
  );
}
