"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Lock, User, Eye, EyeOff, Sun, Moon, Globe, Loader2 } from "lucide-react";
import { BrandLogo } from "@/components/BrandLogo";
import { useAppSettings } from "@/components/ThemeAndLocaleProvider";

function getDeviceInfo() {
  let fp = localStorage.getItem("raselni_device_id");
  if (!fp) {
    fp = crypto.randomUUID();
    localStorage.setItem("raselni_device_id", fp);
  }
  const ua = navigator.userAgent;
  let platform: "ios" | "ipados" | "android" | "windows" | "macos" | "web" = "web";
  if (/iPad/.test(ua)) platform = "ipados";
  else if (/iPhone/.test(ua)) platform = "ios";
  else if (/Android/.test(ua)) platform = "android";
  else if (/Windows/.test(ua)) platform = "windows";
  else if (/Macintosh/.test(ua)) platform = "macos";
  return { deviceFingerprint: fp, deviceName: `${platform.toUpperCase()} Browser`, platform };
}

export default function LoginPage() {
  const router = useRouter();
  const { t, locale, setLocale, theme, toggleTheme } = useAppSettings();
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [rememberMe, setRememberMe] = useState(true);
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ identifier, password, rememberMe, ...getDeviceInfo() }),
      });
      const data = await res.json();
      if (!res.ok) {
        if (data.code === "EMAIL_NOT_VERIFIED") {
          router.push(`/verify?identifier=${encodeURIComponent(identifier)}`);
          return;
        }
        setError(data.error || "فشل تسجيل الدخول");
        return;
      }
      router.push("/chats");
      router.refresh();
    } catch {
      setError("تعذر الاتصال بالخادم");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="flex min-h-screen flex-col items-center justify-center p-4">
      <div className="mb-6 flex w-full max-w-md items-center justify-between">
        <BrandLogo />
        <div className="flex items-center gap-2">
          <button type="button" onClick={() => setLocale(locale === "ar" ? "en" : "ar")} className="rounded-xl border border-slate-200 bg-white p-2.5 dark:border-slate-800 dark:bg-slate-900">
            <Globe className="h-4 w-4" />
          </button>
          <button type="button" onClick={toggleTheme} className="rounded-xl border border-slate-200 bg-white p-2.5 dark:border-slate-800 dark:bg-slate-900">
            {theme === "dark" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>
        </div>
      </div>

      <section className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-[#111b21]">
        <h1 className="text-xl font-bold">{t.loginTitle}</h1>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">{t.loginSubtitle}</p>
        {error && <div className="mt-4 rounded-xl bg-rose-50 px-4 py-3 text-sm text-rose-700 dark:bg-rose-950/40 dark:text-rose-300">{error}</div>}

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div>
            <label className="mb-1.5 block text-sm font-medium">{t.identifierLabel}</label>
            <div className="relative">
              <User className="pointer-events-none absolute start-3 top-3 h-4 w-4 text-slate-400" />
              <input type="text" required value={identifier} onChange={(e) => setIdentifier(e.target.value)} placeholder="name@example.com / username / 10000001" className="w-full rounded-xl border border-slate-300 bg-transparent py-2.5 pe-3 ps-10 text-sm outline-none focus:border-[#00a884] dark:border-slate-700" />
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-sm font-medium">{t.passwordLabel}</label>
            <div className="relative">
              <Lock className="pointer-events-none absolute start-3 top-3 h-4 w-4 text-slate-400" />
              <input type={showPassword ? "text" : "password"} required value={password} onChange={(e) => setPassword(e.target.value)} className="w-full rounded-xl border border-slate-300 bg-transparent py-2.5 pe-10 ps-10 text-sm outline-none focus:border-[#00a884] dark:border-slate-700" />
              <button type="button" onClick={() => setShowPassword((v) => !v)} className="absolute end-3 top-2.5 text-slate-400">
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>

          <div className="flex items-center justify-between text-sm">
            <label className="flex cursor-pointer items-center gap-2">
              <input type="checkbox" checked={rememberMe} onChange={(e) => setRememberMe(e.target.checked)} className="h-4 w-4 rounded accent-[#00a884]" />
              <span>{t.rememberMe}</span>
            </label>
            <Link href="/forgot-password" className="font-medium text-[#008069] hover:underline dark:text-[#25d366]">{t.forgotPassword}</Link>
          </div>

          <button type="submit" disabled={loading} className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#00a884] py-2.5 text-sm font-semibold text-white hover:bg-[#008069] disabled:opacity-60">
            {loading && <Loader2 className="h-4 w-4 animate-spin" />}
            <span>{t.loginBtn}</span>
          </button>
        </form>

        <p className="mt-5 text-center text-sm text-slate-500">
          {t.noAccount}{" "}
          <Link href="/register" className="font-semibold text-[#008069] hover:underline dark:text-[#25d366]">{t.createAccount}</Link>
        </p>
      </section>
    </main>
  );
}
