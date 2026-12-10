import { ok, readJson, withApi } from "@/lib/api";
import { rateLimit } from "@/lib/rateLimit";
import { issueResetToken } from "@/lib/credentials";

export const dynamic = "force-dynamic";

export async function POST(req) {
  return withApi(req, async () => {
    rateLimit(req, "auth:forgot", { max: 5, windowMs: 15 * 60 * 1000 });

    const body = await readJson(req);
    const { message } = await issueResetToken(body.email);

    return ok(req, { message });
  });
}
