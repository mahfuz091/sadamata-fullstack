import prisma from "@/lib/prisma";
import { ok, readJson, withApi } from "@/lib/api";
import { ApiError } from "@/lib/apiError";
import { requireMobileUser, toPublicUser } from "@/lib/mobileAuth";
import { updateProfile } from "@/lib/profile";
import { resolveImageUrl } from "@/lib/orderSerialize";
import { asOptionalString, asString } from "@/lib/validate";

export const dynamic = "force-dynamic";

async function loadMe(userId) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      id: true,
      name: true,
      email: true,
      phone: true,
      role: true,
      profileImage: true,
      isActive: true,
      userProfile: true,
      addresses: {
        orderBy: [{ isDefault: "desc" }, { updatedAt: "desc" }],
      },
    },
  });

  if (!user) throw new ApiError("Account no longer exists", 401, "UNAUTHORIZED");

  return {
    ...toPublicUser(user),
    profileImageUrl: await resolveImageUrl(user.profileImage),
    profile: user.userProfile,
    addresses: user.addresses,
  };
}

export async function GET(req) {
  return withApi(req, async () => {
    const viewer = await requireMobileUser(req);
    return ok(req, await loadMe(viewer.id));
  });
}

export async function PATCH(req) {
  return withApi(req, async () => {
    const viewer = await requireMobileUser(req);
    const body = await readJson(req);

    const current = await prisma.user.findUnique({
      where: { id: viewer.id },
      select: { email: true, phone: true, userProfile: true },
    });
    const existing = current?.userProfile || null;

    const data = {
      firstName: asString(body.firstName ?? existing?.firstName, 80),
      lastName: asString(body.lastName ?? existing?.lastName, 80),
      dateOfBirth: body.dateOfBirth ?? existing?.dateOfBirth ?? null,
      email: asOptionalString(body.email ?? existing?.email ?? current?.email, 200),
      phone: asString(body.phone ?? existing?.phone ?? current?.phone, 24),
      country: asString(body.country ?? existing?.country ?? "Bangladesh", 80),
      address: asString(body.address ?? existing?.address, 300),
      zipCode: asString(body.zipCode ?? existing?.zipCode, 20),
    };

    if (!existing && !data.dateOfBirth) {
      throw new ApiError(
        "dateOfBirth is required to create your profile",
        400,
        "VALIDATION_ERROR"
      );
    }

    const updated = await updateProfile(viewer.id, {
      ...data,
      email: data.email || "",
    });

    return ok(req, {
      user: toPublicUser(updated),
      profile: updated.userProfile,
    });
  });
}
