import type { Metadata } from "next";
import Link from "@/components/SiteLink";
import { notFound } from "next/navigation";
import FoodGuideCover from "@/components/design/FoodGuideCover";
import FoodIntentCard from "@/components/food/FoodIntentCard";
import FoodPlaceCard from "@/components/food/FoodPlaceCard";
import FoodSourceNotice from "@/components/food/FoodSourceNotice";
import { getGuidedDistrictBySlug } from "@/lib/districts";
import {
  getAllFoodPlaces,
  getFoodDistrictEditorialBySlug,
  getFoodIndex,
  getFoodIntentsByDistrict,
  getFoodPlaceMapSearchUrl,
  selectDistrictFoodPlaces,
} from "@/lib/food";
import { formatMessage } from "@/lib/i18n-messages";
import { buildLocalizedPageMetadata } from "@/lib/i18n-pages";
import { getOtherFoodDistricts } from "@/lib/i18n-sources";
import {
  FOOD_EDITORIAL_FIELDS,
  FOOD_INTENT_FIELDS,
  getLocaleView,
  localizeFields,
  localizeFoodPlaces,
  localizeItems,
} from "@/lib/i18n-view";

// "/districts/jongno/food/" → 종로구
function districtFromPath(koreanPath: string) {
  return getGuidedDistrictBySlug(koreanPath.split("/").filter(Boolean)[1] ?? "");
}

export function buildDistrictFoodMetadata(localeCode: string, koreanPath: string): Metadata {
  const district = districtFromPath(koreanPath);

  if (!district) {
    return {};
  }

  const { t, ts } = getLocaleView(localeCode);
  const name = ts(district.name);
  return buildLocalizedPageMetadata(localeCode, koreanPath, {
    title: formatMessage(t("food.districtMetaTitle"), { district: name }),
    description: formatMessage(t("food.districtMetaDescription"), { district: name }),
  });
}

