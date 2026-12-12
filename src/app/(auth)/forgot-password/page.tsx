"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { KeyRound, Loader2 } from "lucide-react";
import { BrandLogo } from "@/components/BrandLogo";

export default function ForgotPasswordPage() {
  const router = useRouter();
  const [identifier, setIdentifier] = useState("");
  const [loading, setLoading] = useState(false);
  const [msg, setMsg] = useState("");

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setMsg("");
    try {
      const res = await fetch("/api/auth/forgot-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ identifier }),
      });
      const data = await res.json();
      setMsg(data.message || "تم إرسال رمز الاستعادة");
      if (identifier.includes("@")) {
        setTimeout(() => router.push(`/verify?identifier=${encodeURIComponent(identifier)}&mode=recovery`), 1200);
      }
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="flex min-h-screen flex-col items-center justify-center p-4">
      <div className="mb-6"><BrandLogo /></div>
      <section className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-[#111b21]">
        <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-50 text-amber-600 dark:bg-amber-950"><KeyRound className="h-6 w-6" /></div>
        <h1 className="text-xl font-bold">استعادة الحساب</h1>
        <p className="mt-1 text-sm text-slate-500">أدخل البريد أو اسم المستخدم أو رقم ID لإرسال رمز الاستعادة.</p>
        {msg && <div className="mt-4 rounded-xl bg-emerald-50 px-4 py-3 text-sm text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300">{msg}</div>}
        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <input type="text" required value={identifier} onChange={(e) => setIdentifier(e.target.value)} placeholder="البريد / اسم المستخدم / رقم ID" className="w-full rounded-xl border border-slate-300 bg-transparent px-4 py-2.5 text-sm outline-none focus:border-[#00a884] dark:border-slate-700" />
          <button type="submit" disabled={loading} className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#00a884] py-2.5 text-sm font-semibold text-white hover:bg-[#008069] disabled:opacity-60">
            {loading && <Loader2 className="h-4 w-4 animate-spin" />}
            <span>إرسال رمز الاستعادة</span>
          </button>
        </form>
        <div className="mt-4 text-center text-sm"><Link href="/login" className="text-[#008069] hover:underline">العودة لتسجيل الدخول</Link></div>
      </section>
    </main>
  );
}
