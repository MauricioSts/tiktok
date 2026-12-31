import { useCallback, useEffect, useRef, useState } from 'react';
import AnimatedContent from './reactbits/AnimatedContent.jsx';
import { baixar, endereco, entrar, linkDeBaixar, pedir, podeCompartilhar, sair } from './api.js';
import { desligar, faltaInstalar, ligado, ligar, temAvisos } from './avisos.js';

const MAX = 2200;
const quando = ms => new Intl.DateTimeFormat('pt-BR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }).format(ms).replace(/\./g, '');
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
        <p>Assista, ajuste a legenda e baixe daqui. A senha é pedida uma vez neste aparelho.</p>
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
        <p className="note">Aviso às 8h com os vídeos que ficaram prontos de madrugada, e quando algum dá erro.</p>
      </>}
    </section>
  );
}

const lista = h => h.length > 1 ? h.slice(0, -1).join(', ') + ' e ' + h.at(-1) : h[0];
function Geracao({ g, onMudou, avisar }) {
  const [indo, setIndo] = useState(false);
  const trocar = async () => {
    setIndo(true);
    try { await pedir('/videos/geracao', 'POST', { ligada: !g.ligada }); avisar(g.ligada ? 'Geração pausada' : 'Geração ligada'); } catch (e) { avisar(e.message); }
    await onMudou(); setIndo(false);
  };
  return (
    <section className="card geracao" aria-label="Geração de vídeos">
      <div><h2>{g.ligada ? 'Geração ligada' : 'Geração pausada'}</h2>
        <p>{g.cheia ? `A fila está cheia, com ${g.max} vídeos. ${g.ligada ? 'Marque um como postado para sair outro.' : 'Mesmo ligando, só sai outro quando você marcar um como postado.'}`
          : g.ligada ? `A VM faz vídeos novos à${g.horas[0] === '0h' ? '' : 's'} ${lista(g.horas)}.` : 'A VM não faz vídeos novos deste canal até você ligar.'}</p></div>
      <button className={'pill' + (g.ligada ? '' : ' main')} disabled={indo} onClick={trocar}>{indo ? 'Só um momento…' : g.ligada ? 'Pausar geração' : 'Voltar a gerar vídeos'}</button>
    </section>
  );
}

