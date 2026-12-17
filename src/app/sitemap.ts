import type { MetadataRoute } from "next";
import { HUB_INDEX_MIN_BENEFITS, type DistrictIndexVerdict } from "@/lib/districts";
import { getSitemapPages, type SitemapPage } from "@/lib/index-policy";
import { absolutePageUrl } from "@/lib/site-config";

export const dynamic = "force-static";

function toSitemapEntry({ path, lastModified, alternates }: SitemapPage): MetadataRoute.Sitemap[number] {
  const url = absolutePageUrl(path);
  return {
    url,
    ...(lastModified ? { lastModified } : {}),
    ...(alternates ? { alternates: { languages: alternates } } : {}),
  };
}

// 기준선 근처(20~24건) 구는 데이터가 조금만 줄어도 noindex로 바뀌므로 로그에 따로 표시한다.
function logDistrictVerdicts(verdicts: DistrictIndexVerdict[]) {
  const lines = verdicts.map(({ district, benefitCount, indexed }) => {
    const nearThreshold =
      !district.guide && benefitCount >= HUB_INDEX_MIN_BENEFITS && benefitCount < HUB_INDEX_MIN_BENEFITS + 5;
    return `  ${district.name} ${district.slug} ${district.guide ? "가이드" : "허브"} 혜택 ${benefitCount}건 ${indexed ? "index" : "noindex"}${nearThreshold ? " (기준선 근처)" : ""}`;
  });
  const indexedCount = verdicts.filter(({ indexed }) => indexed).length;

  console.log(
    `[district-index] 구 페이지 색인 판정 (가이드 없는 구 기준: 혜택 ${HUB_INDEX_MIN_BENEFITS}건 이상 + 소개 문장) index ${indexedCount} / noindex ${verdicts.length - indexedCount}\n${lines.join("\n")}`,
  );
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const { pages, districtVerdicts } = await getSitemapPages();
  logDistrictVerdicts(districtVerdicts);
  return pages.map(toSitemapEntry);
}
