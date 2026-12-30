import { useLayoutEffect, useRef, useState } from 'react';
import { compact, dayNum, fmtDate, isoOf, num, signed, signed1, today, tone } from './data.js';
import Segmented from './Segmented.jsx';

const H = 168, L = 44, R = 6, T = 10, B = 26;
const CAMPOS = [['followers', 'Seguidores'], ['likes', 'Curtidas'], ['views', 'Views'], ['videos', 'Vídeos']];
const PERIODOS = [['7', '7 dias'], ['30', '30 dias'], ['tudo', 'Tudo']];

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
const quando = iso => (iso === today() ? 'hoje, até agora' : `em ${fmtDate(iso)}`);

// "marca" é o dia tocado: vale para todos os gráficos, para comparar o mesmo dia.
function Grafico({ nome, campo, records, porDia, start, days, marca, onMarcar }) {
  const [ref, W] = useWidth();
  const list = records.filter(r => r[campo] !== undefined), ultimo = list.at(-1);
  // Cada barra cobre os dias entre dois registros; a altura é a média diária.
  const barras = list.slice(1).map((r, i) => {
    const p = list[i], a = dayNum(p.date) + 1, b = dayNum(r.date), total = r[campo] - p[campo];
    return { a, b, n: b - a + 1, total, avg: total / (b - a + 1), from: p.date, to: r.date };
  }).filter(b => b.b >= start);
  const pontos = list.map(r => ({ d: dayNum(r.date), v: r[campo], date: r.date })).filter(p => p.d >= start);

  const vals = porDia ? [0, ...barras.map(b => b.avg)] : pontos.map(p => p.v);
  const max = Math.max(...vals), min = Math.min(...vals), step = niceStep(max - min);
  const lo = Math.floor(min / step) * step, hi = Math.max(Math.ceil(max / step) * step, lo + step);
  const slot = Math.max(W - L - R, 1) / days;
  const x = d => L + (d - start) * slot, meio = d => x(d) + slot / 2, y = v => T + ((hi - v) / (hi - lo)) * (H - T - B);
  const ticks = Array.from({ length: Math.round((hi - lo) / step) + 1 }, (_, i) => lo + i * step);
  const semana = days <= 7, every = Math.ceil((semana ? 30 : 46) / slot), gap = slot > 5 ? 2 : slot > 2 ? 1 : 0;
  const dates = Array.from({ length: days }, (_, i) => start + i).filter(d => (d - start) % every === 0 && meio(d) + 18 < W);

  const naBarra = porDia && marca !== null ? barras.find(b => marca >= b.a && marca <= b.b) : null;
  const noPonto = !porDia && marca !== null ? pontos.find(p => p.d === marca) : null;
  const barra = naBarra ?? barras.at(-1), ponto = noPonto ?? pontos.at(-1);
  const inicio = barras.length ? Math.max(barras[0].a, start) : 0;
  const media = barras.length ? barras.reduce((s, b) => s + b.avg * (b.b - Math.max(b.a, start) + 1), 0) / (barras.at(-1).b - inicio + 1) : 0;
  const tocar = e => {
    const px = e.clientX - e.currentTarget.getBoundingClientRect().left;
    const d = start + Math.floor((px - L) / slot);
    const alvo = px < L ? null : porDia ? (barras.some(b => d >= b.a && d <= b.b) ? d : null)
      : pontos.reduce((m, p) => (m === null || Math.abs(p.d - d) < Math.abs(m - d) ? p.d : m), null);
    if (alvo !== marca) onMarcar(alvo);
  };

  return (
    <section className="card chart">
      <div className="card-head"><h2>{nome}</h2>{porDia && <span>Total: {num(ultimo[campo])}</span>}</div>
      <div className="readout">
        {porDia
          ? <p><b className={tone(barra.total)}>{signed(barra.total)}</b> {barra.n > 1 ? `de ${fmtDate(barra.from)} a ${fmtDate(barra.to)}` : quando(barra.to)}</p>
          : <p><b>{num(ponto.v)}</b> {quando(ponto.date)}</p>}
        {porDia && barras.length > 1 && <p>Média: {Math.abs(media) < 100 ? signed1(media) : signed(Math.round(media))}</p>}
      </div>
      <div ref={ref} className="plot">
        {W > 0 && (
          <svg width={W} height={H} role="img" aria-label={`${nome}, ${porDia ? 'ganho por dia' : 'total em cada dia'}. Os valores estão na aba Histórico.`}
            onPointerMove={tocar} onPointerDown={tocar} onPointerLeave={e => e.pointerType === 'mouse' && onMarcar(null)}>
            {ticks.map(v => (
              <g key={v}>
                <line x1={L} x2={W - R} y1={y(v)} y2={y(v)} className={porDia && v === 0 ? 'zero' : 'grid'} />
                <text x={L - 8} y={y(v) + 4} textAnchor="end">{compact(v)}</text>
              </g>
            ))}
            {dates.map(d => (
              <text key={d} x={meio(d)} y={H - 6} textAnchor="middle">
                {semana ? fmtDate(isoOf(d), { weekday: 'short' }) : fmtDate(isoOf(d), { day: '2-digit', month: '2-digit' })}
              </text>
            ))}
            {porDia ? barras.map(b => {
              const x0 = x(Math.max(b.a, start)) + gap / 2, largura = Math.max(x(b.b + 1) - gap / 2 - x0, 1), w = b.n > 1 ? largura : Math.min(largura, 28);
              return b.avg !== 0 && (
                <path key={b.to} className={tone(b.avg)} opacity={naBarra && naBarra !== b ? 0.35 : 1} d={barPath(x0 + (largura - w) / 2, w, y(0), y(b.avg))} />
              );
            }) : <>
              {noPonto && <line x1={meio(noPonto.d)} x2={meio(noPonto.d)} y1={T} y2={H - B} className="zero" />}
              <polyline className="traco" points={pontos.map(p => `${meio(p.d)},${y(p.v)}`).join(' ')} />
              {pontos.filter(p => slot > 16 || p === ponto).map(p => <circle key={p.d} className="ponto" cx={meio(p.d)} cy={y(p.v)} r={p === ponto ? 5.5 : 4} />)}
            </>}
          </svg>
        )}
      </div>
    </section>
  );
}

