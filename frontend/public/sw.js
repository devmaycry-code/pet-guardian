// Only shows notifications. It keeps no pages, so nobody gets stuck on an old version of the site.

self.addEventListener('install', () => self.skipWaiting());

self.addEventListener('push', (event) => {
  let data = {};
  try {
    data = event.data?.json() ?? {};
  } catch {
    // Browsers require a notification for every push, even an unreadable one.
  }

  event.waitUntil(
    self.registration.showNotification(
      data.title ?? 'Você tem uma novidade no PetGuardian',
      {
        body: data.body,
        icon: '/icons/icon-192.png',
        badge: '/icons/badge-96.png',
        lang: 'pt-BR',
        tag: data.tag,
        data: { path: data.path ?? '/notifications' },
      },
    ),
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const target = new URL(event.notification.data.path, self.location.origin);

  event.waitUntil(
    self.clients
      .matchAll({ type: 'window', includeUncontrolled: true })
      .then((windows) => {
        const open = windows.find((client) => client.url === target.href);
        return open ? open.focus() : self.clients.openWindow(target.href);
      }),
  );
});
