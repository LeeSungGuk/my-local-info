export const ALL_FIELDS = "전체 분야";
export const ALL_DISTRICTS = "전체 지역";

export interface BenefitFacetShape {
  field: string;
  district: string;
}

export interface FacetOption {
  label: string;
  count: number;
}

export interface BenefitFacets {
  total: number;
  fields: FacetOption[];
  districts: FacetOption[];
}

export interface BenefitCatalog<T> extends BenefitFacets {
  district: string;
  results: T[];
}

function sortedLabels(values: string[]) {
  return Array.from(new Set(values)).sort((a, b) => a.localeCompare(b, "ko"));
}

// 분야 칩의 수는 고른 지역 안에서, 지역 칩의 수는 고른 분야 안에서 센다. 목록에 없는 지역은 전체 지역으로 본다.
export function buildBenefitCatalog<T extends BenefitFacetShape>(
  benefits: T[],
  selection: { field: string; district: string },
): BenefitCatalog<T> {
  const fieldLabels = sortedLabels(benefits.map((benefit) => benefit.field));
  const districtLabels = sortedLabels(benefits.map((benefit) => benefit.district));
  const district = districtLabels.includes(selection.district) ? selection.district : ALL_DISTRICTS;
  const matchesField = (benefit: T, field: string) => field === ALL_FIELDS || benefit.field === field;
  const matchesDistrict = (benefit: T, value: string) => value === ALL_DISTRICTS || benefit.district === value;
  const countWhere = (predicate: (benefit: T) => boolean) => benefits.filter(predicate).length;

  return {
    total: benefits.length,
    fields: [ALL_FIELDS, ...fieldLabels].map((label) => ({
      label,
      count: countWhere((benefit) => matchesField(benefit, label) && matchesDistrict(benefit, district)),
    })),
    districts: [ALL_DISTRICTS, ...districtLabels].map((label) => ({
      label,
      count: countWhere((benefit) => matchesDistrict(benefit, label) && matchesField(benefit, selection.field)),
    })),
    district,
    results: benefits.filter(
      (benefit) => matchesField(benefit, selection.field) && matchesDistrict(benefit, district),
    ),
  };
}
