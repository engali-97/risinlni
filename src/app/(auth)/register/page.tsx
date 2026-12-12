"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { User, AtSign, Mail, Lock, Loader2 } from "lucide-react";
import { BrandLogo } from "@/components/BrandLogo";
import { useAppSettings } from "@/components/ThemeAndLocaleProvider";

export default function RegisterPage() {
  const router = useRouter();
  const { t } = useAppSettings();
  const [fullName, setFullName] = useState("");
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [acceptTerms, setAcceptTerms] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ fullName, username, email, password, confirmPassword, acceptTerms }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "تعذر إنشاء الحساب");
        return;
      }
      router.push(`/verify?identifier=${encodeURIComponent(data.email)}`);
    } catch {
      setError("حدث خطأ في الاتصال بالخادم");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="flex min-h-screen flex-col items-center justify-center p-4">
      <div className="mb-6"><BrandLogo /></div>
      <section className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-[#111b21]">
        <h1 className="text-xl font-bold">{t.registerTitle}</h1>
        {error && <div className="mt-4 rounded-xl bg-rose-50 px-4 py-3 text-sm text-rose-700 dark:bg-rose-950/40 dark:text-rose-300">{error}</div>}
        <form onSubmit={handleSubmit} className="mt-5 space-y-3.5">
          <div>
            <label className="mb-1 block text-sm font-medium">{t.fullName}</label>
            <div className="relative">
              <User className="pointer-events-none absolute start-3 top-3 h-4 w-4 text-slate-400" />
              <input type="text" required value={fullName} onChange={(e) => setFullName(e.target.value)} className="w-full rounded-xl border border-slate-300 bg-transparent py-2.5 pe-3 ps-10 text-sm outline-none focus:border-[#00a884] dark:border-slate-700" />
            </div>
          </div>
          <div>
            <label className="mb-1 block text-sm font-medium">{t.username}</label>
            <div className="relative">
              <AtSign className="pointer-events-none absolute start-3 top-3 h-4 w-4 text-slate-400" />
              <input type="text" required value={username} onChange={(e) => setUsername(e.target.value.replace(/[^a-zA-Z0-9_]/g, ""))} placeholder="ahmed_ali" className="w-full rounded-xl border border-slate-300 bg-transparent py-2.5 pe-3 ps-10 text-sm outline-none focus:border-[#00a884] dark:border-slate-700" />
            </div>
          </div>
          <div>
            <label className="mb-1 block text-sm font-medium">{t.email}</label>
            <div className="relative">
              <Mail className="pointer-events-none absolute start-3 top-3 h-4 w-4 text-slate-400" />
              <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} className="w-full rounded-xl border border-slate-300 bg-transparent py-2.5 pe-3 ps-10 text-sm outline-none focus:border-[#00a884] dark:border-slate-700" />
            </div>
          </div>
          <div>
            <label className="mb-1 block text-sm font-medium">{t.passwordLabel}</label>
            <div className="relative">
              <Lock className="pointer-events-none absolute start-3 top-3 h-4 w-4 text-slate-400" />
              <input type="password" required minLength={6} value={password} onChange={(e) => setPassword(e.target.value)} className="w-full rounded-xl border border-slate-300 bg-transparent py-2.5 pe-3 ps-10 text-sm outline-none focus:border-[#00a884] dark:border-slate-700" />
            </div>
          </div>
          <div>
            <label className="mb-1 block text-sm font-medium">{t.confirmPassword}</label>
            <div className="relative">
              <Lock className="pointer-events-none absolute start-3 top-3 h-4 w-4 text-slate-400" />
              <input type="password" required minLength={6} value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} className="w-full rounded-xl border border-slate-300 bg-transparent py-2.5 pe-3 ps-10 text-sm outline-none focus:border-[#00a884] dark:border-slate-700" />
            </div>
          </div>
          <label className="flex cursor-pointer items-center gap-2 text-xs text-slate-600 dark:text-slate-300">
            <input type="checkbox" checked={acceptTerms} onChange={(e) => setAcceptTerms(e.target.checked)} className="h-4 w-4 rounded accent-[#00a884]" />
            <span>{t.acceptTerms}</span>
          </label>
          <button type="submit" disabled={loading} className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#00a884] py-2.5 text-sm font-semibold text-white hover:bg-[#008069] disabled:opacity-60">
            {loading && <Loader2 className="h-4 w-4 animate-spin" />}
            <span>{t.registerBtn}</span>
          </button>
        </form>
        <p className="mt-5 text-center text-sm text-slate-500">
          {t.haveAccount} <Link href="/login" className="font-semibold text-[#008069] hover:underline dark:text-[#25d366]">{t.loginBtn}</Link>
        </p>
      </section>
    </main>
  );
}
