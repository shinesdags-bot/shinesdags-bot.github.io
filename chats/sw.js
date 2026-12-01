// Neska Chats service worker (scope /chats/)
const V = 'nc-20261201133533';
const SHELL = ['./', './index.html', './app.css?v=20261201133533', './app.js?v=20261201133533', './vendor/supabase.js', './emblem.png', './icon-192.png', './manifest.webmanifest'];
self.addEventListener('install', e => { e.waitUntil(caches.open(V).then(c => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('nc-') && k !== V).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin || !u.pathname.startsWith('/chats/')) return;
  e.respondWith(fetch(e.request).then(r => { if (r.ok) { const cp = r.clone(); caches.open(V).then(c => c.put(e.request, cp)); } return r; })
    .catch(() => caches.match(e.request, { ignoreSearch: false }).then(r => r || (e.request.mode === 'navigate' ? caches.match('./index.html') : Response.error()))));
});

/* ---------- push ---------- */
let viewingChat = null;
self.addEventListener('message', e => { if (e.data && 'openChat' in e.data) viewingChat = e.data.openChat; });
self.addEventListener('push', e => {
  let d = {}; try { d = e.data.json(); } catch { d = { title: 'Neska Chats', body: (e.data && e.data.text()) || 'New message' }; }
  e.waitUntil((async () => {
    const cs = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    const viewing = !!d.chat && viewingChat === d.chat && cs.some(c => c.visibilityState === 'visible');
    await self.registration.showNotification(d.title || 'Neska Chats', { body: d.body || '', tag: d.tag || 'nc', renotify: true, icon: 'icon-192.png', badge: 'icon-192.png', data: { url: d.url || './', chat: d.chat || null } });
    if (viewing) { (await self.registration.getNotifications({ tag: d.tag })).forEach(n => n.close()); }
    else if (self.navigator.setAppBadge) { try { await self.navigator.setAppBadge(); } catch {} }
  })());
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  const { url, chat } = e.notification.data || {};
  e.waitUntil((async () => {
    const cs = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    const c = cs.find(c => new URL(c.url).pathname.startsWith('/chats/'));
    if (c) { try { await c.focus(); } catch {} c.postMessage({ openChat: chat }); return; }
    await self.clients.openWindow(new URL(url || './', self.location.href).href);
  })());
});
