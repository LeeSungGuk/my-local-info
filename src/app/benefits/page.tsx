import BenefitsListPage from "@/components/BenefitsListPage";
import { BENEFIT_LIST_PAGES, buildListPageMetadata } from "@/lib/list-pagination";
import { getAllBenefits } from "@/lib/public-benefits";

export const metadata = buildListPageMetadata(BENEFIT_LIST_PAGES, 1);

export default async function BenefitsPage() {
  return <BenefitsListPage benefits={await getAllBenefits()} currentPage={1} />;
}
