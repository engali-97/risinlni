import React from "react";

export function BrandLogo({ size = 40, showText = true }: { size?: number; showText?: boolean }) {
  return (
    <div className="inline-flex items-center gap-3 select-none">
      <svg width={size} height={size} viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg" aria-label="RASELNI Logo" className="shrink-0 drop-shadow-sm">
        <defs>
          <linearGradient id="raselniGrad" x1="0" y1="0" x2="64" y2="64" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#00a884" />
            <stop offset="100%" stopColor="#008069" />
          </linearGradient>
        </defs>
        <rect x="4" y="4" width="56" height="56" rx="18" fill="url(#raselniGrad)" />
        <path d="M20 22C20 19.7909 21.7909 18 24 18H40C42.2091 18 44 19.7909 44 22V34C44 36.2091 42.2091 38 40 38H29L21.5 44.5C20.85 45.06 20 44.6 20 43.74V22Z" fill="white" fillOpacity="0.96" />
        <path d="M26 28H38M26 33H34" stroke="#008069" strokeWidth="3" strokeLinecap="round" />
        <circle cx="46" cy="18" r="5" fill="#25d366" stroke="white" strokeWidth="2.5" />
      </svg>
      {showText && (
        <div className="flex flex-col leading-tight">
          <span className="text-lg font-bold tracking-tight text-slate-900 dark:text-white">راسلني</span>
          <span className="text-[11px] font-semibold tracking-widest text-[#008069] dark:text-[#25d366]">RASELNI</span>
        </div>
      )}
    </div>
  );
}
