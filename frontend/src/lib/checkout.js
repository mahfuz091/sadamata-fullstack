import prisma from "@/lib/prisma";
import { initSslczSession } from "@/lib/sslcz";
import { normalizeBDPhone } from "@/utils/validation";
import { getPartialPaymentRule } from "@/lib/partialPaymentRule";
import { resolvePartialPercent, splitAmount } from "@/lib/partialPayment";
import { buildCartTotals } from "@/lib/cartTotals";
import { loadAddressForUser } from "@/lib/addresses";
import { ApiError } from "@/lib/apiError";

const DEFAULT_CITY = process.env.APP_DEFAULT_CITY || "Dhaka";
const DEFAULT_POSTCODE = process.env.APP_DEFAULT_POSTCODE || "1000";
const DEFAULT_COUNTRY = process.env.APP_DEFAULT_COUNTRY || "Bangladesh";

/**
 * Creates the PENDING order and opens an SSLCommerz session.
 * `userId` must already be authenticated by the caller (session or bearer token).
 */
export async function createOrderAndPaymentSession({
  items = [],
  couponCode,
  paymentOption,
  userId = null,
  addressId = null,
  guest = null,
  reprice = false,
  channel = "web",
} = {}) {
  // 1) Validate and price the cart
  const totals = await buildCartTotals({ items, couponCode, reprice });

  if (!Array.isArray(items) || items.length === 0 || totals.items.length === 0) {
    throw new ApiError(
      "Cart is empty or items missing price/quantity",
      400,
      "EMPTY_CART"
    );
  }

  const { items: priced, subtotal, discount, tax, shippingFee, grand, rate } = totals;
  const code = totals.couponCode;

  if (!(grand > 0)) {
    throw new ApiError(
      "Grand total must be greater than zero",
      400,
      "INVALID_TOTAL"
    );
  }

  // 2) Partial payment — the percentage always comes from the admin setting.
  const partialRule = await getPartialPaymentRule();
  const partialPercent = resolvePartialPercent(partialRule);
  const option =
    paymentOption === "PARTIAL" && partialPercent ? "PARTIAL" : "FULL";
  const { payableNow, dueNow } = splitAmount(grand, option, partialPercent);

  // 3) Resolve the shipping address (saved or guest)
  let address = null;
  let guestAddressId = null;

  if (userId) {
    address = await loadAddressForUser(userId, addressId);
  } else if (guest) {
    if (!guest.firstName || !guest.phone || !guest.address) {
      throw new ApiError(
        "Guest address information incomplete",
        400,
        "INVALID_ADDRESS"
      );
    }

    // The gateway rejects malformed cus_phone, so store it canonically.
    const guestPhone = normalizeBDPhone(guest.phone);
    if (!guestPhone) {
      throw new ApiError(
        "Enter a valid Bangladeshi mobile number (e.g. 01712345678)",
        400,
        "INVALID_PHONE"
      );
    }

    address = await prisma.guestAddress.create({
      data: {
        firstName: guest.firstName,
        lastName: guest.lastName || "",
        phone: guestPhone,
        email: guest.email || null,
        address: guest.address,
        zipCode: guest.zipCode || null,
      },
    });
    guestAddressId = address.id;
  } else {
    throw new ApiError(
      "No user or guest information provided",
      400,
      "INVALID_ADDRESS"
    );
  }

  const userRow = userId
    ? await prisma.user.findUnique({
        where: { id: userId },
        select: { email: true, name: true },
      })
    : null;

  const tranId = `tran_${Date.now()}_${Math.floor(Math.random() * 1e6)}`;

  const order = await prisma.order.create({
    data: {
      userId: userId || null,
      addressId: userId ? address.id : null,
      guestAddressId: userId ? null : guestAddressId,

      currency: "BDT",
      subtotal: subtotal.toFixed(2),
      discount: discount.toFixed(2),
      tax: tax.toFixed(2),
      shippingFee: shippingFee.toFixed(2),
      grandTotal: grand.toFixed(2),

      couponCode: code || null,
      couponRate: rate ? rate.toFixed(4) : null,

      status: "PENDING",
      tranId,
      paymentOption: option,
      paymentPercent: option === "PARTIAL" ? partialPercent.toFixed(2) : null,
      dueAmount: dueNow.toFixed(2),

      items: {
        create: priced.map((item) => ({
          productId: item.productId,
          productTitle: item.productTitle,
          unitPrice: item.unitPrice.toFixed(2),
          quantity: item.quantity,
          color: item.color,
          size: item.size,
          fitType: item.fit || null,
        })),
      },

      payment: { create: {} },
    },
    include: { items: true, payment: true },
  });

  // 4) Open the gateway session. The app asks for deep-link return URLs.
  const base = process.env.APP_BASE_URL;
  const mobileSuffix = channel === "mobile" ? "&m=1" : "";

  const resp = await initSslczSession({
    store_id: process.env.SSLCZ_STORE_ID,
    store_passwd: process.env.SSLCZ_STORE_PASSWORD,

    total_amount: payableNow.toFixed(2),
    currency: "BDT",
    tran_id: order.tranId,

    success_url: `${base}/api/sslcz/success?tran=${encodeURIComponent(
      tranId
    )}${mobileSuffix}`,
    fail_url: `${base}/api/sslcz/return/fail${channel === "mobile" ? "?m=1" : ""}`,
    cancel_url: `${base}/api/sslcz/return/cancel${channel === "mobile" ? "?m=1" : ""}`,
    ipn_url: `${base}/api/sslcz/ipn`,

    cus_name: `${address.firstName} ${address.lastName || ""}`.trim(),
    cus_email: address.email || userRow?.email || "customer@example.com",
    cus_add1: address.address,
    cus_city: DEFAULT_CITY,
    cus_postcode: address.zipCode || DEFAULT_POSTCODE,
    cus_country: DEFAULT_COUNTRY,
    cus_phone: address.phone,

    shipping_method: "NO",

    product_name: order.items
      .map((item) => item.productTitle)
      .slice(0, 3)
      .join(", "),

    product_category: "general",
    product_profile: "general",
    emi_option: "0",

    value_a: order.id,
    value_b: order.addressId || order.guestAddressId,
  });

  return {
    url: resp.GatewayPageURL,
    orderId: order.id,
    tranId: order.tranId,
  };
}
