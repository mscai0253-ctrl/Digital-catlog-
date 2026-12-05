import { NextRequest, NextResponse } from "next/server";
import {
  getPublicBusinessProfile,
  getPublicCategories,
  getPublicCurrentPriceList,
  getPublicProducts,
} from "@/lib/catalog-data";

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const q = searchParams.get("q") ?? "";
    const categorySlug = searchParams.get("category") ?? "";
    const sort = searchParams.get("sort") ?? "featured";

    const [business, categories, products, priceList] = await Promise.all([
      getPublicBusinessProfile(),
      getPublicCategories(),
      getPublicProducts({ q, categorySlug, sort }),
      getPublicCurrentPriceList(),
    ]);

    return NextResponse.json(
      {
        business,
        categories,
        products,
        priceList,
      },
      {
        headers: {
          "Cache-Control": "no-store, max-age=0",
        },
      }
    );
  } catch (err) {
    console.error("Public catalog fetch failed:", err instanceof Error ? err.message : "unknown");
    return NextResponse.json(
      { error: "Unable to load catalog right now." },
      { status: 500 }
    );
  }
}
