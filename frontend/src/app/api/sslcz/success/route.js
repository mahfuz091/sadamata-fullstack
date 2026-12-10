// app/api/sslcz/success/route.js
import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { settleOrderEarnings } from "@/lib/settlement";
import { validateWithSslcz } from "@/lib/sslcz";
import { sendOrderConfirmation } from "@/lib/orderMail";
import { paidFromOrder } from "@/lib/partialPayment";

async function parseIncoming(req) {
  const url = new URL(req.url);
  const method = req.method || "GET";
  const ct = req.headers.get("content-type") || "";

  let payload = {};
  if (method === "POST") {
    payload = ct.includes("application/json")
      ? await req.json()
      : Object.fromEntries(await req.formData());
  }

  const v = payload || {};
  const qpTran = url.searchParams.get("tran") || url.searchParams.get("tran_id");
  const qpValA = url.searchParams.get("value_a");

  const tranId = String(v.tran_id || qpTran || "");
  const orderIdRaw = v.value_a ?? qpValA ?? null;
  const mobile = url.searchParams.get("m") === "1";

  return { v, payload, tranId, orderIdRaw, mobile };
}

export async function GET(req) { return handleSuccess(req); }
export async function POST(req) { return handleSuccess(req); }

async function handleSuccess(req) {
  try {
    const { v, payload: p, tranId, orderIdRaw, mobile } = await parseIncoming(req);
    let orderId = Number(orderIdRaw || 0);

    if (!tranId) {
      return NextResponse.json({ ok: false, error: "Missing tran_id (tran)" }, { status: 400 });
    }

    if (!orderId) {
      const found = await prisma.order.findFirst({ where: { tranId }, select: { id: true } });
      if (!found) {
        return NextResponse.json({ ok: false, error: "Could not resolve order by tran_id" }, { status: 404 });
      }
      orderId = found.id;
    }

    // SECURITY: never trust this callback. It is a plain GET/POST the browser is
    // redirected to, so anyone who knows (or guesses) a tran_id could hit it and
    // mark an order PAID without paying. Confirm the transaction with the gateway
    // first — same check /api/sslcz/success-bridge already performs.
    const valId = String(v?.val_id || "");
    const validation = await validateWithSslcz(valId);
    const isValid =
      validation?.status === "VALID" || validation?.status === "VALIDATED";

    if (!isValid) {
      console.warn(
        `[sslcz/success] rejected tran ${tranId}: validator returned ${validation?.status ?? "no response"}`,
      );
      await prisma.order.update({
        where: { id: orderId, tranId },
        data: {
          status: "FAILED",
          payment: {
            upsert: {
              create: { valId: valId || null, rawPayload: p },
              update: { valId: valId || null, rawPayload: p },
            },
          },
        },
      });

      if (mobile) {
        return NextResponse.redirect(
          `sadamata://payment/failed?reason=validation_failed&tran=${encodeURIComponent(tranId)}`,
          { status: 303 },
        );
      }

      const base = process.env.APP_BASE_URL || req.nextUrl.origin;
      return NextResponse.redirect(
        `${base}/payment-failed?reason=validation_failed`,
        { status: 303 },
      );
    }

    // Record what was actually collected (total minus whatever is still due).
    const orderAmount = await prisma.order.findUnique({
      where: { id: orderId },
      select: { grandTotal: true, dueAmount: true },
    });
    const paidAmount = paidFromOrder(orderAmount);

    // Mark paid + store payment payload
    await prisma.order.update({
      where: { id: orderId, tranId },
      data: {
        status: "PAID",
        paidAmount: paidAmount.toFixed(2),
        payment: {
          upsert: {
            create: {
              valId: v?.val_id ?? null,
              bankTranId: v?.bank_tran_id ?? null,
              cardType: v?.card_type ?? null,
              rawPayload: p,
            },
            update: {
              valId: v?.val_id ?? null,
              bankTranId: v?.bank_tran_id ?? null,
              cardType: v?.card_type ?? null,
              rawPayload: p,
            },
          },
        },
      },
    });

    // 💰 Settle earnings (idempotent because Sale.orderItemId is unique)
    await settleOrderEarnings(String(orderId));

    // Receipt to the buyer. Awaited so the mail is queued before the redirect,
    // but it resolves to a result object instead of throwing on SMTP failure.
    await sendOrderConfirmation(orderId);

    // The app opens the gateway in an auth session and catches this deep link.
    if (mobile) {
      return NextResponse.redirect(
        `sadamata://payment/success?tran=${encodeURIComponent(tranId)}`,
        { status: 303 },
      );
    }

    // Absolute redirect URL (fixes middleware error)
    const base = process.env.APP_BASE_URL || req.nextUrl.origin;
    const bridge = `${base}/success?tran=${encodeURIComponent(tranId)}`;
    return NextResponse.redirect(bridge, { status: 303 });
  } catch (err) {
    return NextResponse.json({ ok: false, error: err.message || "Server error" }, { status: 500 });
  }
}
