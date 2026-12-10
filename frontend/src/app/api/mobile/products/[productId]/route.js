import { fail, ok, withApi } from "@/lib/api";
import {
  getProductSalesRank,
  getProductsByProductId,
} from "@/app/actions/product/product.actions";

export const dynamic = "force-dynamic";

export async function GET(req, { params }) {
  return withApi(req, async () => {
    const { productId } = await params;
    const result = await getProductsByProductId(decodeURIComponent(productId));

    if (!result.found || !result.item) {
      return fail(req, "Product not found", 404, "NOT_FOUND");
    }

    const salesRank = await getProductSalesRank(result.item.id);
    return ok(req, { ...result.item, salesRank });
  });
}
