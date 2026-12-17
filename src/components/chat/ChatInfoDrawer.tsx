"use client";

import React, { useEffect, useMemo, useState } from "react";
import { X, BellOff, Archive, Pin, Ban, Flag, Copy, Shield, UserMinus, Check, UserPlus, Image as ImageIcon, Video, FileText, MapPin, Palette, ImagePlus, Trash2, UserRoundMinus, LogOut, Save } from "lucide-react";
import { createClient } from "@/lib/supabase/client";

const themes = [
  { id: "default", label: "الافتراضي", color: "#efeae2" },
  { id: "mint", label: "نعناعي", color: "#dff5e9" },
  { id: "blue", label: "أزرق هادئ", color: "#e1efff" },
  { id: "rose", label: "وردي", color: "#fce7f3" },
  { id: "dark", label: "داكن", color: "#17232b" },
];

export function ChatInfoDrawer({ conv, meId, onClose, onUpdated }: { conv: any; meId: string; onClose: () => void; onUpdated: () => void }) {
  const supabase = createClient();
  const [groupDetails, setGroupDetails] = useState<any>(null);
  const [members, setMembers] = useState<any[]>([]);
  const [requests, setRequests] = useState<any[]>([]);
  const [addIdentifier, setAddIdentifier] = useState("");
  const [notice, setNotice] = useState("");
  const [media, setMedia] = useState<any[]>([]);
  const [mediaTab, setMediaTab] = useState<"image" | "video" | "file" | "location">("image");
  const [theme, setTheme] = useState("default");
  const [background, setBackground] = useState("");
  const [muted, setMuted] = useState(!!conv.is_muted);
  const [blocked, setBlocked] = useState(false);
  const [groupTitle, setGroupTitle] = useState(conv.title || "");
  const [groupDescription, setGroupDescription] = useState("");
  const [ephemeralEnabled, setEphemeralEnabled] = useState(false);
  const [ephemeralSaving, setEphemeralSaving] = useState(false);

  const isGroup = conv.conv_type === "group";
  const isAdmin = conv.my_role === "owner" || conv.my_role === "admin";
  const preferenceKey = `raselni_chat_style_${meId}_${conv.conversation_id}`;

  async function loadInfo() {
    const { data: conversationSettings, error: settingsError } = await supabase
      .from("conversations")
      .select("ephemeral_ttl_seconds")
      .eq("id", conv.conversation_id)
      .maybeSingle();
    if (!settingsError) setEphemeralEnabled(Number(conversationSettings?.ephemeral_ttl_seconds || 0) === 86400);
    if (isGroup) {
      const { data: g } = await supabase.from("conversations").select("*").eq("id", conv.conversation_id).maybeSingle();
      if (g) { setGroupDetails(g); setGroupTitle(g.title || conv.title || ""); setGroupDescription(g.description || ""); }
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
    const { data: rows } = await supabase.from("messages").select("id,message_type,content,media_path,media_mime,created_at,metadata").eq("conversation_id", conv.conversation_id).or(`and(or(media_path.not.is.null,message_type.eq.location),or(expires_at.is.null,expires_at.gt.${new Date().toISOString()}))`).order("created_at", { ascending: false }).limit(500);
    const enrichedMedia: any[] = [];
    for (const item of rows || []) {
      const { data: signed } = await supabase.storage.from("chat-media").createSignedUrl(item.media_path, 3600);
      enrichedMedia.push({ ...item, url: signed?.signedUrl || "" });
    }
    setMedia(enrichedMedia);
  }

  useEffect(() => {
    loadInfo();
    if (!isGroup && conv.peer_id) supabase.from("blocked_users").select("blocked_id").eq("blocker_id", meId).eq("blocked_id", conv.peer_id).maybeSingle().then(({data}) => setBlocked(!!data));
    try {
      const saved = JSON.parse(localStorage.getItem(preferenceKey) || "{}");
      const savedTheme = saved.theme || "default"; const savedBackground = saved.background || "";
      setTheme(savedTheme); setBackground(savedBackground);
      const color = themes.find(t => t.id === savedTheme)?.color || themes[0].color;
      document.documentElement.style.setProperty("--raselni-chat-bg", savedBackground ? `url(${savedBackground}) center/cover fixed` : color);
    } catch { /* ignore invalid local preference */ }
  }, [conv.conversation_id]);

  const filteredMedia = useMemo(() => media.filter((m) => mediaTab === "image" ? m.message_type === "image" : mediaTab === "video" ? m.message_type === "video" : mediaTab === "location" ? m.message_type === "location" : m.message_type === "file" || m.message_type === "audio"), [media, mediaTab]);

  async function toggleEphemeralMessages(enabled: boolean) {
    if (isGroup && !isAdmin) {
      setNotice("تفعيل الرسائل المختفية متاح لمالك المجموعة أو المشرف فقط");
      return;
    }
    setEphemeralSaving(true);
    const { error } = await supabase.rpc("set_conversation_ephemeral", {
      p_conversation_id: conv.conversation_id,
      p_enabled: enabled,
    });
    setEphemeralSaving(false);
    if (error) {
      setNotice("تعذر تحديث الرسائل ذاتية الاختفاء: " + error.message);
      return;
    }
    setEphemeralEnabled(enabled);
    setNotice(enabled
      ? "تم تفعيل اختفاء الرسائل الجديدة بعد 24 ساعة"
      : "تم إيقاف اختفاء الرسائل الجديدة");
    onUpdated();
  }

  async function toggleMemberFlag(field: "is_muted" | "is_archived" | "is_pinned", val: boolean) {
    const { error } = await supabase.from("conversation_members").update({ [field]: val }).eq("conversation_id", conv.conversation_id).eq("user_id", meId);
    if (error) setNotice("تعذر حفظ الإعداد: " + error.message);
    else { if (field === "is_muted") setMuted(val); setNotice("تم تحديث الإعداد"); onUpdated(); }
  }

  async function toggleGroupSetting(field: "only_admins_can_send" | "only_admins_can_send_media" | "join_requires_approval", val: boolean) {
    const { error } = await supabase.from("conversations").update({ [field]: val }).eq("id", conv.conversation_id);
    setNotice(error ? "تعذر تحديث صلاحية المجموعة: " + error.message : "تم تحديث الصلاحية"); loadInfo();
  }

  async function addMemberBySearch(e: React.FormEvent) {
    e.preventDefault(); if (!addIdentifier.trim()) return;
    const res = await fetch(`/api/users/search?q=${encodeURIComponent(addIdentifier.trim())}`);
    const data = await res.json(); const target = data.users?.[0];
    if (!target) { setNotice("لم يتم العثور على المستخدم"); return; }
    const { error } = await supabase.from("conversation_members").upsert({ conversation_id: conv.conversation_id, user_id: target.id, role: "member" });
    setNotice(error ? "تعذرت إضافة العضو: " + error.message : `تمت إضافة ${target.full_name}`); setAddIdentifier(""); loadInfo();
  }

  function saveStyle(nextTheme: string, nextBackground = background) {
    setTheme(nextTheme); setBackground(nextBackground);
    localStorage.setItem(preferenceKey, JSON.stringify({ theme: nextTheme, background: nextBackground }));
    const color = themes.find(t => t.id === nextTheme)?.color || themes[0].color;
    document.documentElement.style.setProperty("--raselni-chat-bg", nextBackground ? `url(${nextBackground}) center/cover fixed` : color);
    setNotice("تم حفظ مظهر هذه المحادثة على هذا الجهاز");
  }

  function chooseBackground(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]; if (!file) return;
    if (!file.type.startsWith("image/") || file.size > 1.5 * 1024 * 1024) { setNotice("اختر صورة بحجم لا يتجاوز 1.5MB"); return; }
    const reader = new FileReader(); reader.onload = () => saveStyle(theme, String(reader.result || "")); reader.readAsDataURL(file);
  }

  async function saveGroupDetails() {
    const { error } = await supabase.from("conversations").update({ title: groupTitle.trim(), description: groupDescription.trim() }).eq("id", conv.conversation_id);
    setNotice(error ? "تعذر تحديث معلومات المجموعة: " + error.message : "تم تحديث معلومات المجموعة"); onUpdated(); loadInfo();
  }

  async function changeGroupAvatar(e: React.ChangeEvent<HTMLInputElement>) {
    const file=e.target.files?.[0]; if(!file || !isGroup || !isAdmin) return;
    if(!file.type.startsWith("image/") || file.size>4*1024*1024){setNotice("اختر صورة للمجموعة بحجم أقل من 4MB");return;}
    const path=`${meId}/groups/${conv.conversation_id}/avatar-${Date.now()}.${file.name.split(".").pop()||"jpg"}`;
    const {error:uploadError}=await supabase.storage.from("avatars").upload(path,file,{upsert:true});
    if(uploadError){setNotice("تعذر رفع صورة المجموعة: "+uploadError.message);return;}
    const {data}=supabase.storage.from("avatars").getPublicUrl(path);
    const {error}=await supabase.from("conversations").update({avatar_url:data.publicUrl}).eq("id",conv.conversation_id);
    setNotice(error?"تعذر حفظ صورة المجموعة":"تم تحديث صورة المجموعة");loadInfo();onUpdated();
  }

  async function removeSelfFromConversation() {
    const message = isGroup ? "ستغادر المجموعة ولن تظهر لك ضمن محادثاتك. هل تريد المتابعة؟" : "سيتم حذف المحادثة من قائمتك فقط، ولن تُحذف من حساب الطرف الآخر. هل تريد المتابعة؟";
    if (!confirm(message)) return;
    const { error } = await supabase.from("conversation_members").delete().eq("conversation_id", conv.conversation_id).eq("user_id", meId);
    if (error) { setNotice("تعذر تنفيذ العملية: " + error.message); return; }
    onUpdated(); onClose();
  }

  async function removeContact() {
    if (!conv.peer_id || !confirm("حذف جهة الاتصال من قائمتك فقط؟ هذا لا يحظر الحساب ولا يحذف حسابه.")) return;
    const { error } = await supabase.from("contacts").delete().eq("owner_id", meId).eq("contact_id", conv.peer_id);
    setNotice(error ? "تعذر حذف جهة الاتصال" : "تم حذف جهة الاتصال من قائمتك");
  }

  async function unblockOrBlock() {
    if (!conv.peer_id) return;
    if (blocked) { const { error } = await supabase.from("blocked_users").delete().eq("blocker_id", meId).eq("blocked_id", conv.peer_id); setNotice(error ? "تعذر فك الحظر" : "تم فك الحظر"); if (!error) setBlocked(false); }
    else { const { error } = await supabase.from("blocked_users").upsert({ blocker_id: meId, blocked_id: conv.peer_id }); setNotice(error ? "تعذر الحظر" : "تم حظر الحساب"); if (!error) setBlocked(true); }
  }

  const mediaTabs = [{ id: "image", label: "صور", icon: ImageIcon }, { id: "video", label: "فيديو", icon: Video }, { id: "file", label: "ملفات", icon: FileText }, { id: "location", label: "مواقع", icon: MapPin }] as const;

  return (
    <div className="fixed inset-0 z-40 bg-black/35" onClick={onClose}>
      <aside onClick={(e) => e.stopPropagation()} className="absolute inset-y-0 end-0 flex w-full max-w-sm flex-col border-s border-slate-200 bg-white shadow-2xl dark:border-slate-800 dark:bg-[#111b21]">
        <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3.5 dark:border-slate-800"><h3 className="text-sm font-bold">{isGroup ? "معلومات المجموعة" : "معلومات المحادثة"}</h3><button type="button" onClick={onClose} className="rounded-lg p-1 hover:bg-slate-100 dark:hover:bg-slate-800"><X className="h-4 w-4" /></button></div>
        <div className="flex-1 space-y-4 overflow-y-auto p-4 text-xs">
          {notice && <div className="rounded-xl bg-emerald-50 px-3 py-2 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300">{notice}</div>}
          <section className="rounded-xl border border-slate-200 p-3 dark:border-slate-800">
            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="font-bold">الرسائل ذاتية الاختفاء</p>
                <p className="mt-1 text-[11px] leading-5 text-slate-500">
                  {ephemeralEnabled ? "الرسائل الجديدة تختفي بعد 24 ساعة من إرسالها." : "الرسائل الجديدة لا تختفي تلقائياً."}
                </p>
                {isGroup && !isAdmin && <p className="mt-1 text-[10px] text-amber-600">التغيير متاح لمالك المجموعة والمشرفين فقط.</p>}
              </div>
              <button
                type="button"
                disabled={ephemeralSaving || (isGroup && !isAdmin)}
                onClick={() => toggleEphemeralMessages(!ephemeralEnabled)}
                className={`shrink-0 rounded-full px-3 py-2 text-[11px] font-bold text-white disabled:opacity-50 ${ephemeralEnabled ? "bg-[#008069]" : "bg-slate-500"}`}
              >
                {ephemeralSaving ? "جارٍ الحفظ..." : ephemeralEnabled ? "إيقاف" : "تفعيل 24 ساعة"}
              </button>
            </div>
            <p className="mt-2 text-[10px] text-slate-400">يُطبّق الإعداد على الرسائل الجديدة فقط، ولا يغيّر الرسائل السابقة.</p>
          </section>
          <div className="text-center">
            <div className="mx-auto flex h-20 w-20 items-center justify-center overflow-hidden rounded-full bg-[#00a884] text-2xl font-bold text-white">{conv.avatar_url ? <img src={conv.avatar_url} alt="" className="h-full w-full object-cover"/> : conv.title?.slice(0, 1)}</div>
            <p className="mt-2 text-base font-bold">{conv.title}</p>
            {isGroup && groupDetails && <><p className="mt-1 text-slate-500">{groupDetails.description || "لا يوجد وصف للمجموعة"}</p><p className="mt-1 font-mono text-[11px] text-slate-500">ID المجموعة: {groupDetails.group_numeric_id}</p><p className="mt-1 text-slate-500">{members.length} عضو</p></>}
          </div>
          <div className="space-y-2 border-y border-slate-100 py-3 dark:border-slate-800">
            <button type="button" onClick={() => toggleMemberFlag("is_muted", !muted)} className="flex w-full items-center justify-between rounded-xl p-2 hover:bg-slate-50 dark:hover:bg-slate-800"><span className="flex items-center gap-2"><BellOff className="h-4 w-4"/> كتم إشعارات هذه المحادثة</span><b className="text-[#00a884]">{muted ? "مفعّل" : "إيقاف"}</b></button>
            <button type="button" onClick={() => toggleMemberFlag("is_pinned", !conv.is_pinned)} className="flex w-full items-center justify-between rounded-xl p-2 hover:bg-slate-50 dark:hover:bg-slate-800"><span className="flex items-center gap-2"><Pin className="h-4 w-4"/> تثبيت المحادثة</span><b className="text-[#00a884]">{conv.is_pinned ? "مثبتة" : "تثبيت"}</b></button>
            <button type="button" onClick={() => toggleMemberFlag("is_archived", !conv.is_archived)} className="flex w-full items-center justify-between rounded-xl p-2 hover:bg-slate-50 dark:hover:bg-slate-800"><span className="flex items-center gap-2"><Archive className="h-4 w-4"/> أرشفة</span><b className="text-[#00a884]">{conv.is_archived ? "مؤرشفة" : "أرشفة"}</b></button>
          </div>
          <section className="space-y-2"><h4 className="flex items-center gap-2 font-bold"><ImageIcon className="h-4 w-4 text-[#00a884]"/> الوسائط والروابط والمستندات</h4>
            <div className="grid grid-cols-4 gap-1">{mediaTabs.map(({id,label,icon:Icon})=><button key={id} onClick={()=>setMediaTab(id)} className={`rounded-lg p-2 ${mediaTab===id?"bg-[#00a884]/15 text-[#008069]":"bg-slate-50 dark:bg-slate-800"}`}><Icon className="mx-auto h-4 w-4"/><span className="mt-1 block">{label}</span></button>)}</div>
            <div className="grid grid-cols-3 gap-2">{filteredMedia.map((m)=><a key={m.id} href={m.url || "#"} target="_blank" rel="noreferrer" className="flex min-h-20 items-center justify-center overflow-hidden rounded-lg bg-slate-100 p-1 dark:bg-slate-800">{m.message_type==="image"&&m.url?<img src={m.url} alt={m.content||"صورة"} className="h-20 w-full object-cover"/>:m.message_type==="video"?<Video className="h-6 w-6"/>:m.message_type==="location"?<span>موقع</span>:<span className="line-clamp-2 break-all text-center">{m.content||"ملف"}</span>}</a>)}</div>
            {!filteredMedia.length&&<p className="rounded-lg bg-slate-50 p-3 text-center text-slate-500 dark:bg-slate-800">لا توجد عناصر في هذا القسم</p>}
          </section>
          <section className="space-y-2 rounded-xl border p-3 dark:border-slate-800"><h4 className="flex items-center gap-2 font-bold"><Palette className="h-4 w-4 text-[#00a884]"/> ثيم وخلفية المحادثة</h4><div className="grid grid-cols-5 gap-2">{themes.map(t=><button key={t.id} title={t.label} onClick={()=>saveStyle(t.id)} className={`h-9 rounded-lg border-2 ${theme===t.id?"border-[#00a884]":"border-transparent"}`} style={{background:t.color}}/>)}</div><label className="flex cursor-pointer items-center justify-center gap-2 rounded-lg bg-slate-100 p-2 dark:bg-slate-800"><ImagePlus className="h-4 w-4"/> اختيار خلفية من الاستديو<input type="file" accept="image/*" className="hidden" onChange={chooseBackground}/></label>{background&&<><img src={background} alt="معاينة الخلفية" className="h-24 w-full rounded-lg object-cover"/><button onClick={()=>saveStyle(theme,"")} className="flex w-full items-center justify-center gap-2 rounded-lg bg-rose-50 p-2 text-rose-600 dark:bg-rose-950/30"><Trash2 className="h-4 w-4"/> إزالة الخلفية</button></>}<p className="text-[10px] text-slate-500">الثيم والخلفية محفوظان محلياً على هذا الجهاز حالياً.</p></section>
          {!isGroup && <div className="space-y-2"><button type="button" onClick={unblockOrBlock} className="flex w-full items-center gap-2 rounded-xl p-2 font-semibold text-rose-600"><Ban className="h-4 w-4"/> {blocked ? "فك حظر الحساب" : "حظر الحساب"}</button><button type="button" onClick={removeContact} className="flex w-full items-center gap-2 rounded-xl p-2"><UserRoundMinus className="h-4 w-4"/> حذف جهة الاتصال من قائمتي</button><button type="button" onClick={async()=>{const reason=prompt("سبب الإبلاغ:");if(!reason?.trim())return;const {error}=await supabase.from("reports").insert({reporter_id:meId,target_user_id:conv.peer_id||null,reason:reason.trim()});setNotice(error?"تعذر إرسال البلاغ":"تم إرسال البلاغ");}} className="flex w-full items-center gap-2 rounded-xl p-2 font-semibold text-amber-600"><Flag className="h-4 w-4"/> الإبلاغ عن الحساب</button></div>}
          {isGroup && groupDetails && <>
            <button type="button" onClick={async()=>{await navigator.clipboard.writeText(`${window.location.origin}/join/${groupDetails.invite_code}`);setNotice("تم نسخ رابط الدعوة");}} className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#00a884]/10 py-2 font-semibold text-[#008069]"><Copy className="h-4 w-4"/> نسخ رابط الدعوة</button>
            {isAdmin&&<div className="space-y-2 rounded-xl bg-slate-50 p-3 dark:bg-slate-800/50"><p className="font-bold">تعديل معلومات المجموعة</p><label className="flex cursor-pointer items-center justify-center gap-2 rounded-lg bg-white p-2 dark:bg-slate-900"><ImagePlus className="h-4 w-4"/> تغيير صورة المجموعة<input type="file" accept="image/*" className="hidden" onChange={changeGroupAvatar}/></label><input value={groupTitle} onChange={e=>setGroupTitle(e.target.value)} placeholder="اسم المجموعة" className="w-full rounded-lg border bg-transparent p-2 dark:border-slate-700"/><textarea value={groupDescription} onChange={e=>setGroupDescription(e.target.value)} placeholder="وصف المجموعة" className="w-full rounded-lg border bg-transparent p-2 dark:border-slate-700"/><button onClick={saveGroupDetails} className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#00a884] p-2 font-bold text-white"><Save className="h-4 w-4"/> حفظ المعلومات</button>
              <label className="flex items-center justify-between"><span>قصر الإرسال للمشرفين</span><input type="checkbox" checked={!!groupDetails.only_admins_can_send} onChange={e=>toggleGroupSetting("only_admins_can_send",e.target.checked)}/></label><label className="flex items-center justify-between"><span>قصر الوسائط للمشرفين</span><input type="checkbox" checked={!!groupDetails.only_admins_can_send_media} onChange={e=>toggleGroupSetting("only_admins_can_send_media",e.target.checked)}/></label><label className="flex items-center justify-between"><span>موافقة المدير للانضمام</span><input type="checkbox" checked={!!groupDetails.join_requires_approval} onChange={e=>toggleGroupSetting("join_requires_approval",e.target.checked)}/></label>
              <form onSubmit={addMemberBySearch} className="mt-2 flex gap-1.5"><input value={addIdentifier} onChange={e=>setAddIdentifier(e.target.value)} placeholder="إضافة عضو (ID/يوزر)" className="flex-1 rounded-lg border bg-transparent px-2 py-1 dark:border-slate-700"/><button type="submit" className="rounded-lg bg-[#00a884] px-2.5 text-white"><UserPlus className="h-3.5 w-3.5"/></button></form></div>}
            {isAdmin&&requests.length>0&&<div className="space-y-2"><p className="font-bold">طلبات الانضمام ({requests.length})</p>{requests.map(r=><div key={r.id} className="flex items-center justify-between rounded-lg border p-2 dark:border-slate-800"><span>{r.user_id.slice(0,8)}</span><div className="flex gap-1"><button onClick={async()=>{await supabase.from("group_join_requests").update({status:"approved",reviewed_by:meId}).eq("id",r.id);await supabase.from("conversation_members").upsert({conversation_id:conv.conversation_id,user_id:r.user_id,role:"member"});loadInfo();}} className="rounded bg-emerald-600 p-1 text-white"><Check className="h-3 w-3"/></button><button onClick={async()=>{await supabase.from("group_join_requests").update({status:"rejected",reviewed_by:meId}).eq("id",r.id);loadInfo();}} className="rounded bg-rose-600 p-1 text-white"><X className="h-3 w-3"/></button></div></div>)}</div>}
            <div><p className="mb-2 font-bold">الأعضاء ({members.length})</p>{members.map(m=><div key={m.user_id} className="flex items-center justify-between rounded-lg p-1.5"><div><p className="font-semibold">{m.full_name} {m.is_online&&<span className="text-emerald-500">• متصل</span>}</p><p className="text-slate-400">{m.role==="owner"?"المالك":m.role==="admin"?"مشرف":"عضو"}</p></div>{isAdmin&&m.user_id!==meId&&m.role!=="owner"&&<div className="flex gap-1"><button onClick={async()=>{const {error}=await supabase.from("conversation_members").update({role:m.role==="admin"?"member":"admin"}).eq("conversation_id",conv.conversation_id).eq("user_id",m.user_id);setNotice(error?"تعذر تغيير الصلاحية":"تم تحديث الصلاحية");loadInfo();}} className="rounded p-1 text-sky-600"><Shield className="h-4 w-4"/></button><button onClick={async()=>{if(!confirm("إزالة هذا العضو من المجموعة؟"))return;const {error}=await supabase.from("conversation_members").delete().eq("conversation_id",conv.conversation_id).eq("user_id",m.user_id);setNotice(error?"تعذرت إزالة العضو":"تمت إزالة العضو");loadInfo();}} className="rounded p-1 text-rose-600"><UserMinus className="h-4 w-4"/></button></div>}</div>)}</div>
          </>}
          <button type="button" onClick={removeSelfFromConversation} className="flex w-full items-center gap-2 rounded-xl border border-rose-200 p-3 font-semibold text-rose-600 dark:border-rose-900"><LogOut className="h-4 w-4"/>{isGroup?"مغادرة المجموعة":"حذف المحادثة من قائمتي"}</button>
          <p className="text-[10px] leading-5 text-slate-500">حذف المحادثة من قائمتك أو مغادرة المجموعة لا يحذف حساب الطرف الآخر ولا يمسح الرسائل من قاعدة البيانات.</p>
        </div>
      </aside>
    </div>
  );
}
