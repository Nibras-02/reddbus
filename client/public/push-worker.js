// Runs in the background, also when no ReddBus tab is open. Shows push messages.

const report = (receipt, opened) =>
  fetch('/api/notifications/receipt', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ receipt, opened }),
  }).catch(() => undefined);

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (event) => event.waitUntil(self.clients.claim()));

self.addEventListener('push', (event) => {
  let message = {};
  try {
    message = event.data.json();
  } catch {
    // Browsers expect something to be shown for every message.
  }
  const { title = 'ReddBus', body = '', lang = 'en', url = '/notifications', tag, receipt } = message;
  event.waitUntil(
    (async () => {
      await self.registration.showNotification(title, {
        body,
        lang,
        tag,
        icon: '/icon-192.png',
        badge: '/badge-96.png',
        data: { url, receipt },
      });
      await report(receipt, false);
      // Open tabs update their bell at once.
      const tabs = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
      tabs.forEach((tab) => tab.postMessage({ type: 'notification' }));
    })(),
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const { url, receipt } = event.notification.data;
  const target = new URL(url, self.location.origin);
  if (target.origin !== self.location.origin) return;
  event.waitUntil(
    (async () => {
      const reported = report(receipt, true);
      const [tab] = await self.clients.matchAll({ type: 'window' });
      if (tab) {
        await tab.focus();
        await tab.navigate(target.href);
      } else {
        await self.clients.openWindow(target.href);
      }
      await reported;
    })(),
  );
});
