const COLORS = ['#0ea5e9', '#f43f5e', '#10b981', '#f59e0b', '#8b5cf6', '#ec4899'];

export function ConfettiBurst({ active }: { active: boolean }) {
  if (!active) return null;

  return (
    <div className="pointer-events-none fixed inset-0 z-50 overflow-hidden" aria-hidden="true">
      {Array.from({ length: 36 }).map((_, idx) => {
        const left = (idx * 37) % 100;
        const delay = ((idx * 13) % 12) * 0.08;
        const duration = 2.1 + ((idx * 7) % 10) * 0.14;
        const color = COLORS[idx % COLORS.length];
        const size = 8 + (idx % 4) * 3;
        return (
          <span
            key={idx}
            style={{
              position: 'absolute',
              top: '-16px',
              left: `${left}%`,
              width: `${size}px`,
              height: `${size * 0.65}px`,
              backgroundColor: color,
              borderRadius: '3px',
              animation: `confetti-fall ${duration}s ease-in ${delay}s forwards`,
            }}
          />
        );
      })}
    </div>
  );
}
