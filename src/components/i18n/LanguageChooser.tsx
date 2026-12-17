"use client";

import { useEffect, useRef, useState } from "react";
import FlagIcon from "@/components/i18n/FlagIcon";
import type { LanguageOption } from "@/components/i18n/LanguageMenu";
import { matchBrowserLocale } from "@/lib/i18n-locales";
import { readAlternateLinks, readSavedLocale, resolveLocaleTargets, saveLocale } from "@/lib/i18n-targets";

interface LanguageChooserProps {
  currentLocale: string;
  options: LanguageOption[];
  localeHomes: Record<string, string | null>;
  title: string;
  note: string;
  closeLabel: string;
}

// 첫 방문 언어 선택 카드. 화면 아래 일부만 덮고(모바일은 아래쪽 시트) 본문은 그대로 둔다.
// 서버 HTML에는 없고 브라우저에서만 뜬다. 언어로 자동 이동하지 않고, 사람이 고를 때만 이동한다.
export default function LanguageChooser({ currentLocale, options, localeHomes, title, note, closeLabel }: LanguageChooserProps) {
  const [targets, setTargets] = useState<Record<string, string | null> | null>(null);
  const [preferred, setPreferred] = useState(currentLocale);
  const preferredRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (readSavedLocale()) return;
    const resolved = resolveLocaleTargets(readAlternateLinks(document), localeHomes);
    const available = options.filter((option) => resolved[option.code]).map((option) => option.code);
    if (available.length < 2) return;
    // 저장소와 브라우저 언어는 브라우저에서만 읽을 수 있어 화면이 뜬 뒤 한 번 정한다.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setPreferred(matchBrowserLocale(navigator.languages ?? [navigator.language], available));
    setTargets(resolved);
  }, [localeHomes, options]);

  useEffect(() => {
    if (targets) preferredRef.current?.focus();
  }, [targets]);

  if (!targets) return null;

  function choose(code: string) {
    saveLocale(code);
    const target = targets?.[code];
    if (code === currentLocale || !target) {
      setTargets(null);
      return;
    }
    window.location.assign(target);
  }

  function close() {
    saveLocale(currentLocale);
    setTargets(null);
  }

  // 챗봇 버튼(z-[70])과 같은 아래 오른쪽 자리라서, 열려 있는 동안은 그 위에 둔다.
  return (
    <div
      role="dialog"
      aria-modal="false"
      aria-labelledby="language-chooser-title"
      className="fixed inset-x-0 bottom-0 z-[80] rounded-t-2xl border border-slate-200 bg-background p-4 pb-[max(1rem,env(safe-area-inset-bottom))] shadow-2xl sm:inset-x-auto sm:bottom-6 sm:right-6 sm:w-[360px] sm:rounded-2xl"
    >
      <div className="flex items-start justify-between gap-3">
        <p id="language-chooser-title" className="pt-2 text-sm font-bold text-slate-950">
          {title} <span className="font-medium text-slate-500" lang="en">· Language</span>
        </p>
        <button
          type="button"
          onClick={close}
          aria-label={closeLabel}
          className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-full text-slate-600 hover:bg-slate-100"
        >
          <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round">
            <path d="M6 6l12 12M6 18 18 6" />
          </svg>
        </button>
      </div>
      <ul className="mt-2 grid grid-cols-2 gap-2">
        {options
          .filter((option) => targets[option.code])
          .map((option) => (
            <li key={option.code}>
              <button
                ref={option.code === preferred ? preferredRef : undefined}
                type="button"
                lang={option.langTag}
                onClick={() => choose(option.code)}
                aria-pressed={option.code === preferred}
                className={`flex min-h-11 w-full items-center gap-2.5 rounded-xl border px-3 text-left text-sm font-semibold ${
                  option.code === preferred ? "border-slate-950 bg-slate-950 text-white" : "border-slate-200 text-slate-800 hover:bg-slate-100"
                }`}
              >
                <FlagIcon flag={option.flag} />
                {option.nativeName}
              </button>
            </li>
          ))}
      </ul>
      <p className="mt-3 text-xs leading-5 text-slate-500">{note}</p>
    </div>
  );
}
