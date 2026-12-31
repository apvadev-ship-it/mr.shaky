import { NextResponse } from "next/server";
import { getAdminDb } from "@/lib/insforge-admin";

export async function POST(request: Request) {
  const origin = request.headers.get("origin");
  if (origin && new URL(origin).host !== new URL(request.url).host) return NextResponse.json({ error: "forbidden" }, { status: 403 });
  let body: { orderId?: unknown; subscription?: { endpoint?: unknown; keys?: { p256dh?: unknown; auth?: unknown } } };
  try { body = await request.json(); } catch { return NextResponse.json({ error: "invalid_json" }, { status: 400 }); }
  const orderId = typeof body.orderId === "string" ? body.orderId : "";
  const subscription = body.subscription;
  const endpoint = typeof subscription?.endpoint === "string" ? subscription.endpoint : "";
  const p256dh = typeof subscription?.keys?.p256dh === "string" ? subscription.keys.p256dh : "";
  const auth = typeof subscription?.keys?.auth === "string" ? subscription.keys.auth : "";
  if (!/^[a-f0-9-]{20,50}$/i.test(orderId) || endpoint.length > 2048 || !endpoint.startsWith("https://") || !p256dh || !auth || p256dh.length > 256 || auth.length > 256) {
    return NextResponse.json({ error: "invalid_subscription" }, { status: 400 });
  }

  const db = getAdminDb();
  const { data: order, error: orderError } = await db.from("orders").select("id, status").eq("id", orderId).limit(1);
  if (orderError) return NextResponse.json({ error: "orders_unavailable" }, { status: 503 });
  if (!order?.length || ["completed", "cancelled"].includes((order[0] as { status: string }).status)) return NextResponse.json({ error: "order_not_active" }, { status: 404 });

  const { data: existing } = await db.from("order_push_subscriptions").select("id")
    .eq("order_id", orderId).eq("endpoint", endpoint).limit(1);
  const result = existing?.length
    ? await db.from("order_push_subscriptions").update({ p256dh, auth }).eq("id", (existing[0] as { id: string }).id)
    : await db.from("order_push_subscriptions").insert([{ order_id: orderId, endpoint, p256dh, auth }]);
  if (result.error) return NextResponse.json({ error: "subscription_unavailable" }, { status: 503 });
  return NextResponse.json({ ok: true });
}
