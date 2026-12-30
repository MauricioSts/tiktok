/* Formato salvo (é o mesmo do Exportar/Importar, pronto para a automação):
   [{ "date": "2026-12-29", "followers": 1200, "likes": 34000, "videos": 87 }, ...] */
import { chaveDoCanal } from './canal.js';
export const chave = () => chaveDoCanal('tiktok-crescimento');
export const METRICS = { followers: 'Seguidores', likes: 'Curtidas', videos: 'Vídeos' };
export const FIELDS = Object.keys(METRICS);

/* ---------- datas: sempre AAAA-MM-DD no fuso local ---------- */
export const today = () => {
  const d = new Date();
  return [d.getFullYear(), String(d.getMonth() + 1).padStart(2, '0'), String(d.getDate()).padStart(2, '0')].join('-');
};
export const dayNum = iso => Date.parse(iso + 'T00:00:00Z') / 864e5;
export const isoOf = n => new Date(n * 864e5).toISOString().slice(0, 10);
export const validDate = s =>
  typeof s === 'string' && /^\d{4}-\d\d-\d\d$/.test(s) && !isNaN(dayNum(s)) && isoOf(dayNum(s)) === s;
export const fmtDate = (iso, opts = { day: 'numeric', month: 'short' }) =>
  new Intl.DateTimeFormat('pt-BR', { ...opts, timeZone: 'UTC' }).format(new Date(iso + 'T00:00:00Z')).replace(/\./g, '');

/* ---------- números ---------- */
const nf = new Intl.NumberFormat('pt-BR');
const nf1 = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 1 });
const nfc = new Intl.NumberFormat('pt-BR', { notation: 'compact', maximumFractionDigits: 1 });
export const num = n => nf.format(n);
export const sign = n => (n > 0 ? '+' : n < 0 ? '−' : '');
export const signed = n => sign(n) + nf.format(Math.abs(n));
export const signed1 = n => sign(n) + nf1.format(Math.abs(n));
export const compact = n => (n < 0 ? '−' : '') + nfc.format(Math.abs(n));
export const tone = n => (n > 0 ? 'up' : n < 0 ? 'down' : 'flat');

// Aceita 12345 e 12.345. Recusa 12,3 mil / 12.3K, que perderiam precisão.
export function parseCount(text) {
  const t = text.trim();
  if (!/^(\d+|\d{1,3}([.,\s]\d{3})+)$/.test(t)) return null;
  const n = Number(t.replace(/\D/g, ''));
  return Number.isSafeInteger(n) ? n : null;
}

/* ---------- registros ---------- */
const validRecord = r => r && validDate(r.date) && FIELDS.every(f => Number.isSafeInteger(r[f]) && r[f] >= 0) && (r.views === undefined || (Number.isSafeInteger(r.views) && r.views >= 0));
export const clean = list =>
  [...new Map(list.map(({ date, followers, likes, videos, views, auto }) => [date, { date, followers, likes, videos, ...(views !== undefined && { views }), ...(auto && { auto: true }) }])).values()]
    .sort((a, b) => (a.date < b.date ? -1 : 1));

export function parseRecords(text) {
  try {
    const list = JSON.parse(text);
    return Array.isArray(list) && list.every(validRecord) ? clean(list) : null;
  } catch {
    return null;
  }
}
export function load() {
  let raw = null;
  try { raw = localStorage.getItem(chave()); } catch { return []; }
  if (!raw) return [];
  const list = parseRecords(raw);
  if (list) return list;
  // Dados ilegíveis: guarda uma cópia antes que um novo registro passe por cima.
  try { localStorage.setItem(chave() + '-copia', raw); } catch {}
  return [];
}
export function store(list) {
  try { localStorage.setItem(chave(), JSON.stringify(list)); return true; } catch { return false; }
}

/* ---------- números que a VM lê sozinha ---------- */
// O dia de hoje sempre vem da VM. Um dia passado que a pessoa digitou ou corrigiu fica como está.
export function juntar(list, dias) {
  const novo = new Map(list.map(r => [r.date, r]));
  for (const [date, n] of Object.entries(dias ?? {})) {
    const r = { date, ...n, auto: true }, tem = novo.get(date);
    if (validRecord(r) && (!tem || tem.auto || date === today())) novo.set(date, r);
  }
  const final = clean([...novo.values()]);
  return JSON.stringify(final) === JSON.stringify(list) ? list : final;
}
