import { initializeApp, getApps } from "firebase/app";
import { getMessaging, getToken, isSupported, onMessage } from "firebase/messaging";
import { createClient } from "@/lib/supabase/client";

const firebaseConfig = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
  messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
};

export async function registerPushToken() {
  if (typeof window === "undefined") return null;
  const supported = await isSupported().catch(() => false);
  if (!supported || !("Notification" in window)) return null;

  const permission = await Notification.requestPermission();
  if (permission !== "granted") return null;

  const app = getApps().length ? getApps()[0] : initializeApp(firebaseConfig);
  const messaging = getMessaging(app);
  const swReg = await navigator.serviceWorker.register("/firebase-messaging-sw.js");

  const token = await getToken(messaging, {
    vapidKey: process.env.NEXT_PUBLIC_FIREBASE_VAPID_KEY,
    serviceWorkerRegistration: swReg,
  });

  if (token) {
    const supabase = createClient();
    const { data: auth } = await supabase.auth.getUser();
    const fp = localStorage.getItem("raselni_device_id");
    if (auth.user && fp) {
      await supabase
        .from("user_devices")
        .update({ fcm_token: token, last_active_at: new Date().toISOString() })
        .eq("user_id", auth.user.id)
        .eq("device_fingerprint", fp);
    }
  }

  onMessage(messaging, (payload) => {
    if (Notification.permission === "granted" && document.hidden) {
      new Notification(payload.notification?.title || "راسلني", {
        body: payload.notification?.body,
        icon: "/icons/icon-192.png",
      });
    }
  });

  return token;
}
