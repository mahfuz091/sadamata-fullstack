import { fail, ok, withApi } from "@/lib/api";
import { asArray, asInt } from "@/lib/validate";
import { getProductsByCategorySlug } from "@/app/actions/product/product.actions";

export const dynamic = "force-dynamic";

export async function GET(req, { params }) {
  return withApi(req, async () => {
    const { slug } = await params;
    const { searchParams } = new URL(req.url);

    const result = await getProductsByCategorySlug({
      slug: decodeURIComponent(slug),
      page: asInt(searchParams.get("page"), { min: 1, fallback: 1 }),
      pageSize: asInt(searchParams.get("pageSize"), { min: 1, max: 48, fallback: 24 }),
      q: searchParams.get("q") || "",
      brandId: searchParams.get("brandId") || null,
      fitType: asArray(searchParams.get("fitType"))
        .map((value) => String(value).toUpperCase())
        .filter(Boolean),
      colors: asArray(searchParams.get("colors")),
      sort: searchParams.get("sort") || "newest",
    });

    if (!result.found) {
      return fail(req, "Category not found", 404, "NOT_FOUND");
    }

    return ok(req, result);
  });
}
