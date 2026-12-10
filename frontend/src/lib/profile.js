import path from "path";
import prisma from "@/lib/prisma";
import { getPrivateUrl, uploadToS3 } from "@/lib/s3";

const ALLOWED_EXTENSIONS = [".png", ".jpg", ".jpeg", ".webp", ".gif", ".avif"];

export async function updateProfile(userId, data = {}) {
  try {
    return await prisma.user.update({
      where: { id: userId },
      data: {
        email: data.email,
        name: `${data.firstName || ""} ${data.lastName || ""}`.trim(),
        userProfile: {
          upsert: {
            create: {
              firstName: data.firstName,
              lastName: data.lastName,
              dateOfBirth: data.dateOfBirth ? new Date(data.dateOfBirth) : null,
              email: data.email,
              phone: data.phone,
              country: data.country,
              address: data.address,
              zipCode: data.zipCode,
            },
            update: {
              firstName: data.firstName,
              lastName: data.lastName,
              dateOfBirth: data.dateOfBirth ? new Date(data.dateOfBirth) : null,
              email: data.email,
              phone: data.phone,
              country: data.country,
              address: data.address,
              zipCode: data.zipCode,
            },
          },
        },
      },
      include: { userProfile: true },
    });
  } catch (err) {
    console.error("updateProfile error:", err);
    throw new Error("Failed to update profile");
  }
}

export async function updateProfileImage(userId, file) {
  if (!file) throw new Error("No file provided");

  const rawExt = path.extname(file.name || "").toLowerCase();
  const fileExt = ALLOWED_EXTENSIONS.includes(rawExt) ? rawExt : ".png";
  const key = `profile-images/${userId}/${Date.now()}${fileExt}`;

  await uploadToS3({
    key,
    body: Buffer.from(await file.arrayBuffer()),
    contentType: file.type,
  });

  await prisma.user.update({
    where: { id: userId },
    data: { profileImage: key, updatedAt: new Date() },
  });

  return { key, signedUrl: await getPrivateUrl(key, 86400) };
}
