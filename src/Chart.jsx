import { useLayoutEffect, useRef, useState } from 'react';
import { METRICS, compact, dayNum, fmtDate, isoOf, signed, signed1, tone } from './data.js';
import Segmented from './Segmented.jsx';

const H = 220, L = 44, R = 2, T = 10, B = 26;

function niceStep(span) {
  const raw = Math.max(span / 3, 1), p = 10 ** Math.floor(Math.log10(raw));
  return Math.max(1, [1, 2, 5, 10].find(m => m * p >= raw) * p);
}
function useWidth() {
  const ref = useRef(null);
  const [width, setWidth] = useState(0);
  useLayoutEffect(() => {
    const read = () => setWidth(ref.current.clientWidth);
    read();
    const watch = new ResizeObserver(read);
    watch.observe(ref.current);
    return () => watch.disconnect();
  }, []);
  return [ref, width];
}
function barPath(x, w, y0, y1) {
  const r = Math.min(4, w / 2, Math.abs(y1 - y0)), k = y1 > y0 ? 1 : -1;
  return `M${x} ${y0}V${y1 - k * r}Q${x} ${y1} ${x + r} ${y1}H${x + w - r}Q${x + w} ${y1} ${x + w} ${y1 - k * r}V${y0}Z`;
}

export default function Chart({ records: todos }) {
  const [metric, setMetric] = useState('followers');
  const comViews = todos.filter(r => r.views !== undefined), records = metric === 'views' ? comViews : todos;
  const nomes = comViews.length > 1 ? { followers: 'Seguidores', likes: 'Curtidas', views: 'Views', videos: 'Vídeos' } : METRICS;
  const [range, setRange] = useState('30');
  const [picked, setPicked] = useState(null);
  const [ref, W] = useWidth();

  const last = dayNum(records.at(-1).date);
  const start = Math.max(dayNum(records[0].date) + 1, range === '30' ? last - 29 : -Infinity);
  const days = Math.max(last - start + 1, 14);
  // Cada barra cobre os dias entre dois registros; a altura é a média diária.
  const bars = records.slice(1).map((r, i) => {
    const p = records[i], a = dayNum(p.date) + 1, b = dayNum(r.date), total = r[metric] - p[metric];
    return { a, b, n: b - a + 1, total, avg: total / (b - a + 1), from: p.date, to: r.date };
  }).filter(b => b.b >= start);

  const max = Math.max(0, ...bars.map(b => b.avg)), min = Math.min(0, ...bars.map(b => b.avg));
  const step = niceStep(max - min);
  const hi = Math.max(Math.ceil(max / step) * step, min < 0 ? 0 : step), lo = Math.floor(min / step) * step;
  const y = v => T + ((hi - v) / (hi - lo)) * (H - T - B);
  const slot = Math.max(W - L - R, 1) / days, x = d => L + (d - start) * slot;
  const ticks = Array.from({ length: Math.round((hi - lo) / step) + 1 }, (_, i) => lo + i * step);
  const every = Math.ceil(62 / slot), gap = slot > 5 ? 2 : slot > 2 ? 1 : 0;
  const dates = Array.from({ length: days }, (_, i) => start + i).filter(d => (d - start) % every === 0 && x(d) + 38 < W);

  const bar = picked !== null ? bars[picked] : null;
  const mean = bars.reduce((sum, b) => sum + b.avg * (b.b - Math.max(b.a, start) + 1), 0) / (last - start + 1);
  const pick = e => {
    const px = e.clientX - e.currentTarget.getBoundingClientRect().left;
    const day = start + Math.floor((px - L) / slot);
    const i = bars.findIndex(b => day >= b.a && day <= b.b);
    setPicked(px < L || i < 0 ? null : i);
  };
  const change = set => v => { setPicked(null); set(v); };

  return (
    <section className="card chart">
      <div className="card-head">
        <h2>Ganho por dia</h2>
        <Segmented small label="Período" options={[['30', '30 dias'], ['all', 'Tudo']]} value={range} onChange={change(setRange)} />
      </div>
      <Segmented small={comViews.length > 1} label="Métrica" options={Object.entries(nomes)} value={metric} onChange={change(setMetric)} />
      <p className="readout">
        <b className={tone(bar ? bar.total : mean)}>{bar ? signed(bar.total) : signed1(mean)}</b>{' '}
        <span>{!bar ? 'em média por dia' : bar.n > 1
          ? `de ${fmtDate(bar.from)} a ${fmtDate(bar.to)}, ${signed1(bar.avg)} por dia` : `em ${fmtDate(bar.to)}`}</span>
      </p>
      <div ref={ref} className="plot">
        {W > 0 && (
          <svg width={W} height={H} role="img" aria-label={`${nomes[metric]} ganhos por dia. Os valores estão na aba Histórico.`}
            onPointerMove={pick} onPointerDown={pick} onPointerLeave={() => setPicked(null)}>
            {ticks.map(v => (
              <g key={v}>
                <line x1={L} x2={W - R} y1={y(v)} y2={y(v)} className={v === 0 ? 'zero' : 'grid'} />
                <text x={L - 8} y={y(v) + 4} textAnchor="end">{compact(v)}</text>
              </g>
            ))}
            {dates.map(d => <text key={d} x={x(d)} y={H - 6}>{fmtDate(isoOf(d), { day: '2-digit', month: '2-digit' })}</text>)}
            {bars.map((b, i) => {
              const x0 = x(Math.max(b.a, start)) + gap / 2;
              return b.avg !== 0 && (
                <path key={b.to} className={tone(b.avg)} opacity={bar && picked !== i ? 0.35 : 1}
                  d={barPath(x0, Math.max(x(b.b + 1) - gap / 2 - x0, 1), y(0), y(b.avg))} />
              );
            })}
          </svg>
        )}
      </div>
    </section>
  );
}
