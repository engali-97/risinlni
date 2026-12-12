import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export async function POST(request: Request) {
  try {
    const { email } = await request.json();
    const cleanEmail = String(email || "").trim().toLowerCase();
    if (!cleanEmail.includes("@")) return NextResponse.json({ error: "البريد الإلكتروني غير صالح" }, { status: 400 });
    const supabase = await createClient();
    const { error } = await supabase.auth.resend({ type: "signup", email: cleanEmail });
    if (error) return NextResponse.json({ error: error.message }, { status: 400 });
    return NextResponse.json({ success: true });
  } catch {
    return NextResponse.json({ error: "تعذر إعادة إرسال الرمز" }, { status: 500 });
  }
}
