
"use client";

import React from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  MessageSquare,
  CircleDot,
  User,
  Settings,
  LogOut,
  Sun,
  Moon,
  Globe,
  ShieldAlert,
} from "lucide-react";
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
    { href: "/status", label: "المستجدات", icon: CircleDot },
    { href: "/profile", label: t.profile, icon: User },
    { href: "/chats", label: "الدردشات", icon: MessageSquare },
    { href: "/settings", label: "الإعدادات", icon: Settings },
    ...(isAdmin
      ? [{ href: "/admin", label: "الإدارة", icon: ShieldAlert }]
      : []),
  ];

  const isActive = (href: string) =>
    href === "/chats"
      ? pathname === "/chats" || pathname.startsWith("/chats/")
      : pathname === href || pathname.startsWith(href + "/");

  return (
    <>
      {/* Top Header */}
      <header className="sticky top-0 z-40 border-b border-slate-200 bg-white/95 backdrop-blur-xl dark:border-[#26343a] dark:bg-[#111b21]/95">
        <div className="mx-auto flex h-[68px] max-w-7xl items-center justify-between px-4">
          <Link href="/chats" className="shrink-0">
            <BrandLogo size={34} />
          </Link>

          {/* Desktop Navigation */}
          <nav className="hidden items-center gap-1 md:flex">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = isActive(item.href);

              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`flex items-center gap-2 rounded-xl px-3 py-2.5 text-sm font-medium transition ${
                    active
                      ? "bg-[#00a884]/15 text-[#008f72] dark:text-[#25d366]"
                      : "text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-[#202c33]"
                  }`}
                >
                  <Icon size={19} />
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </nav>

          {/* Header Actions */}
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => setLocale(locale === "ar" ? "en" : "ar")}
              className="rounded-full p-2.5 text-slate-600 transition hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-[#202c33]"
              title="Language"
              aria-label="Change language"
            >
              <Globe size={19} />
            </button>

            <button
              type="button"
              onClick={toggleTheme}
              className="rounded-full p-2.5 text-slate-600 transition hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-[#202c33]"
              title="Theme"
              aria-label="Change theme"
            >
              {theme === "dark" ? <Sun size={19} /> : <Moon size={19} />}
            </button>

            <button
              type="button"
              onClick={handleLogout}
              className="rounded-full p-2.5 text-rose-600 transition hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-950/30"
              title={t.logout}
              aria-label={t.logout}
            >
              <LogOut size={19} />
            </button>
          </div>
        </div>
      </header>

      {/* Mobile Bottom Navigation */}
      <nav
        dir="rtl"
        aria-label="التنقل الرئيسي"
        className="fixed inset-x-0 bottom-0 z-50 border-t border-slate-200 bg-white/95 px-1 pt-2 pb-[max(8px,env(safe-area-inset-bottom))] backdrop-blur-xl dark:border-[#26343a] dark:bg-[#111b21]/95 md:hidden"
      >
        <div className="mx-auto flex max-w-lg items-center justify-around">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = isActive(item.href);

            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={`flex min-w-0 flex-1 flex-col items-center justify-center gap-1 rounded-xl px-1 py-1.5 transition ${
                  active
                    ? "text-[#008f72] dark:text-[#25d366]"
                    : "text-slate-500 dark:text-[#aebac1]"
                }`}
              >
                <span
                  className={`flex h-8 min-w-12 items-center justify-center rounded-full transition ${
                    active
                      ? "bg-[#00a884]/15"
                      : "bg-transparent"
                  }`}
                >
                  <Icon size={22} strokeWidth={active ? 2.6 : 1.9} />
                </span>
                <span className="max-w-full truncate text-[10px] font-semibold">
                  {item.label}
                </span>
              </Link>
            );
          })}
        </div>
      </nav>
    </>
  );
}
