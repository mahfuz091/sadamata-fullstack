import prisma from "@/lib/prisma";
import { ok, withApi } from "@/lib/api";
import { chooseBrandOrderBy, PUBLIC_BRAND_SELECT } from "@/lib/brandQuery";
import { toPublicBrandCard } from "@/lib/brandView";
import { asInt, asString } from "@/lib/validate";
import { getBrandsByCategorySlug } from "@/app/actions/brand/brand.actions";

export const dynamic = "force-dynamic";

export async function GET(req) {
  return withApi(req, async () => {
    const { searchParams } = new URL(req.url);
    const categorySlug = asString(searchParams.get("categorySlug"), 120);

    if (categorySlug) {
      const result = await getBrandsByCategorySlug({
        slug: categorySlug,
        page: asInt(searchParams.get("page"), { min: 1, fallback: 1 }),
        pageSize: asInt(searchParams.get("pageSize"), { min: 1, max: 48, fallback: 24 }),
        q: searchParams.get("q") || "",
        sort: searchParams.get("sort") || "newest",
      });

      if (!result.found) {
        return ok(req, { found: false, items: [], total: 0, page: 1, pageSize: 0, totalPages: 1 });
      }

      return ok(req, {
        ...result,
        items: await Promise.all(result.items.map(toPublicBrandCard)),
      });
    }

    const page = asInt(searchParams.get("page"), { min: 1, fallback: 1 });
    const pageSize = asInt(searchParams.get("pageSize"), { min: 1, max: 48, fallback: 24 });
    const where = { isActive: true };

    const [total, brands] = await Promise.all([
      prisma.brand.count({ where }),
      prisma.brand.findMany({
        where,
        orderBy: chooseBrandOrderBy(searchParams.get("sort")),
        skip: (page - 1) * pageSize,
        take: pageSize,
        select: PUBLIC_BRAND_SELECT,
      }),
    ]);

    return ok(req, {
      found: true,
      page,
      pageSize,
      total,
      totalPages: Math.max(1, Math.ceil(total / pageSize)),
      items: await Promise.all(brands.map(toPublicBrandCard)),
    });
  });
}
