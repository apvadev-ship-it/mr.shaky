import { NextResponse } from "next/server";
import { getAdminDb } from "@/lib/insforge-admin";
import { isOrderAdmin } from "@/lib/admin-auth";
import { notifyOrderStatus } from "@/lib/order-push";

const FIELDS = "id, branch, pickup_date, pickup_time, customer_name, customer_phone, items, subtotal, discount, total, payment_method, status, created_at";
const transitions: Record<string, string[]> = {
  pending_pickup: ["preparing", "cancelled"],
  paid: ["preparing", "cancelled"],
  preparing: ["onway", "cancelled"],
  onway: ["completed", "cancelled"],
};

export async function GET(request: Request) {
  if (!await isOrderAdmin(request)) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const { data, error } = await getAdminDb().from("orders").select(FIELDS)
    .order("created_at", { ascending: false }).limit(100);
  if (error) {
    console.error("[admin.orders] read failed", { error_code: error.code });
    return NextResponse.json({ error: "orders_unavailable" }, { status: 503 });
  }
  return NextResponse.json({ orders: data ?? [] }, { headers: { "Cache-Control": "private, no-store" } });
}

export async function PATCH(request: Request) {
  if (!await isOrderAdmin(request)) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  let body: { orderId?: unknown; status?: unknown };
  try { body = await request.json(); } catch { return NextResponse.json({ error: "invalid_json" }, { status: 400 }); }
  const orderId = typeof body.orderId === "string" ? body.orderId : "";
  const nextStatus = typeof body.status === "string" ? body.status : "";
  if (!/^[a-f0-9-]{20,50}$/i.test(orderId) || !["preparing", "onway", "completed", "cancelled"].includes(nextStatus)) {
    return NextResponse.json({ error: "invalid_update" }, { status: 400 });
  }

  const db = getAdminDb();
  const { data: existing, error: readError } = await db.from("orders").select("id, status").eq("id", orderId).limit(1);
  const current = existing?.[0] as { id: string; status: string } | undefined;
  if (readError) return NextResponse.json({ error: "orders_unavailable" }, { status: 503 });
  if (!current) return NextResponse.json({ error: "not_found" }, { status: 404 });
  if (!transitions[current.status]?.includes(nextStatus)) return NextResponse.json({ error: "invalid_transition" }, { status: 409 });

  const { data: updated, error: updateError } = await db.from("orders").update({ status: nextStatus })
    .eq("id", orderId).eq("status", current.status).select("id, status");
  if (updateError) return NextResponse.json({ error: "update_failed" }, { status: 503 });
  if (!updated?.length) return NextResponse.json({ error: "order_changed" }, { status: 409 });

  const notification = await notifyOrderStatus(orderId, nextStatus);
  return NextResponse.json({ orderId, status: nextStatus, notification });
}

export async function DELETE(request: Request) {
  if (!await isOrderAdmin(request)) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  let body: { orderId?: unknown };
  try { body = await request.json(); } catch { return NextResponse.json({ error: "invalid_json" }, { status: 400 }); }
  const orderId = typeof body.orderId === "string" ? body.orderId : "";
  if (!/^[a-f0-9-]{20,50}$/i.test(orderId)) return NextResponse.json({ error: "invalid_order" }, { status: 400 });
  const { data, error } = await getAdminDb().from("orders").delete().eq("id", orderId).select("id");
  if (error) {
    console.error("[admin.orders] delete failed", { error_code: error.code ?? "unknown" });
    return NextResponse.json({ error: "delete_failed" }, { status: 503 });
  }
  if (!data?.length) return NextResponse.json({ error: "not_found" }, { status: 404 });
  return NextResponse.json({ orderId, deleted: true });
}
