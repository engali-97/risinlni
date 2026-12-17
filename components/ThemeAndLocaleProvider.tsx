"use client";

import React, { createContext, useContext, useEffect, useState } from "react";
import { dictionaries, type Locale } from "@/lib/i18n";

type Theme = "light" | "dark";

interface AppContextValue {
  locale: Locale;
  setLocale: (l: Locale) => void;
  theme: Theme;
  toggleTheme: () => void;
  t: (typeof dictionaries)["ar"] | (typeof dictionaries)["en"];
}

const AppContext = createContext<AppContextValue | null>(null);

export function ThemeAndLocaleProvider({ children }: { children: React.ReactNode }) {
  const [locale, setLocaleState] = useState<Locale>("ar");
  const [theme, setTheme] = useState<Theme>("light");

  useEffect(() => {
    const savedLocale = (localStorage.getItem("raselni_locale") as Locale) || "ar";
    const savedTheme =
      (localStorage.getItem("raselni_theme") as Theme) ||
      (window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light");
    setLocaleState(savedLocale);
    setTheme(savedTheme);
  }, []);

  useEffect(() => {
    document.documentElement.lang = locale;
    document.documentElement.dir = locale === "ar" ? "rtl" : "ltr";
    localStorage.setItem("raselni_locale", locale);
  }, [locale]);

  useEffect(() => {
    document.documentElement.classList.toggle("dark", theme === "dark");
    localStorage.setItem("raselni_theme", theme);
  }, [theme]);

  return (
    <AppContext.Provider
      value={{
        locale,
        setLocale: (l) => setLocaleState(l),
        theme,
        toggleTheme: () => setTheme((prev) => (prev === "dark" ? "light" : "dark")),
        t: dictionaries[locale],
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function useAppSettings() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error("useAppSettings must be used inside provider");
  return ctx;
}
