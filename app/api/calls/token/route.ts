import { NextResponse } from "next/server";
import { AccessToken } from "livekit-server-sdk";
import { createClient } from "@/lib/supabase/server";

export async function POST(request: Request) {
  try {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ error: "غير مصرح" }, { status: 401 });

    const body = await request.json();
    const roomName = typeof body.roomName === "string" ? body.roomName : "";
    // Room names are generated as raselni-<conversation UUID>-<timestamp>.
    const match = roomName.match(/^raselni-([0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12})-\d+$/i);
    if (!match) return NextResponse.json({ error: "اسم غرفة غير صالح" }, { status: 400 });
    const conversationId = match[1];
    const { data: membership, error: membershipError } = await supabase
      .from("conversation_members").select("conversation_id")
      .eq("conversation_id", conversationId).eq("user_id", user.id).maybeSingle();
    if (membershipError || !membership) return NextResponse.json({ error: "لا تملك صلاحية دخول هذه المكالمة" }, { status: 403 });

    const apiKey = process.env.LIVEKIT_API_KEY;
    const apiSecret = process.env.LIVEKIT_API_SECRET;
    const url = process.env.NEXT_PUBLIC_LIVEKIT_URL;
    if (!apiKey || !apiSecret || !url) return NextResponse.json({ error: "خدمة المكالمات غير مهيأة" }, { status: 503 });

    const { data: profile } = await supabase.from("profiles").select("full_name").eq("id", user.id).single();
    const at = new AccessToken(apiKey, apiSecret, { identity: user.id, name: profile?.full_name || "مستخدم راسلني" });
    at.addGrant({ roomJoin: true, room: roomName, canPublish: true, canSubscribe: true });
    return NextResponse.json({ token: await at.toJwt(), url });
  } catch (error) {
    console.error("LiveKit token error:", error);
    return NextResponse.json({ error: "تعذر إنشاء رمز المكالمة" }, { status: 500 });
  }
}
