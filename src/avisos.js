/* Avisos no celular: o navegador cria um endereço e a VM manda o aviso para ele. */
import { pedir } from './api.js';
const apple = /iPhone|iPad/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const instalado = matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
export const temAvisos = 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
export const faltaInstalar = apple && !instalado; // no iPhone só funciona com o app na Tela de Início
if (temAvisos && import.meta.env.PROD) navigator.serviceWorker.register('/sw.js').catch(() => {});

const inscricao = async () => (await navigator.serviceWorker.getRegistration('/'))?.pushManager.getSubscription() ?? null;
export async function ligado() { return temAvisos && Notification.permission === 'granted' && !!(await inscricao()); }
export async function ligar() {
  if (await Notification.requestPermission() !== 'granted') throw new Error('O celular não deixou. Libere as notificações deste app nos ajustes.');
  const { chave } = await pedir('/avisos');
  await navigator.serviceWorker.register('/sw.js');
  const r = await navigator.serviceWorker.ready;
  const bytes = Uint8Array.from(atob(chave.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
  await (await r.pushManager.getSubscription())?.unsubscribe(); // a chave da VM pode ter mudado
  const i = await r.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: bytes });
  await pedir('/avisos/ligar', 'POST', i.toJSON());
  await pedir('/avisos/teste', 'POST');
}
export async function desligar() {
  const i = await inscricao();
  if (i) { await pedir('/avisos/desligar', 'POST', { endpoint: i.endpoint }); await i.unsubscribe(); }
}
