import { NextResponse } from "next/server";
import { getAdminDb } from "@/lib/insforge-admin";
import { products, branches } from "@/lib/demo-data";
import { getCouponPercent, applyDiscount } from "@/lib/coupons";
import crypto from "node:crypto";
import { normalizeEmail, sendOrderConfirmation } from "@/lib/shaky-email";
import { createPickupReceiptPng } from "@/lib/pickup-receipt";
import { getUnavailableProductIds } from "@/lib/product-availability";
import { hasPickupNotice } from "@/lib/pickup-time";

interface OrderInput {
  branch: string;
  pickupDate: string;
  pickupTime: string;
  customerName: string;
  customerPhone: string;
  customerEmail?: string;
  cart: Record<string, number>;
  couponCode?: string;
}

async function notifyPickupOrderOnTelegram(order: {
  id: string;
  branch: string;
  pickupDate: string;
  pickupTime: string;
  customerName: string;
  customerPhone: string;
  items: { name: string; qty: number; price: number }[];
  subtotal: number;
  discount: number;
  couponCode?: string | null;
  total: number;
}) {
  const botToken = process.env.TELEGRAM_BOT_TOKEN;
  const chatId = process.env.TELEGRAM_CHAT_ID;
  if (!botToken || !chatId) return;

  const money = new Intl.NumberFormat("es-CO", { style: "currency", currency: "COP", maximumFractionDigits: 0 });
  const html = (value: string) => value.replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char]!);
  const shortId = order.id.slice(0, 8).toUpperCase();
  const message = [
    "🟡 <b>MR. SHAKY</b>  ·  NUEVO PEDIDO",
    `Pedido <b>#${shortId}</b>  |  Pago al recoger`,
    "",
    "👤 <b>CLIENTE</b>",
    html(order.customerName),
    `📞 ${html(order.customerPhone)}`,
    "",
    "📍 <b>DATOS DE RECOGIDA</b>",
    `${html(order.branch)}  ·  ${html(order.pickupDate)} a las ${html(order.pickupTime)}`,
    "",
    "🧺 <b>RESUMEN DEL PEDIDO</b>",
    ...order.items.map((item) => `• ${item.qty} × ${html(item.name)} — ${money.format(item.price * item.qty)}`),
    "",
    `Subtotal  ${money.format(order.subtotal)}`,
    ...(order.discount > 0 ? [`Descuento${order.couponCode ? ` (${html(order.couponCode)})` : ""}  −${money.format(order.discount)}`] : []),
    `💛 <b>TOTAL  ${money.format(order.total)}</b>`,
    "",
    "🧾 La factura está adjunta en el siguiente mensaje.",
  ].join("\n");

  try {
    const response = await fetch(`https://api.telegram.org/bot${botToken}/sendMessage`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ chat_id: chatId, text: message, parse_mode: "HTML", disable_web_page_preview: true }),
      signal: AbortSignal.timeout(5000),
    });
    const result = (await response.json().catch(() => null)) as { ok?: boolean } | null;
    if (!response.ok || !result?.ok) console.error("[orders.telegram] notification failed", { status: response.status });

    try {
      const png = await createPickupReceiptPng(order);
      const form = new FormData();
      form.set("chat_id", chatId);
      form.set("caption", `🧾 Factura · Pedido #${shortId}`);
      form.set("photo", new Blob([png.slice().buffer as ArrayBuffer], { type: "image/png" }), "recibo-mr-shaky.png");
      const photoResponse = await fetch(`https://api.telegram.org/bot${botToken}/sendPhoto`, {
        method: "POST",
        body: form,
        signal: AbortSignal.timeout(10000),
      });
      const photoResult = (await photoResponse.json().catch(() => null)) as { ok?: boolean } | null;
      if (!photoResponse.ok || !photoResult?.ok) console.error("[orders.telegram] receipt failed", { status: photoResponse.status });
    } catch {
      // The text alert is still useful, and a Telegram/rendering issue must not undo the saved order.
      console.error("[orders.telegram] receipt unavailable");
    }
  } catch {
    // The order is already saved; a Telegram outage must not invalidate it.
    console.error("[orders.telegram] notification unavailable");
  }
}

