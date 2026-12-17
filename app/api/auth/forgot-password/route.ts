import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

export async function POST(request: Request) {
  try {
    const { identifier } = await request.json();
    const clean = String(identifier || "").trim();
    if (!clean) return NextResponse.json({ error: "يرجى إدخال المعرّف" }, { status: 400 });

    const admin = createAdminClient();
    let email: string | null = null;
    if (clean.includes("@")) email = clean.toLowerCase();
    else if (/^\d+$/.test(clean)) {
      const { data } = await admin.from("profiles").select("email").eq("numeric_id", Number(clean)).maybeSingle();
      email = data?.email ?? null;
    } else {
      const { data } = await admin.from("profiles").select("email").ilike("username", clean).maybeSingle();
      email = data?.email ?? null;
    }

    if (email) {
      const supabase = await createClient();
      await supabase.auth.resetPasswordForEmail(email);
    }
    return NextResponse.json({ success: true, message: "إذا كان الحساب مسجلاً، تم إرسال رمز الاستعادة إلى البريد الإلكتروني" });
  } catch {
    return NextResponse.json({ error: "تعذر إرسال رمز الاستعادة" }, { status: 500 });
  }
}
