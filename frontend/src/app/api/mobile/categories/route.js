import prisma from "@/lib/prisma";
import { ok, withApi } from "@/lib/api";

export async function GET(req) {
  return withApi(req, async () => {
    const categories = await prisma.productCategory.findMany({
      where: { isActive: true },
      orderBy: [{ sortOrder: "asc" }, { createdAt: "desc" }],
      select: {
        id: true,
        name: true,
        slug: true,
        sortOrder: true,
        _count: { select: { products: true, Brand: true } },
      },
    });

    return ok(req, { categories });
  });
}
