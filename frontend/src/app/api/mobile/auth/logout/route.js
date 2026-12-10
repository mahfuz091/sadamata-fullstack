import { ok, withApi } from "@/lib/api";

// Refresh tokens are stateless, so logout is the client deleting its tokens.
export const dynamic = "force-dynamic";

export async function POST(req) {
  return withApi(req, async () => ok(req, { message: "Signed out" }));
}
