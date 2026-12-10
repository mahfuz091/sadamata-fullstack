import { ok, readJson, withApi } from "@/lib/api";
import { rateLimit } from "@/lib/rateLimit";
import { consumeResetToken } from "@/lib/credentials";

export const dynamic = "force-dynamic";

export async function POST(req) {
  return withApi(req, async () => {
    rateLimit(req, "auth:reset", { max: 5, windowMs: 15 * 60 * 1000 });

    const body = await readJson(req);
    const { message } = await consumeResetToken({
      token: body.token,
      email: body.email,
      password: body.password,
      confirmPassword: body.confirmPassword,
    });

    return ok(req, { message });
  });
}
