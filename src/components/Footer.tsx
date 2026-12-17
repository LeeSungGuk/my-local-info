import Link from "@/components/SiteLink";

const linkClass = "inline-flex min-h-11 items-center text-xs text-slate-500 transition-colors hover:text-slate-950";

export interface FooterCopy {
  siteName: string;
  taglineLine1: string;
  taglineLine2: string;
  description: string;
  browse: string;
  info: string;
  copyright: string;
  seoulOpenData: string;
  publicDataPortal: string;
}

export interface FooterLink {
  href: string;
  label: string;
}

interface FooterProps {
  homeHref: string;
  copy: FooterCopy;
  quickLinks: FooterLink[];
  notices: FooterLink[];
}

export default function Footer({ homeHref, copy, quickLinks, notices }: FooterProps) {
  return (
    <footer className="border-t border-slate-200 bg-white/70">
      <div className="mx-auto max-w-6xl px-5 pb-8 pt-14 sm:px-6 sm:pt-16">
        <div className="grid gap-12 pb-12 md:grid-cols-[1.5fr_1fr_1fr]">
          <div>
            <Link href={homeHref} className="inline-flex min-h-11 items-center gap-2.5 text-sm font-extrabold text-slate-950">
              <span aria-hidden="true" className="flex h-8 w-8 items-center justify-center rounded-lg bg-slate-950 text-white">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
                  <path d="M12 3v4m-2-1h4m-2 2-2 9h4l-2-9Zm-5 12h10M5 22h14" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
                  <path d="m18 5 .5 1.5L20 7l-1.5.5L18 9l-.5-1.5L16 7l1.5-.5Z" fill="currentColor" />
                </svg>
              </span>{" "}
              {copy.siteName}
            </Link>
            <p className="mt-6 font-serif text-xl leading-relaxed tracking-tight text-slate-600">{copy.taglineLine1}<br />{copy.taglineLine2}</p>
            <p className="mt-5 max-w-xs text-xs leading-6 text-slate-500">{copy.description}</p>
          </div>
          <div>
            <p className="eyebrow mb-4">{copy.browse}</p>
            <ul className="grid grid-cols-2 gap-x-4">{quickLinks.map(({ href, label }) => <li key={href}><Link href={href} className={linkClass}>{label}</Link></li>)}</ul>
          </div>
          <div>
            <p className="eyebrow mb-4">{copy.info}</p>
            <ul>{notices.map(({ href, label }) => <li key={href}><Link href={href} className={linkClass}>{label}</Link></li>)}</ul>
            <a href="mailto:jin3137@gmail.com" className={linkClass}>jin3137@gmail.com</a><br />
            <a href="https://github.com/LeeSungGuk/my-local-info/issues" target="_blank" rel="noopener noreferrer" className={linkClass}>GitHub Issues ↗</a>
          </div>
        </div>
        <div className="flex flex-col justify-between gap-4 border-t border-slate-200 pt-6 text-xs text-slate-500 sm:flex-row sm:items-center">
          <p>{copy.copyright}</p>
          <div className="flex flex-wrap gap-x-5">
            <a href="https://data.seoul.go.kr" target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center hover:text-slate-950">{copy.seoulOpenData}</a>
            <a href="https://data.go.kr" target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center hover:text-slate-950">{copy.publicDataPortal}</a>
          </div>
        </div>
      </div>
    </footer>
  );
}
