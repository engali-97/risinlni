import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";

export async function GET() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "غير مصرح" }, { status: 401 });

  const admin = createAdminClient();
  const { data: profile } = await admin.from("profiles").select("role").eq("id", user.id).single();
  if (profile?.role !== "admin") return NextResponse.json({ error: "صلاحية الإدارة مطلوبة" }, { status: 403 });

  const [
    { count: totalUsers },
    { count: onlineUsers },
    { count: totalConversations },
    { count: totalGroups },
    { count: totalCalls },
    { data: reports },
    { data: users },
  ] = await Promise.all([
    admin.from("profiles").select("*", { count: "exact", head: true }),
    admin.from("profiles").select("*", { count: "exact", head: true }).eq("is_online", true),
    admin.from("conversations").select("*", { count: "exact", head: true }),
    admin.from("conversations").select("*", { count: "exact", head: true }).eq("type", "group"),
    admin.from("calls").select("*", { count: "exact", head: true }),
    admin.from("reports").select("*").order("created_at", { ascending: false }).limit(50),
    admin.from("profiles").select("id, numeric_id, full_name, username, email, role, is_active, created_at").order("created_at", { ascending: false }).limit(50),
  ]);

  return NextResponse.json({
    stats: {
      totalUsers: totalUsers || 0,
      onlineUsers: onlineUsers || 0,
      totalConversations: totalConversations || 0,
      totalGroups: totalGroups || 0,
      totalCalls: totalCalls || 0,
    },
    reports: reports || [],
    users: users || [],
  });
}
