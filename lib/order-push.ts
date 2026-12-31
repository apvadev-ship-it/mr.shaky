import webpush from "web-push";
import { getAdminDb } from "@/lib/insforge-admin";

type PushRow = { id: string; endpoint: string; p256dh: string; auth: string };
const STATUS_COPY: Record<string, { title: string; body: string }> = {
  preparing: { title: "¡Ya estamos preparando tu pedido!", body: "En Mr. Shaky lo estamos preparando con todo el sabor. Te avisamos cuando vaya en camino." },
  onway: { title: "¡Tu pedido va en camino!", body: "Tu pedido de Mr. Shaky ya salió. Mantente atento." },
  completed: { title: "¡Pedido entregado!", body: "Esperamos que lo disfrutes. Gracias por elegir Mr. Shaky." },
  cancelled: { title: "Actualización de tu pedido", body: "Tu pedido fue cancelado. Comunícate con la sucursal si necesitas ayuda." },
};

export async function notifyOrderStatus(orderId: string, status: string) {
  const copy = STATUS_COPY[status];
  const publicKey = process.env.PUSH_VAPID_PUBLIC_KEY;
  const privateKey = process.env.PUSH_VAPID_PRIVATE_KEY;
  if (!copy) return { sent: 0, attempted: 0, failed: 0, configured: true, subscribed: 0 };
  if (!publicKey || !privateKey) return { sent: 0, attempted: 0, failed: 0, configured: false, subscribed: 0 };

  const { data, error } = await getAdminDb().from("order_push_subscriptions")
    .select("id, endpoint, p256dh, auth").eq("order_id", orderId).limit(100);
  if (error) {
    console.error("[orders.push] subscription lookup failed", { error_code: error.code ?? "unknown" });
    return { sent: 0, attempted: 0, failed: 0, configured: true, subscribed: 0, lookupFailed: true };
  }
  if (!data?.length) return { sent: 0, attempted: 0, failed: 0, configured: true, subscribed: 0 };

  webpush.setVapidDetails("https://mr-shaky.apvadev.workers.dev", publicKey, privateKey);
  let sent = 0;
  let failed = 0;
  await Promise.all((data as PushRow[]).map(async (row) => {
    try {
      await webpush.sendNotification(
        { endpoint: row.endpoint, keys: { p256dh: row.p256dh, auth: row.auth } },
        JSON.stringify({ ...copy, orderId, url: "/pedido" }),
        { TTL: 300, urgency: "high" },
      );
      sent++;
    } catch (error) {
      failed++;
      const statusCode = (error as { statusCode?: number }).statusCode;
      if (statusCode === 404 || statusCode === 410) {
        await getAdminDb().from("order_push_subscriptions").delete().eq("id", row.id);
      }
      // Push outages must not undo a valid order-state change. Never log endpoints/keys.
      console.error("[orders.push] delivery failed", { status_code: statusCode ?? 0 });
    }
  }));
  return { sent, attempted: data.length, failed, configured: true, subscribed: data.length };
}
