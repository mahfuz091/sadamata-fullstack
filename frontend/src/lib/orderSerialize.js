import prisma from "@/lib/prisma";
import { getPrivateUrl } from "@/lib/s3";

export const ORDER_INCLUDE = {
  address: true,
  guestAddress: true,
  payment: true,
  items: {
    orderBy: { id: "asc" },
    include: { ProductReview: true },
  },
};

export function serializeOrder(order) {
  return {
    ...order,
    subtotal: Number(order.subtotal),
    discount: Number(order.discount),
    tax: Number(order.tax),
    shippingFee: Number(order.shippingFee),
    grandTotal: Number(order.grandTotal),
    paidAmount: Number(order.paidAmount ?? 0),
    dueAmount: Number(order.dueAmount ?? 0),
    paymentOption: order.paymentOption ?? "FULL",
    createdAt: order.createdAt.toISOString(),
    updatedAt: order.updatedAt.toISOString(),
    items: order.items.map((item) => ({
      ...item,
      unitPrice: Number(item.unitPrice),
      ProductReview: item.ProductReview
        ? {
            ...item.ProductReview,
            createdAt: item.ProductReview.createdAt.toISOString(),
            updatedAt: item.ProductReview.updatedAt.toISOString(),
          }
        : null,
    })),
  };
}

export async function resolveImageUrl(imageKey) {
  if (!imageKey) return null;
  if (imageKey.startsWith("http") || imageKey.startsWith("/")) return imageKey;

  try {
    return await getPrivateUrl(imageKey, 3600);
  } catch {
    return null;
  }
}

export function getItemImageKey(item, product) {
  if (!product) return null;

  const matchingVariant = product.variants.find((variant) => {
    const colorMatches = item.color ? variant.color === item.color : true;
    const fitMatches = item.fitType ? variant.fitType === item.fitType : true;
    return colorMatches && fitMatches;
  });

  const matchingMockupVariant = product.Mockup?.variants.find((variant) => {
    const colorMatches = item.color ? variant.color === item.color : true;
    const fitMatches = item.fitType ? variant.fitType === item.fitType : true;
    return colorMatches && fitMatches;
  });

  return (
    matchingVariant?.frontImg ||
    matchingMockupVariant?.frontImg ||
    matchingVariant?.backImg ||
    matchingMockupVariant?.backImg ||
    product.frontDesign ||
    product.variants[0]?.frontImg ||
    product.Mockup?.variants[0]?.frontImg ||
    product.backDesign ||
    product.variants[0]?.backImg ||
    product.Mockup?.variants[0]?.backImg ||
    null
  );
}

/** Resolves per-order-item image URLs and public product links. */
export async function attachOrderImages(orders) {
  const productIds = [
    ...new Set(
      orders
        .flatMap((order) => order.items.map((item) => item.productId))
        .filter(Boolean)
    ),
  ];

  const products = productIds.length
    ? await prisma.product.findMany({
        where: { id: { in: productIds } },
        select: {
          id: true,
          productId: true,
          frontDesign: true,
          backDesign: true,
          variants: {
            select: { color: true, fitType: true, frontImg: true, backImg: true },
          },
          Mockup: {
            select: {
              variants: {
                where: { isVisible: true },
                select: { color: true, fitType: true, frontImg: true, backImg: true },
              },
            },
          },
        },
      })
    : [];

  const productById = new Map(products.map((product) => [product.id, product]));

  const imageEntries = await Promise.all(
    orders.flatMap((order) =>
      order.items.map(async (item) => {
        const product = item.productId ? productById.get(item.productId) : null;
        return [item.id, await resolveImageUrl(getItemImageKey(item, product))];
      })
    )
  );

  return {
    productImages: Object.fromEntries(
      imageEntries.filter(([, imageUrl]) => Boolean(imageUrl))
    ),
    productLinks: Object.fromEntries(
      products.map((product) => [product.id, product.productId])
    ),
  };
}
