import { readJson } from "@/lib/api/request";
import { createClient } from "@/lib/supabase/server";
import { getHostStatus } from "@/services/host-request.service";
import {
  getProfile,
  updateDisplayName,
  deleteAccount,
  ProfileNotFoundError,
} from "@/services/profile.service";
import { removeUserAvatars } from "@/lib/supabase/avatar-storage";
import { removeUserPaymentQrs } from "@/lib/supabase/payment-qr-storage";
import { updateProfileSchema, deleteAccountSchema } from "@/validators";
import { apiSuccess, apiError, handleApiError } from "@/lib/api/response";
import { rateLimit } from "@/lib/rate-limit";

// GET   /api/users/me — fetch authenticated user profile
// PATCH /api/users/me — update display name
// DELETE /api/users/me — erase the account and every run it hosted
export async function GET(): Promise<Response> {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return apiError("UNAUTHORIZED", "Not signed in", 401);

    let displayName = (user.user_metadata?.displayName as string | undefined) ?? null;
    let avatarUrl: string | null = null;
    let paymentQrUrl: string | null = null;
    try {
      const profile = await getProfile(user.id);
      displayName = profile.displayName;
      avatarUrl = profile.avatarUrl;
      paymentQrUrl = profile.paymentQrUrl;
    } catch (err) {
      if (!(err instanceof ProfileNotFoundError)) throw err;
    }

    return apiSuccess({
      id: user.id,
      email: user.email ?? null,
      displayName,
      avatarUrl,
      paymentQrUrl,
      hostStatus: await getHostStatus(user.id),
    });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PATCH(req: Request): Promise<Response> {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return apiError("UNAUTHORIZED", "Not signed in", 401);

    const limited = await rateLimit(req, "profileWrite", { userId: user.id });
    if (limited) return limited;

    const body: unknown = await readJson(req);
    const result = updateProfileSchema.safeParse(body);
    if (!result.success) {
      const details = result.error.flatten();
      return apiError("VALIDATION", details.fieldErrors.displayName?.[0] ?? "Invalid request payload", 400, details);
    }

    return apiSuccess(await updateDisplayName(user.id, result.data.displayName));
  } catch (err) {
    return handleApiError(err);
  }
}

export async function DELETE(req: Request): Promise<Response> {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return apiError("UNAUTHORIZED", "Not signed in", 401);

    const limited = await rateLimit(req, "accountDelete", { userId: user.id });
    if (limited) return limited;

    const body: unknown = await readJson(req);
    const result = deleteAccountSchema.safeParse(body);
    if (!result.success) {
      return apiError("VALIDATION", "Type DELETE to confirm", 400, result.error.flatten());
    }

    // Storage cleanup needs the user's own session, so it runs before the auth row goes away.
    // A failed cleanup must not block the erase.
    for (const removeObjects of [removeUserAvatars, removeUserPaymentQrs]) {
      try {
        await removeObjects(supabase, user.id);
      } catch (cleanupErr) {
        console.error(cleanupErr);
      }
    }

    await deleteAccount(user.id);
    return apiSuccess({ deleted: true });
  } catch (err) {
    return handleApiError(err);
  }
}
