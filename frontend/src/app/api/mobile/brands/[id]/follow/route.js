import { ok, withApi } from "@/lib/api";
import { rateLimit } from "@/lib/rateLimit";
import { requireMobileUser } from "@/lib/mobileAuth";
import { toggleBrandFollow } from "@/lib/follow";

export const dynamic = "force-dynamic";

export async function POST(req, { params }) {
  return withApi(req, async () => {
    const viewer = await requireMobileUser(req);
    const { id } = await params;

    rateLimit(req, "brand:follow", { max: 30, windowMs: 60 * 1000, extra: viewer.id });

    return ok(req, await toggleBrandFollow(viewer.id, id));
  });
}
