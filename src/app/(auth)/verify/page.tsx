"use client";

import React, { Suspense, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { ShieldCheck, Loader2, RefreshCw } from "lucide-react";
import { BrandLogo } from "@/components/BrandLogo";

function VerifyForm() {
  const router = useRouter();
  const params = useSearchParams();
  const initialIdentifier = params.get("identifier") || "";
  const mode = params.get("mode") === "recovery" ? "recovery" : "signup";
  const [identifier, setIdentifier] = useState(initialIdentifier);
  const [token, setToken] = useState("");
  const [loading, setLoading] = useState(false);
  const [resending, setResending] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  async function handleVerify(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setMessage("");
    setLoading(true);
    try {
      const res = await fetch("/api/auth/verify-otp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ identifier, token, type: mode }),
      });
      const data = await res.json();
      if (!res.ok) { setError(data.error || "رمز التحقق غير صحيح"); return; }
      router.push(mode === "recovery" ? "/profile?resetPassword=1" : "/chats");
      router.refresh();
    } catch {
      setError("تعذر الاتصال بالخادم");
    } finally {
      setLoading(false);
    }
  }

  async function handleResend() {
    if (!identifier.includes("@")) { setError("أدخل البريد الإلكتروني لإعادة إرسال الرمز"); return; }
    setResending(true);
    setError("");
    try {
      const res = await fetch("/api/auth/resend-otp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: identifier }),
      });
      if (res.ok) setMessage("تم إرسال رمز جديد إلى بريدك الإلكتروني");
    } finally {
      setResending(false);
    }
  }

  return (
    <section className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-[#111b21]">
      <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-[#00a884]/15 text-[#008069]"><ShieldCheck className="h-6 w-6" /></div>
      <h1 className="text-xl font-bold">تأكيد البريد الإلكتروني</h1>
      <p className="mt-1 text-sm text-slate-500">أدخل رمز التحقق المكون من 6 أرقام المرسل لبريدك.</p>
      {error && <div className="mt-4 rounded-xl bg-rose-50 px-4 py-3 text-sm text-rose-700 dark:bg-rose-950/40 dark:text-rose-300">{error}</div>}
      {message && <div className="mt-4 rounded-xl bg-emerald-50 px-4 py-3 text-sm text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300">{message}</div>}

      <form onSubmit={handleVerify} className="mt-5 space-y-4">
        <input type="text" required value={identifier} onChange={(e) => setIdentifier(e.target.value)} placeholder="البريد الإلكتروني" className="w-full rounded-xl border border-slate-300 bg-transparent px-4 py-2.5 text-sm outline-none focus:border-[#00a884] dark:border-slate-700" />
        <input type="text" inputMode="numeric" maxLength={6} required value={token} onChange={(e) => setToken(e.target.value.replace(/\D/g, ""))} placeholder="000000" className="w-full rounded-xl border border-slate-300 bg-transparent px-4 py-3 text-center font-mono text-2xl tracking-[0.5em] outline-none focus:border-[#00a884] dark:border-slate-700" />
        <button type="submit" disabled={loading} className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#00a884] py-2.5 text-sm font-semibold text-white hover:bg-[#008069] disabled:opacity-60">
          {loading && <Loader2 className="h-4 w-4 animate-spin" />}
          <span>تفعيل الحساب</span>
        </button>
      </form>

      <button type="button" onClick={handleResend} disabled={resending} className="mt-4 flex w-full items-center justify-center gap-2 text-sm text-[#008069] hover:underline">
        <RefreshCw className={`h-3.5 w-3.5 ${resending ? "animate-spin" : ""}`} />
        <span>إعادة إرسال الرمز</span>
      </button>
    </section>
  );
}

export default function VerifyPage() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center p-4">
      <div className="mb-6"><BrandLogo /></div>
      <Suspense fallback={<div className="text-sm text-slate-500">جاري التحميل...</div>}><VerifyForm /></Suspense>
    </main>
  );
}
