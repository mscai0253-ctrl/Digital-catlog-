import type { Metadata } from "next";
import { PublicCatalogClient } from "@/components/PublicCatalogClient";
import {
  getPublicBusinessProfile,
  getPublicCategories,
  getPublicCurrentPriceList,
  getPublicProducts,
} from "@/lib/catalog-data";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const business = await getPublicBusinessProfile();
  const displayName = business.businessName.trim() || "Digital Product Catalog";
  return {
    title: displayName,
    description:
      business.tagline ||
      business.description.slice(0, 155) ||
      "Browse published products and submit product inquiries.",
  };
}

export default async function HomePage() {
  const [business, categories, products, priceList] = await Promise.all([
    getPublicBusinessProfile(),
    getPublicCategories(),
    getPublicProducts(),
    getPublicCurrentPriceList(),
  ]);

  return (
    <PublicCatalogClient
      initialBusiness={business}
      initialCategories={categories}
      initialProducts={products}
      initialPriceList={priceList}
    />
  );
}
