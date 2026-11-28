import OrdersTable from "@/components/OrdersTable/OrdersTable";
import { getOrders } from "@/app/actions/order/order.actions";
import { prisma } from "@/lib/prisma";

export default async function Page({ searchParams }) {
  // ✅ safe read (Next expects this shape)
  const params = await searchParams;
  const page = Number(params?.page ?? 1);
  const pageSize = Number(params?.pageSize ?? 10);

  const status = params?.status ?? null;
  const q = params?.q ?? "";
  const from = params?.from ?? null;
  const to = params?.to ?? null;
  const merchantId = params?.merchantId ?? null;
  const brandId = params?.brandId ?? null;

  const [res, merchants, brands] = await Promise.all([
    getOrders(null, { page, pageSize, status, q, from, to, merchantId, brandId }),
    prisma.user.findMany({
      where: { role: "MERCH" },
      select: { id: true, name: true },
      orderBy: { name: "asc" },
    }),
    prisma.brand.findMany({
      select: { id: true, name: true },
      orderBy: { name: "asc" },
    }),
  ]);

  console.log("orders table", res?.data);

  return (
    <div className='px-4 lg:px-6'>
      <OrdersTable
        initial={res?.data?.items || []}
        meta={res?.data?.meta}
        merchants={merchants}
        brands={brands}
        filters={{ status, q, from, to, merchantId, brandId }}
      />
    </div>
  );
}
