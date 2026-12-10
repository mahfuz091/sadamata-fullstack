import { ok, readJson, withApi } from "@/lib/api";
import { ApiError } from "@/lib/apiError";
import { optionalMobileUser } from "@/lib/mobileAuth";
import { createOrderAndPaymentSession } from "@/lib/checkout";
import { asOptionalString, asString } from "@/lib/validate";

export const dynamic = "force-dynamic";

function readGuest(guest) {
  if (!guest || typeof guest !== "object") return null;
  return {
    firstName: asString(guest.firstName, 80),
    lastName: asString(guest.lastName, 80),
    phone: asString(guest.phone, 24),
    email: asOptionalString(guest.email, 200),
    address: asString(guest.address, 400),
    zipCode: asOptionalString(guest.zipCode, 20),
  };
}

export async function POST(req) {
  return withApi(req, async () => {
    const body = await readJson(req);
    const viewer = await optionalMobileUser(req);
    const guest = readGuest(body.guest);

    if (!viewer && !guest) {
      throw new ApiError(
        "Sign in or provide a guest address",
        400,
        "INVALID_ADDRESS"
      );
    }

    const session = await createOrderAndPaymentSession({
      items: Array.isArray(body.items) ? body.items : [],
      couponCode: body.couponCode,
      paymentOption: body.paymentOption,
      userId: viewer?.id || null,
      addressId: asOptionalString(body.addressId, 64),
      guest,
      reprice: true,
      channel: "mobile",
    });

    return ok(req, session, 201);
  });
}
