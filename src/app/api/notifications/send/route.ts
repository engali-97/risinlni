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

    const { targetUserIds, broadcastAll, title, body, url, tag, isCall, conversationId } = await request.json();
    const dbAdmin = createAdminClient();

    if (broadcastAll) {
      const { data: me } = await dbAdmin.from("profiles").select("role").eq("id", user.id).single();
      if (me?.role !== "admin") return NextResponse.json({ error: "صلاحية الإدارة مطلوبة" }, { status: 403 });
    }

    let safeTargetIds: string[] = Array.isArray(targetUserIds) ? targetUserIds : [];
    if (!broadcastAll) {
      if (!conversationId) return NextResponse.json({ error: "معرّف المحادثة مطلوب" }, { status: 400 });
      const { data: members } = await dbAdmin.from("conversation_members").select("user_id").eq("conversation_id", conversationId);
      const memberIds = (members || []).map((m) => m.user_id as string);
      if (!memberIds.includes(user.id)) return NextResponse.json({ error: "لست عضواً في هذه المحادثة" }, { status: 403 });
      safeTargetIds = memberIds.filter((id) => id !== user.id);
    }

    let query = dbAdmin.from("user_devices").select("user_id,fcm_token").eq("is_revoked", false).not("fcm_token", "is", null);
    if (!broadcastAll) query = query.in("user_id", safeTargetIds);

    const { data: devices } = await query;
    let eligibleDevices = devices || [];
    // Respect per-account notification switches when the additive preferences table exists.
    const recipientIds = Array.from(new Set(eligibleDevices.map((d) => d.user_id as string)));
    if (recipientIds.length) {
      const { data: preferenceRows, error: preferenceError } = await dbAdmin
        .from("user_notification_preferences").select("user_id,preferences").in("user_id", recipientIds);
      if (!preferenceError) {
        const prefMap = new Map((preferenceRows || []).map((row) => [row.user_id, row.preferences || {}]));
        const category = isCall ? "calls" : "messages";
        eligibleDevices = eligibleDevices.filter((device) => {
          const pref: any = prefMap.get(device.user_id) || {};
          return pref.all_enabled !== false && pref[category] !== false;
        });
      }
    }
    const tokens = Array.from(new Set(eligibleDevices.map((d) => d.fcm_token).filter(Boolean) as string[]));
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
