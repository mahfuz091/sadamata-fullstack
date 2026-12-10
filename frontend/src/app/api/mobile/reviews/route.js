import { ok, readForm, withApi } from "@/lib/api";
import { ApiError } from "@/lib/apiError";
import { rateLimit } from "@/lib/rateLimit";
import { requireMobileUser } from "@/lib/mobileAuth";
import { createProductReview } from "@/lib/reviews";
import { asString } from "@/lib/validate";

export const dynamic = "force-dynamic";

export async function POST(req) {
  return withApi(req, async () => {
    const viewer = await requireMobileUser(req);
    rateLimit(req, "review:create", {
      max: 10,
      windowMs: 60 * 60 * 1000,
      extra: viewer.id,
    });

    const form = await readForm(req);
    const media = form.get("media");

    if (!form.get("productId") || !form.get("orderItemId")) {
      throw new ApiError("productId and orderItemId are required", 400, "VALIDATION_ERROR");
    }

    const { review } = await createProductReview({
      userId: viewer.id,
      productId: asString(form.get("productId"), 64),
      orderItemId: asString(form.get("orderItemId"), 64),
      rating: Number(form.get("rating")),
      comment: asString(form.get("comment"), 2000),
      mediaFile: media && typeof media !== "string" && media.size ? media : null,
    });

    return ok(req, { review }, 201);
  });
}
