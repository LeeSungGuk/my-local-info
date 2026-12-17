import type { Metadata } from "next";
import BenefitsListPage from "@/components/BenefitsListPage";
import { BENEFIT_LIST_PAGES, buildListPageMetadata, getExtraPageNumbers } from "@/lib/list-pagination";
import { getAllBenefits } from "@/lib/public-benefits";

interface PageProps {
  params: Promise<{ page: string }>;
}

export const dynamicParams = false;

export async function generateStaticParams() {
  const benefits = await getAllBenefits();
  return getExtraPageNumbers(BENEFIT_LIST_PAGES, benefits.length).map((page) => ({ page: String(page) }));
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { page } = await params;
  return buildListPageMetadata(BENEFIT_LIST_PAGES, Number(page));
}

export default async function BenefitsListPageN({ params }: PageProps) {
  const { page } = await params;
  return <BenefitsListPage benefits={await getAllBenefits()} currentPage={Number(page)} />;
}
