import { auth } from "@/auth";
import OrderHistory from "@/components/OrderHistory/OrderHistory";
import prisma from "@/lib/prisma";
import {
  serializeOrder,
  attachOrderImages,
  resolveImageUrl,
} from "@/lib/orderSerialize";
import { redirect } from "next/navigation";

export const metadata = {
  title: "Order History | Sadamata",
};

const OrdersPage = async () => {
  const session = await auth();

  if (!session) {
    redirect("/login");
  }

  const [user, rawOrders] = await Promise.all([
    prisma.user.findUnique({
      where: { id: session.user.id },
      select: {
        id: true,
        name: true,
        email: true,
        phone: true,
        profileImage: true,
      },
    }),
    prisma.order.findMany({
      where: { userId: session.user.id },
      orderBy: { createdAt: "desc" },
      include: {
        address: true,
        guestAddress: true,
        payment: true,
        items: {
          orderBy: { id: "asc" },
          include: {
            ProductReview: true,
          },
        },
      },
    }),
  ]);

  const { productImages, productLinks } = await attachOrderImages(rawOrders);

  const profileImageUrl = await resolveImageUrl(user?.profileImage);

  return (
    <>
      <OrderHistory
        orders={rawOrders.map(serializeOrder)}
        user={user}
        productImages={productImages}
        productLinks={productLinks}
        profileImageUrl={profileImageUrl}
      />
    </>
  );
};

export default OrdersPage;

