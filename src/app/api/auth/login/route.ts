import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

const attemptTracker = new Map<string, { count: number; resetAt: number }>();

function checkRateLimit(key: string): boolean {
  const now = Date.now();
  const entry = attemptTracker.get(key);
  if (!entry || now > entry.resetAt) {
    attemptTracker.set(key, { count: 1, resetAt: now + 15 * 60 * 1000 });
    return true;
  }
  if (entry.count >= 10) return false;
  entry.count += 1;
  return true;
}

export async function POST(request: Request) {
  try {
    const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
    const body = await request.json();
    const identifier = String(body.identifier || "").trim();
    const password = String(body.password || "");
    const rememberMe = body.rememberMe !== false;
    const deviceFingerprint = String(body.deviceFingerprint || "web-default");
    const deviceName = String(body.deviceName || "متصفح ويب").slice(0, 80);
    const platform = ["ios", "ipados", "android", "web", "windows", "macos"].includes(body.platform) ? body.platform : "web";

    if (!identifier || !password) return NextResponse.json({ error: "يرجى إدخال المعرّف وكلمة المرور" }, { status: 400 });
    if (!checkRateLimit(`${ip}:${identifier.toLowerCase()}`)) {
      return NextResponse.json({ error: "تم تجاوز الحد المسموح، انتظر 15 دقيقة" }, { status: 429 });
    }

    const admin = createAdminClient();
    let profile: { id: string; email: string; is_active: boolean; is_verified: boolean } | null = null;

    if (identifier.includes("@")) {
      const { data } = await admin.from("profiles").select("id, email, is_active, is_verified").eq("email", identifier.toLowerCase()).maybeSingle();
      profile = data;
    } else if (/^\d+$/.test(identifier)) {
      const { data } = await admin.from("profiles").select("id, email, is_active, is_verified").eq("numeric_id", Number(identifier)).maybeSingle();
      profile = data;
    } else {
      const { data } = await admin.from("profiles").select("id, email, is_active, is_verified").ilike("username", identifier).maybeSingle();
      profile = data;
    }

    if (!profile) return NextResponse.json({ error: "بيانات الدخول غير صحيحة" }, { status: 401 });
    if (!profile.is_active) return NextResponse.json({ error: "تم تعطيل هذا الحساب من قبل الإدارة" }, { status: 403 });

    const supabase = await createClient({ rememberMe });
    const { data, error } = await supabase.auth.signInWithPassword({ email: profile.email, password });

    if (error) {
      if (error.message.toLowerCase().includes("email not confirmed")) {
        return NextResponse.json({ error: "الحساب غير مفعّل، أدخل رمز التحقق", code: "EMAIL_NOT_VERIFIED" }, { status: 403 });
      }
      return NextResponse.json({ error: "بيانات الدخول غير صحيحة" }, { status: 401 });
    }

    if (data.user) {
      await admin.from("user_devices").upsert(
        {
          user_id: data.user.id,
          device_fingerprint: deviceFingerprint,
          device_name: deviceName,
          platform,
          is_revoked: false,
          last_active_at: new Date().toISOString(),
        },
        { onConflict: "user_id,device_fingerprint" }
      );
      await admin.from("profiles").update({ is_online: true, last_seen_at: new Date().toISOString() }).eq("id", data.user.id);
    }

    return NextResponse.json({ success: true });
  } catch {
    return NextResponse.json({ error: "حدث خطأ أثناء تسجيل الدخول" }, { status: 500 });
  }
}
