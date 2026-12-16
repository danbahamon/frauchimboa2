import type { FigureSpec } from '../types/practicePack';

export function FigureRenderer({ figure }: { figure: FigureSpec }) {
  switch (figure.kind) {
    case 'numberLine': {
      const width = 420;
      const height = 95;
      const pad = 32;
      const range = Math.max(1, figure.max - figure.min);
      const toX = (v: number) => pad + ((v - figure.min) / range) * (width - pad * 2);
      const ticks: number[] = [];
      for (let v = figure.min; v <= figure.max + 1e-6; v += figure.step) {
        ticks.push(Math.round(v * 1000) / 1000);
      }

      return (
        <svg viewBox={`0 0 ${width} ${height}`} className="w-full max-w-md mx-auto bg-white rounded-xl border border-slate-200 p-2">
          <line x1={pad - 10} y1={52} x2={width - pad + 10} y2={52} stroke="#334155" strokeWidth="2.5" />
          <polygon points={`${width - pad + 14},52 ${width - pad + 6},47 ${width - pad + 6},57`} fill="#334155" />
          {ticks.map((v) => {
            const x = toX(v);
            return (
              <g key={v}>
                <line x1={x} y1={45} x2={x} y2={59} stroke="#475569" strokeWidth="2" />
                <text x={x} y={76} textAnchor="middle" fontSize="11" fill="#475569" fontWeight="600">
                  {v}
                </text>
              </g>
            );
          })}
          {figure.arrows?.map((a, i) => {
            const x1 = toX(a.from);
            const x2 = toX(a.to);
            const mid = (x1 + x2) / 2;
            return (
              <g key={i}>
                <path
                  d={`M ${x1} 44 Q ${mid} 10 ${x2} 44`}
                  fill="none"
                  stroke="#0ea5e9"
                  strokeWidth="2.5"
                />
                {a.label && (
                  <text x={mid} y={18} textAnchor="middle" fontSize="11" fill="#0369a1" fontWeight="700">
                    {a.label}
                  </text>
                )}
              </g>
            );
          })}
          {figure.markers.map((m, i) => {
            const x = toX(m.value);
            return (
              <g key={i}>
                <circle cx={x} cy={52} r={m.highlight ? 6 : 4.5} fill={m.highlight ? '#f43f5e' : '#0ea5e9'} />
                <text x={x} y={36} textAnchor="middle" fontSize="12" fill={m.highlight ? '#e11d48' : '#0369a1'} fontWeight="700">
                  {m.label}
                </text>
              </g>
            );
          })}
        </svg>
      );
    }

    case 'fractionShape': {
      if (figure.shape === 'bar') {
        const parts = Math.max(1, figure.parts);
        return (
          <svg viewBox="0 0 320 64" className="w-full max-w-sm mx-auto bg-white rounded-xl border border-slate-200 p-2">
            {Array.from({ length: parts }).map((_, i) => {
              const w = 280 / parts;
              return (
                <rect
                  key={i}
                  x={20 + i * w}
                  y={14}
                  width={w}
                  height={36}
                  fill={i < figure.shaded ? '#38bdf8' : '#f1f5f9'}
                  stroke="#334155"
                  strokeWidth="2"
                />
              );
            })}
          </svg>
        );
      }

      if (figure.shape === 'grid') {
        const rows = figure.rows ?? 2;
        const cols = figure.cols ?? Math.ceil(figure.parts / rows);
        const cellW = 240 / cols;
        const cellH = 120 / rows;
        return (
          <svg viewBox="0 0 280 150" className="w-full max-w-xs mx-auto bg-white rounded-xl border border-slate-200 p-2">
            {Array.from({ length: rows * cols }).map((_, idx) => {
              const r = Math.floor(idx / cols);
              const c = idx % cols;
              return (
                <rect
                  key={idx}
                  x={20 + c * cellW}
                  y={15 + r * cellH}
                  width={cellW}
                  height={cellH}
                  fill={idx < figure.shaded ? '#34d399' : '#f1f5f9'}
                  stroke="#334155"
                  strokeWidth="1.8"
                />
              );
            })}
          </svg>
        );
      }

      // circle
      const parts = Math.max(1, figure.parts);
      const cx = 80;
      const cy = 80;
      const r = 62;
      return (
        <svg viewBox="0 0 160 160" className="w-40 h-40 mx-auto bg-white rounded-xl border border-slate-200 p-2">
          {Array.from({ length: parts }).map((_, i) => {
            const startAngle = (i / parts) * Math.PI * 2 - Math.PI / 2;
            const endAngle = ((i + 1) / parts) * Math.PI * 2 - Math.PI / 2;
            const x1 = cx + r * Math.cos(startAngle);
            const y1 = cy + r * Math.sin(startAngle);
            const x2 = cx + r * Math.cos(endAngle);
            const y2 = cy + r * Math.sin(endAngle);
            const largeArc = endAngle - startAngle > Math.PI ? 1 : 0;
            const d = `M ${cx} ${cy} L ${x1} ${y1} A ${r} ${r} 0 ${largeArc} 1 ${x2} ${y2} Z`;
            return (
              <path
                key={i}
                d={d}
                fill={i < figure.shaded ? '#fbbf24' : '#f8fafc'}
                stroke="#334155"
                strokeWidth="2"
              />
            );
          })}
        </svg>
      );
    }

    case 'geometry2D': {
      return (
        <svg viewBox="0 0 280 170" className="w-full max-w-xs mx-auto bg-white rounded-xl border border-slate-200 p-2">
          {figure.shape === 'triangle' ? (
            <>
              <polygon points="50,135 230,135 125,35" fill="#e0f2fe" stroke="#0284c7" strokeWidth="2.5" />
              <line x1="125" y1="35" x2="125" y2="135" stroke="#f43f5e" strokeWidth="2" strokeDasharray="4 4" />
              <text x="140" y="155" textAnchor="middle" fontSize="13" fontWeight="700" fill="#1e293b">
                {figure.labels.a ?? `a = ${figure.a} ${figure.unit}`}
              </text>
              {figure.h !== undefined && (
                <text x="135" y="92" fontSize="12" fontWeight="700" fill="#e11d48">
                  {figure.labels.h ?? `h = ${figure.h} ${figure.unit}`}
                </text>
              )}
            </>
          ) : figure.shape === 'parallelogram' ? (
            <>
              <polygon points="70,130 225,130 200,40 45,40" fill="#dcfce7" stroke="#059669" strokeWidth="2.5" />
              <line x1="70" y1="40" x2="70" y2="130" stroke="#f43f5e" strokeWidth="2" strokeDasharray="4 4" />
              <text x="148" y="152" textAnchor="middle" fontSize="13" fontWeight="700" fill="#1e293b">
                {figure.labels.a ?? `a = ${figure.a} ${figure.unit}`}
              </text>
              {figure.h !== undefined && (
                <text x="78" y="90" fontSize="12" fontWeight="700" fill="#e11d48">
                  {figure.labels.h ?? `h = ${figure.h} ${figure.unit}`}
                </text>
              )}
            </>
          ) : (
            <>
              <rect
                x={figure.shape === 'square' ? 85 : 55}
                y={35}
                width={figure.shape === 'square' ? 100 : 170}
                height={95}
                fill="#fef3c7"
                stroke="#d97706"
                strokeWidth="2.5"
              />
              <text x="140" y="152" textAnchor="middle" fontSize="13" fontWeight="700" fill="#1e293b">
                {figure.labels.a ?? `a = ${figure.a} ${figure.unit}`}
              </text>
              <text x="235" y="88" fontSize="13" fontWeight="700" fill="#1e293b">
                {figure.labels.b ?? `b = ${figure.b} ${figure.unit}`}
              </text>
            </>
          )}
        </svg>
      );
    }

    case 'cuboid3D': {
      return (
        <svg viewBox="0 0 260 170" className="w-full max-w-xs mx-auto bg-white rounded-xl border border-slate-200 p-2">
          <polygon points="50,60 165,60 165,135 50,135" fill="#e0f2fe" stroke="#0284c7" strokeWidth="2.2" />
          <polygon points="50,60 95,28 210,28 165,60" fill="#bae6fd" stroke="#0284c7" strokeWidth="2.2" />
          <polygon points="165,60 210,28 210,103 165,135" fill="#7dd3fc" stroke="#0284c7" strokeWidth="2.2" />
          <text x="108" y="155" textAnchor="middle" fontSize="12" fontWeight="700" fill="#1e293b">
            l = {figure.l} {figure.unit}
          </text>
          <text x="202" y="128" fontSize="12" fontWeight="700" fill="#1e293b">
            b = {figure.w} {figure.unit}
          </text>
          <text x="14" y="102" fontSize="12" fontWeight="700" fill="#1e293b">
            h = {figure.h} {figure.unit}
          </text>
        </svg>
      );
    }

    case 'angle': {
      const rad = (figure.degrees * Math.PI) / 180;
      const ox = 70;
      const oy = 120;
      const len = 95;
      const x2 = ox + len * Math.cos(-rad);
      const y2 = oy + len * Math.sin(-rad);
      const arcR = 32;
      const ax = ox + arcR * Math.cos(-rad);
      const ay = oy + arcR * Math.sin(-rad);
      const largeArc = figure.degrees > 180 ? 1 : 0;
      return (
        <svg viewBox="0 0 240 155" className="w-full max-w-xs mx-auto bg-white rounded-xl border border-slate-200 p-2">
          <line x1={ox} y1={oy} x2={ox + len} y2={oy} stroke="#1e293b" strokeWidth="2.5" />
          <line x1={ox} y1={oy} x2={x2} y2={y2} stroke="#0284c7" strokeWidth="2.5" />
          {figure.showArc !== false && (
            <path
              d={`M ${ox + arcR} ${oy} A ${arcR} ${arcR} 0 ${largeArc} 0 ${ax} ${ay}`}
              fill="none"
              stroke="#f43f5e"
              strokeWidth="2.5"
            />
          )}
          <text x={ox + 44} y={oy - 14} fontSize="13" fontWeight="700" fill="#e11d48">
            {figure.label}
          </text>
        </svg>
      );
    }

    case 'coordinateGrid': {
      const size = 220;
      const pad = 28;
      const xRange = Math.max(1, figure.xMax - figure.xMin);
      const yRange = Math.max(1, figure.yMax - figure.yMin);
      const toX = (x: number) => pad + ((x - figure.xMin) / xRange) * (size - pad * 2);
      const toY = (y: number) => size - pad - ((y - figure.yMin) / yRange) * (size - pad * 2);

      return (
        <svg viewBox={`0 0 ${size} ${size}`} className="w-56 h-56 mx-auto bg-white rounded-xl border border-slate-200 p-2">
          {Array.from({ length: xRange + 1 }).map((_, i) => {
            const x = toX(figure.xMin + i);
            return <line key={`gx-${i}`} x1={x} y1={pad} x2={x} y2={size - pad} stroke="#e2e8f0" strokeWidth="1" />;
          })}
          {Array.from({ length: yRange + 1 }).map((_, i) => {
            const y = toY(figure.yMin + i);
            return <line key={`gy-${i}`} x1={pad} y1={y} x2={size - pad} y2={y} stroke="#e2e8f0" strokeWidth="1" />;
          })}
          <line x1={pad} y1={toY(0)} x2={size - pad} y2={toY(0)} stroke="#475569" strokeWidth="2" />
          <line x1={toX(0)} y1={pad} x2={toX(0)} y2={size - pad} stroke="#475569" strokeWidth="2" />
          {figure.connect && figure.points.length > 1 && (
            <polyline
              fill="none"
              stroke="#0ea5e9"
              strokeWidth="2"
              points={figure.points.map((p) => `${toX(p.x)},${toY(p.y)}`).join(' ')}
            />
          )}
          {figure.points.map((p, i) => (
            <g key={i}>
              <circle cx={toX(p.x)} cy={toY(p.y)} r="4.5" fill="#f43f5e" />
              <text x={toX(p.x) + 7} y={toY(p.y) - 6} fontSize="11" fontWeight="700" fill="#1e293b">
                {p.label}
              </text>
            </g>
          ))}
        </svg>
      );
    }

    case 'barChart': {
      const maxVal = Math.max(1, ...figure.bars.map((b) => b.value));
      const width = 320;
      const height = 180;
      const barW = Math.min(44, 220 / Math.max(1, figure.bars.length));
      const gap = 14;
      return (
        <svg viewBox={`0 0 ${width} ${height}`} className="w-full max-w-sm mx-auto bg-white rounded-xl border border-slate-200 p-2">
          <text x={width / 2} y={18} textAnchor="middle" fontSize="12" fontWeight="700" fill="#1e293b">
            {figure.title}
          </text>
          <line x1="36" y1="30" x2="36" y2="145" stroke="#475569" strokeWidth="2" />
          <line x1="36" y1="145" x2="305" y2="145" stroke="#475569" strokeWidth="2" />
          {figure.bars.map((bar, i) => {
            const h = (bar.value / maxVal) * 105;
            const x = 50 + i * (barW + gap);
            const y = 145 - h;
            return (
              <g key={i}>
                <rect x={x} y={y} width={barW} height={h} rx="4" fill="#38bdf8" />
                <text x={x + barW / 2} y={y - 4} textAnchor="middle" fontSize="10" fontWeight="700" fill="#0369a1">
                  {bar.value}
                </text>
                <text x={x + barW / 2} y={162} textAnchor="middle" fontSize="10" fontWeight="600" fill="#475569">
                  {bar.label}
                </text>
              </g>
            );
          })}
        </svg>
      );
    }
  }
}
