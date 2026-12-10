import { ok, readJson, withApi } from "@/lib/api";
import { asArray } from "@/lib/validate";
import { getCartImageUrls } from "@/app/actions/cart/cart.actions";

export const dynamic = "force-dynamic";

export async function POST(req) {
  return withApi(req, async () => {
    const body = await readJson(req);
    const keys = asArray(body.keys).slice(0, 100).map(String);
    const urls = await getCartImageUrls(keys);
    return ok(req, { urls });
  });
}
