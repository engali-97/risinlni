"use client";

import React, { useEffect, useRef, useState } from "react";
import { Play, Pause, Download } from "lucide-react";
import { getSignedMediaUrl } from "@/lib/media/compress";

export function AudioMessageBubble({ mediaPath, durationMs, mine }: { mediaPath: string | null; durationMs?: number | null; mine: boolean }) {
  const [url, setUrl] = useState<string | null>(null);
  const [playing, setPlaying] = useState(false);
  const [progress, setProgress] = useState(0);
  const [speed, setSpeed] = useState<1 | 1.5 | 2>(1);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  useEffect(() => { getSignedMediaUrl(mediaPath).then(setUrl); }, [mediaPath]);

  function togglePlay() {
    if (!audioRef.current) return;
    if (playing) { audioRef.current.pause(); setPlaying(false); }
    else { audioRef.current.playbackRate = speed; audioRef.current.play(); setPlaying(true); }
  }

  function cycleSpeed() {
    const next = speed === 1 ? 1.5 : speed === 1.5 ? 2 : 1;
    setSpeed(next);
    if (audioRef.current) audioRef.current.playbackRate = next;
  }

  const totalSec = Math.floor((durationMs || 0) / 1000);
  const label = `${String(Math.floor(totalSec / 60)).padStart(2, "0")}:${String(totalSec % 60).padStart(2, "0")}`;

  return (
    <div className="flex min-w-[220px] items-center gap-2.5 py-1">
      {url && (
        <audio
          ref={audioRef}
          src={url}
          onTimeUpdate={() => { const el = audioRef.current; if (el && el.duration) setProgress((el.currentTime / el.duration) * 100); }}
          onEnded={() => { setPlaying(false); setProgress(0); }}
        />
      )}
      <button type="button" onClick={togglePlay} className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full ${mine ? "bg-[#00a884] text-white" : "bg-slate-200 text-slate-800 dark:bg-slate-700 dark:text-white"}`}>
        {playing ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
      </button>
      <div className="flex-1 space-y-1">
        <div className="flex h-5 items-center gap-0.5">
          {Array.from({ length: 22 }).map((_, idx) => {
            const filled = (idx / 22) * 100 <= progress;
            const heights = [35, 65, 90, 45, 80, 55, 100, 40, 75, 60, 85];
            return <span key={idx} style={{ height: `${heights[idx % heights.length]}%` }} className={`w-1 rounded-full transition-colors ${filled ? "bg-[#00a884]" : "bg-slate-300 dark:bg-slate-600"}`} />;
          })}
        </div>
        <div className="flex items-center justify-between text-[10px] opacity-75">
          <span className="font-mono">{label}</span>
          <div className="flex items-center gap-1.5">
            <button type="button" onClick={cycleSpeed} className="rounded bg-black/10 px-1.5 py-0.5 font-bold dark:bg-white/10">{speed}x</button>
            {url && <a href={url} download className="opacity-80 hover:opacity-100"><Download className="h-3 w-3" /></a>}
          </div>
        </div>
      </div>
    </div>
  );
}
