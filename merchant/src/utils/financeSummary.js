import { prisma } from "@/lib/prisma";
import { OrderStatus, PayoutActor } from '@/generated/prisma';


// Sales count once the order is actually sold, not just paid. Keep in sync
// with the merchant dashboard's Sales Report (PAID / SHIPPED / COMPLETED).
const soldOrderStatuses = [
  OrderStatus.PAID,
  OrderStatus.SHIPPED,
  OrderStatus.COMPLETED,
];

const paidSaleWhere = {
  orderItem: {
    order: { status: { in: soldOrderStatuses } },
  },
};

/**
 * UTC window covering the running month in Dhaka time (+06:00).
 * Derived from `new Date()` on every call, so it rolls over on its own when the
 * month changes — nothing to configure or select.
 */
export function getDhakaMonthWindowUTC(date = new Date()) {
  const DHAKA_OFFSET_MS = 6 * 60 * 60 * 1000; // +06:00
  const d = new Date(date.getTime() + DHAKA_OFFSET_MS);
  const y = d.getUTCFullYear();
  const m = d.getUTCMonth();

  const startUtcMs = Date.UTC(y, m, 1) - DHAKA_OFFSET_MS;
  const endUtcMs = Date.UTC(y, m + 1, 1) - DHAKA_OFFSET_MS; // exclusive

  return {
    startUTC: new Date(startUtcMs),
    endUTC: new Date(endUtcMs),
    // last day of this month, for labelling (e.g. "01-08-2026 – 31-08-2026")
    monthLabel: `${String(y)}-${String(m + 1).padStart(2, '0')}`,
    monthStart: new Date(Date.UTC(y, m, 1)),
    monthEnd: new Date(Date.UTC(y, m + 1, 0)),
  };
}

// BRAND total income, withdrawals, and remaining balance
export async function getBrandFinancialSummary(brandId) {
  const [sales, payouts] = await Promise.all([
    prisma.sale.aggregate({
      where: { ...paidSaleWhere, brandId },
      _sum: { total: true, brandEarning: true },
    }),
    prisma.payout.aggregate({
      where: { actor: PayoutActor.BRAND, brandId },
      _sum: { amount: true },
    }),
  ]);

  const totalSell = sales._sum.total || 0;
  const brandTotalIncome = sales._sum.brandEarning || 0;
  const withdrawAmount = payouts._sum.amount || 0;
  const totalProductsSold = Number(sales._sum.quantity ?? 0);
  const totalAfterWithdraw = brandTotalIncome - withdrawAmount;

  return {
    brandId,
    totalSell,
    brandTotalIncome,
    withdrawAmount,
    totalAfterWithdraw,
    totalProductsSold,
  };
}

