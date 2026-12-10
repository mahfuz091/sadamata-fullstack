import { ok, readJson, withApi } from "@/lib/api";
import { ApiError } from "@/lib/apiError";
import { buildCartTotals } from "@/lib/cartTotals";
import { getPartialPaymentRule } from "@/lib/partialPaymentRule";
import { resolvePartialPercent, splitAmount } from "@/lib/partialPayment";

export const dynamic = "force-dynamic";

export async function POST(req) {
  return withApi(req, async () => {
    const body = await readJson(req);

    if (!Array.isArray(body.items) || body.items.length === 0) {
      throw new ApiError("Cart is empty", 400, "EMPTY_CART");
    }

    const totals = await buildCartTotals({
      items: body.items,
      couponCode: body.couponCode,
      reprice: true,
    });

    const percent = resolvePartialPercent(await getPartialPaymentRule());
    const option = body.paymentOption === "PARTIAL" && percent ? "PARTIAL" : "FULL";
    const { payableNow, dueNow } = splitAmount(totals.grand, option, percent);

    return ok(req, {
      currency: "BDT",
      ...totals,
      partialPayment: {
        available: Boolean(percent),
        percent: percent || 0,
        option,
        payableNow,
        dueNow,
      },
    });
  });
}
