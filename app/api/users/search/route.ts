import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";

export async function GET(request: Request) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "غير مصرح" }, { status: 401 });

  const { searchParams } = new URL(request.url);
  const q = (searchParams.get("q") || "").trim();
  if (q.length < 2) return NextResponse.json({ users: [] });

  const admin = createAdminClient();
  let query = admin
    .from("profiles")
    .select("id, numeric_id, full_name, username, avatar_url, status_text")
    .eq("is_active", true)
    .eq("is_verified", true)
    .neq("id", user.id)
    .limit(15);

  if (/^\d+$/.test(q)) query = query.eq("numeric_id", Number(q));
  else query = query.or(`username.ilike.%${q}%,full_name.ilike.%${q}%`);

  const { data } = await query;
  return NextResponse.json({ users: data || [] });
}
