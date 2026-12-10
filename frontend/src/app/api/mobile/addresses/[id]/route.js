import { fail, ok, readJson, withApi } from "@/lib/api";
import { requireMobileUser } from "@/lib/mobileAuth";
import { updateAddress, deleteAddress } from "@/lib/addresses";

export const dynamic = "force-dynamic";

export async function PATCH(req, { params }) {
  return withApi(req, async () => {
    const viewer = await requireMobileUser(req);
    const { id } = await params;
    const body = await readJson(req);

    const result = await updateAddress({
      userId: viewer.id,
      addressId: id,
      firstName: body.firstName,
      lastName: body.lastName,
      phone: body.phone,
      email: body.email,
      address: body.address,
      isDefault: body.isDefault,
    });

    if (!result.ok) return fail(req, result.error, 400);

    return ok(req, { address: result.address });
  });
}

export async function DELETE(req, { params }) {
  return withApi(req, async () => {
    const viewer = await requireMobileUser(req);
    const { id } = await params;

    const result = await deleteAddress(viewer.id, id);
    if (!result.ok) {
      return fail(req, result.error, result.code === "IN_USE" ? 409 : 400, result.code);
    }

    return ok(req, { deleted: true });
  });
}
