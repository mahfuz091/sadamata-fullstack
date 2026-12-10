import prisma from "@/lib/prisma";
import { normalizeBDPhone } from "@/utils/validation";
import { ApiError } from "@/lib/apiError";

// Callers pass a userId they have already authenticated (session or bearer token).

const req = (value, name) => {
  if (value == null || (typeof value === "string" && value.trim() === "")) {
    throw new ApiError(`${name} is required`, 400, "VALIDATION_ERROR");
  }
  return typeof value === "string" ? value.trim() : value;
};

const trimOrNull = (value) =>
  value == null ? null : String(value).trim() || null;

function reqBDPhone(value) {
  const normalized = normalizeBDPhone(req(value, "phone"));
  if (!normalized) {
    throw new ApiError(
      "Enter a valid Bangladeshi mobile number (e.g. 01712345678)",
      400,
      "INVALID_PHONE"
    );
  }
  return normalized;
}

export async function loadAddressForUser(userId, addressId) {
  if (!userId) throw new ApiError("User required.", 400, "VALIDATION_ERROR");
  if (!addressId) throw new ApiError("addressId required.", 400, "VALIDATION_ERROR");
  const address = await prisma.userAddress.findFirst({ where: { id: addressId, userId } });
  if (!address) {
    throw new ApiError("Address not found for this user.", 404, "NOT_FOUND");
  }
  return address;
}

export async function listAddresses(userId) {
  req(userId, "userId");
  const addresses = await prisma.userAddress.findMany({
    where: { userId },
    orderBy: [{ isDefault: "desc" }, { updatedAt: "desc" }],
  });
  return { ok: true, addresses };
}

export async function getAddress(userId, addressId) {
  req(userId, "userId");
  req(addressId, "addressId");
  const address = await prisma.userAddress.findFirst({ where: { id: addressId, userId } });
  if (!address) return { ok: false, error: "Address not found" };
  return { ok: true, address };
}

export async function addAddress({
  userId,
  firstName,
  lastName,
  phone,
  email,
  address,
  isDefault = true,
}) {
  req(userId, "userId");
  req(firstName, "firstName");
  req(lastName, "lastName");
  req(address, "address");

  const data = {
    userId,
    firstName: String(firstName).trim(),
    lastName: String(lastName).trim(),
    phone: reqBDPhone(phone),
    email: trimOrNull(email),
    address: String(address).trim(),
    isDefault: !!isDefault,
  };

  if (data.isDefault) {
    const [, created] = await prisma.$transaction([
      prisma.userAddress.updateMany({ where: { userId }, data: { isDefault: false } }),
      prisma.userAddress.create({ data }),
    ]);
    return { ok: true, address: created };
  }

  const created = await prisma.userAddress.create({ data });
  return { ok: true, address: created };
}

export async function updateAddress({
  userId,
  addressId,
  firstName,
  lastName,
  phone,
  email,
  address,
  isDefault,
}) {
  req(userId, "userId");
  req(addressId, "addressId");

  const exists = await prisma.userAddress.findFirst({ where: { id: addressId, userId } });
  if (!exists) return { ok: false, error: "Address not found" };

  const patch = {};
  if (firstName !== undefined) patch.firstName = req(firstName, "firstName");
  if (lastName !== undefined) patch.lastName = req(lastName, "lastName");
  if (phone !== undefined) patch.phone = reqBDPhone(phone);
  if (email !== undefined) patch.email = trimOrNull(email);
  if (address !== undefined) patch.address = req(address, "address");

  if (isDefault === true) {
    const [, updated] = await prisma.$transaction([
      prisma.userAddress.updateMany({ where: { userId }, data: { isDefault: false } }),
      prisma.userAddress.update({ where: { id: addressId }, data: { ...patch, isDefault: true } }),
    ]);
    return { ok: true, address: updated };
  }

  // Only allow unsetting the default when another default takes over.
  if (isDefault === false && exists.isDefault) {
    const another = await prisma.userAddress.findFirst({
      where: { userId, id: { not: addressId }, isDefault: true },
    });
    if (another) patch.isDefault = false;
  }

  const updated = await prisma.userAddress.update({ where: { id: addressId }, data: patch });
  return { ok: true, address: updated };
}

export async function setDefaultAddress(userId, addressId) {
  req(userId, "userId");
  req(addressId, "addressId");

  const owns = await prisma.userAddress.findFirst({ where: { id: addressId, userId } });
  if (!owns) return { ok: false, error: "Address not found" };

  await prisma.$transaction([
    prisma.userAddress.updateMany({ where: { userId }, data: { isDefault: false } }),
    prisma.userAddress.update({ where: { id: addressId }, data: { isDefault: true } }),
  ]);

  return { ok: true };
}

export async function deleteAddress(userId, addressId) {
  req(userId, "userId");
  req(addressId, "addressId");

  const address = await prisma.userAddress.findFirst({ where: { id: addressId, userId } });
  if (!address) return { ok: false, error: "Address not found" };

  const inUse = await prisma.order.count({ where: { addressId } });
  if (inUse > 0) {
    return {
      ok: false,
      code: "IN_USE",
      error: "Address is referenced by past orders and cannot be deleted.",
    };
  }

  await prisma.userAddress.delete({ where: { id: addressId } });

  const hasDefault = await prisma.userAddress.findFirst({
    where: { userId, isDefault: true },
  });
  if (!hasDefault) {
    const newest = await prisma.userAddress.findFirst({
      where: { userId },
      orderBy: { updatedAt: "desc" },
    });
    if (newest) {
      await prisma.userAddress.update({
        where: { id: newest.id },
        data: { isDefault: true },
      });
    }
  }

  return { ok: true };
}
