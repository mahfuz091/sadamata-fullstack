import { SignJWT, jwtVerify } from "jose";
import prisma from "@/lib/prisma";
import { ApiError } from "@/lib/apiError";

const secret = new TextEncoder().encode(process.env.AUTH_SECRET);
const ISSUER = "sadamata-mobile";
const AUDIENCE = "sadamata-app";

const ACCESS_SECONDS = Number(process.env.MOBILE_ACCESS_SECONDS || 3600);
const REFRESH_SECONDS = Number(
  process.env.MOBILE_REFRESH_SECONDS || 60 * 24 * 60 * 60
);

export function toPublicUser(user) {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    phone: user.phone,
    role: user.role,
    profileImage: user.profileImage ?? null,
    isActive: user.isActive,
  };
}

async function sign(payload, expiresInSeconds) {
  return new SignJWT(payload)
    .setProtectedHeader({ alg: "HS256", typ: "JWT" })
    .setIssuedAt()
    .setIssuer(ISSUER)
    .setAudience(AUDIENCE)
    // jose reads a bare number as epoch seconds, so add it to "now".
    .setExpirationTime(Math.floor(Date.now() / 1000) + expiresInSeconds)
    .sign(secret);
}

export async function signAccessToken(user) {
  return sign({ sub: user.id, role: user.role, typ: "access" }, ACCESS_SECONDS);
}

export async function signRefreshToken(user) {
  return sign({ sub: user.id, typ: "refresh" }, REFRESH_SECONDS);
}

export async function signMobileTokens(user) {
  const [accessToken, refreshToken] = await Promise.all([
    signAccessToken(user),
    signRefreshToken(user),
  ]);

  return { accessToken, refreshToken, expiresIn: ACCESS_SECONDS };
}

async function verify(token, expectedType) {
  try {
    const { payload } = await jwtVerify(token, secret, {
      issuer: ISSUER,
      audience: AUDIENCE,
      algorithms: ["HS256"],
    });
    if (payload.typ !== expectedType) throw new Error("wrong token type");
    return payload;
  } catch {
    throw new ApiError("Invalid or expired token", 401, "UNAUTHORIZED");
  }
}

/** Verifies the Bearer access token on a route request. */
export async function requireMobileUser(req) {
  const header = req?.headers?.get?.("authorization") || "";
  const match = /^Bearer\s+(.+)$/i.exec(header);
  if (!match) {
    throw new ApiError("Authentication required", 401, "UNAUTHORIZED");
  }

  const payload = await verify(match[1].trim(), "access");
  return { id: payload.sub, role: payload.role };
}

/** Same as requireMobileUser but returns null for anonymous requests. */
export async function optionalMobileUser(req) {
  try {
    return await requireMobileUser(req);
  } catch {
    return null;
  }
}

export async function refreshMobileUser(refreshToken) {
  const payload = await verify(String(refreshToken || ""), "refresh");

  const user = await prisma.user.findUnique({
    where: { id: payload.sub },
    select: {
      id: true,
      name: true,
      email: true,
      phone: true,
      role: true,
      profileImage: true,
      isActive: true,
    },
  });

  if (!user) {
    throw new ApiError("Account no longer exists", 401, "UNAUTHORIZED");
  }

  return { user, ...(await signMobileTokens(user)) };
}
