import prisma from "@/lib/prisma";
import { fail, ok, withApi } from "@/lib/api";
import { ApiError } from "@/lib/apiError";
import { optionalMobileUser } from "@/lib/mobileAuth";
import {
  ORDER_INCLUDE,
  attachOrderImages,
  resolveImageUrl,
  serializeOrder,
} from "@/lib/orderSerialize";

export const dynamic = "force-dynamic";

/** Owners use their token; guests must pass the tranId returned at checkout. */
export async function GET(req, { params }) {
  return withApi(req, async () => {
    const { id } = await params;
    const viewer = await optionalMobileUser(req);
    const tranId = new URL(req.url).searchParams.get("tran");

    if (!viewer && !tranId) {
      throw new ApiError("Authentication required", 401, "UNAUTHORIZED");
    }

    const order = await prisma.order.findFirst({
      where: viewer ? { id, userId: viewer.id } : { id, tranId },
      include: ORDER_INCLUDE,
    });

    if (!order) {
      return fail(req, "Order not found", 404, "NOT_FOUND");
    }

    const { productImages, productLinks } = await attachOrderImages([order]);
    const paymentDetails = order.payment
      ? {
          valId: order.payment.valId ?? null,
          bankTranId: order.payment.bankTranId ?? null,
          cardType: order.payment.cardType ?? null,
        }
      : null;

    return ok(req, {
      order: {
        ...serializeOrder(order),
        payment: paymentDetails,
        addressImageUrl: await resolveImageUrl(order.address?.profileImage),
      },
      productImages,
      productLinks,
    });
  });
}
