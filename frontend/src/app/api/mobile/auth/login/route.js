import { ok, readJson, withApi } from "@/lib/api";
import { rateLimit } from "@/lib/rateLimit";
import { authenticate } from "@/lib/credentials";
import { signMobileTokens, toPublicUser } from "@/lib/mobileAuth";
import { asString } from "@/lib/validate";

export const dynamic = "force-dynamic";

export async function POST(req) {
  return withApi(req, async () => {
    rateLimit(req, "auth:login", { max: 10, windowMs: 10 * 60 * 1000 });

    const body = await readJson(req);
    const identifier = asString(body.identifier, 200);

    // Also throttle per identifier so one IP cannot grind a single account.
    rateLimit(req, "auth:login-id", {
      max: 10,
      windowMs: 10 * 60 * 1000,
      extra: identifier.toLowerCase(),
    });

    const user = await authenticate(identifier, String(body.password || ""));
    const tokens = await signMobileTokens(user);

    return ok(req, { user: toPublicUser(user), ...tokens });
  });
}
