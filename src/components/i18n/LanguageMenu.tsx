"use client";

import { useEffect, useId, useRef, useState } from "react";
import FlagIcon from "@/components/i18n/FlagIcon";
import type { SiteLocale } from "@/lib/i18n-locales";
import { readAlternateLinks, resolveLocaleTargets, saveLocale } from "@/lib/i18n-targets";

export interface LanguageOption {
  code: string;
  nativeName: string;
  flag: SiteLocale["flag"];
  langTag: string;
}

export interface LanguageMenuProps {
  currentLocale: string;
  options: LanguageOption[];
  localeHomes: Record<string, string | null>;
  buttonLabel: string;
}

// 머리말의 국기 언어 메뉴. 같은 페이지의 다른 언어판으로 간다(없으면 그 언어의 홈).
export default function LanguageMenu({ currentLocale, options, localeHomes, buttonLabel }: LanguageMenuProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [targets, setTargets] = useState<Record<string, string | null>>({});
  const containerRef = useRef<HTMLDivElement>(null);
  const listId = useId();
  const current = options.find((option) => option.code === currentLocale) ?? options[0];

  useEffect(() => {
    if (!isOpen) return;
    const closeOnOutside = (event: PointerEvent) => {
      if (!containerRef.current?.contains(event.target as Node)) setIsOpen(false);
    };
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setIsOpen(false);
    };
    document.addEventListener("pointerdown", closeOnOutside);
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      document.removeEventListener("pointerdown", closeOnOutside);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, [isOpen]);

  function toggle() {
    if (!isOpen) setTargets(resolveLocaleTargets(readAlternateLinks(document), localeHomes));
    setIsOpen(!isOpen);
  }

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={toggle}
        aria-label={buttonLabel}
        aria-expanded={isOpen}
        aria-controls={listId}
        className="inline-flex min-h-11 items-center gap-2 rounded-full px-3 text-[13px] font-medium text-slate-600 hover:bg-slate-100 hover:text-slate-950"
      >
        <FlagIcon flag={current.flag} />
        <span className="hidden sm:inline">{current.nativeName}</span>
        <svg aria-hidden="true" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
          <path d="m6 9 6 6 6-6" />
        </svg>
      </button>
      {isOpen ? (
        <ul id={listId} className="absolute right-0 top-full z-[60] mt-2 w-48 rounded-xl border border-slate-200 bg-background p-1.5 shadow-xl">
          {options.map((option) => {
            const target = targets[option.code];
            const isCurrent = option.code === currentLocale;
            const content = (
              <>
                <FlagIcon flag={option.flag} />
                <span lang={option.langTag} className="flex-1">{option.nativeName}</span>
                {isCurrent ? <span aria-hidden="true" className="text-sky-700">✓</span> : null}
              </>
            );
            const rowClass = "flex min-h-11 items-center gap-3 rounded-lg px-3 text-sm";
            return (
              <li key={option.code}>
                {target && !isCurrent ? (
                  <a href={target} hrefLang={option.langTag} onClick={() => saveLocale(option.code)} className={`${rowClass} font-medium text-slate-700 hover:bg-slate-100`}>
                    {content}
                  </a>
                ) : (
                  <span aria-current={isCurrent ? "true" : undefined} aria-disabled={isCurrent ? undefined : "true"} className={`${rowClass} ${isCurrent ? "font-semibold text-slate-950" : "text-slate-400"}`}>
                    {content}
                  </span>
                )}
              </li>
            );
          })}
        </ul>
      ) : null}
    </div>
  );
}
