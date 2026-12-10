import { ok, readJson, withApi } from "@/lib/api";
import { rateLimit } from "@/lib/rateLimit";
import { createUser } from "@/lib/credentials";
import { signMobileTokens, toPublicUser } from "@/lib/mobileAuth";
import { asOptionalString, asString } from "@/lib/validate";

export const dynamic = "force-dynamic";

export async function POST(req) {
  return withApi(req, async () => {
    rateLimit(req, "auth:register", { max: 5, windowMs: 60 * 60 * 1000 });

    const body = await readJson(req);
    const password = String(body.password || "");

    const user = await createUser({
      name: asString(body.name, 120),
      email: asOptionalString(body.email, 200),
      phone: asOptionalString(body.phone, 24),
      password,
      confirmPassword:
        body.confirmPassword == null ? password : String(body.confirmPassword),
      role: "USER",
    });

    const tokens = await signMobileTokens(user);
    return ok(req, { user: toPublicUser(user), ...tokens }, 201);
  });
}
