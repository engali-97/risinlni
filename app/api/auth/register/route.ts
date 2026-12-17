import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const fullName = String(body.fullName || "").trim();
    const username = String(body.username || "").trim().toLowerCase();
    const email = String(body.email || "").trim().toLowerCase();
    const password = String(body.password || "");
    const confirmPassword = String(body.confirmPassword || "");
    const acceptTerms = Boolean(body.acceptTerms);

    if (!acceptTerms) return NextResponse.json({ error: "يجب الموافقة على شروط الاستخدام أولاً" }, { status: 400 });
    if (fullName.length < 2 || fullName.length > 100) return NextResponse.json({ error: "الاسم الكامل يجب أن يكون بين حرفين و100 حرف" }, { status: 400 });
    if (!/^[a-z0-9_]{3,30}$/.test(username)) return NextResponse.json({ error: "اسم المستخدم يجب أن يكون 3 إلى 30 حرفاً (إنجليزي وأرقام و _)" }, { status: 400 });
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return NextResponse.json({ error: "البريد الإلكتروني غير صالح" }, { status: 400 });
    if (password.length < 6) return NextResponse.json({ error: "كلمة المرور يجب أن تكون 6 أحرف على الأقل" }, { status: 400 });
    if (password !== confirmPassword) return NextResponse.json({ error: "كلمة المرور وتأكيدها غير متطابقين" }, { status: 400 });

    const admin = createAdminClient();
    const { data: existingUsername } = await admin.from("profiles").select("id").ilike("username", username).maybeSingle();
    if (existingUsername) return NextResponse.json({ error: "اسم المستخدم محجوز مسبقاً" }, { status: 409 });

    const { data: existingEmail } = await admin.from("profiles").select("id, is_verified").eq("email", email).maybeSingle();
    if (existingEmail?.is_verified) return NextResponse.json({ error: "هذا البريد مسجل ومفعّل مسبقاً" }, { status: 409 });

    const supabase = await createClient();
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: { data: { full_name: fullName, username } },
    });
    if (error) return NextResponse.json({ error: error.message }, { status: 400 });

    return NextResponse.json({ success: true, requiresVerification: true, email, userId: data.user?.id ?? null });
  } catch {
    return NextResponse.json({ error: "حدث خطأ غير متوقع أثناء إنشاء الحساب" }, { status: 500 });
  }
}
