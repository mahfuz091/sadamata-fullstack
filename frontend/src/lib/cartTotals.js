import prisma from "@/lib/prisma";

export const COUPONS = { SAVE10: 0.1, SAVE20: 0.2, WELCOME5: 0.05 };

const toNum = (value) => (Number.isFinite(Number(value)) ? Number(value) : 0);
const MAX_QUANTITY = 99;

export function normalizeItems(raw = [], { requirePrice = true } = {}) {
  return raw
    .map((item) => {
      const unitPrice =
        [item.unitPrice, item.price, item.amount, item.total, item.newPrice, item.salePrice]
          .map(toNum)
          .find((value) => value > 0) || 0;
      const quantity =
        [item.quantity, item.qty, item.count]
          .map((value) => Math.max(0, toNum(value)))
          .find((value) => value > 0) || 0;

      return {
        productId: item.productId ?? item.id ?? null,
        productTitle: String(item.title || "Item"),
        unitPrice,
        quantity,
        color: item.color || null,
        size: item.size || null,
        fit: item.fit || null,
      };
    })
    .filter(
      (item) => item.quantity > 0 && (!requirePrice || item.unitPrice > 0)
    );
}

export function computeTotals(items, couponCode) {
  const subtotal = items.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0);
  const rate = COUPONS[couponCode] || 0;
  const discount = subtotal * rate;
  // Kept for the order record; the web checkout never charged it and neither do we.
  const tax = subtotal * 0.1;
  const shippingFee = 0;
  const grand = subtotal - discount + shippingFee;
  return { subtotal, discount, tax, shippingFee, grand, rate };
}

/**
 * Replaces every line's price and title with the values stored on Product and
 * drops lines whose product or color/fit variant is no longer sellable.
 */
export async function repriceItems(items = []) {
  const ids = [...new Set(items.map((item) => item.productId).filter(Boolean).map(String))];

  if (!ids.length) {
    return {
      items: [],
      removed: items.map(({ productId, productTitle }) => ({ productId, productTitle })),
    };
  }

  const products = await prisma.product.findMany({
    where: { id: { in: ids }, isActive: true, visibility: true },
    select: {
      id: true,
      title: true,
      price: true,
      variants: {
        where: { isActive: true },
        select: { color: true, fitType: true },
      },
    },
  });
  const productById = new Map(products.map((product) => [product.id, product]));

  const priced = [];
  const removed = [];

  for (const item of items) {
    const product = item.productId ? productById.get(String(item.productId)) : null;
    if (!product) {
      removed.push({ productId: item.productId, productTitle: item.productTitle });
      continue;
    }

    const hasVariant = product.variants.some(
      (variant) =>
        (!item.color || variant.color === item.color) &&
        (!item.fit || variant.fitType === item.fit)
    );

    if (!hasVariant) {
      removed.push({ productId: item.productId, productTitle: product.title });
      continue;
    }

    priced.push({
      ...item,
      productId: product.id,
      productTitle: product.title,
      unitPrice: Number(product.price),
      quantity: Math.min(MAX_QUANTITY, Math.max(1, item.quantity)),
    });
  }

  return { items: priced, removed };
}

export async function buildCartTotals({ items, couponCode, reprice = false } = {}) {
  // A re-priced cart may legitimately arrive without a client price.
  const normalized = normalizeItems(items, { requirePrice: !reprice });
  const { items: priced, removed } = reprice
    ? await repriceItems(normalized)
    : { items: normalized, removed: [] };
  const code = String(couponCode || "").toUpperCase();
  const totals = computeTotals(priced, code);

  return { items: priced, removed, couponCode: code, ...totals };
}
