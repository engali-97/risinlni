"use client";

import React, { useEffect, useState } from "react";
import { Download, Share, X } from "lucide-react";

export function PwaInstallBanner() {
  const [deferredPrompt, setDeferredPrompt] = useState<any>(null);
  const [isIos, setIsIos] = useState(false);
  const [isStandalone, setIsStandalone] = useState(false);
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    const standalone =
      window.matchMedia("(display-mode: standalone)").matches ||
      (window.navigator as any).standalone === true;
    setIsStandalone(standalone);
    setIsIos(/iPhone|iPad|iPod/.test(navigator.userAgent));

    const handler = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e);
    };
    window.addEventListener("beforeinstallprompt", handler);
    return () => window.removeEventListener("beforeinstallprompt", handler);
  }, []);

  if (isStandalone || dismissed) return null;
  if (!deferredPrompt && !isIos) return null;

  async function installApp() {
    if (!deferredPrompt) return;
    deferredPrompt.prompt();
    await deferredPrompt.userChoice;
    setDeferredPrompt(null);
  }

  return (
    <div className="fixed bottom-4 inset-x-4 z-40 mx-auto max-w-md rounded-2xl border border-[#00a884]/30 bg-white p-3.5 shadow-lg dark:bg-[#202c33]">
      <div className="flex items-start justify-between gap-3">
        <div className="text-xs">
          <p className="font-bold text-slate-900 dark:text-white">ثبّت تطبيق راسلني على جهازك</p>
          {isIos ? (
            <p className="mt-1 flex flex-wrap items-center gap-1 text-slate-600 dark:text-slate-300">
              اضغط <Share className="inline h-3.5 w-3.5 text-[#00a884]" /> ثم اختر «إضافة إلى الشاشة الرئيسية» لتفعيل الإشعارات.
            </p>
          ) : (
            <p className="mt-1 text-slate-600 dark:text-slate-300">تجربة سريعة وإشعارات فورية دون متجر تطبيقات.</p>
          )}
        </div>
        <button type="button" onClick={() => setDismissed(true)} className="text-slate-400">
          <X className="h-4 w-4" />
        </button>
      </div>
      {!isIos && deferredPrompt && (
        <button type="button" onClick={installApp} className="mt-3 flex w-full items-center justify-center gap-2 rounded-xl bg-[#00a884] py-2 text-xs font-semibold text-white">
          <Download className="h-4 w-4" />
          <span>تثبيت التطبيق الآن</span>
        </button>
      )}
    </div>
  );
}
