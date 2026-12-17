"use client";

import React, { useEffect, useState } from "react";
import { Check, CheckCheck, Copy, Edit3, FileText, Forward, MapPin, Pin, Reply, Smile, Trash2, UserCheck, Download } from "lucide-react";
import { getSignedMediaUrl } from "@/lib/media/compress";
import { AudioMessageBubble } from "./AudioMessageBubble";

const QUICK_EMOJIS = ["❤️", "👍", "😂", "😮", "😢", "🙏"];

export function MessageBubble({
  msg, mine, isRead, isDelivered = false, replyQuote, reactions, selected, selectionMode,
  onToggleSelect, onReply, onEdit, onCopy, onForward, onPin, onReact, onDeleteForMe, onDeleteForEveryone,
}: {
  msg: any; mine: boolean; isRead: boolean; isDelivered?: boolean; replyQuote?: string | null;
  reactions: { emoji: string; count: number }[]; selected: boolean; selectionMode: boolean;
  onToggleSelect: () => void; onReply: () => void; onEdit: () => void; onCopy: () => void;
  onForward: () => void; onPin: () => void; onReact: (emoji: string) => void;
  onDeleteForMe: () => void; onDeleteForEveryone: () => void;
}) {
  const [mediaUrl, setMediaUrl] = useState<string | null>(null);
  const [showMenu, setShowMenu] = useState(false);

  useEffect(() => {
    if (msg.media_path && ["image", "video", "file"].includes(msg.message_type)) {
      getSignedMediaUrl(msg.media_path).then(setMediaUrl);
    }
  }, [msg.media_path, msg.message_type]);

  return (
    <div onClick={() => selectionMode && onToggleSelect()} className={`group relative flex items-end gap-2 ${mine ? "justify-end" : "justify-start"} ${selected ? "rounded-xl bg-[#00a884]/15 px-2 py-1" : ""}`}>
      {selectionMode && <input type="checkbox" checked={selected} onChange={onToggleSelect} className="mb-2 h-4 w-4 accent-[#00a884]" />}
      <div className={`relative max-w-[82%] rounded-2xl px-3 py-2 text-[13.5px] shadow-sm sm:max-w-[65%] ${mine ? "rounded-te-none bg-[#d9fdd3] text-slate-900 dark:bg-[#005c4b] dark:text-slate-100" : "rounded-ts-none bg-white text-slate-900 dark:bg-[#202c33] dark:text-slate-100"}`}>
        {replyQuote && !msg.deleted_for_everyone && (
          <div className="mb-1.5 rounded-lg border-s-4 border-[#00a884] bg-black/5 px-2.5 py-1 text-xs opacity-85 dark:bg-black/25">
            <p className="line-clamp-2">{replyQuote}</p>
          </div>
        )}
        {msg.deleted_for_everyone ? (
          <p className="italic opacity-65">تم حذف هذه الرسالة</p>
        ) : (
          <>
            {msg.message_type === "image" && mediaUrl && <a href={mediaUrl} target="_blank" rel="noreferrer" className="mb-1.5 block overflow-hidden rounded-xl"><img src={mediaUrl} alt={msg.content} className="max-h-72 w-full object-cover" /></a>}
            {msg.message_type === "video" && mediaUrl && <video src={mediaUrl} controls className="mb-1.5 max-h-72 w-full rounded-xl" />}
            {msg.message_type === "file" && (
              <a href={mediaUrl || "#"} download={msg.content} className="mb-1 flex items-center gap-2.5 rounded-xl bg-black/5 p-2.5 dark:bg-black/25">
                <FileText className="h-6 w-6 shrink-0 text-[#00a884]" />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-xs font-semibold">{msg.content}</p>
                  <p className="text-[10px] opacity-70">{msg.media_size ? `${(msg.media_size / 1024).toFixed(1)} KB` : "مستند"}</p>
                </div>
                <Download className="h-4 w-4 shrink-0" />
              </a>
            )}
            {msg.message_type === "audio" && <AudioMessageBubble mediaPath={msg.media_path} durationMs={msg.media_duration_ms} mine={mine} />}
            {msg.message_type === "location" && (
              <a href={`https://maps.google.com/?q=${msg.metadata?.lat},${msg.metadata?.lng}`} target="_blank" rel="noreferrer" className="flex items-center gap-2 rounded-xl bg-black/5 p-2.5 text-xs font-semibold text-[#008069] dark:bg-black/25 dark:text-emerald-300">
                <MapPin className="h-5 w-5 shrink-0" /><span>الموقع الجغرافي المباشر</span>
              </a>
            )}
            {msg.message_type === "contact" && (
              <div className="flex items-center gap-2.5 rounded-xl bg-black/5 p-2.5 text-xs dark:bg-black/25">
                <UserCheck className="h-5 w-5 text-[#00a884]" />
                <div><p className="font-bold">{msg.metadata?.name || msg.content}</p><p className="opacity-75">ID: {msg.metadata?.numeric_id || "—"}</p></div>
              </div>
            )}
            {msg.message_type === "sticker" && <p className="py-1 text-5xl">{msg.content}</p>}
            {msg.message_type === "text" && <p className="whitespace-pre-wrap break-words leading-relaxed">{msg.content}</p>}
          </>
        )}

        {reactions.length > 0 && (
          <div className="mt-1 flex flex-wrap gap-1">
            {reactions.map((r) => (
              <span key={r.emoji} className="inline-flex items-center gap-0.5 rounded-full bg-white/90 px-1.5 py-0.5 text-[11px] shadow dark:bg-slate-800">
                <span>{r.emoji}</span>{r.count > 1 && <span className="text-[10px]">{r.count}</span>}
              </span>
            ))}
          </div>
        )}

        <div className="mt-1 flex items-center justify-end gap-1 text-[10px] opacity-65">
          {msg.is_pinned && <Pin className="h-2.5 w-2.5" />}
          {msg.is_edited && <span>تم التعديل •</span>}
          <span>{new Date(msg.created_at).toLocaleTimeString("ar-IQ", { hour: "2-digit", minute: "2-digit" })}</span>
          {mine && (isDelivered ? <CheckCheck className={`h-3.5 w-3.5 ${isRead ? "text-sky-500" : ""}`} /> : <Check className="h-3.5 w-3.5" />)}
        </div>

        {!msg.deleted_for_everyone && !selectionMode && (
          <div className="mt-1 hidden items-center gap-1 border-t border-black/10 pt-1 group-hover:flex dark:border-white/10">
            <button type="button" onClick={() => setShowMenu((v) => !v)} title="تفاعل"><Smile className="h-3.5 w-3.5" /></button>
            <button type="button" onClick={onReply} title="رد"><Reply className="h-3.5 w-3.5" /></button>
            <button type="button" onClick={onForward} title="توجيه"><Forward className="h-3.5 w-3.5" /></button>
            <button type="button" onClick={onCopy} title="نسخ"><Copy className="h-3.5 w-3.5" /></button>
            <button type="button" onClick={onPin} title="تثبيت"><Pin className="h-3.5 w-3.5" /></button>
            {mine && msg.message_type === "text" && <button type="button" onClick={onEdit} title="تعديل"><Edit3 className="h-3.5 w-3.5" /></button>}
            <button type="button" onClick={onDeleteForMe} title="حذف لدي"><Trash2 className="h-3.5 w-3.5 text-amber-600" /></button>
            {mine && <button type="button" onClick={onDeleteForEveryone} title="حذف لدى الجميع"><Trash2 className="h-3.5 w-3.5 text-rose-600" /></button>}
          </div>
        )}

        {showMenu && (
          <div className="mt-1 flex gap-1.5 rounded-full bg-white px-2 py-1 shadow-md dark:bg-slate-800">
            {QUICK_EMOJIS.map((em) => (
              <button key={em} type="button" onClick={() => { onReact(em); setShowMenu(false); }} className="text-base hover:scale-125 transition">{em}</button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
