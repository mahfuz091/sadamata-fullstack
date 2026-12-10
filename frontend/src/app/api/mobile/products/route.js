import { ok, withApi } from "@/lib/api";
import { asInt } from "@/lib/validate";
import { searchProducts } from "@/app/actions/search/search.actions";

export const dynamic = "force-dynamic";

export async function GET(req) {
  return withApi(req, async () => {
    const { searchParams } = new URL(req.url);

    const result = await searchProducts({
      q: searchParams.get("q") || undefined,
      slug: searchParams.get("slug") || undefined,
      brandId: searchParams.get("brandId") || undefined,
      minPrice: searchParams.get("minPrice") || undefined,
      maxPrice: searchParams.get("maxPrice") || undefined,
      color: searchParams.get("color") || undefined,
      fitType: searchParams.get("fitType") || undefined,
      tag: searchParams.get("tag") || undefined,
      sort: searchParams.get("sort") || "relevance",
      pageSize: asInt(searchParams.get("pageSize"), { min: 1, max: 48, fallback: 12 }),
      cursor: searchParams.get("cursor") || undefined,
    });

    return ok(req, result);
  });
}
