import { NextResponse } from "next/server";
import { ApiError } from "@/lib/apiError";

function allowedOrigins() {
  return String(process.env.MOBILE_ALLOWED_ORIGINS || "")
    .split(",")
    .map((value) => value.trim())
    .filter(Boolean);
}

// Native apps send no Origin header, so CORS only matters for Expo web/dev.
function corsHeaders(req) {
  const origin = req?.headers?.get?.("origin");
  if (!origin) return {};

  const isLocalDev =
    process.env.NODE_ENV !== "production" &&
    /^https?:\/\/(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/.test(origin);

  if (!isLocalDev && !allowedOrigins().includes(origin)) return {};

  return {
    "Access-Control-Allow-Origin": origin,
    "Access-Control-Allow-Headers": "Content-Type, Authorization",
    "Access-Control-Allow-Methods": "GET, POST, PATCH, DELETE, OPTIONS",
    "Access-Control-Max-Age": "600",
    Vary: "Origin",
  };
}

export function ok(req, data, status = 200) {
  return NextResponse.json(
    { ok: true, data },
    { status, headers: corsHeaders(req) }
  );
}

export function fail(req, error, status = 400, code = null) {
  const message =
    typeof error === "string" ? error : error?.message || "Request failed";
  const body = { ok: false, error: message };
  if (code) body.code = code;
  return NextResponse.json(body, { status, headers: corsHeaders(req) });
}

export function preflight(req) {
  return new NextResponse(null, { status: 204, headers: corsHeaders(req) });
}

export async function withApi(req, handler) {
  try {
    return await handler();
  } catch (err) {
    if (err instanceof ApiError) {
      return fail(req, err.message, err.status, err.code);
    }
    console.error("[mobile-api]", req?.method, req?.url, err);
    const message =
      process.env.NODE_ENV === "production"
        ? "Something went wrong"
        : err?.message || "Something went wrong";
    return fail(req, message, 500);
  }
}

export async function readJson(req) {
  const type = req.headers.get("content-type") || "";
  if (!type.includes("application/json")) {
    throw new ApiError("Expected a JSON body", 415, "UNSUPPORTED_MEDIA_TYPE");
  }
  try {
    return await req.json();
  } catch {
    throw new ApiError("Invalid JSON body", 400, "INVALID_JSON");
  }
}

export async function readForm(req) {
  const type = req.headers.get("content-type") || "";
  if (!type.includes("multipart/form-data")) {
    throw new ApiError("Expected a multipart form", 415, "UNSUPPORTED_MEDIA_TYPE");
  }
  return req.formData();
}
