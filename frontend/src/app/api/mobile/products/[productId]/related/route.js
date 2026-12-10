import { fail, ok, withApi } from "@/lib/api";
import { asInt } from "@/lib/validate";
import {
  getProductsByProductId,
  getRelatedProducts,
} from "@/app/actions/product/product.actions";

export const dynamic = "force-dynamic";

export async function GET(req, { params }) {
  return withApi(req, async () => {
    const { productId } = await params;
    const { searchParams } = new URL(req.url);

    const result = await getProductsByProductId(decodeURIComponent(productId));
    if (!result.found || !result.item) {
      return fail(req, "Product not found", 404, "NOT_FOUND");
    }

    const items = await getRelatedProducts({
      excludeId: result.item.id,
      brandId: result.item.brandId || null,
      userId: result.item.userId || null,
      limit: asInt(searchParams.get("limit"), { min: 1, max: 24, fallback: 8 }),
    });

    return ok(req, { items });
  });
}
