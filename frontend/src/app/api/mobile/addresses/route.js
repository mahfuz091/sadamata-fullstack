import { fail, ok, readJson, withApi } from "@/lib/api";
import { requireMobileUser } from "@/lib/mobileAuth";
import { addAddress, listAddresses } from "@/lib/addresses";

export const dynamic = "force-dynamic";

export async function GET(req) {
  return withApi(req, async () => {
    const viewer = await requireMobileUser(req);
    const result = await listAddresses(viewer.id);
    return ok(req, { addresses: result.addresses });
  });
}

export async function POST(req) {
  return withApi(req, async () => {
    const viewer = await requireMobileUser(req);
    const body = await readJson(req);

    const result = await addAddress({
      userId: viewer.id,
      firstName: body.firstName,
      lastName: body.lastName,
      phone: body.phone,
      email: body.email,
      address: body.address,
      isDefault: body.isDefault !== false,
    });

    if (!result.ok) return fail(req, result.error, 400);

    return ok(req, { address: result.address }, 201);
  });
}
