// src/app/actions/payment/payment.actions.js
"use server";

import { createOrderAndPaymentSession } from "@/lib/checkout";
import { requireSessionUserId } from "@/lib/session";

export async function createCheckoutSession(payload = {}) {
  const { userId } = payload || {};

  // A client-supplied userId may only be used for the signed-in account.
  // Guest checkout (no userId) is unaffected.
  if (userId) await requireSessionUserId(userId);

  return createOrderAndPaymentSession({
    ...payload,
    reprice: false,
    channel: "web",
  });
}
