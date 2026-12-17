"use client";

import React from "react";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { MessageCircle, Phone, Settings, UserRound } from "lucide-react";

const items = [
  { href: "/chats", label: "الدردشات", icon: MessageCircle, tab: "" },
  { href: "/chats?tab=calls", label: "المكالمات", icon: Phone, tab: "calls" },
  { href: "/profile", label: "حسابي", icon: UserRound, tab: "" },
  { href: "/settings", label: "الإعدادات", icon: Settings, tab: "" },
];

export function AppNavbar() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const queryTab = searchParams.get("tab") || "";

  return (
    <nav
      aria-label="التنقل الرئيسي"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-[#e9edef] bg-white/95 pb-[env(safe-area-inset-bottom)] shadow-[0_-4px_18px_rgba(0,0,0,.06)] backdrop-blur-md dark:border-slate-800 dark:bg-[#111b21]/95"
    >
      <div className="mx-auto grid h-[62px] max-w-3xl grid-cols-4">
        {items.map(({ href, label, icon: Icon, tab }) => {
          const target = href.split("?")[0];
          const active = pathname === target && (
            target !== "/chats" || (tab ? queryTab === tab : !queryTab || queryTab === "chats")
          );

          return (
            <Link
              key={href}
              href={href}
              aria-current={active ? "page" : undefined}
              className={`flex flex-col items-center justify-center gap-1 text-[10px] font-semibold transition-colors ${
                active ? "text-[#075e54] dark:text-[#25d366]" : "text-[#667781] dark:text-slate-400"
              }`}
            >
              <span className={`flex h-8 w-14 items-center justify-center rounded-full transition-colors ${
                active ? "bg-[#d9fdd3] dark:bg-[#075e54]/40" : ""
              }`}>
                <Icon className="h-[21px] w-[21px]" strokeWidth={active ? 2.4 : 1.8} />
              </span>
              <span>{label}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
