"use client";

import React, { useEffect, useState } from "react";
import { Shield, Save } from "lucide-react";
import { createClient } from "@/lib/supabase/client";

type Visibility = "everyone" | "contacts" | "nobody";

export default function PrivacySettingsPage() {
  const supabase = createClient();
  const [userId, setUserId] = useState<string | null>(null);
  const [settings, setSettings] = useState({
    last_seen_visibility: "everyone" as Visibility,
    online_visibility: "everyone" as Visibility,
    avatar_visibility: "everyone" as Visibility,
    status_visibility: "everyone" as Visibility,
    group_add_permission: "everyone" as Visibility,
  });
  const [savedMsg, setSavedMsg] = useState("");

  useEffect(() => {
    supabase.auth.getUser().then(async ({ data: auth }) => {
      if (!auth.user) return;
      setUserId(auth.user.id);
      const { data } = await supabase.from("privacy_settings").select("*").eq("user_id", auth.user.id).single();
      if (data) setSettings(data);
    });
  }, []);

  async function save() {
    if (!userId) return;
    await supabase.from("privacy_settings").upsert({ user_id: userId, ...settings });
    setSavedMsg("تم حفظ إعدادات الخصوصية");
    setTimeout(() => setSavedMsg(""), 2500);
  }

  const fields: { key: keyof typeof settings; label: string }[] = [
    { key: "last_seen_visibility", label: "من يستطيع رؤية آخر ظهور" },
    { key: "online_visibility", label: "من يستطيع رؤية حالة الاتصال الآن" },
    { key: "avatar_visibility", label: "من يستطيع رؤية الصورة الشخصية" },
    { key: "status_visibility", label: "من يستطيع رؤية الحالة" },
    { key: "group_add_permission", label: "من يستطيع إضافتي إلى المجموعات" },
  ];

  return (
    <div className="mx-auto max-w-2xl p-4 sm:p-6">
      <section className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-[#111b21]">
        <h1 className="flex items-center gap-2 text-lg font-bold"><Shield className="h-5 w-5 text-[#00a884]" /> إعدادات الخصوصية</h1>
        {savedMsg && <div className="mt-4 rounded-xl bg-emerald-50 px-4 py-2.5 text-sm text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300">{savedMsg}</div>}
        <div className="mt-6 space-y-4">
          {fields.map((f) => (
            <div key={f.key} className="flex items-center justify-between gap-4 border-b border-slate-100 pb-3 dark:border-slate-800">
              <span className="text-sm font-medium">{f.label}</span>
              <select value={settings[f.key]} onChange={(e) => setSettings({ ...settings, [f.key]: e.target.value as Visibility })} className="rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-sm dark:border-slate-700 dark:bg-slate-800">
                <option value="everyone">الجميع</option>
                <option value="contacts">جهات الاتصال فقط</option>
                <option value="nobody">لا أحد</option>
              </select>
            </div>
          ))}
        </div>
        <button type="button" onClick={save} className="mt-6 inline-flex items-center gap-2 rounded-xl bg-[#00a884] px-5 py-2.5 text-sm font-semibold text-white">
          <Save className="h-4 w-4" />
          <span>حفظ الإعدادات</span>
        </button>
      </section>
    </div>
  );
}