// 구별 먹거리 페이지(/districts/{구}/food/). 한국어 경로와 외국어 경로가 함께 쓴다.
// 외국어판은 그 구의 먹거리 글이 모두 번역됐을 때만 만들고(i18n-pages.ts), 음식점 후보는 번역된 곳만 보여 준다.
export default async function DistrictFoodView({ localeCode, koreanPath }: { localeCode: string; koreanPath: string }) {
  const district = districtFromPath(koreanPath);

  if (!district) {
    notFound();
  }

  const L = getLocaleView(localeCode);
  const { t, ts } = L;
  const name = ts(district.name);
  const intents = localizeItems(localeCode, getFoodIntentsByDistrict(district.slug), FOOD_INTENT_FIELDS);
  const sourceEditorial = getFoodDistrictEditorialBySlug(district.slug);
  const editorial = sourceEditorial && localizeFields(localeCode, sourceEditorial, FOOD_EDITORIAL_FIELDS);
  const foodIndex = await getFoodIndex();
  const allPlaces = await getAllFoodPlaces();
  const localizedPlaces = localizeFoodPlaces(localeCode, allPlaces);
  const places = selectDistrictFoodPlaces(
    localizedPlaces ? allPlaces.filter((place) => localizedPlaces.has(place.id)) : allPlaces,
    district.name,
  );
  const otherDistricts = getOtherFoodDistricts(district);
  const coverArea = editorial?.routeHints[0] || district.guide.nearbyAreas.map(ts).join(" · ");
  const count = (value: number) => value.toLocaleString(L.isKorean ? "ko-KR" : L.langTag);

  return (
    <div className="site-page min-h-screen">
      <div className="mx-auto max-w-6xl px-5 pt-8 sm:px-6">
        <nav aria-label={t("food.districtNavLabel")} className="flex flex-wrap items-center gap-x-5">
          <Link href={L.href("/food")} className="section-link"><span aria-hidden="true">←</span>{` ${t("food.allGuides")}`}</Link>
          {L.isKorean ? (
            <Link href={`/districts/${district.slug}`} className="section-link">{district.name} 나들이 가이드 <span aria-hidden="true">→</span></Link>
          ) : (
            <Link href={L.href(`/districts/${district.slug}`)} className="section-link">
              {`${formatMessage(t("food.districtGuideLink"), { district: name })} `}
              <span aria-hidden="true">→</span>
            </Link>
          )}
        </nav>
      </div>

      <section className="food-district-hero" aria-labelledby="district-food-title">
        <div>
          {L.isKorean ? (
            <h1 id="district-food-title" className="food-district-title">
              {district.name}에서,<br /><span className="hero-gradient">{t("food.districtHeroLine2")}</span>
            </h1>
          ) : (
            <h1 id="district-food-title" className="food-district-title">
              {formatMessage(t("food.districtHeroLine1"), { district: name })}
              <br /><span className="hero-gradient">{t("food.districtHeroLine2")}</span>
            </h1>
          )}
          <p className="mt-6 max-w-xl text-sm leading-8 text-slate-600 sm:text-base">{ts(district.guide.summary)}</p>
          <p className="mt-2 max-w-xl text-sm leading-8 text-slate-500">
            {t("food.districtIntroLine1")}{" "}<br className="hidden sm:block" />
            {t("food.districtIntroLine2")}
          </p>
          <div className="mt-7 flex flex-wrap gap-3">
            <a href="#district-food-places" className="button-primary">{`${t("food.viewPlaces")} `}<span aria-hidden="true">↓</span></a>
            <a href="#district-food-intents" className="button-secondary">{t("food.intentSearch")}</a>
          </div>
        </div>
        <div className="food-district-cover">
          <FoodGuideCover districtSlug={district.slug} districtName={name} area={coverArea} tagline={t("food.coverTagline")} />
        </div>
      </section>

      {editorial ? (
        <section className="home-section" aria-labelledby="district-editorial-title">
          <div className="food-editorial-note">
            <div>
              <p className="mt-3 text-lg font-bold tracking-tight">{t("food.editorialLabel")}</p>
            </div>
            <div>
              <h2 id="district-editorial-title" className="text-xl font-bold leading-8 tracking-tight text-slate-950 sm:text-2xl">{editorial.title}</h2>
              <p className="mt-5 text-sm leading-8 text-slate-600 sm:text-base">{editorial.description}</p>
              <div className="mt-5 flex flex-wrap gap-2">
                {editorial.routeHints.map((hint) => <span key={hint} className="rounded-full border border-slate-200 px-3 py-1.5 text-xs text-slate-600">{hint}</span>)}
              </div>
            </div>
          </div>
        </section>
      ) : null}

      <section id="district-food-places" className="home-section" aria-labelledby="district-places-title">
        <div className="home-section-top">
          <div>
            {L.isKorean ? (
              <h2 id="district-places-title" className="section-heading">{district.name} 음식점 후보</h2>
            ) : (
              <h2 id="district-places-title" className="section-heading">
                {formatMessage(t("food.districtPlacesHeading"), { district: name })}
              </h2>
            )}
            <p className="mt-3 max-w-2xl text-sm leading-7 text-slate-500">
              {t("food.districtPlacesIntro")}
            </p>
          </div>
          {places.length > 0 ? (
            <span className="food-count">
              {L.isKorean ? [count(places.length), "곳"] : formatMessage(t("food.placeCount"), { count: count(places.length) })}
            </span>
          ) : null}
        </div>
        {places.length > 0 ? (
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {places.map((place) =>
              localizedPlaces ? (
                <FoodPlaceCard
                  key={place.id}
                  place={localizedPlaces.get(place.id) ?? place}
                  localeCode={localeCode}
                  mapHref={getFoodPlaceMapSearchUrl(place)}
                />
              ) : (
                <FoodPlaceCard key={place.id} place={place} />
              ),
            )}
          </div>
        ) : (
          <div className="food-empty-state">
            <h3 className="text-xl font-bold text-slate-950">{t("food.districtPlacesEmptyTitle")}</h3>
            <p className="mt-3 text-sm leading-7 text-slate-600">{t("food.districtPlacesEmptyBody")}</p>
          </div>
        )}
      </section>

      <section id="district-food-intents" className="home-section" aria-labelledby="district-intents-title">
        <div className="home-section-top">
          <div>
            <h2 id="district-intents-title" className="section-heading">{t("food.intentSearch")}</h2>
            <p className="mt-3 text-sm leading-7 text-slate-500">{t("food.districtIntentsIntro")}</p>
          </div>
        </div>
        {intents.length > 0 ? (
          <div className="grid gap-x-8 gap-y-5 md:grid-cols-2 xl:grid-cols-3">
            {intents.map((intent) => <FoodIntentCard key={intent.id} intent={intent} localeCode={localeCode} />)}
          </div>
        ) : (
          <div className="food-empty-state">
            <h3 className="text-xl font-bold text-slate-950">{t("food.intentsEmptyTitle")}</h3>
            <p className="mt-3 text-sm leading-7 text-slate-600">{t("food.intentsEmptyBody")}</p>
          </div>
        )}
      </section>

      <div className="home-section"><FoodSourceNotice source={foodIndex.source} localeCode={localeCode} /></div>

      <section className="home-section" aria-labelledby="other-food-districts-title">
        <div className="home-section-top">
          <div>
            <h2 id="other-food-districts-title" className="section-heading">{t("food.otherDistrictsHeading")}</h2>
          </div>
          <Link href={L.href("/food#district-guides")} className="section-link">{`${t("food.allGuidesShort")} `}<span aria-hidden="true">→</span></Link>
        </div>
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
          {otherDistricts.map((item) => (
            <Link key={item.slug} href={L.href(`/districts/${item.slug}/food`)} className="editorial-card group">
              <FoodGuideCover
                districtSlug={item.slug}
                districtName={ts(item.name)}
                area={ts(item.guide.nearbyAreas[0])}
                tagline={t("food.coverTagline")}
              />
              <div className="mt-4 flex min-h-11 items-center justify-between text-sm font-bold text-slate-700 group-hover:text-sky-800">
                {ts(item.name)}<span aria-hidden="true">→</span>
              </div>
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}
