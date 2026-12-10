import { getPrivateUrl } from "@/lib/s3";

const absoluteOrSigned = async (key, fallback) => {
  if (fallback) return fallback;
  if (!key) return null;
  if (key.startsWith("http")) return key;
  try {
    return await getPrivateUrl(key, 3600);
  } catch {
    return null;
  }
};

/** Brand card shape for the mobile listings — never exposes the owner's email. */
export async function toPublicBrandCard(brand) {
  const bannerImageUrl = await absoluteOrSigned(brand.bannerImage, brand.bannerImageUrl);
  const profileImageUrl = await absoluteOrSigned(
    brand.user?.profileImage,
    brand.profileImageUrl
  );

  return {
    id: brand.id,
    name: brand.name,
    brandSlug: brand.brandSlug,
    isExclusive: !!brand.isExclusive,
    bannerImageUrl,
    profileImageUrl,
    previewUrl: bannerImageUrl || profileImageUrl || null,
    productCount: brand._count?.Product ?? null,
    followerCount: brand._count?.followers ?? null,
    category: brand.ProductCategory ?? null,
  };
}
