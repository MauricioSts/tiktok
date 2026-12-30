/* Recebe os avisos da VM, mesmo com o app fechado. */
addEventListener('install', () => skipWaiting());
addEventListener('activate', e => e.waitUntil(clients.claim()));
addEventListener('push', e => {
  let d = {};
  try { d = e.data.json(); } catch {}
  e.waitUntil(registration.showNotification(d.titulo ?? 'Quadro a Quadro', { body: d.corpo ?? 'Abra o app para ver.', icon: '/icone-192.png', lang: 'pt-BR' }));
});
addEventListener('notificationclick', e => {
  e.notification.close();
  e.waitUntil(clients.matchAll({ type: 'window' }).then(l => l[0] ? l[0].focus().then(c => c.postMessage('videos')) : clients.openWindow('/?aba=videos')));
});
