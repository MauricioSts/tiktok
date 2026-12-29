import { useCallback, useEffect, useRef, useState } from 'react';
import AnimatedContent from './reactbits/AnimatedContent.jsx';
import { endereco, entrar, pedir, sair } from './api.js';
import { desligar, faltaInstalar, ligado, ligar, temAvisos } from './avisos.js';

const MAX = 2200;
const quando = ms => new Intl.DateTimeFormat('pt-BR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }).format(ms).replace(/\./g, '');
const DIA = 864e5, FUSO = 'America/Sao_Paulo';
const data = ms => new Intl.DateTimeFormat('en-CA', { timeZone: FUSO }).format(ms);
const hora = ms => new Intl.DateTimeFormat('pt-BR', { timeZone: FUSO, hour: '2-digit', minute: '2-digit' }).format(ms).replace(':00', 'h').replace(':', 'h').replace(/^0/, '');
const perto = ms => (data(ms) === data(Date.now()) ? 'hoje' : data(ms) === data(Date.now() + DIA) ? 'amanhã' : null);
const diaCurto = ms => new Intl.DateTimeFormat('pt-BR', { timeZone: FUSO, day: 'numeric', month: 'short' }).format(ms).replace(/\./g, '').replace(' de ', ' ');
const semana = ms => new Intl.DateTimeFormat('pt-BR', { timeZone: FUSO, weekday: 'long' }).format(ms).replace('-feira', '');
const horario = ms => `${perto(ms) ?? diaCurto(ms)} às ${hora(ms)}`; // "hoje às 21h", "31 dez às 13h"
const Enter = ({ children }) => <AnimatedContent className="stack" trigger="mount" distance={18} duration={0.5} stagger={0.06}>{children}</AnimatedContent>;

function Entrada({ onEntrar }) {
  const [erro, setErro] = useState(''), [indo, setIndo] = useState(false);
  const enviar = async e => {
    e.preventDefault();
    const senha = new FormData(e.currentTarget).get('senha');
    if (!senha) return setErro('Digite a senha.');
    setIndo(true); setErro('');
    try { await entrar(senha); onEntrar(); } catch (x) { setErro(x.message); setIndo(false); }
  };
  return (
    <Enter>
      <form className="blank login" onSubmit={enviar} noValidate>
        <h2>Entre para ver seus vídeos</h2>
        <p>Assista, ajuste a legenda e poste daqui. A senha é pedida uma vez neste aparelho.</p>
        <input type="text" name="usuario" autoComplete="username" value="videos" readOnly hidden />
        <label htmlFor="senha">Senha</label>
        <input id="senha" name="senha" type="password" autoComplete="current-password" aria-invalid={!!erro} aria-describedby={erro ? 'senha-erro' : undefined} />
        {erro && <p className="error" id="senha-erro" role="alert">{erro}</p>}
        <button className="cta" disabled={indo}>{indo ? 'Entrando…' : 'Entrar'}</button>
      </form>
    </Enter>
  );
}

function Avisos({ avisar }) {
  const [on, setOn] = useState(null), [indo, setIndo] = useState(false);
  useEffect(() => { ligado().then(setOn, () => setOn(false)); }, []);
  const trocar = async () => {
    setIndo(true);
    try { if (on) await desligar(); else await ligar(); setOn(!on); if (on) avisar('Avisos desligados'); } catch (e) { avisar(e.message); }
    setIndo(false);
  };
  if (on === null) return null;
  return (
    <section>
      <h2 className="group-title">Avisos no celular</h2>
      {faltaInstalar || !temAvisos ? (
        <p className="aviso"><span>{faltaInstalar
          ? <><b>No iPhone, instale o app primeiro.</b> No Safari, toque em Compartilhar e em Adicionar à Tela de Início. Depois abra pelo ícone novo e ligue os avisos aqui.</>
          : <><b>Este navegador não tem avisos.</b> Abra pelo Chrome, no Android, ou pelo Safari, no iPhone.</>}</span></p>
      ) : <>
        <div className="group"><button className="line" disabled={indo} onClick={trocar}>{indo ? 'Só um momento…' : on ? 'Desligar avisos' : 'Ligar avisos neste celular'}</button></div>
        <p className="note">Aviso quando um vídeo sai no TikTok, quando dá erro e, às 8h, quais ficaram prontos de madrugada.</p>
      </>}
    </section>
  );
}

// Dia e horário em que o vídeo sai. "vaga" é o horário marcado agora, sempre um livre.
function Escolha({ id, agenda, vaga, travado, onEscolher }) {
  const dia = data(vaga.quando), dias = [...new Set(agenda.map(a => data(a.quando)))].map(d => agenda.filter(a => data(a.quando) === d)).filter(vs => vs.some(a => a.estado !== 'passou'));
  const trocarDia = d => {
    const livres = agenda.filter(a => data(a.quando) === d && a.estado === 'livre');
    onEscolher((livres.find(a => hora(a.quando) === hora(vaga.quando)) ?? livres[0]).quando);
  };
  return (
    <div className="escolha">
      <label htmlFor={'d' + id}>Dia e horário</label>
      <div className="dia">
        <select id={'d' + id} value={dia} disabled={travado} onChange={e => trocarDia(e.target.value)}>
          {dias.map(vs => {
            const q = vs[0].quando, p = perto(q), cheio = !vs.some(a => a.estado === 'livre');
            return <option key={q} value={data(q)} disabled={cheio}>{p ? `${p[0].toUpperCase()}${p.slice(1)}, ${diaCurto(q)}` : `${semana(q)[0].toUpperCase()}${semana(q).slice(1)}, ${diaCurto(q)}`}{cheio && ' (sem horário)'}</option>;
          })}
        </select>
      </div>
      <div className="horas" role="group" aria-label="Horário">
        {agenda.filter(a => data(a.quando) === dia).map(a => (
          <button type="button" key={a.quando} aria-pressed={a.quando === vaga.quando} disabled={travado || a.estado !== 'livre'} onClick={() => onEscolher(a.quando)}>
            {hora(a.quando)}<small>{a.estado === 'livre' ? 'livre' : a.estado === 'passou' ? 'já passou' : a.por}</small>
          </button>
        ))}
      </div>
    </div>
  );
}

function Video({ v, ensaio, proximo, agenda, onMudou, avisar }) {
  const [legenda, setLegenda] = useState(v.legenda), [salva, setSalva] = useState(v.legenda);
  const [src, setSrc] = useState(v.video), [indo, setIndo] = useState(false), [certeza, setCerteza] = useState(false), [escolha, setEscolha] = useState(null);
  const tentou = useRef(null);
  const livre = v.status === 'pronto' || v.status === 'erro', texto = legenda.trim();
  const vagas = agenda.filter(a => a.estado === 'livre'), vaga = vagas.find(a => a.quando >= (escolha ?? 0)) ?? vagas[0]; // perdeu o horário escolhido: o próximo livre depois dele
  const acao = async (caminho, dados) => {
    setIndo(true);
    try { await pedir(`/videos/${v.id}/${caminho}`, 'POST', dados); } catch (e) { avisar(e.message); }
    await onMudou(); setIndo(false); setCerteza(false);
  };
  const agendar = async () => {
    setIndo(true);
    try { const { quando: q } = await pedir(`/videos/${v.id}/agendar`, 'POST', { legenda: texto, quando: vaga?.quando }); avisar(`Combinado: sai ${horario(q)}`); } catch (e) { avisar(e.message); }
    await onMudou(); setIndo(false);
  };
  const salvar = async () => {
    if (!livre || !texto || texto.length > MAX || texto === salva) return;
    try { await pedir(`/videos/${v.id}`, 'PUT', { legenda: texto }); setSalva(texto); } catch (e) { avisar(e.message); }
  };
  // O endereço do vídeo vence depois de algumas horas: troca pelo novo uma vez.
  const falhou = () => { if (tentou.current !== v.video) { tentou.current = v.video; setSrc(v.video); } };
  return (
    <section className="card video" aria-label={v.nome}>
      <video src={endereco(src)} controls playsInline preload="metadata" onError={falhou} />
      <div className="video-info"><h2>{v.nome}</h2><p>Chegou em {quando(v.chegou)}</p></div>
      {v.status === 'erro' && <p className="aviso ruim" role="alert"><b>Não foi postado.</b> {v.erro} O vídeo continua aqui.</p>}
      {livre && <>
        <label htmlFor={'l' + v.id}>Legenda e hashtags</label>
        <textarea id={'l' + v.id} rows={5} value={legenda} onChange={e => setLegenda(e.target.value)} onBlur={salvar} />
        <p className={'conta' + (texto.length > MAX ? ' down' : '')}>{texto.length} de {MAX}</p>
        {certeza ? (
          <div className="acoes" role="group" aria-label="Confirmar descarte">
            <button className="pill" disabled={indo} onClick={() => setCerteza(false)}>Manter</button>
            <button className="pill apagar" disabled={indo} onClick={() => acao('descartar')}>Apagar de vez</button>
          </div>
        ) : <>
          {vaga && <Escolha id={v.id} agenda={agenda} vaga={vaga} travado={indo} onEscolher={setEscolha} />}
          <div className="acoes tres">
            <button className="pill main" disabled={indo || !texto || texto.length > MAX} onClick={agendar}>Postar {horario(vaga?.quando ?? proximo)}</button>
            <button className="pill" disabled={indo} onClick={() => setCerteza(true)}>Descartar</button>
            <button className="pill" disabled={indo || !texto || texto.length > MAX} onClick={() => acao('postar', { legenda: texto })}>Postar agora</button>
          </div>
        </>}
      </>}
      {v.status === 'agendado' && <>
        <p className="aviso" role="status"><span><b>Sai {horario(v.quando)}.</b> A VM posta sozinha, pode fechar o app. Para trocar o horário, cancele e escolha outro.</span></p>
        <button className="pill cancelar" disabled={indo} onClick={() => acao('cancelar')}>Cancelar</button>
      </>}
      {(v.status === 'subindo' || v.status === 'conferindo') && (
        <p className="aviso" role="status"><i className="roda" aria-hidden="true" />{v.status === 'subindo' ? 'Enviando o vídeo…' : ensaio ? 'Conferindo…' : 'Esperando o TikTok confirmar…'}</p>
      )}
      {v.status === 'duvida' && <>
        <p className="aviso ruim" role="alert"><b>Confira no seu TikTok.</b> {v.erro}</p>
        <div className="acoes">
          <button className="pill" disabled={indo} onClick={() => acao('resolver', { saiu: false })}>Não saiu</button>
          <button className="pill main" disabled={indo} onClick={() => acao('resolver', { saiu: true })}>Já saiu</button>
        </div>
      </>}
    </section>
  );
}

export default function Videos({ avisar }) {
  const [dentro, setDentro] = useState(true), [dados, setDados] = useState(null), [erro, setErro] = useState('');
  const emAndamento = useRef(new Set());
  const buscar = useCallback(async () => {
    try {
      const d = await pedir('/videos');
      for (const p of d.publicados) if (emAndamento.current.has(p.id)) avisar(p.ensaio ? 'Ensaio concluído. Nada foi postado.' : 'Vídeo publicado no TikTok');
      emAndamento.current = new Set(d.fila.filter(v => v.status === 'subindo' || v.status === 'conferindo').map(v => v.id));
      setDados(d); setErro('');
    } catch (e) { if (e.status === 401) { setDados(null); setDentro(false); } else setErro(e.message); }
  }, [avisar]);

  const ocupado = dados?.fila.some(v => v.status === 'subindo' || v.status === 'conferindo');
  useEffect(() => {
    if (!dentro) return;
    buscar();
    const seVisivel = () => { if (!document.hidden) buscar(); };
    const t = setInterval(seVisivel, ocupado ? 3000 : 30000);
    document.addEventListener('visibilitychange', seVisivel);
    return () => { clearInterval(t); document.removeEventListener('visibilitychange', seVisivel); };
  }, [dentro, ocupado, buscar]);

  if (!dentro) return <Entrada onEntrar={() => setDentro(true)} />;
  if (!dados) return <div className="stack"><p className="note" role="status">{erro || 'Buscando seus vídeos…'}</p>{erro && <button className="pill" onClick={buscar}>Tentar de novo</button>}</div>;
  return (
    <Enter>
      {erro && <p className="aviso ruim" role="alert">{erro}</p>}
      {dados.ensaio && <p className="aviso"><span><b>Modo ensaio.</b> O botão Postar funciona, mas nada vai para o TikTok.</span></p>}
      {!dados.fila.length && <section className="blank"><h2>Nenhum vídeo esperando</h2><p>Quando a VM terminar um vídeo, ele aparece aqui para você assistir e postar.</p></section>}
      {dados.fila.map(v => <Video key={v.id} v={v} ensaio={dados.ensaio} proximo={dados.proximo} agenda={dados.agenda ?? []} onMudou={buscar} avisar={avisar} />)}
      {dados.publicados.length > 0 && (
        <section>
          <h2 className="group-title">Publicados</h2>
          <div className="group">
            {dados.publicados.map(p => (
              <div className="feito" key={p.id}>
                <span>{p.nome}<small>{p.ensaio ? 'Ensaio, não foi postado' : quando(p.publicado)}</small></span>
                {p.link && <a href={p.link} target="_blank" rel="noreferrer">Ver no TikTok</a>}
              </div>
            ))}
          </div>
        </section>
      )}
      <Avisos avisar={avisar} />
      {!dados.aberto && <div className="group"><button className="line" onClick={() => sair().then(() => { setDados(null); setDentro(false); })}>Sair dos vídeos</button></div>}
    </Enter>
  );
}