function Video({ v, onMudou, avisar }) {
  const [legenda, setLegenda] = useState(v.legenda), [salva, setSalva] = useState(v.legenda);
  const [src, setSrc] = useState(v.video), [indo, setIndo] = useState(false), [certeza, setCerteza] = useState(null);
  const [baixa, setBaixa] = useState({ passo: 'nada' }); // nada, indo (parte: 0 a 1), guardado (arquivo), erro
  const tentou = useRef(null), parar = useRef(null), texto = legenda.trim();
  useEffect(() => () => parar.current?.abort(), []);
  const acao = async caminho => {
    setIndo(true);
    try { await pedir(`/videos/${v.id}/${caminho}`, 'POST'); } catch (e) { avisar(e.message); }
    await onMudou(); setIndo(false); setCerteza(null);
  };
  const salvar = async () => {
    if (!texto || texto.length > MAX || texto === salva) return;
    try { await pedir(`/videos/${v.id}`, 'PUT', { legenda: texto }); setSalva(texto); } catch (e) { avisar(e.message); }
  };
  const copiar = async () => {
    try { await navigator.clipboard.writeText(texto); avisar('Legenda copiada'); } catch { avisar('Não consegui copiar. Segure o dedo no texto e copie.'); }
  };
  // No celular o vídeo vem para o app e o próximo toque abre as opções do aparelho (Fotos, TikTok). No computador, baixa direto.
  const trazer = async () => {
    parar.current = new AbortController(); setBaixa({ passo: 'indo', parte: 0 });
    try { setBaixa({ passo: 'guardado', arquivo: await baixar(v, parte => setBaixa({ passo: 'indo', parte }), parar.current.signal) }); }
    catch { setBaixa({ passo: parar.current.signal.aborted ? 'nada' : 'erro' }); }
  };
  const guardar = async () => {
    try { await navigator.share({ files: [baixa.arquivo] }); } catch (e) { if (e.name !== 'AbortError') setBaixa({ passo: 'erro' }); }
  };
  // O endereço do vídeo vence depois de algumas horas: troca pelo novo uma vez.
  const falhou = () => { if (tentou.current !== v.video) { tentou.current = v.video; setSrc(v.video); } };
  const parte = Math.round((baixa.parte ?? 0) * 100);
  return (
    <section className="card video" aria-label={v.nome}>
      <video src={endereco(src)} controls playsInline preload="metadata" onError={falhou} />
      <div className="video-info"><h2>{v.nome}</h2><p>Chegou em {quando(v.chegou)}</p></div>
      <label htmlFor={'l' + v.id}>Legenda e hashtags</label>
      <textarea id={'l' + v.id} rows={5} value={legenda} onChange={e => setLegenda(e.target.value)} onBlur={salvar} />
      <p className={'conta' + (texto.length > MAX ? ' down' : '')}>{texto.length} de {MAX}</p>
      {baixa.passo === 'erro' && <p className="aviso ruim" role="alert"><b>O vídeo não baixou.</b> Tente de novo ou <a href={linkDeBaixar(v)} download>baixe pelo navegador</a>.</p>}
      {certeza ? (
        <div className="certeza" role="group" aria-label={certeza === 'postei' ? 'Confirmar que postou' : 'Confirmar descarte'}>
          <p>{certeza === 'postei' ? 'O vídeo sai da fila e é apagado da VM.' : 'O vídeo é apagado sem ser postado.'}</p>
          <div className="acoes">
            <button className="pill" disabled={indo} onClick={() => setCerteza(null)}>Voltar</button>
            <button className={'pill ' + (certeza === 'postei' ? 'main' : 'apagar')} disabled={indo} onClick={() => acao(certeza)}>{certeza === 'postei' ? 'Já postei' : 'Apagar de vez'}</button>
          </div>
        </div>
      ) : (
        <div className="acoes baixar">
          {!podeCompartilhar() ? <a className="pill main" href={linkDeBaixar(v)} download>Baixar vídeo</a>
            : baixa.passo === 'guardado' ? <button className="pill main" onClick={guardar}>Salvar no celular</button>
            : baixa.passo === 'indo' ? <button className="pill main andando" style={{ '--parte': parte + '%' }} onClick={() => parar.current.abort()} aria-label={`Baixando, ${parte}%. Toque para cancelar`}>Baixando {parte}%</button>
            : <button className="pill main" onClick={trazer}>Baixar vídeo</button>}
          <button className="pill" disabled={!texto} onClick={copiar}>Copiar legenda</button>
          <button className="pill" disabled={indo} onClick={() => setCerteza('postei')}>Já postei</button>
          <button className="pill discreto" disabled={indo} onClick={() => setCerteza('descartar')}>Descartar</button>
        </div>
      )}
    </section>
  );
}

export default function Videos({ avisar }) {
  const [dentro, setDentro] = useState(true), [dados, setDados] = useState(null), [erro, setErro] = useState('');
  const buscar = useCallback(async () => {
    try { setDados(await pedir('/videos')); setErro(''); }
    catch (e) { if (e.status === 401) { setDados(null); setDentro(false); } else setErro(e.message); }
  }, []);
  useEffect(() => {
    if (!dentro) return;
    buscar();
    const seVisivel = () => { if (!document.hidden) buscar(); };
    const t = setInterval(seVisivel, 30000);
    document.addEventListener('visibilitychange', seVisivel);
    return () => { clearInterval(t); document.removeEventListener('visibilitychange', seVisivel); };
  }, [dentro, buscar]);

  if (!dentro) return <Entrada onEntrar={() => setDentro(true)} />;
  if (!dados) return <div className="stack"><p className="note" role="status">{erro || 'Buscando seus vídeos…'}</p>{erro && <button className="pill" onClick={buscar}>Tentar de novo</button>}</div>;
  return (
    <Enter>
      {erro && <p className="aviso ruim" role="alert">{erro}</p>}
      {dados.geracao && <Geracao g={dados.geracao} onMudou={buscar} avisar={avisar} />}
      {!dados.fila.length && <section className="blank"><h2>Nenhum vídeo esperando</h2><p>{dados.geracao?.ligada === false ? 'Ligue a geração para a VM fazer o próximo.' : 'Quando a VM terminar um vídeo, ele aparece aqui para você assistir e baixar.'}</p></section>}
      {dados.fila.map(v => <Video key={v.id} v={v} onMudou={buscar} avisar={avisar} />)}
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
