const APP_BASE = "/risinlni/";
const CACHE_NAME = "raselni-shell-v1";

// Keep installation lightweight: do not cache private chat data or API responses.
self.addEventListener("install", (event) => {
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter((key) => key.startsWith("raselni-") && key !== CACHE_NAME)
      .map((key) => caches.delete(key)));
    await self.clients.claim();
  })());
});

// Network-first navigation. Supabase, LiveKit, authentication and message requests
// are deliberately left untouched.
self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET" || req.mode !== "navigate") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  event.respondWith(fetch(req).catch(async () => {
    const cached = await caches.match(APP_BASE);
    return cached || new Response(
      "لا يوجد اتصال بالإنترنت. تحقق من اتصالك ثم أعد المحاولة.",
      { status: 503, headers: { "Content-Type": "text/plain; charset=utf-8" } }
    );
  }));
});

// Actual push delivery requires a backend that sends Web Push using VAPID.
// This listener displays notifications once the push subscription/backend is configured.
self.addEventListener("push", (event) => {
  let payload = {};
  try {
    payload = event.data ? event.data.json() : {};
  } catch {
    payload = { body: event.data ? event.data.text() : "" };
  }

  const title = payload.title || "راسلني";
  const options = {
    body: payload.body || "لديك إشعار جديد",
    icon: APP_BASE + "icons/icon-192.png",
    badge: APP_BASE + "icons/icon-192.png",
    dir: "rtl",
    lang: "ar",
    tag: payload.tag || "raselni-notification",
    renotify: true,
    data: { url: payload.url || APP_BASE }
  };
  event.waitUntil(self.registration.showNotification(title, options));
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const requested = event.notification.data && event.notification.data.url
    ? event.notification.data.url : APP_BASE;
  const target = new URL(requested, self.location.origin).href;

  event.waitUntil((async () => {
    const clients = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    for (const client of clients) {
      if (client.url.startsWith(self.location.origin) && "focus" in client) {
        await client.focus();
        if ("navigate" in client) await client.navigate(target);
        return;
      }
    }
    if (self.clients.openWindow) await self.clients.openWindow(target);
  })());
});
