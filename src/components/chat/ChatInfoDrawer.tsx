"use client";

import React, { useEffect, useState } from "react";
import { X, BellOff, Archive, Pin, Ban, Flag, Copy, Shield, UserMinus, Check, UserPlus } from "lucide-react";
import { createClient } from "@/lib/supabase/client";

export function ChatInfoDrawer({ conv, meId, onClose, onUpdated }: { conv: any; meId: string; onClose: () => void; onUpdated: () => void }) {
  const supabase = createClient();
  const [groupDetails, setGroupDetails] = useState<any>(null);
  const [members, setMembers] = useState<any[]>([]);
  const [requests, setRequests] = useState<any[]>([]);
  const [addIdentifier, setAddIdentifier] = useState("");
  const [notice, setNotice] = useState("");

  const isGroup = conv.conv_type === "group";
  const isAdmin = conv.my_role === "owner" || conv.my_role === "admin";

  async function loadInfo() {
    if (!isGroup) return;
    const { data: g } = await supabase.from("conversations").select("*").eq("id", conv.conversation_id).single();
    setGroupDetails(g);
    const { data: mems } = await supabase.from("conversation_members").select("user_id, role").eq("conversation_id", conv.conversation_id);
    const enriched: any[] = [];
    for (const m of mems || []) {
      const { data: pub } = await supabase.rpc("get_public_profile", { target_user_id: m.user_id });
      enriched.push({ user_id: m.user_id, role: m.role, full_name: pub?.[0]?.full_name || "عضو", is_online: pub?.[0]?.is_online || false });
    }
    setMembers(enriched);
    if (isAdmin) {
      const { data: reqs } = await supabase.from("group_join_requests").select("*").eq("conversation_id", conv.conversation_id).eq("status", "pending");
      setRequests(reqs || []);
    }
  }

  useEffect(() => { loadInfo(); }, [conv.conversation_id]);

  async function toggleMemberFlag(field: "is_muted" | "is_archived" | "is_pinned", val: boolean) {
    await supabase.from("conversation_members").update({ [field]: val }).eq("conversation_id", conv.conversation_id).eq("user_id", meId);
    onUpdated();
  }

  async function toggleGroupSetting(field: "only_admins_can_send" | "only_admins_can_send_media" | "join_requires_approval", val: boolean) {
    await supabase.from("conversations").update({ [field]: val }).eq("id", conv.conversation_id);
    loadInfo();
  }

  async function addMemberBySearch(e: React.FormEvent) {
    e.preventDefault();
    if (!addIdentifier.trim()) return;
    const res = await fetch(`/api/users/search?q=${encodeURIComponent(addIdentifier.trim())}`);
    const data = await res.json();
    const target = data.users?.[0];
    if (!target) { setNotice("لم يتم العثور على المستخدم"); return; }
    await supabase.from("conversation_members").upsert({ conversation_id: conv.conversation_id, user_id: target.id, role: "member" });
    setAddIdentifier(""); setNotice(`تمت إضافة ${target.full_name}`);
    loadInfo();
  }

  return (
    <aside className="fixed inset-y-0 end-0 z-40 flex w-80 flex-col border-s border-slate-200 bg-white shadow-2xl dark:border-slate-800 dark:bg-[#111b21]">
      <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3.5 dark:border-slate-800">
        <h3 className="text-sm font-bold">{isGroup ? "معلومات المجموعة" : "معلومات المحادثة"}</h3>
        <button type="button" onClick={onClose} className="rounded-lg p-1 hover:bg-slate-100 dark:hover:bg-slate-800"><X className="h-4 w-4" /></button>
      </div>
      <div className="flex-1 space-y-4 overflow-y-auto p-4 text-xs">
        {notice && <div className="rounded-xl bg-emerald-50 px-3 py-2 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300">{notice}</div>}
        <div className="text-center">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-[#00a884] text-xl font-bold text-white">{conv.title.slice(0, 1)}</div>
          <p className="mt-2 text-base font-bold">{conv.title}</p>
          {isGroup && groupDetails && <p className="mt-1 font-mono text-[11px] text-slate-500">ID المجموعة: {groupDetails.group_numeric_id}</p>}
        </div>
        <div className="space-y-2 border-y border-slate-100 py-3 dark:border-slate-800">
          <button type="button" onClick={() => toggleMemberFlag("is_muted", !conv.is_muted)} className="flex w-full items-center justify-between rounded-xl p-2 hover:bg-slate-50 dark:hover:bg-slate-800"><span className="flex items-center gap-2"><BellOff className="h-4 w-4" /> كتم</span><span className="font-bold text-[#00a884]">{conv.is_muted ? "مفعّل" : "إيقاف"}</span></button>
          <button type="button" onClick={() => toggleMemberFlag("is_pinned", !conv.is_pinned)} className="flex w-full items-center justify-between rounded-xl p-2 hover:bg-slate-50 dark:hover:bg-slate-800"><span className="flex items-center gap-2"><Pin className="h-4 w-4" /> تثبيت</span><span className="font-bold text-[#00a884]">{conv.is_pinned ? "مثبتة" : "تثبيت"}</span></button>
          <button type="button" onClick={() => toggleMemberFlag("is_archived", !conv.is_archived)} className="flex w-full items-center justify-between rounded-xl p-2 hover:bg-slate-50 dark:hover:bg-slate-800"><span className="flex items-center gap-2"><Archive className="h-4 w-4" /> أرشفة</span><span className="font-bold text-[#00a884]">{conv.is_archived ? "مؤرشفة" : "أرشفة"}</span></button>
        </div>
        {!isGroup && (
          <div className="space-y-2">
            <button type="button" onClick={async () => { if (!conv.peer_id) return; await supabase.from("blocked_users").upsert({ blocker_id: meId, blocked_id: conv.peer_id }); setNotice("تم الحظر"); onUpdated(); }} className="flex w-full items-center gap-2 rounded-xl p-2 font-semibold text-rose-600"><Ban className="h-4 w-4" /> حظر المستخدم</button>
            <button type="button" onClick={async () => { const reason = prompt("سبب الإبلاغ:"); if (!reason?.trim()) return; await supabase.from("reports").insert({ reporter_id: meId, target_user_id: conv.peer_id || null, reason: reason.trim() }); setNotice("تم إرسال البلاغ"); }} className="flex w-full items-center gap-2 rounded-xl p-2 font-semibold text-amber-600"><Flag className="h-4 w-4" /> الإبلاغ عن المستخدم</button>
          </div>
        )}
        {isGroup && groupDetails && (
          <>
            <button type="button" onClick={() => { navigator.clipboard.writeText(`${window.location.origin}/join/${groupDetails.invite_code}`); setNotice("تم نسخ رابط الدعوة"); }} className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#00a884]/10 py-2 font-semibold text-[#008069]"><Copy className="h-4 w-4" /> نسخ رابط الدعوة</button>
            {isAdmin && (
              <div className="space-y-2 rounded-xl bg-slate-50 p-3 dark:bg-slate-800/50">
                <p className="font-bold">صلاحيات المدير</p>
                <label className="flex items-center justify-between"><span>قصر الإرسال للمشرفين</span><input type="checkbox" checked={groupDetails.only_admins_can_send} onChange={(e) => toggleGroupSetting("only_admins_can_send", e.target.checked)} /></label>
                <label className="flex items-center justify-between"><span>قصر الوسائط للمشرفين</span><input type="checkbox" checked={groupDetails.only_admins_can_send_media} onChange={(e) => toggleGroupSetting("only_admins_can_send_media", e.target.checked)} /></label>
                <label className="flex items-center justify-between"><span>موافقة المدير للانضمام</span><input type="checkbox" checked={groupDetails.join_requires_approval} onChange={(e) => toggleGroupSetting("join_requires_approval", e.target.checked)} /></label>
                <form onSubmit={addMemberBySearch} className="mt-2 flex gap-1.5">
                  <input type="text" value={addIdentifier} onChange={(e) => setAddIdentifier(e.target.value)} placeholder="إضافة عضو (ID/يوزر)" className="flex-1 rounded-lg border border-slate-300 bg-transparent px-2 py-1 dark:border-slate-700" />
                  <button type="submit" className="rounded-lg bg-[#00a884] px-2.5 text-white"><UserPlus className="h-3.5 w-3.5" /></button>
                </form>
              </div>
            )}
            {isAdmin && requests.length > 0 && (
              <div className="space-y-2">
                <p className="font-bold">طلبات الانضمام ({requests.length})</p>
                {requests.map((r) => (
                  <div key={r.id} className="flex items-center justify-between rounded-lg border p-2 dark:border-slate-800">
                    <span className="font-mono text-[11px]">{r.user_id.slice(0, 8)}</span>
                    <div className="flex gap-1">
                      <button type="button" onClick={async () => { await supabase.from("group_join_requests").update({ status: "approved", reviewed_by: meId }).eq("id", r.id); await supabase.from("conversation_members").upsert({ conversation_id: conv.conversation_id, user_id: r.user_id, role: "member" }); loadInfo(); }} className="rounded bg-emerald-600 p-1 text-white"><Check className="h-3 w-3" /></button>
                      <button type="button" onClick={async () => { await supabase.from("group_join_requests").update({ status: "rejected", reviewed_by: meId }).eq("id", r.id); loadInfo(); }} className="rounded bg-rose-600 p-1 text-white"><X className="h-3 w-3" /></button>
                    </div>
                  </div>
                ))}
              </div>
            )}
            <div>
              <p className="mb-2 font-bold">الأعضاء ({members.length})</p>
              <div className="space-y-2">
                {members.map((m) => (
                  <div key={m.user_id} className="flex items-center justify-between rounded-lg p-1.5 hover:bg-slate-50 dark:hover:bg-slate-800">
                    <div>
                      <p className="font-semibold">{m.full_name} {m.is_online && <span className="text-[10px] text-emerald-500">• متصل</span>}</p>
                      <p className="text-[10px] text-slate-400">{m.role === "owner" ? "المالك" : m.role === "admin" ? "مشرف" : "عضو"}</p>
                    </div>
                    {isAdmin && m.user_id !== meId && m.role !== "owner" && (
                      <div className="flex gap-1">
                        <button type="button" onClick={async () => { await supabase.from("conversation_members").update({ role: m.role === "admin" ? "member" : "admin" }).eq("conversation_id", conv.conversation_id).eq("user_id", m.user_id); loadInfo(); }} className="rounded p-1 text-sky-600"><Shield className="h-3.5 w-3.5" /></button>
                        <button type="button" onClick={async () => { await supabase.from("conversation_members").delete().eq("conversation_id", conv.conversation_id).eq("user_id", m.user_id); loadInfo(); }} className="rounded p-1 text-rose-600"><UserMinus className="h-3.5 w-3.5" /></button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </>
        )}
      </div>
    </aside>
  );
}
