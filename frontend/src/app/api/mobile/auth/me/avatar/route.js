import { fail, ok, readForm, withApi } from "@/lib/api";
import { requireMobileUser } from "@/lib/mobileAuth";
import { updateProfileImage } from "@/lib/profile";

export const dynamic = "force-dynamic";

export async function POST(req) {
  return withApi(req, async () => {
    const viewer = await requireMobileUser(req);
    const form = await readForm(req);
    const file = form.get("file");

    if (!file || typeof file === "string" || !file.size) {
      return fail(req, "No image file provided", 400, "VALIDATION_ERROR");
    }

    const { signedUrl } = await updateProfileImage(viewer.id, file);
    return ok(req, { profileImageUrl: signedUrl });
  });
}
