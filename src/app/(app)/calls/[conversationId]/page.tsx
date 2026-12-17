"use client";

import React, { Suspense, useEffect, useRef, useState } from "react";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { Room, RoomEvent, Track, type LocalVideoTrack, type RemoteTrack } from "livekit-client";
import { Mic, MicOff, Video, VideoOff, PhoneOff, RefreshCw, Minimize2, Maximize2, Volume2 } from "lucide-react";
import { createClient } from "@/lib/supabase/client";

function CallRoomContent() {
  const params = useParams<{ conversationId: string }>();
  const searchParams = useSearchParams();
  const router = useRouter();
  const supabase = createClient();

  const conversationId = params.conversationId;
  const initialType = searchParams.get("type") === "video" ? "video" : "audio";
  const existingCallId = searchParams.get("callId");

  const [callId, setCallId] = useState<string | null>(existingCallId);
  const [status, setStatus] = useState("جاري الاتصال...");
  const [micEnabled, setMicEnabled] = useState(true);
  const [camEnabled, setCamEnabled] = useState(initialType === "video");
  const [facingMode, setFacingMode] = useState<"user" | "environment">("user");
  const [minimized, setMinimized] = useState(false);
  const [durationSec, setDurationSec] = useState(0);
  const [remoteConnected, setRemoteConnected] = useState(false);

  const roomRef = useRef<Room | null>(null);
  const localVideoRef = useRef<HTMLVideoElement | null>(null);
  const remoteVideoRef = useRef<HTMLVideoElement | null>(null);
  const remoteAudioRef = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    let active = true;
    let timer: NodeJS.Timeout | null = null;
    let callChannel: ReturnType<typeof supabase.channel> | null = null;

    async function initCall() {
      const { data: auth } = await supabase.auth.getUser();
      if (!auth.user) return;

      let activeCallId = existingCallId;
      let roomName = `raselni-${conversationId}-${Date.now()}`;

      if (activeCallId) {
        // المستقبل يقرأ اسم الغرفة الدقيق من سجل المكالمة
        const { data: callRow } = await supabase.from("calls").select("room_name, status").eq("id", activeCallId).single();
        if (callRow?.room_name) roomName = callRow.room_name;
        await supabase.from("calls").update({ status: "active", started_at: new Date().toISOString() }).eq("id", activeCallId);
      } else {
        const { data: members } = await supabase
          .from("conversation_members")
          .select("user_id")
          .eq("conversation_id", conversationId)
          .neq("user_id", auth.user.id);

        const peerIds = (members || []).map((m) => m.user_id);
        const calleeId = peerIds[0] || null;

        const { data: createdCall } = await supabase
          .from("calls")
          .insert({
            conversation_id: conversationId,
            caller_id: auth.user.id,
            callee_id: calleeId,
            room_name: roomName,
            call_type: initialType,
            status: "ringing",
          })
          .select("id")
          .single();

        if (createdCall) {
          activeCallId = createdCall.id;
          setCallId(createdCall.id);

          // إرسال إشعار FCM فوري للمستقبل حتى لو التطبيق مغلق
          if (peerIds.length > 0) {
            const { data: myProfile } = await supabase.from("profiles").select("full_name").eq("id", auth.user.id).single();
            fetch("/api/notifications/send", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                targetUserIds: peerIds,
                conversationId,
                title: myProfile?.full_name || "مكالمة واردة",
                body: initialType === "video" ? "يدعوك إلى مكالمة فيديو" : "يدعوك إلى مكالمة صوتية",
                url: `/calls/${conversationId}?type=${initialType}&callId=${createdCall.id}`,
                tag: `call-${createdCall.id}`,
                isCall: true,
              }),
            }).catch(() => {});
          }
        }
      }

      if (activeCallId) {
        callChannel = supabase
          .channel(`call-state-${activeCallId}`)
          .on("postgres_changes", { event: "UPDATE", schema: "public", table: "calls", filter: `id=eq.${activeCallId}` }, (payload) => {
            const nextStatus = (payload.new as any).status;
            if (nextStatus === "rejected") {
              setStatus("تم رفض المكالمة");
              setTimeout(() => router.push("/chats"), 1200);
            } else if (nextStatus === "ended") {
              setStatus("انتهت المكالمة");
              setTimeout(() => router.push("/chats"), 1000);
            }
          })
          .subscribe();
      }

      const tokenRes = await fetch("/api/calls/token", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ roomName }),
      });
      const { token, url } = await tokenRes.json();
      if (!active || !token || !url) {
        setStatus("تعذر الاتصال بخادم LiveKit (تحقق من المفاتيح)");
        return;
      }

      const room = new Room({ adaptiveStream: true, dynacast: true });
      roomRef.current = room;

      room.on(RoomEvent.TrackSubscribed, (track: RemoteTrack) => {
        if (track.kind === Track.Kind.Video && remoteVideoRef.current) track.attach(remoteVideoRef.current);
        if (track.kind === Track.Kind.Audio && remoteAudioRef.current) track.attach(remoteAudioRef.current);
      });

      room.on(RoomEvent.ParticipantConnected, async () => {
        setRemoteConnected(true);
        setStatus("متصل");
        if (activeCallId) await supabase.from("calls").update({ status: "active", started_at: new Date().toISOString() }).eq("id", activeCallId);
        if (!timer) timer = setInterval(() => setDurationSec((s) => s + 1), 1000);
      });

      room.on(RoomEvent.ParticipantDisconnected, () => {
        setRemoteConnected(false);
        setStatus("غادر الطرف الآخر");
      });

      await room.connect(url, token);
      await room.localParticipant.setMicrophoneEnabled(true);
      if (initialType === "video") {
        await room.localParticipant.setCameraEnabled(true, { facingMode: "user" });
        const camPub = room.localParticipant.getTrackPublication(Track.Source.Camera);
        if (camPub?.track && localVideoRef.current) camPub.track.attach(localVideoRef.current);
      }
      setStatus("جاري الرنين...");
    }

    initCall().catch(() => setStatus("حدث خطأ في الاتصال"));
    return () => {
      active = false;
      if (timer) clearInterval(timer);
      if (callChannel) supabase.removeChannel(callChannel);
      roomRef.current?.disconnect();
    };
  }, [conversationId]);

  async function toggleMic() {
    const next = !micEnabled;
    await roomRef.current?.localParticipant.setMicrophoneEnabled(next);
    setMicEnabled(next);
  }

  async function toggleCam() {
    const next = !camEnabled;
    await roomRef.current?.localParticipant.setCameraEnabled(next, { facingMode });
    if (next) {
      const camPub = roomRef.current?.localParticipant.getTrackPublication(Track.Source.Camera);
      if (camPub?.track && localVideoRef.current) camPub.track.attach(localVideoRef.current);
    }
    setCamEnabled(next);
  }

  async function switchCamera() {
    const nextFacing = facingMode === "user" ? "environment" : "user";
    const camPub = roomRef.current?.localParticipant.getTrackPublication(Track.Source.Camera);
    const track = camPub?.track as LocalVideoTrack | undefined;
    if (track) {
      await track.restartTrack({ facingMode: nextFacing });
      setFacingMode(nextFacing);
    }
  }

  async function endCall() {
    roomRef.current?.disconnect();
    if (callId) {
      await supabase
        .from("calls")
        .update({ status: remoteConnected ? "ended" : "missed", ended_at: new Date().toISOString() })
        .eq("id", callId);
    }
    router.push("/chats");
  }

  const formattedTime = `${String(Math.floor(durationSec / 60)).padStart(2, "0")}:${String(durationSec % 60).padStart(2, "0")}`;

  return (
    <div className={minimized ? "fixed bottom-4 end-4 z-50 w-72 overflow-hidden rounded-2xl border border-slate-700 bg-slate-900 text-white shadow-2xl" : "relative flex h-[calc(100vh-68px)] flex-col justify-between bg-slate-950 text-white"}>
      <audio ref={remoteAudioRef} autoPlay className="hidden" />
      <div className="z-10 flex items-center justify-between bg-black/40 px-4 py-3 backdrop-blur">
        <div>
          <p className="text-sm font-bold">{initialType === "video" ? "مكالمة فيديو" : "مكالمة صوتية"}</p>
          <p className="font-mono text-xs text-emerald-400">{remoteConnected ? formattedTime : status}</p>
        </div>
        <button type="button" onClick={() => setMinimized((v) => !v)} className="rounded-xl bg-white/10 p-2 hover:bg-white/20">
          {minimized ? <Maximize2 className="h-4 w-4" /> : <Minimize2 className="h-4 w-4" />}
        </button>
      </div>
      <div className={`relative flex-1 bg-slate-900 ${minimized ? "h-40" : ""}`}>
        <video ref={remoteVideoRef} autoPlay playsInline className="h-full w-full object-cover" />
        {camEnabled && <video ref={localVideoRef} autoPlay muted playsInline className="absolute bottom-3 end-3 h-32 w-24 rounded-xl border-2 border-white/30 bg-black object-cover shadow-lg" />}
      </div>
      <div className="z-10 flex items-center justify-center gap-3 bg-black/60 px-4 py-4 backdrop-blur">
        <button type="button" onClick={toggleMic} className={`rounded-full p-3.5 ${micEnabled ? "bg-slate-800" : "bg-rose-600"}`}>{micEnabled ? <Mic className="h-5 w-5" /> : <MicOff className="h-5 w-5" />}</button>
        <button type="button" onClick={toggleCam} className={`rounded-full p-3.5 ${camEnabled ? "bg-slate-800" : "bg-slate-700"}`}>{camEnabled ? <Video className="h-5 w-5" /> : <VideoOff className="h-5 w-5" />}</button>
        {camEnabled && <button type="button" onClick={switchCamera} className="rounded-full bg-slate-800 p-3.5"><RefreshCw className="h-5 w-5" /></button>}
        <button type="button" onClick={() => roomRef.current?.startAudio()} className="rounded-full bg-slate-800 p-3.5"><Volume2 className="h-5 w-5" /></button>
        <button type="button" onClick={endCall} className="rounded-full bg-rose-600 p-3.5 hover:bg-rose-700"><PhoneOff className="h-5 w-5" /></button>
      </div>
    </div>
  );
}

export default function CallPage() {
  return (
    <Suspense fallback={<div className="p-8 text-center text-sm">جاري تجهيز المكالمة...</div>}>
      <CallRoomContent />
    </Suspense>
  );
}
