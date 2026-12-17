"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ComponentProps } from "react";
import { siteLinkKind, withTrailingSlash } from "@/lib/deploy-files";

// Link 전용 동작(replace, scroll 등)은 받지 않는다. 일반 <a>로 바뀔 때도 같은 속성을 그대로 쓰기 위해서다.
type SiteLinkProps = Omit<
  ComponentProps<typeof Link>,
  "href" | "replace" | "scroll" | "shallow" | "passHref" | "legacyBehavior" | "locale" | "onNavigate"
> & { href: string };

// 사이트 안 링크는 모두 이 컴포넌트를 쓴다. 대상 페이지의 .txt 파일 단계와 지금 페이지의 언어(deploy-files.ts)를 보고
// 미리 받기를 끄거나 일반 <a>로 바꾼다. 지운 .txt를 요청하면 404 페이지 전체를 받고,
// 한국어와 외국어 사이 이동은 index.txt를 받아도 결국 페이지를 새로 읽기 때문이다.
export default function SiteLink({ href, prefetch, ...props }: SiteLinkProps) {
  const kind = siteLinkKind(href, usePathname());
  if (kind === "anchor") return <a href={withTrailingSlash(href)} {...props} />;
  return <Link href={href} prefetch={kind === "link-no-prefetch" ? false : prefetch} {...props} />;
}
