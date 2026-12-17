"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { User, Shield, Laptop, HardDrive, Sun, Globe, HelpCircle, FileText, LogOut, Bell, Info, Ban } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { useAppSettings } from "@/components/ThemeAndLocaleProvider";

export default function SettingsHubPage() {
  const supabase = createClient();
  const router = useRouter();
  const { locale, setLocale, toggleTheme } = useAppSettings();
  const [meId, setMeId] = useState("");
  const [blocked, setBlocked] = useState<any[]>([]);
  const [subject, setSubject] = useState("");
  const [supportMsg, setSupportMsg] = useState("");
  const [notice, setNotice] = useState("");

  async function loadExtras(uid: string) {
    const { data: b } = await supabase.from("blocked_users").select("blocked_id").eq("blocker_id", uid);
    setBlocked(b || []);
  }

  useEffect(() => {
    supabase.auth.getUser().then(({ data }) => {
      if (data.user) { setMeId(data.user.id); loadExtras(data.user.id); }
    });
  }, []);

  async function unblockUser(targetId: string) {
    await supabase.from("blocked_users").delete().eq("blocker_id", meId).eq("blocked_id", targetId);
    loadExtras(meId);
  }


  async function submitTicket(e: React.FormEvent) {
    e.preventDefault();
    if (!subject.trim() || !supportMsg.trim()) return;
    await supabase.from("support_tickets").insert({ user_id: meId, subject: subject.trim(), message: supportMsg.trim() });
    setSubject(""); setSupportMsg("");
    setNotice("تم إرسال تذكرة الدعم الفني بنجاح");
  }

  return (
    <div className="mx-auto max-w-3xl space-y-5 p-4 sm:p-6">
      <h1 className="text-xl font-bold">إعدادات راسلني</h1>
      {notice && <div className="rounded-xl bg-emerald-50 px-4 py-2.5 text-sm text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300">{notice}</div>}
      <div className="grid gap-3 sm:grid-cols-2">
        <Link href="/profile" className="flex items-center gap-3 rounded-2xl border bg-white p-4 dark:border-slate-800 dark:bg-[#111b21]"><User className="h-5 w-5 text-[#00a884]" /><div><p className="text-sm font-bold">الملف الشخصي</p><p className="text-xs text-slate-500">الاسم، الصورة، ID</p></div></Link>
        <Link href="/settings/privacy" className="flex items-center gap-3 rounded-2xl border bg-white p-4 dark:border-slate-800 dark:bg-[#111b21]"><Shield className="h-5 w-5 text-[#00a884]" /><div><p className="text-sm font-bold">الخصوصية</p><p className="text-xs text-slate-500">آخر ظهور، الصورة، المجموعات</p></div></Link>
        <Link href="/settings/storage" className="flex items-center gap-3 rounded-2xl border bg-white p-4 dark:border-slate-800 dark:bg-[#111b21]"><HardDrive className="h-5 w-5 text-[#00a884]" /><div><p className="text-sm font-bold">التخزين والبيانات</p><p className="text-xs text-slate-500">أحجام الوسائط واستخدام الجهاز</p></div></Link>
        <Link href="/settings/notifications" className="flex items-center gap-3 rounded-2xl border bg-white p-4 dark:border-slate-800 dark:bg-[#111b21]"><Bell className="h-5 w-5 text-[#00a884]" /><div><p className="text-sm font-bold">الإشعارات</p><p className="text-xs text-slate-500">الرسائل والمكالمات والتنبيهات</p></div></Link>
        <Link href="/settings/about" className="flex items-center gap-3 rounded-2xl border bg-white p-4 dark:border-slate-800 dark:bg-[#111b21]"><Info className="h-5 w-5 text-[#00a884]" /><div><p className="text-sm font-bold">حول التطبيق والإصدار</p><p className="text-xs text-slate-500">معلومات راسلني</p></div></Link>
        <Link href="/settings/devices" className="flex items-center gap-3 rounded-2xl border bg-white p-4 dark:border-slate-800 dark:bg-[#111b21]"><Laptop className="h-5 w-5 text-[#00a884]" /><div><p className="text-sm font-bold">الأجهزة المرتبطة</p><p className="text-xs text-slate-500">إدارة الجلسات</p></div></Link>
        <button type="button" onClick={toggleTheme} className="flex items-center gap-3 rounded-2xl border bg-white p-4 text-start dark:border-slate-800 dark:bg-[#111b21]"><Sun className="h-5 w-5 text-[#00a884]" /><div><p className="text-sm font-bold">المظهر (داكن/فاتح)</p><p className="text-xs text-slate-500">تبديل فوري</p></div></button>
      </div>
      <section className="space-y-3 rounded-2xl border bg-white p-5 dark:border-slate-800 dark:bg-[#111b21]">
        <div className="flex items-center justify-between">
          <span className="flex items-center gap-2 text-sm font-bold"><Globe className="h-4 w-4 text-[#00a884]" /> لغة التطبيق</span>
          <button type="button" onClick={() => setLocale(locale === "ar" ? "en" : "ar")} className="rounded-xl bg-slate-100 px-3 py-1.5 text-xs font-semibold dark:bg-slate-800">{locale === "ar" ? "العربية" : "English"}</button>
        </div>

      </section>
      <section className="rounded-2xl border bg-white p-5 dark:border-slate-800 dark:bg-[#111b21]">
        <h2 className="flex items-center gap-2 text-sm font-bold"><Ban className="h-4 w-4 text-rose-600" /> المحظورون ({blocked.length})</h2>
        <div className="mt-3 space-y-2">{blocked.map((b) => <div key={b.blocked_id} className="flex items-center justify-between text-xs"><span className="font-mono">{b.blocked_id}</span><button type="button" onClick={() => unblockUser(b.blocked_id)} className="rounded-lg bg-slate-100 px-2.5 py-1 font-semibold dark:bg-slate-800">إلغاء الحظر</button></div>)}</div>
      </section>
      <form onSubmit={submitTicket} className="space-y-3 rounded-2xl border bg-white p-5 dark:border-slate-800 dark:bg-[#111b21]">
        <h2 className="flex items-center gap-2 text-sm font-bold"><HelpCircle className="h-4 w-4 text-[#00a884]" /> المساعدة والدعم الفني</h2>
        <input type="text" value={subject} onChange={(e) => setSubject(e.target.value)} placeholder="الموضوع" className="w-full rounded-xl border px-3 py-2 text-xs dark:border-slate-700 dark:bg-transparent" />
        <textarea rows={3} value={supportMsg} onChange={(e) => setSupportMsg(e.target.value)} placeholder="تفاصيل الرسالة..." className="w-full rounded-xl border px-3 py-2 text-xs dark:border-slate-700 dark:bg-transparent" />
        <button type="submit" className="rounded-xl bg-[#00a884] px-4 py-2 text-xs font-bold text-white">إرسال</button>
      </form>
      <div className="flex items-center justify-between rounded-2xl border bg-white p-4 text-xs dark:border-slate-800 dark:bg-[#111b21]">
        <span className="flex items-center gap-2 text-slate-500"><FileText className="h-4 w-4" /> راسلني – RASELNI</span>
        <button type="button" onClick={async () => { await fetch("/api/auth/logout", { method: "POST" }); router.push("/login"); }} className="inline-flex items-center gap-1.5 rounded-xl bg-rose-600 px-4 py-2 font-bold text-white"><LogOut className="h-4 w-4" /> تسجيل الخروج</button>
      </div>
    </div>
  );
}