export default function Graficos({ records }) {
  const [modo, setModo] = useState('dia'), [periodo, setPeriodo] = useState('7'), [marca, setMarca] = useState(null);
  const porDia = modo === 'dia', last = dayNum(records.at(-1).date), primeiro = dayNum(records[0].date);
  const start = Math.max(primeiro + (porDia ? 1 : 0), periodo === 'tudo' ? -Infinity : last - Number(periodo) + 1);
  const days = Math.max(last - start + 1, periodo === '7' ? 7 : 14);
  const temDados = f => { const l = records.filter(r => r[f] !== undefined); return l.length > 1 && dayNum(l.at(-1).date) >= start; };
  const mudar = set => v => { setMarca(null); set(v); };
  return (
    <>
      <section className="ajustes" aria-label="Gráficos">
        <h2>Crescimento dia a dia</h2>
        {records.length < 4 && <p>A contagem começou em {fmtDate(records[0].date)}. Cada dia novo entra sozinho.</p>}
        <Segmented label="O que mostrar" options={[['dia', 'Ganho por dia'], ['total', 'Total']]} value={modo} onChange={mudar(setModo)} />
        <Segmented label="Período" options={PERIODOS} value={periodo} onChange={mudar(setPeriodo)} />
      </section>
      {CAMPOS.filter(([f]) => temDados(f)).map(([f, nome]) => (
        <Grafico key={f} nome={nome} campo={f} records={records} porDia={porDia} start={start} days={days} marca={marca} onMarcar={setMarca} />
      ))}
    </>
  );
}
