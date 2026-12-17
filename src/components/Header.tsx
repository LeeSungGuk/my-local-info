"use client";

import Link from "@/components/SiteLink";
import LanguageMenu, { type LanguageMenuProps } from "@/components/i18n/LanguageMenu";
import { usePathname } from "next/navigation";
import { type PointerEvent, useEffect, useRef, useState } from "react";
import { splitLocalePath } from "@/lib/i18n-locales";

export interface HeaderCopy {
  siteName: string;
  homeAria: string;
  mainMenu: string;
  mobileMenu: string;
  menuOpen: string;
  menuClose: string;
  browseSeoul: string;
}

// href는 실제 이동 주소, match는 현재 메뉴를 표시할 한국어 기준 경로다.
export interface HeaderNavItem {
  href: string;
  match: string;
  label: string;
}

interface HeaderProps {
  homeHref: string;
  copy: HeaderCopy;
  navigation: HeaderNavItem[];
  // 외국어판이 하나도 없으면 언어 메뉴를 그리지 않는다.
  languageMenu?: LanguageMenuProps;
}

export default function Header({ homeHref, copy, navigation, languageMenu }: HeaderProps) {
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const pathname = splitLocalePath(usePathname()).koreanPath;
  const dialogRef = useRef<HTMLDialogElement>(null);
  const pressedBackdrop = useRef(false);

  useEffect(() => {
    const desktop = window.matchMedia("(min-width: 1024px)");
    const closeOnDesktop = () => {
      if (desktop.matches && dialogRef.current?.open) {
        dialogRef.current.close();
      }
    };
    desktop.addEventListener("change", closeOnDesktop);
    return () => {
      desktop.removeEventListener("change", closeOnDesktop);
    };
  }, []);

  function openMenu() {
    const dialog = dialogRef.current;
    if (!dialog || dialog.open) return;
    dialog.showModal();
    setIsMenuOpen(true);
  }

  function closeMenu() {
    const dialog = dialogRef.current;
    if (!dialog || !dialog.open) return;
    dialog.close();
  }

  function isPointerOutsideDialog(event: PointerEvent<HTMLDialogElement>) {
    const dialog = dialogRef.current;
    if (!dialog) return false;
    const rect = dialog.getBoundingClientRect();
    return (
      event.clientX < rect.left ||
      event.clientX > rect.right ||
      event.clientY < rect.top ||
      event.clientY > rect.bottom
    );
  }

  function isCurrent(match: string) {
    return !match.includes("#") && (match === "/" ? pathname === "/" : pathname === match || pathname.startsWith(match + "/"));
  }

  const desktopNavigation = (
    <nav aria-label={copy.mainMenu} className="hidden items-center gap-0.5 lg:flex">
      {navigation.map(({ href, match, label }) => (
        <Link key={match} href={href} aria-current={isCurrent(match) ? "page" : undefined}
          className={"inline-flex min-h-11 items-center rounded-full px-3 text-[13px] font-medium transition-colors hover:bg-slate-100 hover:text-slate-950 " + (isCurrent(match) ? "text-slate-950" : "text-slate-500")}>
          {label}
        </Link>
      ))}
    </nav>
  );

  const menuButton = (
    <button type="button" onClick={() => (isMenuOpen ? closeMenu() : openMenu())}
      aria-label={isMenuOpen ? copy.menuClose : copy.menuOpen} aria-expanded={isMenuOpen} aria-controls="mobile-navigation"
      className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-full text-slate-800 hover:bg-slate-100 lg:hidden">
      <svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round">
        <path d={isMenuOpen ? "M6 6l12 12M6 18 18 6" : "M4 7h16M4 12h16M4 17h16"} />
      </svg>
    </button>
  );

  return (
    <header className="sticky top-0 z-50 border-b border-slate-200/70 bg-background/95 backdrop-blur-xl">
      <div className="mx-auto flex h-[72px] max-w-6xl items-center justify-between gap-4 px-5 sm:px-6">
        <Link href={homeHref} className="group flex shrink-0 items-center gap-2.5" aria-label={copy.homeAria}>
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-950 text-white transition-transform group-hover:-rotate-6">
            <svg aria-hidden="true" width="23" height="23" viewBox="0 0 24 24" fill="none">
              <path d="M12 3v4m-2-1h4m-2 2-2 9h4l-2-9Zm-5 12h10M5 22h14" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
              <path d="m18 5 .5 1.5L20 7l-1.5.5L18 9l-.5-1.5L16 7l1.5-.5Z" fill="currentColor" />
            </svg>
          </span>
          <span className="text-base font-extrabold tracking-[-0.04em] text-slate-950">{copy.siteName}</span>
        </Link>
        {languageMenu ? (
          <div className="flex items-center gap-1">
            {desktopNavigation}
            <LanguageMenu {...languageMenu} />
            {menuButton}
          </div>
        ) : (
          <>
            {desktopNavigation}
            {menuButton}
          </>
        )}
      </div>
      <dialog
        ref={dialogRef}
        id="mobile-navigation"
        aria-labelledby="mobile-navigation-title"
        {...({ closedby: "any" } as Record<string, string>)}
        onClose={() => setIsMenuOpen(false)}
        onPointerDown={(event) => {
          if ("closedBy" in event.currentTarget) return;
          pressedBackdrop.current = isPointerOutsideDialog(event);
        }}
        onPointerUp={(event) => {
          if ("closedBy" in event.currentTarget) return;
          if (pressedBackdrop.current && isPointerOutsideDialog(event)) {
            closeMenu();
          }
          pressedBackdrop.current = false;
        }}
        className="mobile-nav-dialog overflow-y-auto rounded-2xl border border-slate-200 bg-background p-4 text-foreground shadow-xl lg:hidden"
      >
        <div className="flex items-center justify-between px-3 py-1">
          <p id="mobile-navigation-title" className="eyebrow">{copy.browseSeoul}</p>
          <button
            type="button"
            autoFocus
            onClick={closeMenu}
            aria-label={copy.menuClose}
            className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-full text-slate-700 hover:bg-slate-100"
          >
            <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round">
              <path d="M6 6l12 12M6 18 18 6" />
            </svg>
          </button>
        </div>
        <nav aria-label={copy.mobileMenu} className="mt-1">
          {navigation.map(({ href, match, label }) => (
            <Link key={match} href={href} aria-current={isCurrent(match) ? "page" : undefined} onClick={closeMenu}
              className="flex min-h-12 items-center justify-between rounded-xl px-3 text-sm font-semibold text-slate-700 hover:bg-slate-100">
              {label}<span aria-hidden="true" className="text-slate-400">→</span>
            </Link>
          ))}
        </nav>
      </dialog>
    </header>
  );
}
