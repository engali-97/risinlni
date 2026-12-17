importScripts("https://www.gstatic.com/firebasejs/10.14.1/firebase-app-compat.js");
importScripts("https://www.gstatic.com/firebasejs/10.14.1/firebase-messaging-compat.js");
firebase.initializeApp({
  "apiKey": "YOUR_FIREBASE_API_KEY",
  "authDomain": "YOUR_FIREBASE_AUTH_DOMAIN",
  "projectId": "YOUR_FIREBASE_PROJECT_ID",
  "messagingSenderId": "YOUR_FIREBASE_MESSAGING_SENDER_ID",
  "appId": "YOUR_FIREBASE_APP_ID"
});
const messaging = firebase.messaging();
messaging.onBackgroundMessage((payload) => {
  const title = payload.notification?.title || payload.data?.title || "راسلني – RASELNI";
  const body = payload.notification?.body || payload.data?.body || "لديك إشعار جديد";
  const url = payload.data?.url || "/chats";
  self.registration.showNotification(title, {
    body, icon: "/icons/icon-192.png", badge: "/icons/icon-192.png",
    data: { url }, tag: payload.data?.tag || "raselni-notification", renotify: true,
  });
});
self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const targetUrl = event.notification.data?.url || "/chats";
  event.waitUntil(clients.matchAll({ type: "window", includeUncontrolled: true }).then((windows) => {
    for (const client of windows) {
      if ("focus" in client) { void client.navigate(targetUrl); return client.focus(); }
    }
    if (clients.openWindow) return clients.openWindow(targetUrl);
  }));
});
