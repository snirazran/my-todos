/* global importScripts, firebase, clients */
self.addEventListener('notificationclick', (event) => {
  const raw = event.notification.data || {};
  const data = raw.FCM_MSG?.data || raw;
  if (!data.type && !data.path) return;
  event.stopImmediatePropagation();
  event.notification.close();
  const target = new URL(data.path || '/', self.location.origin);
  if (target.origin !== self.location.origin) return;
  if (target.pathname === '/timer') target.pathname = '/';
  target.hash = new URLSearchParams({ notification: data.visit || '', kind: data.type || '' }).toString();
  event.waitUntil((async () => {
    const windows = await clients.matchAll({ type: 'window', includeUncontrolled: true });
    const existing = windows.find(client => 'focus' in client && new URL(client.url).origin === target.origin);
    if (existing) {
      const navigated = await existing.navigate(target.href).catch(() => null);
      if (navigated) return navigated.focus();
    }
    return clients.openWindow(target.href);
  })());
});

importScripts(
  'https://www.gstatic.com/firebasejs/10.12.2/firebase-app-compat.js',
);
importScripts(
  'https://www.gstatic.com/firebasejs/10.12.2/firebase-messaging-compat.js',
);

const params = new URL(self.location).searchParams;
const firebaseConfig = {
  apiKey: params.get('apiKey'),
  projectId: params.get('projectId'),
  messagingSenderId: params.get('messagingSenderId'),
  appId: params.get('appId'),
};

if (firebaseConfig.apiKey) {
  firebase.initializeApp(firebaseConfig);
  const messaging = firebase.messaging();

  messaging.onBackgroundMessage((payload) => {
    const n = payload.notification || {};
    const data = payload.data || {};
    if (data.type === 'task_sync') {
      self.clients
        .matchAll({ type: 'window', includeUncontrolled: true })
        .then((list) => {
          list.forEach((client) => {
            client.postMessage({
              type: 'task_sync',
              eventId: data.eventId,
              changedAt: data.changedAt,
              eventKind: data.eventKind,
              taskId: data.taskId,
              completed:
                data.completed === 'true'
                  ? true
                  : data.completed === 'false'
                    ? false
                    : undefined,
              date: data.date,
              backgroundId: data.backgroundId,
              slot: data.slot,
              itemId: data.itemId === '' ? null : data.itemId,
            });
          });
        });
      return;
    }
    if (payload.notification) return;
    return self.registration.showNotification(n.title || data.title || 'Frogress', {
      body: n.body || data.body || '',
      icon: '/192x192.png',
      badge: '/192x192.png',
      data,
    });
  });
}
