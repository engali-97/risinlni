"use client";

import React, { useEffect, useState } from "react";
import { Laptop, Smartphone, LogOut } from "lucide-react";
import { createClient } from "@/lib/supabase/client";

export default function DevicesPage() {
  const supabase = createClient();
  const [devices, setDevices] = useState<any[]>([]);
  const [currentFp, setCurrentFp] = useState("");
  const [msg, setMsg] = useState("");

  async function loadDevices() {
    const { data: auth } = await supabase.auth.getUser();
    if (!auth.user) return;
    const { data } = await supabase.from("user_devices").select("*").eq("user_id", auth.user.id).eq("is_revoked", false).order("last_active_at", { ascending: false });
    setDevices(data || []);
  }

  useEffect(() => {
    setCurrentFp(localStorage.getItem("raselni_device_id") || "");
    loadDevices();
  }, []);

  async function revokeOthers() {
    const res = await fetch("/api/auth/devices/revoke", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ currentFingerprint: currentFp }),
    });
    if (res.ok) { setMsg("تم تسجيل الخروج من جميع الأجهزة الأخرى"); loadDevices(); }
  }

  return (
    <div className="mx-auto max-w-2xl p-4 sm:p-6">
      <section className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-[#111b21]">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-lg font-bold">الأجهزة والجلسات النشطة</h1>
          <button type="button" onClick={revokeOthers} className="inline-flex items-center gap-2 rounded-xl bg-rose-600 px-4 py-2 text-xs font-semibold text-white">
            <LogOut className="h-4 w-4" />
            <span>تسجيل الخروج من الأجهزة الأخرى</span>
          </button>
        </div>
        {msg && <div className="mt-4 rounded-xl bg-emerald-50 px-4 py-2.5 text-sm text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300">{msg}</div>}
        <div className="mt-5 space-y-3">
          {devices.map((d) => {
            const isMobile = ["ios", "ipados", "android"].includes(d.platform);
            const isCurrent = d.device_fingerprint === currentFp;
            return (
              <div key={d.id} className="flex items-center justify-between rounded-xl border border-slate-200 p-3.5 dark:border-slate-800">
                <div className="flex items-center gap-3">
                  {isMobile ? <Smartphone className="h-5 w-5 text-[#00a884]" /> : <Laptop className="h-5 w-5 text-[#00a884]" />}
                  <div>
                    <p className="text-sm font-semibold">{d.device_name} {isCurrent && <span className="ms-2 rounded-md bg-emerald-100 px-2 py-0.5 text-[11px] text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300">الجهاز الحالي</span>}</p>
                    <p className="text-xs text-slate-500">آخر نشاط: {new Date(d.last_active_at).toLocaleString("ar-IQ")}</p>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
