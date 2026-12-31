import { createClient } from "@insforge/sdk";

/** Trust admin actions only when InsForge validates the session and its email is allow-listed. */
export async function getOrderAdminIdentity(request: Request): Promise<{ id: string; email: string } | null> {
  const token = request.headers.get("authorization")?.match(/^Bearer\s+(.+)$/i)?.[1];
  const baseUrl = process.env.INSFORGE_URL;
  const anonKey = process.env.NEXT_PUBLIC_INSFORGE_ANON_KEY;
  const allowedEmails = (process.env.MR_SHAKY_ADMIN_EMAILS ?? "")
    .split(",").map((email) => email.trim().toLowerCase()).filter(Boolean);
  if (!token || token.length > 8192 || !baseUrl || !anonKey || !allowedEmails.length) return null;

  try {
    const authClient = createClient({ baseUrl, anonKey, accessToken: token });
    const { data, error } = await authClient.auth.getCurrentUser();
    const email = data.user?.email?.toLowerCase();
    const id = data.user?.id;
    return !error && id && email && allowedEmails.includes(email) ? { id, email } : null;
  } catch {
    return null;
  }
}

export async function isOrderAdmin(request: Request): Promise<boolean> {
  return (await getOrderAdminIdentity(request)) !== null;
}
