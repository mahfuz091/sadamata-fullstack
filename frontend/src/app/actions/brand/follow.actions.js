"use server";

import { revalidatePath } from "next/cache";
import { auth } from "@/auth";
import {
  toggleBrandFollow,
  getFollowStatus as readFollowStatus,
  getFollowerCount as countFollowers,
} from "@/lib/follow";

export async function toggleFollowBrand(brandId) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return { success: false, error: "UNAUTHORIZED" };
    }

    const result = await toggleBrandFollow(session.user.id, brandId);
    revalidatePath("/brand/[slug]", "page");
    return result;
  } catch (error) {
    console.error("Error in toggleFollowBrand:", error);
    return { success: false, error: "Something went wrong" };
  }
}

export async function getFollowStatus(brandId) {
  try {
    const session = await auth();
    return await readFollowStatus(session?.user?.id, brandId);
  } catch (error) {
    console.error("Error in getFollowStatus:", error);
    return false;
  }
}

export async function getFollowerCount(brandId) {
  try {
    return await countFollowers(brandId);
  } catch (error) {
    console.error("Error in getFollowerCount:", error);
    return 0;
  }
}
