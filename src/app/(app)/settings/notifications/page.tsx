"use client";
import React, { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, Bell, MessageSquare, Phone, Users, AtSign, ShieldCheck, Volume2, Eye } from "lucide-react";
import { createClient } from "@/lib/supabase/client";

type Prefs = { all_enabled:boolean; messages:boolean; calls:boolean; groups:boolean; mentions:boolean; contacts:boolean; security:boolean; sound:boolean; preview:boolean };
const defaults: Prefs = { all_enabled:true,messages:true,calls:true,groups:true,mentions:true,contacts:true,security:true,sound:true,preview:true };
const rows = [
 ["messages","الرسائل","إشعارات الرسائل الجديدة",MessageSquare], ["calls","المكالمات","المكالمات الصوتية والمرئية",Phone],
 ["groups","المجموعات","رسائل وتحديثات المجموعات",Users], ["mentions","المنشن والردود","الإشارات والردود والتفاعلات",AtSign],
 ["contacts","جهات الاتصال","تحديثات جهات الاتصال",Bell], ["security","الحساب والأمان","تسجيل الدخول والتنبيهات الأمنية",ShieldCheck],
 ["sound","صوت الإشعار","تشغيل صوت التنبيه",Volume2], ["preview","معاينة الرسائل","إظهار محتوى الرسالة في الإشعار",Eye],
] as const;
export default function NotificationsPage(){
 const supabase=createClient(); const [uid,setUid]=useState(""); const [prefs,setPrefs]=useState<Prefs>(defaults); const [busy,setBusy]=useState(false); const [note,setNote]=useState("");
 useEffect(()=>{(async()=>{const {data}=await supabase.auth.getUser(); if(!data.user)return; setUid(data.user.id); const {data:row}=await supabase.from("user_notification_preferences").select("preferences").eq("user_id",data.user.id).maybeSingle(); if(row?.preferences)setPrefs({...defaults,...row.preferences});})();},[]);
 async function save(next:Prefs){setPrefs(next); if(!uid)return;setBusy(true);const {error}=await supabase.from("user_notification_preferences").upsert({user_id:uid,preferences:next,updated_at:new Date().toISOString()},{onConflict:"user_id"});setBusy(false);setNote(error?"تعذر حفظ الإعدادات. تأكد من تطبيق تحديث قاعدة البيانات.":"تم حفظ الإعدادات");}
 return <main className="mx-auto max-w-2xl space-y-4 p-4 pb-8"><div className="flex items-center gap-3"><Link href="/settings" className="rounded-xl bg-slate-100 p-2 dark:bg-slate-800"><ArrowRight className="h-4 w-4"/></Link><div><h1 className="text-lg font-bold">الإشعارات</h1><p className="text-xs text-slate-500">تحكم بإشعارات حسابك</p></div></div>
 {note&&<p className="rounded-xl bg-emerald-50 p-3 text-xs text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300">{note}</p>}
 <section className="rounded-2xl border bg-white p-4 dark:border-slate-800 dark:bg-[#111b21]"><label className="flex items-center justify-between gap-3"><span><b className="text-sm">جميع الإشعارات</b><small className="block text-xs text-slate-500">تشغيل أو إيقاف كل الفئات</small></span><input type="checkbox" checked={prefs.all_enabled} disabled={busy} onChange={e=>save({...prefs,all_enabled:e.target.checked})} className="h-5 w-5 accent-[#00a884]"/></label></section>
 <section className="divide-y rounded-2xl border bg-white px-4 dark:divide-slate-800 dark:border-slate-800 dark:bg-[#111b21]">{rows.map(([key,title,desc,Icon])=><label key={key} className="flex items-center justify-between gap-3 py-3"><span className="flex items-center gap-3"><Icon className="h-5 w-5 text-[#00a884]"/><span><b className="text-sm">{title}</b><small className="block text-xs text-slate-500">{desc}</small></span></span><input type="checkbox" checked={prefs[key]} disabled={!prefs.all_enabled||busy} onChange={e=>save({...prefs,[key]:e.target.checked})} className="h-5 w-5 accent-[#00a884]"/></label>)}</section>
 <p className="text-[11px] leading-5 text-slate-500">هذه التفضيلات تحفظ على حسابك. وصول الإشعارات خارج التطبيق يعتمد أيضاً على صلاحية الإشعارات في الجهاز وإعداد Firebase ونسخة PWA.</p></main>
}
