// src/app/actions/address/address.actions.js
"use server";

import { requireSessionUserId } from "@/lib/session";
import {
  listAddresses,
  getAddress,
  addAddress,
  updateAddress,
  setDefaultAddress,
  deleteAddress,
} from "@/lib/addresses";

/* ----------------------------------- LIST ----------------------------------- */
export async function listUserAddresses({ userId }) {
  await requireSessionUserId(userId);
  return listAddresses(userId);
}

/* ------------------------------------ GET ----------------------------------- */
export async function getUserAddress({ userId, addressId }) {
  await requireSessionUserId(userId);
  return getAddress(userId, addressId);
}

/* ----------------------------------- ADD ------------------------------------ */
export async function addUserAddress(payload) {
  await requireSessionUserId(payload?.userId);
  return addAddress(payload);
}

/* --------------------------------- UPDATE ----------------------------------- */
export async function updateUserAddress(payload) {
  await requireSessionUserId(payload?.userId);
  return updateAddress(payload);
}

/* ------------------------------- SET DEFAULT -------------------------------- */
export async function setDefaultUserAddress({ userId, addressId }) {
  await requireSessionUserId(userId);
  return setDefaultAddress(userId, addressId);
}

/* ---------------------------------- DELETE ---------------------------------- */
export async function deleteUserAddress({ userId, addressId }) {
  await requireSessionUserId(userId);
  return deleteAddress(userId, addressId);
}