// MERCHANT total income, withdrawals, and remaining balance.
//
// Counts every item on a sold order (PAID / SHIPPED / COMPLETED) and excludes
// FAILED / CANCELLED / RETURNED. When an order item has a recorded Sale row we
// use its frozen split; otherwise (e.g. an admin-completed COD order that never
// went through the gateway) we estimate from the product's commission snapshot.
// Refunds are netted out so returned items on still-PAID orders do not count.
export async function getMerchantFinancialSummary(merchantId) {
  const { startUTC, endUTC, monthStart, monthEnd } = getDhakaMonthWindowUTC();

  const products = await prisma.product.findMany({
    where: { userId: merchantId },
    select: {
      id: true,
      brandId: true,
      merchantCommissionPct: true,
      Brand: { select: { defaultMerchantPct: true } },
    },
  });
  const pmap = new Map(products.map((p) => [p.id, p]));
  const productIds = [...pmap.keys()];

  const refundSum = {
    amount: true,
    merchantEarning: true,
    merchantExcessReversed: true,
    quantity: true,
  };

  const [payoutsAgg, allRefundsAgg, monthRefundsAgg] = await Promise.all([
    prisma.payout.aggregate({
      where: { actor: 'MERCHANT', merchantId },
      _sum: { amount: true },
    }),
    prisma.refund.aggregate({
      where: { sale: { merchantId } },
      _sum: refundSum,
    }),
    prisma.refund.aggregate({
      where: { sale: { merchantId, createdAt: { gte: startUTC, lt: endUTC } } },
      _sum: refundSum,
    }),
  ]);

  async function totalsForRange(extraWhere = {}) {
    if (productIds.length === 0) {
      return { units: 0, revenue: 0, earning: 0, excess: 0 };
    }

    const orders = await prisma.order.findMany({
      where: {
        status: { in: soldOrderStatuses },
        items: { some: { productId: { in: productIds } } },
        ...extraWhere,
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
    });

    let units = 0;
    let revenue = 0;
    let earning = 0;
    let excess = 0;

    for (const order of orders) {
      for (const item of order.items) {
        const p = item.productId ? pmap.get(item.productId) : null;
        if (!p) continue;

        const qty = item.quantity || 0;
        const lineTotal = Number(item.unitPrice || 0) * qty;

        if (item.Sale) {
          earning += Number(item.Sale.merchantEarning || 0);
          excess += Number(item.Sale.merchantExcessEarning || 0);
          revenue += Number(item.Sale.total ?? lineTotal);
        } else {
          const merchPct =
            p.merchantCommissionPct ??
            (p.brandId ? p.Brand?.defaultMerchantPct ?? 0 : 0);
          earning += (lineTotal * Number(merchPct || 0)) / 100;
          revenue += lineTotal;
        }

        units += qty;
      }
    }

    return { units, revenue, earning, excess };
  }

  const all = await totalsForRange();
  const month = await totalsForRange({
    OR: [
      { settledAt: { gte: startUTC, lt: endUTC } },
      {
        AND: [
          { settledAt: null },
          { createdAt: { gte: startUTC, lt: endUTC } },
        ],
      },
    ],
  });

  const merchantTotalIncome =
    all.earning - Number(allRefundsAgg._sum.merchantEarning ?? 0);
  const merchantExcessIncome =
    all.excess - Number(allRefundsAgg._sum.merchantExcessReversed ?? 0);
  const totalSell = all.revenue - Number(allRefundsAgg._sum.amount ?? 0);
  const totalProductsSold = all.units;
  const withdrawAmount = Number(payoutsAgg._sum.amount ?? 0);
  const totalAfterWithdraw = merchantTotalIncome - withdrawAmount;

  return {
    merchantId,
    totalSell,
    merchantTotalIncome,
    merchantExcessIncome,
    withdrawAmount,
    totalAfterWithdraw,
    totalProductsSold,

    // ✅ running-month figures (auto-rolls to the next month, no selection)
    //    net of cancelled/returned orders AND of refunds on still-PAID orders
    currentMonthSales:
      month.revenue - Number(monthRefundsAgg._sum.amount ?? 0),
    currentMonthEarning:
      month.earning - Number(monthRefundsAgg._sum.merchantEarning ?? 0),
    currentMonthExcessEarning:
      month.excess - Number(monthRefundsAgg._sum.merchantExcessReversed ?? 0),
    currentMonthUnits:
      month.units - Number(monthRefundsAgg._sum.quantity ?? 0),

    // kept separate so the UI can show the deduction if it ever needs to
    currentMonthGrossSales: month.revenue,
    currentMonthRefunded: Number(monthRefundsAgg._sum.amount ?? 0),
    currentMonthStart: monthStart.toISOString(),
    currentMonthEnd: monthEnd.toISOString(),
  };
}




// PLATFORM totals (optional)
export async function getPlatformTotals() {
  const sales = await prisma.sale.aggregate({
    where: paidSaleWhere,
    _sum: {
      total: true,
      brandEarning: true,
      merchantEarning: true,
      platformEarning: true,
    },
  });

  return {
    totalSell: sales._sum.total || 0,
    brandTotal: sales._sum.brandEarning || 0,
    merchantTotal: sales._sum.merchantEarning || 0,
    platformTotal: sales._sum.platformEarning || 0,
  };
}

// Example usage
async function main() {
  const brandSummary = await getBrandFinancialSummary('BRAND_ID_HERE');
  const merchantSummary = await getMerchantFinancialSummary('MERCHANT_ID_HERE');
  const platformTotals = await getPlatformTotals();

  // console.log('Brand Summary:', brandSummary);
  // console.log('Merchant Summary:', merchantSummary);
  // console.log('Platform Totals:', platformTotals);
}

main()
  .catch(console.error)
  .finally();
