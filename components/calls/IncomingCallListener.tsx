"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { PhoneIncoming, PhoneOff, Video } from "lucide-react";
import { createClient } from "@/lib/supabase/client";

interface IncomingCall {
  id: string;
  conversation_id: string;
  caller_id: string;
  call_type: "audio" | "video";
  caller_name?: string;
}

function playRingBeep() {
  try {
    const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.value = 520;
    gain.gain.value = 0.08;
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    setTimeout(() => { osc.stop(); ctx.close(); }, 350);
  } catch {}
}

export function IncomingCallListener() {
  const supabase = createClient();
  const router = useRouter();
  const [incoming, setIncoming] = useState<IncomingCall | null>(null);

  useEffect(() => {
    let channel: ReturnType<typeof supabase.channel> | null = null;
    let ringTimer: NodeJS.Timeout | null = null;

    supabase.auth.getUser().then(({ data }) => {
      const uid = data.user?.id;
      if (!uid) return;

      channel = supabase
        .channel(`incoming-calls-${uid}`)
        .on("postgres_changes", { event: "INSERT", schema: "public", table: "calls", filter: `callee_id=eq.${uid}` }, async (payload) => {
          const row = payload.new as IncomingCall & { status: string };
          if (row.status === "ringing") {
            const { data: pub } = await supabase.rpc("get_public_profile", { target_user_id: row.caller_id });
            setIncoming({ ...row, caller_name: pub?.[0]?.full_name || "مستخدم راسلني" });
            playRingBeep();
            ringTimer = setInterval(playRingBeep, 2000);
          }
        })
        .on("postgres_changes", { event: "UPDATE", schema: "public", table: "calls", filter: `callee_id=eq.${uid}` }, (payload) => {
          const row = payload.new as IncomingCall & { status: string };
          if (row.status !== "ringing") {
            if (ringTimer) clearInterval(ringTimer);
            setIncoming((prev) => (prev?.id === row.id ? null : prev));
          }
        })
        .subscribe();
    });

    return () => {
      if (ringTimer) clearInterval(ringTimer);
      if (channel) supabase.removeChannel(channel);
    };
  }, []);

  if (!incoming) return null;

  return (
    <div className="fixed top-16 end-4 z-50 w-80 rounded-2xl border border-emerald-500/40 bg-slate-900 p-4 text-white shadow-2xl">
      <div className="flex items-center gap-3">
        <div className="flex h-11 w-11 animate-pulse items-center justify-center rounded-full bg-emerald-600">
          {incoming.call_type === "video" ? <Video className="h-5 w-5" /> : <PhoneIncoming className="h-5 w-5" />}
        </div>
        <div>
          <p className="text-sm font-bold">{incoming.caller_name || "مكالمة واردة"}</p>
          <p className="text-xs text-slate-300">{incoming.call_type === "video" ? "مكالمة فيديو واردة" : "مكالمة صوتية واردة"}</p>
        </div>
      </div>
      <div className="mt-4 flex gap-2">
        <button
          type="button"
          onClick={() => {
            const target = `/calls/${incoming.conversation_id}?type=${incoming.call_type}&callId=${incoming.id}`;
            setIncoming(null);
            router.push(target);
          }}
          className="flex-1 rounded-xl bg-emerald-600 py-2 text-xs font-semibold hover:bg-emerald-700"
        >
          قبول
        </button>
        <button
          type="button"
          onClick={async () => {
            await supabase.from("calls").update({ status: "rejected", ended_at: new Date().toISOString() }).eq("id", incoming.id);
            setIncoming(null);
          }}
          className="flex items-center justify-center gap-1 rounded-xl bg-rose-600 px-4 py-2 text-xs font-semibold hover:bg-rose-700"
        >
          <PhoneOff className="h-3.5 w-3.5" />
          <span>رفض</span>
        </button>
      </div>
    </div>
  );
}
