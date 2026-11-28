"use server";

import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/requireRole";
import { notifyOrderStatus } from "@/lib/orderMail";

/**
 * Get orders with optional date filters
 * @param {Object} filters
 * @param {number} filters.year
 * @param {number} filters.month (1-12)
 * @param {number} filters.day (1-31)
 */

function serializeDecimal(value) {
  if (value === null || value === undefined) return value;
  return Number(value);
}

function serializeDate(value) {
  if (!value) return value;
  return value.toISOString();
}

function serializeSale(sale) {
  if (!sale) return null;
  return {
    ...sale,
    // Sale money columns are Float, but total is what the split was taken on
    total: serializeDecimal(sale.total),
    brandEarning: serializeDecimal(sale.brandEarning),
    merchantEarning: serializeDecimal(sale.merchantEarning),
    platformEarning: serializeDecimal(sale.platformEarning),
    createdAt: serializeDate(sale.createdAt),
    product: sale.product
      ? {
          ...sale.product,
          createdAt: serializeDate(sale.product.createdAt),
          updatedAt: serializeDate(sale.product.updatedAt),
        }
      : null,
  };
}

function serializeOrderItem(item) {
  return {
    ...item,
    unitPrice: serializeDecimal(item.unitPrice),
    Sale: serializeSale(item.Sale),
  };
}

function serializeOrder(order) {
  return {
    ...order,

    // 💰 order money
    subtotal: serializeDecimal(order.subtotal),
    discount: serializeDecimal(order.discount),
    tax: serializeDecimal(order.tax),
    shippingFee: serializeDecimal(order.shippingFee),
    grandTotal: serializeDecimal(order.grandTotal),
    couponRate: order.couponRate ? serializeDecimal(order.couponRate) : null,
    paidAmount: serializeDecimal(order.paidAmount),
    dueAmount: serializeDecimal(order.dueAmount),
    paymentPercent: order.paymentPercent
      ? serializeDecimal(order.paymentPercent)
      : null,

    // ⏱ dates
    createdAt: serializeDate(order.createdAt),
    updatedAt: serializeDate(order.updatedAt),
    settledAt: serializeDate(order.settledAt),

    // 📦 items (IMPORTANT FIX)
    items: order.items?.map(serializeOrderItem),

    // relations (safe)
    user: order.user,
    address: order.address,
    payment: order.payment,
  };
}
export async function getOrders(arg1 = null, arg2 = {}) {
  await requireRole(["ADMIN"]);
  try {
    // ✅ support both call styles
    const filters =
      arg1 && typeof arg1 === "object" && !Array.isArray(arg1) ? arg1 : arg2;

    const {
      page = 1,
      pageSize = 10,
      status = null,
      q = "",
      from = null, // "YYYY-MM-DD"
      to = null, // "YYYY-MM-DD"
      merchantId = null,
      brandId = null,
    } = filters;

    console.log("filters", { status, from, to, q, merchantId, brandId, page, pageSize });

    const safePage = Math.max(Number(page) || 1, 1);
    const take = Math.min(Math.max(Number(pageSize) || 10, 1), 100);
    const skip = (safePage - 1) * take;

    const where = {};

    // ✅ STATUS FILTER
    if (status) where.status = status;

    // ✅ MERCHANT / BRAND FILTER
    // Orders only link to a merchant/brand through the products in their items
    // (OrderItem.productId → Product.userId / brandId). Resolve the matching
    // product ids first, then require at least one such item.
    if (merchantId || brandId) {
      const products = await prisma.product.findMany({
        where: {
          ...(merchantId ? { userId: merchantId } : {}),
          ...(brandId ? { brandId } : {}),
        },
        select: { id: true },
      });
      where.items = {
        some: { productId: { in: products.map((p) => p.id) } },
      };
    }

    // ✅ DATE RANGE FILTER (createdAt)
    if (from || to) {
      where.createdAt = {};
      if (from) where.createdAt.gte = new Date(from);
      if (to) {
        const end = new Date(to);
        end.setDate(end.getDate() + 1);
        where.createdAt.lt = end;
      }
    }

    // ✅ SEARCH
    const query = q?.trim();
    if (query) {
      where.OR = [
        { id: { contains: query, mode: "insensitive" } },
        { tranId: { contains: query, mode: "insensitive" } },
        { user: { name: { contains: query, mode: "insensitive" } } },
        { user: { email: { contains: query, mode: "insensitive" } } },
      ];
    }

    const [orders, total] = await prisma.$transaction([
      prisma.order.findMany({
        where,
        include: {
          user: { select: { id: true, name: true, email: true } },
          GuestAddress: true,
          address: true,
          items: true,
          payment: true,
        },
        orderBy: { createdAt: "desc" },
        skip,
        take,
      }),
      prisma.order.count({ where }),
    ]);

    return {
      success: true,
      data: {
        items: orders.map(serializeOrder),
        meta: {
          total,
          page: safePage,
          pageSize: take,
          totalPages: Math.ceil(total / take),
        },
      },
    };
  } catch (err) {
    console.error("getOrders error:", err);
    return { success: false, msg: "Failed to fetch orders" };
  }
}

export async function updateOrderStatus(_, { orderId, status }) {
  await requireRole(["ADMIN"]);
  try {
    if (!orderId || !status) {
      return {
        success: false,
        msg: "Order ID and status are required",
      };
    }

    const order = await prisma.order.update({
      where: { id: orderId },
      data: {
        status,
        updatedAt: new Date(),
        ...(status === "PAID" && { settledAt: new Date() }),
        ...(status === "CANCELLED" && { cancelledAt: new Date() }),
      },
    });

    await notifyOrderStatus(orderId, status);

    return {
      success: true,
      data: serializeOrder(order),
    };
  } catch (err) {
    console.error("updateOrderStatus error:", err);
    return {
      success: false,
      msg: "Failed to update order status",
    };
  }
}
export async function deleteOrder(_, { orderId }) {
  await requireRole(["ADMIN"]);
  try {
    await prisma.order.delete({
      where: { id: orderId },
    });

    return {
      success: true,
    };
  } catch (err) {
    console.error("deleteOrder error:", err);
    return {
      success: false,
      msg: "Failed to delete order",
    };
  }
}
export async function getSingleOrder(_, { orderId }) {
  await requireRole(["ADMIN"]);
  try {
    const order = await prisma.order.findUnique({
      where: { id: orderId },
      include: {
        user: true,
        address: true,
        GuestAddress: true,
        items: {
          include: {
            Sale: {
              include: {
                product: {
                  include: {
                    variants: true,
                  },
                },
                merchant: { select: { id: true, name: true, email: true } },
                brand: { select: { id: true, name: true, isExclusive: true } },
              },
            },
          },
        },
        payment: true,
      },
    });

    if (!order) {
      return { success: false, msg: "Order not found" };
    }

    return { success: true, data: serializeOrder(order) };
  } catch (e) {
    console.error("getSingleOrder error", e);
    return { success: false, msg: "Failed to fetch order" };
  }
}
