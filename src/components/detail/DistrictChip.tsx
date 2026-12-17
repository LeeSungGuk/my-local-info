import Link from "@/components/SiteLink";
import { getDistrictByName } from "@/lib/districts";
import { DEFAULT_LOCALE } from "@/lib/i18n-locales";
import { getLocaleView } from "@/lib/i18n-view";

const chipClassName = "rounded-full bg-gray-100 px-3 py-1 text-sm font-semibold text-gray-600";

// 서울 25개 구 이름이면 그 구 페이지로 링크하고, "서울특별시"처럼 구 이름이 아닌 값은 글자만 보인다.
// 외국어판은 이름을 번역하고 그 언어의 구 페이지가 있으면 그리로 링크한다.
export default function DistrictChip({ name, localeCode = DEFAULT_LOCALE }: { name: string; localeCode?: string }) {
  const district = getDistrictByName(name);
  const { ts, href } = getLocaleView(localeCode);

  if (!district) {
    return <span className={chipClassName}>{ts(name)}</span>;
  }

  return (
    <Link
      href={href(`/districts/${district.slug}`)}
      className={`${chipClassName} transition-colors hover:bg-sky-100 hover:text-sky-700`}
    >
      {ts(name)}
    </Link>
  );
}
