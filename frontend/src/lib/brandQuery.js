export const PUBLIC_BRAND_SELECT = {
  id: true,
  name: true,
  brandSlug: true,
  isExclusive: true,
  bannerImage: true,
  productCategoryId: true,
  user: { select: { id: true, name: true, profileImage: true } },
  ProductCategory: { select: { id: true, name: true, slug: true } },
  _count: { select: { Product: true, followers: true } },
};

export function chooseBrandOrderBy(sort) {
  switch (sort) {
    case "oldest":
      return [{ createdAt: "asc" }];
    case "name_asc":
      return [{ name: "asc" }];
    case "name_desc":
      return [{ name: "desc" }];
    default:
      return [{ createdAt: "desc" }];
  }
}
