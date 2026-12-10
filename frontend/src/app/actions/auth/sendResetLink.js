"use server";

import { issueResetToken } from "@/lib/credentials";

export async function sendResetLink(_prevState, formData) {
  try {
    const { message } = await issueResetToken(formData?.get?.("email"));
    return { success: true, message };
  } catch (err) {
    console.error("sendResetLink error:", err);
    return { success: false, message: err?.message || "Something went wrong" };
  }
}
