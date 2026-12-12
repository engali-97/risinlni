import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";

export async function POST(request: Request) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "غير مصرح" }, { status: 401 });

  const admin = createAdminClient();
  const { data: me } = await admin.from("profiles").select("role").eq("id", user.id).single();
  if (me?.role !== "admin") return NextResponse.json({ error: "صلاحية الإدارة مطلوبة" }, { status: 403 });

  const { action, targetId, value } = await request.json();
  if (action === "toggle_user_active") {
    await admin.from("profiles").update({ is_active: Boolean(value) }).eq("id", targetId);
  } else if (action === "resolve_report") {
    await admin.from("reports").update({ status: "resolved" }).eq("id", targetId);
  }
  return NextResponse.json({ success: true });
}
