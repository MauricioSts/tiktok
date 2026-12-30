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
export const entrar = async senha => guardar((await pedir('/entrar', 'POST', { senha })).token);
export const sair = () => pedir('/sair', 'POST').catch(() => {}).finally(() => guardar(null));
