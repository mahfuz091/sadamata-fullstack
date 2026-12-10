"use server";

import { auth } from "@/auth";
import { revalidatePath } from "next/cache";
import { createProductReview } from "@/lib/reviews";

export async function submitProductReview(payload = {}) {
  const session = await auth();

  if (!session?.user?.id) {
    return { ok: false, error: "Please login to review this product." };
  }

  try {
    const { review, publicProductId } = await createProductReview({
      ...payload,
      userId: session.user.id,
    });

    revalidatePath(`/products/${publicProductId}`);
    revalidatePath("/orders");

    return { ok: true, review };
  } catch (err) {
    return { ok: false, error: err?.message || "Something went wrong" };
  }
}
