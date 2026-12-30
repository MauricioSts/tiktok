/* Fala com o serviço de vídeos da VM. A senha não fica guardada: só o passe que a VM devolve. */
import { rotaDoCanal } from './canal.js';
const BASE = import.meta.env.VITE_VIDEOS_API ?? 'https://videos.147-15-7-227.sslip.io';
const CHAVE = 'tiktok-videos-passe';
let passe = null;
try { passe = localStorage.getItem(CHAVE); } catch {}

export const temPasse = () => !!passe;
export const endereco = caminho => BASE + rotaDoCanal(caminho);
function guardar(t) {
  passe = t;
  try { t ? localStorage.setItem(CHAVE, t) : localStorage.removeItem(CHAVE); } catch {}
}

export async function pedir(caminho, metodo = 'GET', dados) {
  let r;
  try {
    r = await fetch(endereco(caminho), {
      method: metodo, signal: AbortSignal.timeout(20000), cache: 'no-store',
      headers: { ...(passe && { Authorization: `Bearer ${passe}` }), ...(dados && { 'Content-Type': 'application/json' }) },
      body: dados && JSON.stringify(dados)
    });
  } catch {
    throw Object.assign(new Error('Não consegui falar com a VM. Confira sua internet.'), { rede: true });
  }
  const j = await r.json().catch(() => ({}));
  if (r.ok) return j;
  if (r.status === 401 && caminho !== '/entrar') guardar(null);
  throw Object.assign(new Error(j.erro ?? 'A VM não respondeu direito.'), { status: r.status });
}
/* Baixar: o celular recebe o arquivo inteiro e depois abre as opções do aparelho (salvar em Fotos, abrir no TikTok). */
export const linkDeBaixar = v => endereco(v.video) + '&baixar=1';
const toque = () => matchMedia('(pointer: coarse)').matches;
export const podeCompartilhar = () => toque() && !!navigator.canShare?.({ files: [new File([''], 'v.mp4', { type: 'video/mp4' })] });
export async function baixar(v, onParte, signal) {
  const r = await fetch(endereco(v.video), { signal, cache: 'no-store' });
  if (!r.ok) throw new Error('A VM não mandou o vídeo.');
  const total = Number(r.headers.get('content-length')), tipo = r.headers.get('content-type') ?? 'video/mp4', leitor = r.body.getReader(), partes = [];
  let veio = 0, disse = 0;
  for (;;) {
    const { done, value } = await leitor.read();
    if (done) break;
    partes.push(value); veio += value.length;
    if (total && veio / total - disse >= .01) { disse = veio / total; onParte(disse); }
  }
  if (total && veio !== total) throw new Error('O vídeo veio pela metade.');
  return new File(partes, `${v.nome}.${tipo === 'video/quicktime' ? 'mov' : tipo === 'video/webm' ? 'webm' : 'mp4'}`, { type: tipo });
}
export const entrar = async senha => guardar((await pedir('/entrar', 'POST', { senha })).token);
export const sair = () => pedir('/sair', 'POST').catch(() => {}).finally(() => guardar(null));
