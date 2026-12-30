/* Foto do perfil do TikTok. A VM avisa quando ela muda; aqui fica uma cópia pequena, para abrir na hora. */
import { pedir } from './api.js';
import { chaveDoCanal } from './canal.js';
const chave = () => chaveDoCanal('tiktok-foto');
const ler = () => { try { return JSON.parse(localStorage.getItem(chave())) ?? {}; } catch { return {}; } };
export const fotoGuardada = () => ler().img ?? null;

export async function puxarFoto(id) {
  if (!id || id === ler().id) return null;
  const onde = chave(); // a pessoa pode trocar de canal enquanto a foto chega
  const { id: novo, img } = await pedir('/foto');
  if (!img) return null;
  const foto = Object.assign(new Image(), { src: img });
  await foto.decode();
  const tela = Object.assign(document.createElement('canvas'), { width: 192, height: 192 }), c = tela.getContext('2d');
  c.imageSmoothingQuality = 'high';
  c.drawImage(foto, 0, 0, 192, 192);
  const pequena = tela.toDataURL('image/jpeg', 0.9);
  try { localStorage.setItem(onde, JSON.stringify({ id: novo, img: pequena })); } catch {}
  return pequena;
}