// Cash-on-pickup path: no charge happens here. Nothing is sent to Wompi.
export async function POST(request: Request) {
  let input: OrderInput;
  try {
    input = (await request.json()) as OrderInput;
  } catch {
    return NextResponse.json({ error: "invalid_json" }, { status: 400 });
  }

  const branch = branches.find((b) => b.id === input.branch);
  const customerName = input.customerName?.trim();
  const customerPhone = input.customerPhone?.trim();
  const customerEmail = normalizeEmail(input.customerEmail);
  if (input.customerEmail && !customerEmail) return NextResponse.json({ error: "invalid_email" }, { status: 400 });
  if (!branch || !input.pickupDate || !input.pickupTime || !customerName || !customerPhone) {
    return NextResponse.json({ error: "missing_fields" }, { status: 400 });
  }
  if (!hasPickupNotice(input.pickupDate, input.pickupTime)) {
    return NextResponse.json({ error: "pickup_time_too_soon" }, { status: 400 });
  }

  const items = Object.entries(input.cart ?? {})
    .filter(([, qty]) => Number.isInteger(qty) && qty > 0 && qty <= 99)
    .map(([id, qty]) => {
      const product = products.find((p) => p.id === id);
      return product ? { id, name: product.name, qty, price: product.price } : null;
    })
    .filter((v): v is { id: string; name: string; qty: number; price: number } => v !== null);

  if (!items.length) {
    return NextResponse.json({ error: "empty_cart" }, { status: 400 });
  }

  const availability = await getUnavailableProductIds();
  if (!availability.ids) return NextResponse.json({ error: "availability_unavailable" }, { status: 503 });
  const unavailable = items.filter((item) => availability.ids!.includes(item.id));
  if (unavailable.length) return NextResponse.json({ error: "products_sold_out", products: unavailable.map(({ id, name }) => ({ id, name })) }, { status: 409 });

  const subtotal = items.reduce((sum, i) => sum + i.price * i.qty, 0);
  // Rule: never trust a discount computed on the client — recompute from the fixed coupon table.
  const couponPercent = getCouponPercent(input.couponCode);
  const couponCode = couponPercent !== null ? input.couponCode!.trim().toUpperCase() : null;
  const total = couponPercent !== null ? applyDiscount(subtotal, couponPercent) : subtotal;
  const discount = subtotal - total;
  const orderId = crypto.randomUUID();

  // Inserts take an array. The admin client runs as project_admin, the only role
  // with access to `orders`.
  const { error } = await getAdminDb()
    .from("orders")
    .insert([{
      id: orderId,
      branch: branch.name,
      pickup_date: input.pickupDate,
      pickup_time: input.pickupTime,
      customer_name: customerName,
      customer_phone: customerPhone,
      customer_email: customerEmail,
      items: items.map(({ id, name, qty }) => ({ id, name, qty })),
      subtotal,
      coupon_code: couponCode,
      discount,
      total,
      currency: "COP",
      payment_method: "cash",
      status: "pending_pickup",
    }]);

  if (error) {
    // Log the code only — never the row, which carries the customer's name and phone.
    console.error("[orders.create] insert failed", { error_code: error.code });
    return NextResponse.json({ error: "order_not_created" }, { status: 500 });
  }

  await notifyPickupOrderOnTelegram({
    id: orderId,
    branch: branch.name,
    pickupDate: input.pickupDate,
    pickupTime: input.pickupTime,
    customerName,
    customerPhone,
    items: items.map(({ name, qty, price }) => ({ name, qty, price })),
    subtotal,
    discount,
    couponCode,
    total,
  });

  let emailStatus: string = "pending";
  try { emailStatus = await sendOrderConfirmation(orderId); } catch { console.error("[orders] confirmation pending"); }
  return NextResponse.json({
    emailStatus,
    orderId,
    branch: branch.name,
    pickupDate: input.pickupDate,
    pickupTime: input.pickupTime,
    subtotal,
    couponCode,
    discount,
    total,
    items: items.map(({ name, qty }) => ({ name, qty })),
  });
}
