import { prisma } from "@/lib/prisma";
import { notFound } from "next/navigation";

export const metadata = {
  title: "Merchant Earnings",
};

export const dynamic = "force-dynamic";

export default async function MerchantStatsPage({ params }) {
  const { id } = await params;
  const userId = id

  // 1️⃣ Ensure merchant exists
  const merchant = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      id: true,
      name: true,
      merchantProfile: {
        select: {
          tiar: true,
          leftTiar: true,
        },
      },
    },
  });

  if (!merchant || !merchant.merchantProfile) {
    notFound();
  }

  // 2️⃣ Sales (merchant earnings)
  // Count every item on a sold order (PAID / SHIPPED / COMPLETED). Use the
  // recorded Sale split when it exists; fall back to the product commission
  // snapshot for items that never got a Sale row (e.g. admin-completed COD
  // orders). FAILED / CANCELLED / RETURNED orders are excluded.
  const soldStatuses = ["PAID", "SHIPPED", "COMPLETED"];

  const products = await prisma.product.findMany({
    where: { userId },
    select: {
      id: true,
      brandId: true,
      brandCommissionPct: true,
      merchantCommissionPct: true,
      Brand: { select: { defaultBrandPct: true, defaultMerchantPct: true } },
    },
  });
  const pmap = new Map(products.map((p) => [p.id, p]));
  const productIds = products.map((p) => p.id);

  const [orders, refundsAgg] = await Promise.all([
    productIds.length
      ? prisma.order.findMany({
          where: {
            status: { in: soldStatuses },
            items: { some: { productId: { in: productIds } } },
          },
          select: {
            items: {
              select: {
                productId: true,
                unitPrice: true,
                quantity: true,
                Sale: {
                  select: {
                    total: true,
                    merchantEarning: true,
                    merchantExcessEarning: true,
                  },
                },
              },
            },
          },
        })
      : [],
    prisma.refund.aggregate({
      where: { sale: { merchantId: userId } },
      _sum: {
        amount: true,
        merchantEarning: true,
        merchantExcessReversed: true,
      },
    }),
  ]);

  let soldUnits = 0;
  let grossRevenue = 0;
  let merchantEarning = 0;
  let merchantExcess = 0;
  const soldProductIds = new Set();

  for (const order of orders) {
    for (const item of order.items) {
      const p = item.productId ? pmap.get(item.productId) : null;
      if (!p) continue;

      const qty = item.quantity || 0;
      const lineTotal = Number(item.unitPrice || 0) * qty;

      if (item.Sale) {
        merchantEarning += Number(item.Sale.merchantEarning || 0);
        merchantExcess += Number(item.Sale.merchantExcessEarning || 0);
        grossRevenue += Number(item.Sale.total ?? lineTotal);
      } else {
        const merchPct =
          p.merchantCommissionPct ??
          (p.brandId ? p.Brand?.defaultMerchantPct ?? 0 : 0);
        merchantEarning += (lineTotal * Number(merchPct || 0)) / 100;
        grossRevenue += lineTotal;
      }

      soldUnits += qty;
      soldProductIds.add(item.productId);
    }
  }

  const refundAmount = Number(refundsAgg._sum.amount || 0);
  const refundMerchantEarning = Number(refundsAgg._sum.merchantEarning || 0);
  const refundMerchantExcess = Number(
    refundsAgg._sum.merchantExcessReversed || 0
  );

  const totalSales = soldUnits ?? 0;

  const totalRevenue = grossRevenue - refundAmount;

  const totalMerchantEarning = merchantEarning - refundMerchantEarning;

  const totalMerchantExcess = merchantExcess - refundMerchantExcess;

  const productsWithSales = soldProductIds.size;

  // 3️⃣ Withdrawals (merchant payouts)
  const payoutAgg = await prisma.payout.aggregate({
    where: {
      merchantId: userId,
      actor: "MERCHANT",
    },
    _sum: { amount: true },
  });

  const withdrawn = Number(payoutAgg._sum.amount || 0);
  const balance = totalMerchantEarning - withdrawn;

  return (
    <div className='p-6 space-y-8'>
      <h1 className='text-2xl font-semibold'>
        Merchant Earnings – {merchant.name}
      </h1>

      {/* Top Summary */}
      <div className='grid grid-cols-3 gap-4'>
        <Stat title='BDT Balance' value={balance} />
        <Stat title='Total Income' value={totalMerchantEarning} />
        <Stat title='Withdrawn Amount' value={withdrawn} />
      </div>

      {/* Sales Report */}
      <Section title='Sales Report'>
        <Mini label='Total Sales' value={totalSales} />
        <Mini label='Total Revenue' value={totalRevenue} />
        <Mini label='Products with Sales' value={productsWithSales} />
      </Section>

      {/* Tiered earning breakdown */}
      <Section title='Tiered Earning'>
        <Mini
          label='Base earning'
          value={(totalMerchantEarning - totalMerchantExcess).toFixed(2)}
        />
        <Mini
          label='Above-threshold earning'
          value={totalMerchantExcess.toFixed(2)}
        />
        <Mini
          label='Total merchant earning'
          value={totalMerchantEarning.toFixed(2)}
        />
      </Section>

      {/* Product Tier */}
      <Section title='Product Limit'>
        <Mini label='Total Allowed' value={merchant.merchantProfile.tiar} />
        <Mini
          label='Used'
          value={
            merchant.merchantProfile.tiar - merchant.merchantProfile.leftTiar
          }
        />
        <Mini label='Remaining' value={merchant.merchantProfile.leftTiar} />
      </Section>
    </div>
  );
}

/* ───────── UI Helpers ───────── */

function Stat({ title, value }) {
  return (
    <div className='border rounded-lg p-4'>
      <p className='text-sm text-muted-foreground'>{title}</p>
      <p className='text-2xl font-semibold'>৳{Number(value).toFixed(2)}</p>
    </div>
  );
}

function Section({ title, children }) {
  return (
    <div className='border rounded-lg p-4 space-y-3'>
      <h2 className='font-medium'>{title}</h2>
      <div className='grid grid-cols-3 gap-4'>{children}</div>
    </div>
  );
}

function Mini({ label, value }) {
  return (
    <div>
      <p className='text-sm text-muted-foreground'>{label}</p>
      <p className='font-semibold'>{value}</p>
    </div>
  );
}
