"use client";

import Image from "next/image";
import { useState } from "react";
import SeoulCover from "./SeoulCover";

// alt는 외국어판이 그 언어로 넘긴다. 없으면 "{제목} 포스터"다.
export default function EventPoster({ imageUrl, title, alt, className = "", preload = false }: {
  imageUrl?: string;
  title: string;
  alt?: string;
  className?: string;
  preload?: boolean;
}) {
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  let safeUrl = "";
  try {
    const url = new URL(imageUrl || "");
    if (url.protocol === "https:" && url.hostname === "culture.seoul.go.kr") {
      safeUrl = url.href;
    }
  } catch { /* Missing posters use the local illustrated cover. */ }

  return (
    <div className={`event-poster ${className}`}>
      {safeUrl && safeUrl !== failedUrl ? (
        <Image src={safeUrl} alt={alt ?? `${title} 포스터`} fill preload={preload} fetchPriority={preload ? "high" : undefined} sizes="(max-width: 639px) 100vw, (max-width: 1023px) 50vw, 380px" className="object-contain p-3 transition-transform duration-300 group-hover:scale-[1.03]" onError={() => setFailedUrl(safeUrl)} />
      ) : <SeoulCover kind="events" />}
    </div>
  );
}
