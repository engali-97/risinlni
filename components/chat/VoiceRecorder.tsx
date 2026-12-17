"use client";

import React, { useRef, useState } from "react";
import { Mic, Square, Trash2, Send, Play, Pause } from "lucide-react";

export function VoiceRecorder({
  onSendAudio,
  onRecordingStateChange,
}: {
  onSendAudio: (blob: Blob, durationMs: number) => Promise<void>;
  onRecordingStateChange?: (recording: boolean) => void;
}) {
  const [isRecording, setIsRecording] = useState(false);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [audioBlob, setAudioBlob] = useState<Blob | null>(null);
  const [durationMs, setDurationMs] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [speed, setSpeed] = useState<1 | 1.5 | 2>(1);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<BlobPart[]>([]);
  const startTimeRef = useRef<number>(0);
  const timerRef = useRef<NodeJS.Timeout | null>(null);
  const audioElRef = useRef<HTMLAudioElement | null>(null);

  async function startRecording() {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    const recorder = new MediaRecorder(stream);
    mediaRecorderRef.current = recorder;
    chunksRef.current = [];
    startTimeRef.current = Date.now();
    recorder.ondataavailable = (e) => { if (e.data.size > 0) chunksRef.current.push(e.data); };
    recorder.onstop = () => {
      const blob = new Blob(chunksRef.current, { type: "audio/webm" });
      setAudioBlob(blob);
      setPreviewUrl(URL.createObjectURL(blob));
      stream.getTracks().forEach((t) => t.stop());
      onRecordingStateChange?.(false);
    };
    recorder.start();
    setIsRecording(true);
    onRecordingStateChange?.(true);
    timerRef.current = setInterval(() => setDurationMs(Date.now() - startTimeRef.current), 200);
  }

  function stopRecording() {
    if (timerRef.current) clearInterval(timerRef.current);
    mediaRecorderRef.current?.stop();
    setIsRecording(false);
  }

  function cancelRecording() {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setPreviewUrl(null); setAudioBlob(null); setDurationMs(0); setIsPlaying(false);
  }

  async function handleSend() {
    if (!audioBlob) return;
    await onSendAudio(audioBlob, durationMs);
    cancelRecording();
  }

  function togglePlay() {
    if (!audioElRef.current) return;
    if (isPlaying) { audioElRef.current.pause(); setIsPlaying(false); }
    else { audioElRef.current.playbackRate = speed; audioElRef.current.play(); setIsPlaying(true); }
  }

  function cycleSpeed() {
    const next = speed === 1 ? 1.5 : speed === 1.5 ? 2 : 1;
    setSpeed(next);
    if (audioElRef.current) audioElRef.current.playbackRate = next;
  }

  const seconds = Math.floor(durationMs / 1000);
  const formatted = `${String(Math.floor(seconds / 60)).padStart(2, "0")}:${String(seconds % 60).padStart(2, "0")}`;

  if (previewUrl) {
    return (
      <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 dark:border-slate-700 dark:bg-slate-800">
        <audio ref={audioElRef} src={previewUrl} onEnded={() => setIsPlaying(false)} className="hidden" />
        <button type="button" onClick={cancelRecording} className="text-rose-500"><Trash2 className="h-4 w-4" /></button>
        <button type="button" onClick={togglePlay} className="rounded-full bg-[#00a884] p-1.5 text-white">
          {isPlaying ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
        </button>
        <span className="font-mono text-xs">{formatted}</span>
        <button type="button" onClick={cycleSpeed} className="rounded-md bg-slate-200 px-1.5 py-0.5 text-[11px] font-bold dark:bg-slate-700">{speed}x</button>
        <button type="button" onClick={handleSend} className="rounded-full bg-emerald-600 p-1.5 text-white"><Send className="h-3.5 w-3.5" /></button>
      </div>
    );
  }

  if (isRecording) {
    return (
      <div className="flex items-center gap-2 rounded-xl bg-rose-50 px-3 py-1.5 text-rose-600 dark:bg-rose-950/50 dark:text-rose-300">
        <span className="h-2.5 w-2.5 animate-pulse rounded-full bg-rose-600" />
        <span className="font-mono text-xs font-semibold">{formatted}</span>
        <button type="button" onClick={stopRecording} className="rounded-full bg-rose-600 p-1.5 text-white"><Square className="h-3.5 w-3.5" /></button>
      </div>
    );
  }

  return (
    <button type="button" onClick={startRecording} className="rounded-xl p-2.5 text-slate-500 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800" title="تسجيل رسالة صوتية">
      <Mic className="h-5 w-5" />
    </button>
  );
}
