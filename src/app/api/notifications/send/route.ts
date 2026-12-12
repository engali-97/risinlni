import { NextResponse } from "next/server";
import admin from "firebase-admin";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";

function getFirebaseAdmin() {
  if (!admin.apps.length) {
    admin.initializeApp({
      credential: admin.credential.cert({
        projectId: process.env.FIREBASE_PROJECT_ID,
        clientEmail: process.env.FIREBASE_CLIENT_EMAIL,
        privateKey: process.env.FIREBASE_PRIVATE_KEY?.replace(/\\n/g, "\n"),
      }),
    });
  }
  return admin;
}

export async function POST(request: Request) {
  try {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ error: "غير مصرح" }, { status: 401 });

    const { targetUserIds, broadcastAll, title, body, url, tag, isCall } = await request.json();
    const dbAdmin = createAdminClient();

    if (broadcastAll) {
      const { data: me } = await dbAdmin.from("profiles").select("role").eq("id", user.id).single();
      if (me?.role !== "admin") return NextResponse.json({ error: "صلاحية الإدارة مطلوبة" }, { status: 403 });
    }

    let query = dbAdmin.from("user_devices").select("fcm_token").eq("is_revoked", false).not("fcm_token", "is", null);
    if (!broadcastAll && Array.isArray(targetUserIds) && targetUserIds.length > 0) {
      query = query.in("user_id", targetUserIds);
    }

    const { data: devices } = await query;
    const tokens = Array.from(new Set((devices || []).map((d) => d.fcm_token).filter(Boolean) as string[]));
    if (tokens.length === 0) return NextResponse.json({ success: true, sent: 0 });

    const fb = getFirebaseAdmin();
    const response = await fb.messaging().sendEachForMulticast({
      tokens,
      notification: { title: String(title || "راسلني – RASELNI"), body: String(body || "لديك إشعار جديد") },
      data: { url: String(url || "/chats"), tag: String(tag || "raselni-msg") },
      android: { priority: isCall ? "high" : "normal" },
      apns: { headers: { "apns-priority": isCall ? "10" : "5" }, payload: { aps: { sound: "default" } } },
      webpush: { fcmOptions: { link: String(url || "/chats") } },
    });

    return NextResponse.json({ success: true, sent: response.successCount, failed: response.failureCount });
  } catch {
    return NextResponse.json({ error: "تعذر إرسال الإشعار" }, { status: 500 });
  }
}
