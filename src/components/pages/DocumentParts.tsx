import type { ReactNode } from "react";

// 문의·고지·공지·개인정보 페이지가 함께 쓰는 머리 영역, 문단 상자, 목록

export function DocumentHero({
  borderClassName,
  badgeBackgroundClassName,
  badgeTextClassName,
  eyebrow,
  headingLines,
  lead,
  children,
}: {
  borderClassName: string;
  badgeBackgroundClassName: string;
  badgeTextClassName: string;
  eyebrow: string;
  headingLines: readonly [string, string];
  lead: string;
  children?: ReactNode;
}) {
  return (
    <section className={`border-b ${borderClassName} bg-white/90 backdrop-blur-sm`}>
      <div className="mx-auto max-w-5xl px-4 py-16 sm:px-6 sm:py-20">
        <span
          className={`inline-flex items-center rounded-full ${badgeBackgroundClassName} px-3 py-1 text-sm font-semibold ${badgeTextClassName}`}
        >
          {eyebrow}
        </span>
        <h1 className="mt-5 text-3xl font-extrabold tracking-tight text-slate-950 sm:text-5xl">
          {headingLines[0]}
          <br />
          {headingLines[1]}
        </h1>
        <p className="mt-5 max-w-3xl text-base leading-relaxed text-slate-600 sm:text-lg">{lead}</p>
        {children}
      </div>
    </section>
  );
}

export function DocumentSection({
  title,
  description,
  children,
}: {
  title: string;
  description: string;
  children: ReactNode;
}) {
  return (
    <section className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
      <h2 className="text-xl font-bold tracking-tight text-slate-950 sm:text-2xl">{title}</h2>
      <p className="mt-3 text-sm leading-7 text-slate-500 sm:text-base">{description}</p>
      <div className="mt-5">{children}</div>
    </section>
  );
}

export function DocumentList({ items, className = "" }: { items: readonly ReactNode[]; className?: string }) {
  return (
    <ul className={`${className ? `${className} ` : ""}space-y-3 text-sm leading-7 text-slate-600 sm:text-base`}>
      {items.map((item, index) => (
        <li key={index}>{item}</li>
      ))}
    </ul>
  );
}
