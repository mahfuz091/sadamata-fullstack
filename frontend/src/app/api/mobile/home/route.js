import prisma from "@/lib/prisma";
import { ok, withApi } from "@/lib/api";
import { toPublicBrandCard } from "@/lib/brandView";
import {
  getBestSellers,
  getFeaturedProducts,
  getNewArrivals,
  getProductsByCategorySlug,
} from "@/app/actions/product/product.actions";
import { getBrandsByCategorySlug } from "@/app/actions/brand/brand.actions";

export const dynamic = "force-dynamic";

const HOME_BRAND_CATEGORIES = ["music", "movies", "drama", "bangladesh"];
const MERCH_PRODUCT_CATEGORIES = ["music", "movies", "drama"];

async function brandSection(slug) {
  const result = await getBrandsByCategorySlug({ slug, pageSize: 8 });
  return {
    category: result.category,
    items: await Promise.all((result.items || []).map(toPublicBrandCard)),
  };
}

export async function GET(req) {
  return withApi(req, async () => {
    const [
      categories,
      featured,
      bestSellers,
      newArrivals,
      brandSections,
      productSections,
    ] = await Promise.all([
      prisma.productCategory.findMany({
        where: { isActive: true },
        orderBy: [{ sortOrder: "asc" }, { createdAt: "desc" }],
        select: { id: true, name: true, slug: true, sortOrder: true },
      }),
      getFeaturedProducts({ pageSize: 8 }),
      getBestSellers({ pageSize: 8 }),
      getNewArrivals({ pageSize: 8 }),
      Promise.all(HOME_BRAND_CATEGORIES.map(brandSection)),
      Promise.all(
        MERCH_PRODUCT_CATEGORIES.map((slug) =>
          getProductsByCategorySlug({ slug, pageSize: 8 })
        )
      ),
    ]);

    return ok(req, {
      categories,
      featured: featured.items,
      bestSellers: bestSellers.items,
      newArrivals: newArrivals.items,
      brands: Object.fromEntries(
        HOME_BRAND_CATEGORIES.map((slug, index) => [slug, brandSections[index]])
      ),
      productsByCategory: Object.fromEntries(
        MERCH_PRODUCT_CATEGORIES.map((slug, index) => [
          slug,
          productSections[index].items,
        ])
      ),
    });
  });
}
