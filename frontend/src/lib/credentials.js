import crypto from "crypto";
import bcrypt from "bcryptjs";
import prisma from "@/lib/prisma";
import { ApiError } from "@/lib/apiError";
import { sendSignupEmails } from "@/lib/signupMail";
import { sendEmail } from "@/lib/email";
import { passwordResetEmail, passwordChangedEmail } from "@/lib/emailTemplates";
import { PORTAL, absoluteUrl } from "@/lib/siteUrl";

const SELF_SIGNUP_ROLES = ["USER", "BRAND", "MERCH"];
const RESET_TTL_MINUTES = 15;
const MIN_PASSWORD_LENGTH = 8;

export const RESET_NEUTRAL =
  "If an account exists for that email, a reset link is on its way.";

// SHA-256 (not bcrypt) so the token can be looked up on the unique tokenHash index.
const hashToken = (token) =>
  crypto.createHash("sha256").update(token).digest("hex");

export async function createUser({
  name,
  email,
  phone,
  password,
  confirmPassword,
  role = "USER",
} = {}) {
  const cleanName = String(name || "").trim();
  const cleanEmail = String(email || "").trim().toLowerCase() || null;
  const cleanPhone = String(phone || "").trim() || null;
  const secret = String(password || "");
  const confirmation = String(confirmPassword || "");

  // The role is submitted with the signup form, so it is filtered here.
  let cleanRole = String(role || "USER").toUpperCase();
  if (!SELF_SIGNUP_ROLES.includes(cleanRole)) cleanRole = "USER";

  if (!cleanName || !secret || !confirmation || (!cleanEmail && !cleanPhone)) {
    throw new ApiError("All fields are required", 400, "VALIDATION_ERROR");
  }
  if (secret !== confirmation) {
    throw new ApiError("Passwords do not match.", 400, "VALIDATION_ERROR");
  }

  const existingUser = cleanEmail
    ? await prisma.user.findUnique({ where: { email: cleanEmail } })
    : await prisma.user.findUnique({ where: { phone: cleanPhone } });

  if (existingUser) {
    throw new ApiError("Email or phone already taken", 409, "ALREADY_EXISTS");
  }

  const hashedPassword = await bcrypt.hash(secret, 10);
  const isActive = cleanRole === "BRAND" || cleanRole === "MERCH" ? false : true;

  const user = await prisma.user.create({
    data: {
      name: cleanName,
      email: cleanEmail,
      phone: cleanPhone,
      password: hashedPassword,
      role: cleanRole,
      isActive,
    },
  });

  // Fire-and-forget, same as the web form; never fail the signup on SMTP.
  Promise.resolve(
    sendSignupEmails({
      email: user.email,
      name: user.name,
      portal: "shop",
      loginPath: "/login",
    })
  ).catch(() => {});

  return user;
}

/** Verifies an email-or-phone credential pair. Throws on any failure. */
export async function authenticate(identifier, password) {
  const cleanIdentifier = String(identifier || "").trim();
  const secret = String(password || "");

  if (!cleanIdentifier) {
    throw new ApiError("Email or phone is required", 400, "VALIDATION_ERROR");
  }
  if (!secret) {
    throw new ApiError("Password is required", 400, "VALIDATION_ERROR");
  }

  const user = await prisma.user.findFirst({
    where: {
      OR: [{ email: cleanIdentifier.toLowerCase() }, { phone: cleanIdentifier }],
    },
  });

  const isValid = user?.password
    ? await bcrypt.compare(secret, user.password)
    : false;

  if (!isValid) {
    throw new ApiError(
      "Invalid email/phone or password",
      401,
      "INVALID_CREDENTIALS"
    );
  }

  return user;
}

export async function issueResetToken(rawEmail) {
  const email = String(rawEmail || "").toLowerCase().trim();
  if (!email) throw new ApiError("Email is required", 400, "VALIDATION_ERROR");

  const user = await prisma.user.findUnique({
    where: { email },
    select: { id: true, name: true, email: true },
  });

  // Same reply whether or not the account exists — no account enumeration.
  if (!user) return { message: RESET_NEUTRAL };

  await prisma.passwordResetToken.updateMany({
    where: { email, used: false },
    data: { used: true },
  });

  const token = crypto.randomBytes(32).toString("hex");

  await prisma.passwordResetToken.create({
    data: {
      email,
      tokenHash: hashToken(token),
      expires: new Date(Date.now() + RESET_TTL_MINUTES * 60 * 1000),
    },
  });

  const link = absoluteUrl(
    `reset-password?token=${token}&email=${encodeURIComponent(email)}`
  );

  const { subject, html } = passwordResetEmail({
    name: user.name,
    link,
    minutes: RESET_TTL_MINUTES,
    portal: PORTAL,
  });

  const result = await sendEmail({ to: email, subject, html });

  if (!result?.success) {
    throw new ApiError(
      "Could not send the reset email. Please try again shortly.",
      502,
      "EMAIL_FAILED"
    );
  }

  return { message: RESET_NEUTRAL };
}

export async function consumeResetToken({ token, email, password, confirmPassword } = {}) {
  const cleanToken = String(token || "").trim();
  const cleanEmail = String(email || "").toLowerCase().trim();
  const secret = String(password || "");
  const confirmation = String(confirmPassword || password || "");

  if (!cleanToken || !cleanEmail || !secret) {
    throw new ApiError("Invalid request", 400, "VALIDATION_ERROR");
  }
  if (secret.length < MIN_PASSWORD_LENGTH) {
    throw new ApiError(
      `Password must be at least ${MIN_PASSWORD_LENGTH} characters`,
      400,
      "VALIDATION_ERROR"
    );
  }
  if (secret !== confirmation) {
    throw new ApiError("Passwords do not match", 400, "VALIDATION_ERROR");
  }

  const record = await prisma.passwordResetToken.findUnique({
    where: { tokenHash: hashToken(cleanToken) },
  });

  if (
    !record ||
    record.used ||
    record.email !== cleanEmail ||
    record.expires < new Date()
  ) {
    throw new ApiError(
      "This reset link is invalid or expired",
      400,
      "INVALID_TOKEN"
    );
  }

  const user = await prisma.user.findUnique({
    where: { email: cleanEmail },
    select: { id: true, name: true },
  });

  if (!user) {
    throw new ApiError(
      "This reset link is invalid or expired",
      400,
      "INVALID_TOKEN"
    );
  }

  const hashed = await bcrypt.hash(secret, 10);

  // Burn the token in the same transaction that changes the password.
  await prisma.$transaction([
    prisma.user.update({ where: { id: user.id }, data: { password: hashed } }),
    prisma.passwordResetToken.update({ where: { id: record.id }, data: { used: true } }),
    prisma.passwordResetToken.updateMany({
      where: { email: cleanEmail, used: false },
      data: { used: true },
    }),
  ]);

  const { subject, html } = passwordChangedEmail({
    name: user.name,
    portal: PORTAL,
  });
  Promise.resolve(sendEmail({ to: cleanEmail, subject, html })).catch(() => {});

  return { message: "Password updated. You can sign in now." };
}
