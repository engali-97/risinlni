"use client";

import React, { useEffect, useState } from "react";
import { Camera, Copy, Check, Share2, Save, Lock, Loader2 } from "lucide-react";
import { createClient } from "@/lib/supabase/client";

export default function ProfilePage() {
  const supabase = createClient();
  const [profile, setProfile] = useState<any>(null);
  const [fullName, setFullName] = useState("");
  const [username, setUsername] = useState("");
  const [bio, setBio] = useState("");
  const [statusText, setStatusText] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [copied, setCopied] = useState(false);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [notice, setNotice] = useState("");

  useEffect(() => {
    supabase.auth.getUser().then(async ({ data: auth }) => {
      if (!auth.user) return;
      const { data } = await supabase.from("profiles").select("*").eq("id", auth.user.id).single();
      if (data) {
        setProfile(data);
        setFullName(data.full_name);
        setUsername(data.username || "");
        setBio(data.bio || "");
        setStatusText(data.status_text || "");
      }
    });
  }, []);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (!profile) return;
    setSaving(true);
    const cleanUsername = username.trim().toLowerCase();
    if (!/^[a-z0-9_.]{3,24}$/.test(cleanUsername)) { setNotice("اسم المستخدم يجب أن يكون 3 إلى 24 حرفاً إنجليزياً أو رقماً أو _ أو ."); setSaving(false); return; }
    const { error } = await supabase.from("profiles").update({ full_name: fullName, username: cleanUsername, bio, status_text: statusText }).eq("id", profile.id);
    setSaving(false);
    if (!error) setProfile({ ...profile, full_name: fullName, username: cleanUsername, bio, status_text: statusText });
    setNotice(error ? error.message : "تم حفظ التعديلات بنجاح");
  }

  async function handleAvatarChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file || !profile) return;
    setUploading(true);
    const ext = file.name.split(".").pop() || "jpg";
    const path = `${profile.id}/avatar-${Date.now()}.${ext}`;
    const { error } = await supabase.storage.from("avatars").upload(path, file, { upsert: true });
    if (!error) {
      const { data: pub } = supabase.storage.from("avatars").getPublicUrl(path);
      await supabase.from("profiles").update({ avatar_url: pub.publicUrl }).eq("id", profile.id);
      setProfile({ ...profile, avatar_url: pub.publicUrl });
      setNotice("تم تحديث الصورة الشخصية");
    }
    setUploading(false);
  }

  async function handlePasswordUpdate(e: React.FormEvent) {
    e.preventDefault();
    if (newPassword.length < 6) return;
    const { error } = await supabase.auth.updateUser({ password: newPassword });
    setNotice(error ? error.message : "تم تغيير كلمة المرور بنجاح");
    if (!error) setNewPassword("");
  }

  if (!profile) return <div className="p-8 text-center text-sm text-slate-500">جاري تحميل الملف الشخصي...</div>;

  return (
    <div className="mx-auto max-w-3xl space-y-6 p-4 sm:p-6">
      {notice && <div className="rounded-xl bg-emerald-50 px-4 py-3 text-sm text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-200">{notice}</div>}
      <section className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-[#111b21]">
        <div className="flex flex-col items-center gap-4 sm:flex-row">
          <div className="relative">
            <img src={profile.avatar_url || `https://ui-avatars.com/api/?name=${encodeURIComponent(profile.full_name)}&background=00a884&color=fff`} alt={profile.full_name} className="h-24 w-24 rounded-full object-cover ring-4 ring-[#00a884]/20" />
            <label className="absolute bottom-0 end-0 flex h-8 w-8 cursor-pointer items-center justify-center rounded-full bg-[#00a884] text-white shadow">
              {uploading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Camera className="h-4 w-4" />}
              <input type="file" accept="image/*" className="hidden" onChange={handleAvatarChange} />
            </label>
          </div>
          <div className="flex-1 text-center sm:text-start">
            <h1 className="text-xl font-bold">{profile.full_name}</h1>
            <p className="text-sm text-slate-500">@{profile.username}</p>
            <div className="mt-2 flex flex-wrap justify-center gap-2 sm:justify-start">
              <button type="button" onClick={() => { navigator.clipboard.writeText(String(profile.numeric_id)); setCopied(true); setTimeout(() => setCopied(false), 1500); }} className="inline-flex items-center gap-1.5 rounded-lg bg-slate-100 px-3 py-1 font-mono text-xs font-semibold dark:bg-slate-800">
                <span>ID: {profile.numeric_id}</span>
                {copied ? <Check className="h-3.5 w-3.5 text-emerald-500" /> : <Copy className="h-3.5 w-3.5" />}
              </button>
              <button type="button" onClick={() => navigator.clipboard.writeText(`تواصل معي على راسلني – ID: ${profile.numeric_id} | @${profile.username}`)} className="inline-flex items-center gap-1.5 rounded-lg bg-[#00a884]/10 px-3 py-1 text-xs font-medium text-[#008069]">
                <Share2 className="h-3.5 w-3.5" />
                <span>مشاركة الحساب</span>
              </button>
            </div>
          </div>
        </div>

        <form onSubmit={handleSave} className="mt-6 space-y-4">
          <label className="block text-xs text-slate-500">البريد الإلكتروني (للتغيير يلزم التحقق من البريد الجديد)</label>
          <input type="email" value={profile.email || ""} readOnly className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-2 text-sm text-slate-500 dark:border-slate-700 dark:bg-slate-900" />
          <input type="text" value={fullName} onChange={(e) => setFullName(e.target.value)} placeholder="الاسم الكامل" className="w-full rounded-xl border border-slate-300 bg-transparent px-4 py-2 text-sm dark:border-slate-700" />
          <input type="text" value={username} onChange={(e) => setUsername(e.target.value)} placeholder="اسم المستخدم" className="w-full rounded-xl border border-slate-300 bg-transparent px-4 py-2 text-sm dark:border-slate-700" />
          <input type="text" value={statusText} onChange={(e) => setStatusText(e.target.value)} placeholder="الحالة الشخصية" className="w-full rounded-xl border border-slate-300 bg-transparent px-4 py-2 text-sm dark:border-slate-700" />
          <textarea rows={3} value={bio} onChange={(e) => setBio(e.target.value)} placeholder="النبذة التعريفية" className="w-full rounded-xl border border-slate-300 bg-transparent px-4 py-2 text-sm dark:border-slate-700" />
          <button type="submit" disabled={saving} className="inline-flex items-center gap-2 rounded-xl bg-[#00a884] px-5 py-2.5 text-sm font-semibold text-white">
            <Save className="h-4 w-4" />
            <span>حفظ البيانات</span>
          </button>
        </form>
      </section>

      <section className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-[#111b21]">
        <h2 className="flex items-center gap-2 text-base font-bold"><Lock className="h-4 w-4 text-[#00a884]" /> تغيير كلمة المرور</h2>
        <form onSubmit={handlePasswordUpdate} className="mt-4 flex flex-col gap-3 sm:flex-row">
          <input type="password" minLength={6} value={newPassword} onChange={(e) => setNewPassword(e.target.value)} placeholder="كلمة المرور الجديدة" className="flex-1 rounded-xl border border-slate-300 bg-transparent px-4 py-2 text-sm dark:border-slate-700" />
          <button type="submit" className="rounded-xl bg-slate-900 px-5 py-2 text-sm font-semibold text-white dark:bg-slate-100 dark:text-slate-900">تحديث</button>
        </form>
      </section>
    </div>
  );
}
