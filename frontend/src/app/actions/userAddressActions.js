"use server";

import prisma from "@/lib/prisma";
import { revalidatePath } from "next/cache";
import { requireSessionUserId } from "@/lib/session";
import { updateProfile, updateProfileImage } from "@/lib/profile";

export async function updateUserProfileImageFile(id, file) {
  await requireSessionUserId(id);
  const { signedUrl } = await updateProfileImage(id, file);
  revalidatePath("/", "layout");
  return { signedUrl };
}

export async function updateUserInfo(userId, data) {
  await requireSessionUserId(userId);
  try {
    const updatedUser = await prisma.user.update({
      where: { id: userId },
      data: {
        name: data.name,
        email: data.email,
        phone: data.phone,

        userProfile: {
          upsert: {
            create: {
              firstName: data.firstName,
              lastName: data.lastName,
              dateOfBirth: data.dateOfBirth,
              email: data.email,
              phone: data.phone,
              country: data.country,
              address: data.address,
              zipCode: data.zipCode,
            },
            update: {
              firstName: data.firstName,
              lastName: data.lastName,
              dateOfBirth: data.dateOfBirth,
              email: data.email,
              phone: data.phone,
              country: data.country,
              address: data.address,
              zipCode: data.zipCode,
            },
          },
        },
      },
      include: {
        userProfile: true,
        addresses: true,
      },
    });

    return updatedUser;
  } catch (err) {
    console.error(err);
    throw new Error("Failed to update user info");
  }
}

// UPDATE USER + USERPROFILE
export async function updateUserProfile(userId, data) {
  await requireSessionUserId(userId);
  const updated = await updateProfile(userId, data);
  revalidatePath("/profile");
  return updated;
}
