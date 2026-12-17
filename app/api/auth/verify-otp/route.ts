import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";

async function resolveEmail(identifier: string): Promise<string | null> {
  const clean = identifier.trim();
  if (clean.includes("@")) return clean.toLowerCase();
  const admin = createAdminClient();
  if (/^\d+$/.test(clean)) {
    const { data } = await admin.from("profiles").select("email").eq("numeric_id", Number(clean)).maybeSingle();
    return data?.email ?? null;
  }
  const { data } = await admin.from("profiles").select("email").ilike("username", clean).maybeSingle();
  return data?.email ?? null;
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const identifier = String(body.identifier || body.email || "").trim();
    const token = String(body.token || "").trim();
    const type = (body.type === "recovery" ? "recovery" : "signup") as "signup" | "recovery";

    if (!identifier || !/^\d{6}$/.test(token)) {
      return NextResponse.json({ error: "يرجى إدخال رمز التحقق المكون من 6 أرقام" }, { status: 400 });
    }

    const email = await resolveEmail(identifier);
    if (!email) return NextResponse.json({ error: "رمز التحقق غير صحيح" }, { status: 400 });

    const supabase = await createClient();
    const { data, error } = await supabase.auth.verifyOtp({ email, token, type });
    if (error || !data.user) return NextResponse.json({ error: "رمز التحقق غير صحيح أو منتهي الصلاحية" }, { status: 400 });

    const admin = createAdminClient();
    await admin.from("profiles").update({ is_verified: true }).eq("id", data.user.id);
    return NextResponse.json({ success: true, verified: true });
  } catch {
    return NextResponse.json({ error: "تعذر إتمام التحقق" }, { status: 500 });
  }
}
