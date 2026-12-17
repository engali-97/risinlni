import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export async function POST(request: Request) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "غير مصرح" }, { status: 401 });

  const body = await request.json().catch(() => ({}));
  const currentFingerprint = String(body.currentFingerprint || "");
  const { error } = await supabase.auth.signOut({ scope: "others" });
  if (error) return NextResponse.json({ error: error.message }, { status: 400 });

  let query = supabase.from("user_devices").update({ is_revoked: true }).eq("user_id", user.id);
  if (currentFingerprint) query = query.neq("device_fingerprint", currentFingerprint);
  await query;
  return NextResponse.json({ success: true });
}
