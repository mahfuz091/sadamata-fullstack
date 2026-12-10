import prisma from "@/lib/prisma";
import { fail, ok, withApi } from "@/lib/api";
import { ApiError } from "@/lib/apiError";
import { optionalMobileUser } from "@/lib/mobileAuth";

export const dynamic = "force-dynamic";

/** Lightweight poll used after the payment gateway returns. */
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
      select: {
        id: true,
        tranId: true,
        status: true,
        paymentOption: true,
        paidAmount: true,
        dueAmount: true,
        grandTotal: true,
        updatedAt: true,
      },
    });

    if (!order) {
      return fail(req, "Order not found", 404, "NOT_FOUND");
    }

    return ok(req, {
      id: order.id,
      tranId: order.tranId,
      status: order.status,
      paymentOption: order.paymentOption,
      paidAmount: Number(order.paidAmount),
      dueAmount: Number(order.dueAmount),
      grandTotal: Number(order.grandTotal),
      updatedAt: order.updatedAt.toISOString(),
    });
  });
}
