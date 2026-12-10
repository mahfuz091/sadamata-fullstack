"use server";

import { consumeResetToken } from "@/lib/credentials";

export async function resetPassword(_prevState, formData) {
  try {
    const { message } = await consumeResetToken({
      token: formData?.get?.("token"),
      email: formData?.get?.("email"),
      password: formData?.get?.("password"),
      confirmPassword: formData?.get?.("confirmPassword"),
    });
    return { success: true, message };
  } catch (err) {
    console.error("resetPassword error:", err);
    return { success: false, message: err?.message || "Something went wrong" };
  }
}
