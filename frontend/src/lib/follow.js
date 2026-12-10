import prisma from "@/lib/prisma";

export async function toggleBrandFollow(userId, brandId) {
  const existing = await prisma.brandFollow.findUnique({
    where: { userId_brandId: { userId, brandId } },
  });

  if (existing) {
    await prisma.brandFollow.delete({ where: { id: existing.id } });
    return { success: true, isFollowing: false };
  }

  await prisma.brandFollow.create({ data: { userId, brandId } });
  return { success: true, isFollowing: true };
}

export async function getFollowStatus(userId, brandId) {
  if (!userId) return false;
  const existing = await prisma.brandFollow.findUnique({
    where: { userId_brandId: { userId, brandId } },
  });
  return !!existing;
}

export async function getFollowerCount(brandId) {
  return prisma.brandFollow.count({ where: { brandId } });
}
