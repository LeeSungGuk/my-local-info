import assert from "node:assert/strict";
import test from "node:test";
import { ALL_DISTRICTS, ALL_FIELDS, buildBenefitCatalog } from "./benefit-catalog.ts";

const benefits = [
  { id: "a", field: "보육·교육", district: "강남구" },
  { id: "b", field: "보육·교육", district: "종로구" },
  { id: "c", field: "주거·자립", district: "강남구" },
  { id: "d", field: "고용·창업", district: "서울특별시" },
];

const counts = (options: { label: string; count: number }[]) =>
  Object.fromEntries(options.map((option) => [option.label, option.count]));

test("전체 선택이면 모든 혜택과 분야·지역별 수를 돌려준다", () => {
  const catalog = buildBenefitCatalog(benefits, { field: ALL_FIELDS, district: ALL_DISTRICTS });

  assert.equal(catalog.total, 4);
  assert.deepEqual(catalog.results, benefits);
  assert.deepEqual(catalog.fields.map((option) => option.label), [ALL_FIELDS, "고용·창업", "보육·교육", "주거·자립"]);
  assert.deepEqual(counts(catalog.districts), { [ALL_DISTRICTS]: 4, 강남구: 2, 서울특별시: 1, 종로구: 1 });
});

test("분야 수는 고른 지역 안에서, 지역 수는 고른 분야 안에서 센다", () => {
  const catalog = buildBenefitCatalog(benefits, { field: "보육·교육", district: "강남구" });

  assert.deepEqual(catalog.results.map((benefit) => benefit.id), ["a"]);
  assert.deepEqual(counts(catalog.fields), { [ALL_FIELDS]: 2, "고용·창업": 0, "보육·교육": 1, "주거·자립": 1 });
  assert.deepEqual(counts(catalog.districts), { [ALL_DISTRICTS]: 2, 강남구: 1, 서울특별시: 0, 종로구: 1 });
});

test("목록에 없는 지역 값은 전체 지역으로 연다", () => {
  const catalog = buildBenefitCatalog(benefits, { field: ALL_FIELDS, district: "없는구" });

  assert.equal(catalog.district, ALL_DISTRICTS);
  assert.equal(catalog.results.length, 4);
});
