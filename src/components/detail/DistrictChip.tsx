import Link from "@/components/SiteLink";
import { getDistrictByName } from "@/lib/districts";

const chipClassName = "rounded-full bg-gray-100 px-3 py-1 text-sm font-semibold text-gray-600";

// 서울 25개 구 이름이면 그 구 페이지로 링크하고, "서울특별시"처럼 구 이름이 아닌 값은 글자만 보인다.
export default function DistrictChip({ name }: { name: string }) {
  const district = getDistrictByName(name);

  if (!district) {
    return <span className={chipClassName}>{name}</span>;
  }

  return (
    <Link
      href={`/districts/${district.slug}`}
      className={`${chipClassName} transition-colors hover:bg-sky-100 hover:text-sky-700`}
    >
      {name}
    </Link>
  );
}
