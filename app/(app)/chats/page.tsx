"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  Search, Users, Phone, Video, Paperclip, Send, Archive, MoreVertical,
  MapPin, Smile, ArrowRight, Trash2, Forward, CheckSquare, MessageSquarePlus,
  Pin, PhoneMissed, PhoneIncoming, PhoneOutgoing,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { compressImageFile } from "@/lib/media/compress";
import { VoiceRecorder } from "@/components/chat/VoiceRecorder";
import { MessageBubble } from "@/components/chat/MessageBubble";
import { ChatInfoDrawer } from "@/components/chat/ChatInfoDrawer";

const STICKERS = ["👍", "❤️", "😂", "🔥", "🎉", "🤲", "🌹", "👋"];

export default function WhatsAppChatsPage() {
  const supabase = createClient();
  const searchParams = useSearchParams();
  const [meId, setMeId] = useState("");
  const [tab, setTab] = useState<"chats" | "contacts" | "groups" | "calls">("chats");
  const [showArchived, setShowArchived] = useState(false);
  const [chatFilter, setChatFilter] = useState<"all" | "unread" | "favorites" | "groups">("all");

  const [convs, setConvs] = useState<any[]>([]);
  const [contacts, setContacts] = useState<any[]>([]);
  const [callLogs, setCallLogs] = useState<any[]>([]);
  const [selectedConv, setSelectedConv] = useState<any>(null);

  const [messages, setMessages] = useState<any[]>([]);
  const [reactionsMap, setReactionsMap] = useState<Record<string, { emoji: string; count: number }[]>>({});
  const [deliveredMessageIds, setDeliveredMessageIds] = useState<string[]>([]);
  const [readMessageIds, setReadMessageIds] = useState<string[]>([]);
  const [text, setText] = useState("");
  const [inChatSearch, setInChatSearch] = useState("");
  const [showInChatSearch, setShowInChatSearch] = useState(false);
  const [showStickers, setShowStickers] = useState(false);
  const [showInfo, setShowInfo] = useState(false);

  const [replyTo, setReplyTo] = useState<any>(null);
  const [editingMsg, setEditingMsg] = useState<any>(null);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [forwardMsg, setForwardMsg] = useState<any>(null);

  const [globalQuery, setGlobalQuery] = useState("");
  const [globalUsers, setGlobalUsers] = useState<any[]>([]);
  const [peerAction, setPeerAction] = useState<"" | "typing" | "recording">("");

  const [showGroupModal, setShowGroupModal] = useState(false);
  const [groupTitle, setGroupTitle] = useState("");
  const [joinCodeInput, setJoinCodeInput] = useState("");
  const bottomRef = useRef<HTMLDivElement | null>(null);

  async function refreshConversations() {
    const { data } = await supabase.rpc("get_my_conversations_summary");
    setConvs(data || []);
  }

  async function loadContactsAndCalls(uid: string) {
    const [{ data: cData }, { data: callsData }] = await Promise.all([
      supabase.from("contacts").select("contact_id").eq("owner_id", uid),
      supabase.from("calls").select("*").or(`caller_id.eq.${uid},callee_id.eq.${uid}`).order("created_at", { ascending: false }).limit(40),
    ]);
    const enrichedContacts: any[] = [];
    for (const c of cData || []) {
      const { data: pub } = await supabase.rpc("get_public_profile", { target_user_id: c.contact_id });
      if (pub?.[0]) enrichedContacts.push(pub[0]);
    }
    setContacts(enrichedContacts);
    setCallLogs(callsData || []);
  }

  useEffect(() => {
    const requestedTab = searchParams.get("tab");
    if (requestedTab === "groups" || requestedTab === "calls" || requestedTab === "chats") setTab(requestedTab);
    else setTab("chats");
  }, [searchParams]);

  useEffect(() => {
    supabase.auth.getUser().then(({ data }) => {
      if (data.user) {
        setMeId(data.user.id);
        refreshConversations();
        loadContactsAndCalls(data.user.id);
      }
    });
  }, []);

  async function loadMessages(convId: string) {
    const now = new Date().toISOString();
    const { data } = await supabase.from("messages").select("*")
      .eq("conversation_id", convId)
      .or(`expires_at.is.null,expires_at.gt.${now}`)
      .order("created_at", { ascending: true }).limit(150);
    const activeMessages = (data || []).filter((m: any) => !m.expires_at || new Date(m.expires_at).getTime() > Date.now());
    setMessages(activeMessages);

    const msgIds = activeMessages.map((m) => m.id);
    if (msgIds.length > 0) {
      const { data: receipts } = await supabase.from("message_receipts").select("message_id,user_id,status").in("message_id", msgIds);
      const otherReceipts = (receipts || []).filter((r) => r.user_id !== meId);
      const delivered = new Set(otherReceipts.map((r) => r.message_id));
      const read = new Set(otherReceipts.filter((r) => r.status === "read").map((r) => r.message_id));
      const alreadyReadByMe = new Set((receipts || []).filter((r) => r.user_id === meId && r.status === "read").map((r) => r.message_id));
      setDeliveredMessageIds(Array.from(delivered)); setReadMessageIds(Array.from(read));
      const incoming = activeMessages.filter((m) => m.sender_id !== meId && !alreadyReadByMe.has(m.id)).map((m) => ({ message_id: m.id, user_id: meId, status: "read" }));
      if (incoming.length) await supabase.from("message_receipts").upsert(incoming, { onConflict: "message_id,user_id" });
      const { data: reacts } = await supabase.from("message_reactions").select("message_id, emoji").in("message_id", msgIds);
      const map: Record<string, { emoji: string; count: number }[]> = {};
      for (const r of reacts || []) {
        map[r.message_id] ||= [];
        const existing = map[r.message_id].find((x) => x.emoji === r.emoji);
        if (existing) existing.count += 1;
        else map[r.message_id].push({ emoji: r.emoji, count: 1 });
      }
      setReactionsMap(map);
    }

    await supabase.from("conversation_members").update({ last_read_at: new Date().toISOString() }).eq("conversation_id", convId).eq("user_id", meId);
    refreshConversations();
    setTimeout(() => bottomRef.current?.scrollIntoView({ behavior: "smooth" }), 80);
  }

  useEffect(() => {
    if (!selectedConv || !meId) return;
    loadMessages(selectedConv.conversation_id);

    const expiryRefresh = window.setInterval(() => loadMessages(selectedConv.conversation_id), 60_000);
    const channel = supabase
      .channel(`wa-conv-${selectedConv.conversation_id}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "messages", filter: `conversation_id=eq.${selectedConv.conversation_id}` }, () => loadMessages(selectedConv.conversation_id))
      .on("postgres_changes", { event: "*", schema: "public", table: "message_receipts" }, () => loadMessages(selectedConv.conversation_id))
      .on("broadcast", { event: "activity" }, ({ payload }) => {
        if (payload.userId !== meId) {
          setPeerAction(payload.action);
          setTimeout(() => setPeerAction(""), 2500);
        }
      })
      .subscribe();

    return () => { window.clearInterval(expiryRefresh); supabase.removeChannel(channel); };
  }, [selectedConv?.conversation_id, meId]);

  async function handleGlobalSearch(q: string) {
    setGlobalQuery(q);
    if (q.trim().length < 2) { setGlobalUsers([]); return; }
    const res = await fetch(`/api/users/search?q=${encodeURIComponent(q.trim())}`);
    if (res.ok) { const data = await res.json(); setGlobalUsers(data.users || []); }
  }

  async function startChatWithUser(uid: string) {
    const { data: convId } = await supabase.rpc("get_or_create_direct_conversation", { target_user_id: uid });
    setGlobalQuery(""); setGlobalUsers([]);
    await refreshConversations();
    const { data } = await supabase.rpc("get_my_conversations_summary");
    const found = (data || []).find((c: any) => c.conversation_id === convId);
    if (found) setSelectedConv(found);
  }

  async function sendPayload(payload: Record<string, any>) {
    if (!selectedConv || !meId) return;
    const { error } = await supabase.from("messages").insert({ conversation_id: selectedConv.conversation_id, sender_id: meId, reply_to_id: replyTo?.id || null, ...payload });
    if (error) {
      console.error("Message insert failed:", error);
      alert("تعذر إرسال الرسالة. تحقق من الاتصال والصلاحيات ثم حاول مجدداً.");
      return;
    }
    const { error: conversationError } = await supabase.from("conversations").update({ last_message_at: new Date().toISOString() }).eq("id", selectedConv.conversation_id);
    if (conversationError) console.error("Conversation timestamp update failed:", conversationError);
    setReplyTo(null);
  }

  async function handleSendText(e: React.FormEvent) {
    e.preventDefault();
    if (!text.trim() || !selectedConv) return;
    if (editingMsg) {
      const { error } = await supabase.from("messages").update({ content: text.trim(), is_edited: true }).eq("id", editingMsg.id).eq("sender_id", meId);
      if (error) { alert("تعذر تعديل الرسالة."); return; }
      setEditingMsg(null); setText(""); return;
    }
    const content = text.trim();
    setText("");
    await sendPayload({ message_type: "text", content });
  }

  async function handleFileSelect(e: React.ChangeEvent<HTMLInputElement>) {
    const rawFile = e.target.files?.[0];
    if (!rawFile || !selectedConv) return;
    // Compress images only; keep video/audio/documents byte-for-byte intact.
    const file = rawFile.type.startsWith("image/") ? await compressImageFile(rawFile) : rawFile;
    const path = `${meId}/${selectedConv.conversation_id}/${Date.now()}-${file.name}`;
    const { error } = await supabase.storage.from("chat-media").upload(path, file);
    if (error) return;
    const msgType = file.type.startsWith("image/") ? "image" : file.type.startsWith("video/") ? "video" : "file";
    await sendPayload({ message_type: msgType, content: rawFile.name, media_path: path, media_mime: file.type, media_size: file.size });
  }

  async function handleAudioSend(blob: Blob, durationMs: number) {
    if (!selectedConv) return;
    const path = `${meId}/${selectedConv.conversation_id}/voice-${Date.now()}.webm`;
    const { error } = await supabase.storage.from("chat-media").upload(path, blob);
    if (error) return;
    await sendPayload({ message_type: "audio", content: "رسالة صوتية", media_path: path, media_mime: "audio/webm", media_duration_ms: durationMs });
  }

  function shareLocation() {
    if (!navigator.geolocation) return;
    navigator.geolocation.getCurrentPosition((pos) => {
      sendPayload({ message_type: "location", content: "الموقع الجغرافي", metadata: { lat: pos.coords.latitude, lng: pos.coords.longitude } });
    });
  }

  async function deleteMessageForMe(msg: any) {
    const updated = Array.from(new Set([...(msg.deleted_for_users || []), meId]));
    await supabase.from("messages").update({ deleted_for_users: updated }).eq("id", msg.id);
    loadMessages(selectedConv.conversation_id);
  }

  async function deleteSelectedBatch() {
    for (const id of selectedIds) {
      const m = messages.find((x) => x.id === id);
      if (m) await deleteMessageForMe(m);
    }
    setSelectedIds([]);
  }

  async function forwardToConversation(targetConvId: string) {
    if (!forwardMsg) return;
    if (forwardMsg.is_encrypted) {
      alert("لا يمكن توجيه رسالة مشفرة حالياً؛ يجب فكها وإعادة تشفيرها بمفتاح مستلم جديد.");
      return;
    }
    const { error } = await supabase.from("messages").insert({
      conversation_id: targetConvId, sender_id: meId, forwarded_from_id: forwardMsg.id,
      message_type: forwardMsg.message_type, content: forwardMsg.content,
      media_path: forwardMsg.media_path, media_mime: forwardMsg.media_mime, metadata: forwardMsg.metadata,
      media_size: forwardMsg.media_size, media_duration_ms: forwardMsg.media_duration_ms,
      is_encrypted: false,
    });
    if (error) { alert("تعذر توجيه الرسالة."); return; }
    setForwardMsg(null); refreshConversations();
  }

  async function createGroup(e: React.FormEvent) {
    e.preventDefault();
    if (!groupTitle.trim()) return;
    const { data: conv } = await supabase.from("conversations").insert({ type: "group", title: groupTitle.trim(), created_by: meId }).select().single();
    if (conv) {
      await supabase.from("conversation_members").insert({ conversation_id: conv.id, user_id: meId, role: "owner" });
      setGroupTitle(""); setShowGroupModal(false); refreshConversations();
    }
  }

  async function joinGroupByCodeOrId(e: React.FormEvent) {
    e.preventDefault();
    const val = joinCodeInput.trim();
    if (!val) return;
    let q = supabase.from("conversations").select("id, join_requires_approval");
    q = /^\d+$/.test(val) ? q.eq("group_numeric_id", Number(val)) : q.eq("invite_code", val);
    const { data: g } = await q.maybeSingle();
    if (!g) return alert("المجموعة غير موجودة");
    if (g.join_requires_approval) {
      await supabase.from("group_join_requests").upsert({ conversation_id: g.id, user_id: meId });
      alert("تم إرسال طلب الانضمام بانتظار موافقة المدير");
    } else {
      await supabase.from("conversation_members").upsert({ conversation_id: g.id, user_id: meId });
      refreshConversations();
    }
    setJoinCodeInput(""); setShowGroupModal(false);
  }

  function broadcastActivity(action: "typing" | "recording") {
    if (!selectedConv) return;
    supabase.channel(`wa-conv-${selectedConv.conversation_id}`).send({ type: "broadcast", event: "activity", payload: { userId: meId, action } });
  }

  const pinnedMsg = messages.find((m) => m.is_pinned && !m.deleted_for_everyone);
  const visibleMessages = inChatSearch.trim() ? messages.filter((m) => `${m.content || ""} ${m.message_type || ""}`.toLowerCase().includes(inChatSearch.toLowerCase())) : messages;

  // When searching, retrieve older pages too instead of searching only the latest 150 messages.
  useEffect(() => {
    if (!selectedConv || !inChatSearch.trim()) return;
    let cancelled = false;
    (async () => {
      const all: any[] = [];
      for (let start = 0; start < 50000; start += 1000) {
        const now = new Date().toISOString();
        const { data, error } = await supabase.from("messages").select("*")
          .eq("conversation_id", selectedConv.conversation_id)
          .or(`expires_at.is.null,expires_at.gt.${now}`)
          .order("created_at", { ascending: true }).range(start, start + 999);
        if (error || !data?.length) break;
        all.push(...data.filter((m: any) => !m.expires_at || new Date(m.expires_at).getTime() > Date.now()));
        if (data.length < 1000) break;
      }
      if (!cancelled) setMessages(all);
    })();
    return () => { cancelled = true; };
  }, [inChatSearch, selectedConv?.conversation_id]);
  const archivedCount = convs.filter((c) => c.is_archived).length;
  const filteredConvs = convs.filter((c) => {
    if (tab === "groups" && c.conv_type !== "group") return false;
    if (showArchived ? !c.is_archived : c.is_archived) return false;
    if (chatFilter === "unread" && Number(c.unread_count) <= 0) return false;
    if (chatFilter === "favorites" && !c.is_pinned) return false;
    if (chatFilter === "groups" && c.conv_type !== "group") return false;
    return true;
  });

  return (
    <div className="mx-auto grid h-[calc(100dvh-62px)] max-w-7xl grid-cols-1 overflow-hidden bg-[#efeae2] md:grid-cols-12">
      <aside className={`flex-col border-e border-[#e5e7eb] bg-white md:col-span-4 md:flex ${selectedConv ? "hidden" : "flex"}`}>
        <div className="flex items-center justify-between bg-[#f0f2f5] px-4 py-4 text-[#111b21]">
          <div>
            <p className="text-xl font-extrabold tracking-tight">راسلني</p>
            <p className="mt-0.5 text-[10px] font-semibold tracking-[0.22em] text-[#25d366]">RASELNI</p>
          </div>

        </div>

        {(tab === "chats" || tab === "groups") && <div className="flex gap-2 overflow-x-auto border-b border-[#f0f0f0] bg-white px-3 py-2.5 [scrollbar-width:none]">
          {[{id:"all",label:"الكل"},{id:"unread",label:"غير المقروءة"},{id:"favorites",label:"المفضلة"},{id:"groups",label:"المجموعات"}].map((f) => <button key={f.id} type="button" onClick={() => { setChatFilter(f.id as any); if (f.id === "groups") setTab("groups"); else if (tab === "groups") setTab("chats"); }} className={`shrink-0 rounded-full px-4 py-2 text-xs font-bold transition ${chatFilter === f.id ? "bg-[#d9fdd3] text-[#075e54]" : "bg-[#f0f2f5] text-[#54656f] hover:bg-[#e8eaed]"}`}>{f.label}</button>)}
          {tab === "groups" && <button type="button" onClick={() => setShowGroupModal(true)} className="shrink-0 rounded-full bg-[#00a884] px-3 py-2 text-xs font-bold text-white"><span className="inline-flex items-center gap-1"><Users className="h-3.5 w-3.5" /> إنشاء مجموعة</span></button>}
        </div>}

        <div className="border-b border-[#f0f0f0] bg-white p-3">
          <div className="relative">
            <Search className="pointer-events-none absolute start-3 top-2.5 h-4 w-4 text-slate-400" />
            <input type="text" value={globalQuery} onChange={(e) => handleGlobalSearch(e.target.value)} placeholder="ابحث أو ابدأ محادثة (الاسم / اليوزر / ID)..." className="w-full rounded-full bg-[#f0f2f5] py-3 pe-4 ps-10 text-sm text-[#111b21] placeholder:text-[#8696a0] outline-none ring-0 focus:ring-1 focus:ring-[#25d366]" />
          </div>
        </div>

        {globalUsers.length > 0 && (
          <div className="border-b border-slate-200 bg-slate-50 p-2 dark:border-slate-800 dark:bg-slate-900">
            {globalUsers.map((u) => (
              <div key={u.id} className="flex items-center justify-between rounded-xl p-2 hover:bg-white dark:hover:bg-slate-800">
                <div><p className="text-xs font-bold">{u.full_name}</p><p className="text-[11px] text-slate-500">@{u.username} • {u.numeric_id}</p></div>
                <div className="flex gap-1.5">
                  <button type="button" onClick={async () => { await supabase.from("contacts").upsert({ owner_id: meId, contact_id: u.id }); loadContactsAndCalls(meId); }} className="rounded-lg bg-slate-200 px-2 py-1 text-[11px] dark:bg-slate-700">حفظ</button>
                  <button type="button" onClick={() => startChatWithUser(u.id)} className="rounded-lg bg-[#00a884] p-1.5 text-white"><MessageSquarePlus className="h-3.5 w-3.5" /></button>
                </div>
              </div>
            ))}
          </div>
        )}

        <div className="flex-1 overflow-y-auto">
          {tab === "contacts" && contacts.map((c) => (
            <button key={c.id} type="button" onClick={() => startChatWithUser(c.id)} className="flex w-full items-center justify-between border-b p-3 text-start dark:border-slate-800">
              <div><p className="text-sm font-semibold">{c.full_name}</p><p className="text-xs text-slate-400">@{c.username} • {c.numeric_id}</p></div>
              <MessageSquarePlus className="h-4 w-4 text-[#00a884]" />
            </button>
          ))}

          {tab === "calls" && callLogs.map((cl) => (
            <div key={cl.id} className="flex items-center justify-between border-b p-3 text-xs dark:border-slate-800">
              <div className="flex items-center gap-2.5">
                {cl.status === "missed" ? <PhoneMissed className="h-4 w-4 text-rose-500" /> : cl.caller_id === meId ? <PhoneOutgoing className="h-4 w-4 text-emerald-500" /> : <PhoneIncoming className="h-4 w-4 text-sky-500" />}
                <div><p className="font-semibold">{cl.call_type === "video" ? "مكالمة فيديو" : "مكالمة صوتية"} ({cl.status})</p><p className="text-[11px] text-slate-400">{new Date(cl.created_at).toLocaleString("ar-IQ")}</p></div>
              </div>
              {cl.conversation_id && <Link href={`/calls/${cl.conversation_id}?type=${cl.call_type}`} className="rounded-lg bg-[#00a884]/15 p-2 text-[#008069]">{cl.call_type === "video" ? <Video className="h-4 w-4" /> : <Phone className="h-4 w-4" />}</Link>}
            </div>
          ))}

          {(tab === "chats" || tab === "groups") && (
            <>
              {archivedCount > 0 && (
                <button type="button" onClick={() => setShowArchived((v) => !v)} className="flex w-full items-center gap-2 border-b px-4 py-2.5 text-xs font-semibold text-[#008069] dark:border-slate-800">
                  <Archive className="h-4 w-4" />{showArchived ? "العودة للمحادثات الرئيسية" : `المؤرشفة (${archivedCount})`}
                </button>
              )}
              {filteredConvs.map((c) => (
                <button key={c.conversation_id} type="button" onClick={() => { setSelectedConv(c); setSelectedIds([]); }} className={`flex w-full items-center gap-3 border-b border-[#f0f0f0] px-4 py-3.5 text-start transition ${selectedConv?.conversation_id === c.conversation_id ? "bg-[#f0f2f5]" : "hover:bg-[#f7f8f8]"}`}>
                  <div className="relative flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#00a884] to-[#075e54] text-lg font-bold text-white">
                    {c.title.slice(0, 1)}
                    {c.peer_online && <span className="absolute bottom-0 end-0 h-3 w-3 rounded-full border-2 border-white bg-emerald-400 dark:border-[#111b21]" />}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between">
                      <p className="truncate text-[15px] font-semibold text-[#111b21]">{c.title}</p>
                      <span className="text-[11px] text-slate-400">{c.last_message_at ? new Date(c.last_message_at).toLocaleTimeString("ar-IQ", { hour: "2-digit", minute: "2-digit" }) : ""}</span>
                    </div>
                    <div className="mt-0.5 flex items-center justify-between gap-2">
                      <p className="truncate text-[13px] text-[#667781]">{c.last_message_content || "ابدأ المراسلة الآن"}</p>
                      <div className="flex items-center gap-1">
                        {c.is_pinned && <Pin className="h-3 w-3 text-slate-400" />}
                        {Number(c.unread_count) > 0 && <span className="min-w-5 rounded-full bg-[#25d366] px-1.5 py-0.5 text-center text-[10px] font-bold text-[#082b22]">{c.unread_count}</span>}
                      </div>
                    </div>
                  </div>
                </button>
              ))}
            </>
          )}
        </div>
      </aside>

      <main style={{ background: "var(--raselni-chat-bg, #efeae2)" }} className={`relative flex-col md:col-span-8 md:flex ${selectedConv ? "flex" : "hidden"}`}>
        {!selectedConv ? (
          <div className="flex flex-1 flex-col items-center justify-center p-8 text-center">
            <h2 className="text-2xl font-light text-slate-700 dark:text-slate-200">راسلني للويب والهاتف</h2>
            <p className="mt-2 max-w-md text-xs text-slate-500">مراسلة مشفرة وفورية، مكالمات صوتية ومرئية، ومجموعات متكاملة بتجربة مشابهة لواتساب.</p>
          </div>
        ) : (
          <>
            <header className="flex items-center justify-between bg-[#f0f2f5] px-3 py-2.5">
              <div className="flex items-center gap-2.5">
                <button type="button" onClick={() => setSelectedConv(null)} className="rounded-lg p-1.5 md:hidden"><ArrowRight className="h-5 w-5" /></button>
                <button type="button" onClick={() => setShowInfo(true)} className="flex h-10 w-10 items-center justify-center rounded-full bg-[#00a884] font-bold text-white">{selectedConv.title.slice(0, 1)}</button>
                <button type="button" onClick={() => setShowInfo(true)} className="text-start">
                  <h2 className="text-sm font-bold">{selectedConv.title}</h2>
                  <p className="text-[11px] text-[#008069] dark:text-emerald-400">
                    {peerAction === "recording" ? "يسجل مقطعاً صوتياً..." : peerAction === "typing" ? "يكتب الآن..." : selectedConv.peer_online ? "متصل الآن" : "اضغط على القائمة للمعلومات"}
                  </p>
                </button>
              </div>
              <div className="flex items-center gap-1">
                {selectedIds.length > 0 && <button type="button" onClick={deleteSelectedBatch} className="flex items-center gap-1 rounded-lg bg-rose-600 px-2.5 py-1.5 text-xs text-white"><Trash2 className="h-3.5 w-3.5" /> حذف ({selectedIds.length})</button>}
                <button type="button" onClick={() => setSelectedIds(selectedIds.length ? [] : [messages[0]?.id].filter(Boolean))} className="rounded-lg p-2 hover:bg-black/5"><CheckSquare className="h-4 w-4" /></button>
                <button type="button" onClick={() => setShowInChatSearch((v) => !v)} className="rounded-lg p-2 hover:bg-black/5"><Search className="h-4 w-4" /></button>
                <Link href={`/calls/${selectedConv.conversation_id}?type=audio`} className="rounded-lg p-2 hover:bg-black/5"><Phone className="h-4 w-4" /></Link>
                <Link href={`/calls/${selectedConv.conversation_id}?type=video`} className="rounded-lg p-2 hover:bg-black/5"><Video className="h-4 w-4" /></Link>
                <button type="button" onClick={() => setShowInfo(true)} className="rounded-lg p-2 hover:bg-black/5"><MoreVertical className="h-4 w-4" /></button>
              </div>
            </header>

            {showInChatSearch && <div className="bg-white px-4 py-2"><input type="text" value={inChatSearch} onChange={(e) => setInChatSearch(e.target.value)} placeholder="ابحث داخل هذه المحادثة..." className="w-full rounded-lg bg-slate-100 px-3 py-1.5 text-xs outline-none dark:bg-[#111b21]" /></div>}
            {pinnedMsg && <div className="flex items-center gap-2 border-b border-black/10 bg-white/80 px-4 py-1.5 text-xs"><Pin className="h-3.5 w-3.5 text-[#00a884]" /><span className="truncate">مثبتة: {pinnedMsg.content}</span></div>}

            <div className="flex-1 space-y-2 overflow-y-auto p-3 sm:p-5">
              {visibleMessages.map((m) => {
                const quote = m.reply_to_id ? messages.find((x) => x.id === m.reply_to_id)?.content : null;
                return (
                  <MessageBubble
                    key={m.id} msg={m} mine={m.sender_id === meId} isDelivered={deliveredMessageIds.includes(m.id)} isRead={readMessageIds.includes(m.id)} replyQuote={quote}
                    reactions={reactionsMap[m.id] || []} selected={selectedIds.includes(m.id)} selectionMode={selectedIds.length > 0}
                    onToggleSelect={() => setSelectedIds((prev) => prev.includes(m.id) ? prev.filter((x) => x !== m.id) : [...prev, m.id])}
                    onReply={() => setReplyTo(m)} onEdit={() => { setEditingMsg(m); setText(m.content); }}
                    onCopy={() => navigator.clipboard.writeText(m.content)} onForward={() => setForwardMsg(m)}
                    onPin={async () => { await supabase.from("messages").update({ is_pinned: !m.is_pinned }).eq("id", m.id); }}
                    onReact={async (emoji) => { await supabase.from("message_reactions").upsert({ message_id: m.id, user_id: meId, emoji }); loadMessages(selectedConv.conversation_id); }}
                    onDeleteForMe={() => deleteMessageForMe(m)}
                    onDeleteForEveryone={async () => { await supabase.from("messages").update({ deleted_for_everyone: true, content: "تم حذف هذه الرسالة" }).eq("id", m.id); }}
                  />
                );
              })}
              <div ref={bottomRef} />
            </div>

            {showStickers && (
              <div className="flex flex-wrap gap-2 border-t bg-white px-4 py-2">
                {STICKERS.map((st) => <button key={st} type="button" onClick={() => { sendPayload({ message_type: "sticker", content: st }); setShowStickers(false); }} className="text-2xl hover:scale-125 transition">{st}</button>)}
              </div>
            )}

            {(replyTo || editingMsg) && (
              <div className="flex items-center justify-between bg-[#f0f2f5] px-4 py-1.5 text-xs">
                <span className="truncate">{editingMsg ? `تعديل: ${editingMsg.content}` : `رد على: ${replyTo?.content}`}</span>
                <button type="button" onClick={() => { setReplyTo(null); setEditingMsg(null); setText(""); }} className="font-bold text-rose-500">إلغاء</button>
              </div>
            )}

            <form onSubmit={handleSendText} className="flex items-center gap-1.5 bg-[#f0f2f5] px-3 py-2">
              <button type="button" onClick={() => setShowStickers((v) => !v)} className="rounded-xl p-2 text-slate-600 dark:text-slate-300"><Smile className="h-5 w-5" /></button>
              <label className="cursor-pointer rounded-xl p-2 text-slate-600 dark:text-slate-300"><Paperclip className="h-5 w-5" /><input type="file" className="hidden" onChange={handleFileSelect} /></label>
              <button type="button" onClick={shareLocation} className="rounded-xl p-2 text-slate-600 dark:text-slate-300"><MapPin className="h-5 w-5" /></button>
              <input type="text" value={text} onChange={(e) => { setText(e.target.value); broadcastActivity("typing"); }} placeholder="مراسلة..." className="flex-1 rounded-xl bg-white px-4 py-2 text-sm outline-none " />
              {text.trim() ? <button type="submit" className="rounded-full bg-[#00a884] p-2.5 text-white"><Send className="h-4 w-4" /></button> : <VoiceRecorder onSendAudio={handleAudioSend} onRecordingStateChange={(rec) => rec && broadcastActivity("recording")} />}
            </form>
          </>
        )}
      </main>

      {showInfo && selectedConv && <ChatInfoDrawer conv={selectedConv} meId={meId} onClose={() => setShowInfo(false)} onUpdated={refreshConversations} />}

      {forwardMsg && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-sm rounded-2xl bg-white p-4 dark:bg-[#202c33]">
            <h3 className="text-sm font-bold">إعادة توجيه إلى</h3>
            <div className="mt-3 max-h-60 space-y-1.5 overflow-y-auto">
              {convs.map((c) => (
                <button key={c.conversation_id} type="button" onClick={() => forwardToConversation(c.conversation_id)} className="flex w-full items-center justify-between rounded-xl p-2 text-xs hover:bg-slate-100 dark:hover:bg-slate-800">
                  <span className="font-semibold">{c.title}</span><Forward className="h-4 w-4 text-[#00a884]" />
                </button>
              ))}
            </div>
            <button type="button" onClick={() => setForwardMsg(null)} className="mt-3 w-full rounded-xl bg-slate-200 py-2 text-xs font-bold dark:bg-slate-700">إلغاء</button>
          </div>
        </div>
      )}

      {showGroupModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-sm space-y-4 rounded-2xl bg-white p-5 dark:bg-[#202c33]">
            <form onSubmit={createGroup} className="space-y-2">
              <h3 className="text-sm font-bold">إنشاء مجموعة جديدة</h3>
              <input type="text" value={groupTitle} onChange={(e) => setGroupTitle(e.target.value)} placeholder="اسم المجموعة" className="w-full rounded-xl border px-3 py-2 text-xs dark:border-slate-700 dark:bg-transparent" />
              <button type="submit" className="w-full rounded-xl bg-[#00a884] py-2 text-xs font-bold text-white">إنشاء المجموعة</button>
            </form>
            <form onSubmit={joinGroupByCodeOrId} className="space-y-2 border-t pt-3 dark:border-slate-700">
              <h3 className="text-sm font-bold">الانضمام لمجموعة بـ ID أو كود الدعوة</h3>
              <input type="text" value={joinCodeInput} onChange={(e) => setJoinCodeInput(e.target.value)} placeholder="20000001 أو كود الدعوة" className="w-full rounded-xl border px-3 py-2 text-xs dark:border-slate-700 dark:bg-transparent" />
              <button type="submit" className="w-full rounded-xl bg-slate-800 py-2 text-xs font-bold text-white">انضمام</button>
            </form>
            <button type="button" onClick={() => setShowGroupModal(false)} className="w-full text-xs text-slate-500">إغلاق</button>
          </div>
        </div>
      )}
    </div>
  );
}
