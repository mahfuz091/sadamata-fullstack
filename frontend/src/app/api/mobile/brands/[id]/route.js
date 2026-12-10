import { fail, ok, withApi } from "@/lib/api";
import { asInt } from "@/lib/validate";
import { optionalMobileUser } from "@/lib/mobileAuth";
import { getFollowStatus, getFollowerCount } from "@/lib/follow";
import {
  getBrandBySlug,
  getProductsByBrandId,
} from "@/app/actions/brand/brand.actions";

export const dynamic = "force-dynamic";

// `id` accepts either the brandSlug or the brand id (getBrandBySlug falls back).
export async function GET(req, { params }) {
  return withApi(req, async () => {
    const { id } = await params;
    const brand = await getBrandBySlug(decodeURIComponent(id));

    if (!brand) {
      return fail(req, "Brand not found", 404, "NOT_FOUND");
    }

    const { searchParams } = new URL(req.url);
    const page = asInt(searchParams.get("page"), { min: 1, fallback: 1 });
    const pageSize = asInt(searchParams.get("pageSize"), { min: 1, max: 48, fallback: 24 });

    const [products, viewer] = await Promise.all([
      getProductsByBrandId(brand.id, { page, pageSize }),
      optionalMobileUser(req),
    ]);

    const [isFollowing, followerCount] = await Promise.all([
      viewer ? getFollowStatus(viewer.id, brand.id) : false,
      getFollowerCount(brand.id),
    ]);

    return ok(req, {
      brand,
      products: products.items,
      page: products.page,
      pageSize: products.pageSize,
      total: products.total,
      totalPages: products.totalPages,
      isFollowing,
      followerCount,
    });
  });
}
