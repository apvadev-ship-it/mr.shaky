self.addEventListener('push', (event) => {
  let data = {};
  try { data = event.data ? event.data.json() : {}; } catch { data = { body: event.data?.text() || '' }; }
  event.waitUntil(self.registration.showNotification(data.title || 'Actualización de tu pedido', {
    body: data.body || 'Hay una novedad sobre tu pedido de Mr. Shaky.',
    icon: '/mascot.png',
    badge: '/favicon.svg',
    tag: `mr-shaky-order-${data.orderId || 'update'}`,
    renotify: true,
    silent: false,
    vibrate: [180, 100, 180],
    data: { url: data.url || '/pedido' },
  }));
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const target = new URL(event.notification.data?.url || '/pedido', self.location.origin).href;
  event.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clients) => {
    const existing = clients.find((client) => client.url.startsWith(self.location.origin));
    if (existing) { existing.navigate(target); return existing.focus(); }
    return self.clients.openWindow(target);
  }));
});
