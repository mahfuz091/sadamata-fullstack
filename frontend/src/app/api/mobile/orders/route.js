import prisma from "@/lib/prisma";
import { ok, withApi } from "@/lib/api";
import { requireMobileUser } from "@/lib/mobileAuth";
import {
  ORDER_INCLUDE,
  attachOrderImages,
  serializeOrder,
} from "@/lib/orderSerialize";
import { asInt } from "@/lib/validate";

export const dynamic = "force-dynamic";

export async function GET(req) {
  return withApi(req, async () => {
    const viewer = await requireMobileUser(req);
    const { searchParams } = new URL(req.url);

    const page = asInt(searchParams.get("page"), { min: 1, fallback: 1 });
    const pageSize = asInt(searchParams.get("pageSize"), { min: 1, max: 48, fallback: 20 });
    const where = { userId: viewer.id };

    const [total, rows] = await Promise.all([
      prisma.order.count({ where }),
      prisma.order.findMany({
        where,
        orderBy: { createdAt: "desc" },
        skip: (page - 1) * pageSize,
        take: pageSize,
        include: ORDER_INCLUDE,
      }),
    ]);

    const { productImages, productLinks } = await attachOrderImages(rows);

    return ok(req, {
      orders: rows.map(serializeOrder),
      productImages,
      productLinks,
      page,
      pageSize,
      total,
      hasMore: page * pageSize < total,
    });
  });
}
