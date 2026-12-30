import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import AnimatedContent from './reactbits/AnimatedContent.jsx';
import Counter from './reactbits/Counter.jsx';
import GlassSurface, { GlassLens } from './reactbits/GlassSurface.jsx';
import Graficos from './Graficos.jsx';
import Sheet from './Sheet.jsx';
import Videos from './Videos.jsx';
import { pedir, temPasse } from './api.js';
import { CANAIS, canalAtual, trocarCanal } from './canal.js';
import Segmented from './Segmented.jsx';
import { fotoGuardada, puxarFoto } from './foto.js';
import { chave, METRICS, clean, dayNum, fmtDate, juntar, load, num, parseRecords, sign, signed, signed1, store, today, tone } from './data.js';

const TABS = [
  ['Resumo', <path d="M5 20v-6M12 20V4M19 20v-9" />],
  ['Histórico', <path d="M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01" />],
  ['Vídeos', <path d="M7 4.5v15l12-7.5z" />]
];
const Icon = ({ children, size = 24 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{children}</svg>
);
const Enter = ({ children }) => (
  <AnimatedContent className="stack" trigger="mount" distance={18} duration={0.5} stagger={0.06}>{children}</AnimatedContent>
);

function Hero({ last, prev }) {
  const value = prev ? last.followers - prev.followers : last.followers;
  const chars = num(Math.abs(value)).length + (prev && value ? 1 : 0);
  const room = Math.min(window.innerWidth, 640) - 40;
  const [size, setSize] = useState(96);
  useLayoutEffect(() => setSize(Math.min(104, Math.floor(room / (chars * 0.6)))), [room, chars]);
  const gap = prev ? dayNum(last.date) - dayNum(prev.date) : 0;
  return (
    <section className="hero" aria-live="polite">
      <h2>{prev ? 'Novos seguidores' : 'Seguidores'}</h2>
      <div className={'big ' + (prev ? tone(value) : 'flat')}>
        <Counter value={Math.abs(value)} prefix={prev ? sign(value) : ''} locale="pt-BR" fontSize={size} fontWeight={700} fade={0.12} />
      </div>
      {prev ? (
        <p>
          {fmtDate(prev.date)} a {fmtDate(last.date)}
          {prev.followers > 0 && `, ${signed1((value / prev.followers) * 100)}%`}
          {gap > 1 && `, média de ${signed1(value / gap)} por dia`}
          <br />Total: {num(last.followers)}
        </p>
      ) : <p>Em {fmtDate(last.date)}. Os gráficos começam no segundo dia.</p>}
    </section>
  );
}

const hora = ms => new Intl.DateTimeFormat('pt-BR', { hour: '2-digit', minute: '2-digit' }).format(ms);
function Summary({ records, vivo, onAdd }) {
  const last = records.at(-1), prev = records.at(-2);
  if (!last) return (
    <Enter>
      <section className="blank">
        <h2>Comece com os números de hoje</h2>
        <p>Entre com a senha na aba Vídeos e os números chegam sozinhos. Ou anote à mão.</p>
        <button className="cta" onClick={onAdd}>Registrar hoje</button>
      </section>
    </Enter>
  );
  return (
    <Enter>
      <Hero last={last} prev={prev} />
      {vivo?.lido && <p className="vivo"><i aria-hidden="true" className={Date.now() - vivo.lido < 3e5 ? '' : 'velho'} />Lido do TikTok às {hora(vivo.lido)}</p>}
      {prev ? <Graficos records={records} /> : <>
        <div className="pair">
          {['likes', 'videos'].map(f => <section className="card stat" key={f}><h2>{METRICS[f]}</h2><b>{num(last[f])}</b></section>)}
        </div>
        {last.views !== undefined && <section className="card stat"><h2>Views</h2><b>{num(last.views)}</b></section>}
      </>}
      {vivo?.videos.length > 0 && (
        <section>
          <h2 className="group-title">Seus vídeos</h2>
          <div className="group">
            {vivo.videos.map(v => (
              <div className="feito" key={v.saiu + v.texto}>
                <span className="linha-video">{v.texto || 'Sem legenda'}<small>{fmtDate(new Date(v.saiu).toISOString().slice(0, 10))}, {num(v.curtidas)} curtidas</small></span>
                <b>{num(v.views)}<small>views</small></b>
              </div>
            ))}
          </div>
          <p className="note">As views dos vídeos mais antigos atualizam a cada 4 horas.</p>
        </section>
      )}
    </Enter>
  );
}

function History({ records, onEdit, onExport, onImport }) {
  const months = [];
  records.forEach((r, i) => {
    const key = r.date.slice(0, 7);
    if (months.at(-1)?.key !== key) months.push({ key, rows: [] });
    months.at(-1).rows.unshift([r, records[i - 1]]);
  });
  const Diff = ({ r, p, f }) => p ? <em className={tone(r[f] - p[f])}>{signed(r[f] - p[f])}</em> : null;
  return (
    <Enter>
      {!records.length && <p className="note">Nenhum dia registrado ainda.</p>}
      {months.reverse().map(({ key, rows }) => (
        <section key={key}>
          <h2 className="group-title">{fmtDate(key + '-01', { month: 'long', year: 'numeric' })}</h2>
          <div className="group">
            {rows.map(([r, p]) => {
              const gap = p ? dayNum(r.date) - dayNum(p.date) : 1;
              return (
                <button key={r.date} className="day" onClick={() => onEdit(r.date)} aria-label={`Editar ${fmtDate(r.date)}: ${num(r.followers)} seguidores`}>
                  <span className="date">{fmtDate(r.date)}{gap > 1 && <small>em {gap} dias</small>}</span>
                  <span className="main-value"><Diff r={r} p={p} f="followers" />{num(r.followers)}</span>
                  <span className="extra">{num(r.likes)} curtidas <Diff r={r} p={p} f="likes" /></span>
                  <span className="extra">{num(r.videos)} vídeos <Diff r={r} p={p} f="videos" /></span>
                </button>
              );
            })}
          </div>
        </section>
      ))}
      <section>
        <h2 className="group-title">Cópia dos dados</h2>
        <div className="group">
          <button className="line" onClick={onExport} disabled={!records.length}>Exportar</button>
          <button className="line" onClick={onImport}>Importar</button>
        </div>
        <p className="note">Os registros ficam só neste navegador. Exporte de vez em quando para não perder.</p>
      </section>
    </Enter>
  );
}

export default function App() {
  const [canal, setCanal] = useState(canalAtual);
  const [tab, setTab] = useState(() => (new URLSearchParams(location.search).get('aba') === 'videos' ? 2 : 0));
  // a chave recomeça a tela do zero: nada de um canal aparece no outro
  return <Tela key={canal.id} canal={canal} tab={tab} setTab={setTab} onCanal={id => { setCanal(trocarCanal(id)); scrollTo(0, 0); }} />;
}

function Tela({ canal, tab, setTab, onCanal }) {
  const [records, setRecords] = useState(load);
  const [vivo, setVivo] = useState(null); // o que a VM leu do TikTok
  const [foto, setFoto] = useState(fotoGuardada);
  const [sheet, setSheet] = useState(null); // null, { editing: data | null }
  const [toast, setToast] = useState(null); // { text, before }
  const file = useRef(null);

  useEffect(() => { // outra aba do navegador salvou algo
    const sync = e => { if (e.key === chave()) setRecords(load()); };
    addEventListener('storage', sync);
    return () => removeEventListener('storage', sync);
  }, []);
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 6000);
    return () => clearTimeout(t);
  }, [toast]);

  useEffect(() => {
    let vale = true;
    const buscar = async () => {
      if (document.hidden || !temPasse()) return;
      try {
        const d = await pedir('/numeros');
        if (!vale) return;
        const antes = load(), list = juntar(antes, d.dias);
        if (list !== antes && store(list)) setRecords(list);
        setVivo(d);
        const nova = await puxarFoto(d.foto).catch(() => null);
        if (vale && nova) setFoto(nova);
      } catch (e) { if (vale && e.status === 401) setVivo(null); }
    };
    buscar();
    const t = setInterval(buscar, 30000);
    document.addEventListener('visibilitychange', buscar);
    return () => { vale = false; clearInterval(t); document.removeEventListener('visibilitychange', buscar); };
  }, [tab]);
  useEffect(() => { // tocou num aviso com o app aberto
    const abrir = e => { if (e.data === 'videos') setTab(2); };
    navigator.serviceWorker?.addEventListener('message', abrir);
    return () => navigator.serviceWorker?.removeEventListener('message', abrir);
  }, []);

  const commit = (list, text, before) => {
    if (!store(list)) return setToast({ text: 'Não consegui salvar: o navegador bloqueou o armazenamento.' });
    setRecords(list);
    setSheet(null);
    setToast(text ? { text, before } : null);
  };
  const avisar = useCallback(text => setToast({ text }), []);
  const go = i => { if (i !== tab) { setTab(i); scrollTo(0, 0); } };

  const exportFile = () => {
    const url = URL.createObjectURL(new Blob([JSON.stringify(records, null, 2)], { type: 'application/json' }));
    Object.assign(document.createElement('a'), { href: url, download: `tiktok-${canal.id && canal.id + '-'}${today()}.json` }).click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  const importFile = async e => {
    const picked = e.target.files[0];
    e.target.value = '';
    if (!picked) return;
    const list = parseRecords(await picked.text());
    if (!list?.length) return setToast({ text: 'Esse arquivo não tem o formato do Exportar. Nada mudou.' });
    const before = load();
    commit(clean([...before, ...list]), list.length === 1 ? '1 dia importado' : `${list.length} dias importados`, before);
  };

  const last = records.at(-1), prev = records.at(-2);
  const mood = tab === 0 && prev ? tone(last.followers - prev.followers) : tab === 0 ? 'up' : 'flat';

  return (
    <>
      <div className={'wash ' + mood} aria-hidden="true" />
      <main>
        <header className="topo">
          <img src={foto ?? canal.logo} alt="" width="54" height="54" />
          <div><p>{canal.nome}</p><h1>{TABS[tab][0]}</h1></div>
        </header>
        <Segmented label="Canal" options={CANAIS.map(c => [c.id, c.curto])} value={canal.id} onChange={id => id !== canal.id && onCanal(id)} />
        {tab === 0
          ? <Summary key="r" records={records} vivo={vivo} onAdd={() => setSheet({ editing: null })} />
          : tab === 2 ? <Videos key="v" avisar={avisar} />
          : <History key="h" records={records} onEdit={date => setSheet({ editing: date })} onExport={exportFile} onImport={() => file.current.click()} />}
      </main>
      <input ref={file} type="file" accept=".json,application/json" hidden onChange={importFile} />

      <div className="edge" aria-hidden="true" />
      <div className="dock">
        <GlassSurface className="bar" width={Math.min(276, innerWidth - 98)} height={62} borderRadius={31} intro={false}>
          <nav className="tabs" aria-label="Seções">
            {TABS.map(([name, icon], i) => (
              <button key={name} aria-current={i === tab ? 'page' : undefined} onClick={() => go(i)}><Icon>{icon}</Icon>{name}</button>
            ))}
          </nav>
          <GlassLens control="tabs" value={tab} onChange={go} />
        </GlassSurface>
        <GlassSurface className="plus" width={62} height={62} borderRadius={31} tint="#0A6FE0" tintOpacity={0.92} intro={false}>
          <button className="add" aria-label="Registrar dia" onClick={() => setSheet({ editing: null })}><Icon size={28}><path d="M12 5v14M5 12h14" /></Icon></button>
        </GlassSurface>
      </div>

      <div role="status" className="toast-area">
        <AnimatePresence>
          {toast && (
            <motion.div key={toast.text} className="toast" initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 16 }}>
              {toast.text}
              {toast.before && <button onClick={() => commit(toast.before)}>Desfazer</button>}
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      <AnimatePresence>
        {sheet && (
          <Sheet key="sheet" records={records} editing={sheet.editing} onClose={() => setSheet(null)}
            onSave={(rec, editing) => {
              const before = load();
              commit(clean([...before.filter(r => r.date !== editing && r.date !== rec.date), rec]), `${fmtDate(rec.date)} salvo`, before);
            }}
            onDelete={date => { const before = load(); commit(before.filter(r => r.date !== date), `${fmtDate(date)} excluído`, before); }} />
        )}
      </AnimatePresence>
    </>
  );
}
