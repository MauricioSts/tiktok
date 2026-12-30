/* Os canais do app. Cada um tem fila, agenda, números e foto próprios. O primeiro guarda os dados nas chaves antigas. */
export const CANAIS = [
  { id: '', nome: 'Quadro a Quadro', curto: 'Quadro a Quadro', logo: '/icone-180.png' },
  { id: 'morcego', nome: 'Quadrinhos do Morcego', curto: 'Do Morcego', logo: '/morcego-180.png' }
];
const CHAVE = 'tiktok-canal', achar = id => CANAIS.find(c => c.id === id) ?? CANAIS[0];
let atual = CANAIS[0];
try { atual = achar(localStorage.getItem(CHAVE)); } catch {}

export const canalAtual = () => atual;
export function trocarCanal(id) {
  atual = achar(id);
  try { localStorage.setItem(CHAVE, atual.id); } catch {}
  return atual;
}
export const chaveDoCanal = chave => (atual.id ? `${chave}-${atual.id}` : chave);
// Senha e avisos valem para todos; vídeos, números e foto são de cada canal.
export const rotaDoCanal = caminho => (atual.id && /^\/(videos|numeros|foto)(\/|$)/.test(caminho) ? `/canais/${atual.id}${caminho}` : caminho);
