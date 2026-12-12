"use client";

import React from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { MessageSquare, CircleDot, User, Settings, LogOut, Sun, Moon, Globe, ShieldAlert } from "lucide-react";
import { BrandLogo } from "./BrandLogo";
import { useAppSettings } from "./ThemeAndLocaleProvider";

export function AppNavbar({ isAdmin = false }: { isAdmin?: boolean }) {
  const pathname = usePathname();
  const router = useRouter();
  const { locale, setLocale, theme, toggleTheme, t } = useAppSettings();

  async function handleLogout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
    router.refresh();
  }

  const navItems = [
    { href: "/chats", label: "المحادثات", icon: MessageSquare },
    { href: "/status", label: "الحالات", icon: CircleDot },
    { href: "/profile", label: t.profile, icon: User },
    { href: "/settings", label: "الإعدادات", icon: Settings },
    ...(isAdmin ? [{ href: "/admin", label: "الإدارة", icon: ShieldAlert }] : []),
  ];

  return (
    <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur dark:border-slate-800 dark:bg-[#111b21]/95">
      <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-2">
        <Link href="/chats">
          <BrandLogo size={32} />
        </Link>

        <nav className="flex items-center gap-1 overflow-x-auto">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-medium whitespace-nowrap transition ${
                  active
                    ? "bg-[#00a884]/15 text-[#008069] dark:text-[#25d366]"
                    : "text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
                }`}
              >
                <Icon className="h-4 w-4" />
                <span className="hidden sm:inline">{item.label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="flex items-center gap-1">
          <button type="button" onClick={() => setLocale(locale === "ar" ? "en" : "ar")} className="rounded-xl p-2 text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800" title="Language">
            <Globe className="h-4 w-4" />
          </button>
          <button type="button" onClick={toggleTheme} className="rounded-xl p-2 text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800" title="Theme">
            {theme === "dark" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>
          <button type="button" onClick={handleLogout} className="rounded-xl p-2 text-rose-600 hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-950/40" title={t.logout}>
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      </div>
    </header>
  );
}
