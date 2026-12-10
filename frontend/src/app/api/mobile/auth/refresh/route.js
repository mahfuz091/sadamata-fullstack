import { ok, readJson, withApi } from "@/lib/api";
import { rateLimit } from "@/lib/rateLimit";
import { refreshMobileUser, toPublicUser } from "@/lib/mobileAuth";

export const dynamic = "force-dynamic";

export async function POST(req) {
  return withApi(req, async () => {
    rateLimit(req, "auth:refresh", { max: 30, windowMs: 10 * 60 * 1000 });

    const body = await readJson(req);
    const { user, accessToken, refreshToken, expiresIn } =
      await refreshMobileUser(body.refreshToken);

    return ok(req, {
      user: toPublicUser(user),
      accessToken,
      refreshToken,
      expiresIn,
    });
  });
}
