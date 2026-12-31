import { NextResponse } from "next/server";
import { getAdminDb } from "@/lib/insforge-admin";
import { getOrderAdminIdentity } from "@/lib/admin-auth";
import { products } from "@/lib/demo-data";

export async function GET(request: Request) {
  if (!await getOrderAdminIdentity(request)) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const { data, error } = await getAdminDb().from("product_availability")
    .select("product_id, available, updated_at");
  if (error) {
    console.error("[admin.products] read failed", { error_code: error.code ?? "unknown" });
    return NextResponse.json({ error: "availability_unavailable" }, { status: 503 });
  }
  const stockById = new Map((data ?? []).map((row) => {
    const stock = row as { product_id: string; available: boolean; updated_at: string };
    return [stock.product_id, stock] as const;
  }));
  return NextResponse.json({ products: products.map((product) => {
    const stock = stockById.get(product.id);
    return { id: product.id, name: product.name, category: product.category, image: product.image, price: product.price, available: stock?.available ?? true, updatedAt: stock?.updated_at ?? null };
  }) }, { headers: { "Cache-Control": "private, no-store" } });
}

export async function PATCH(request: Request) {
  const identity = await getOrderAdminIdentity(request);
  if (!identity) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  let body: { productId?: unknown; available?: unknown };
  try { body = await request.json(); } catch { return NextResponse.json({ error: "invalid_json" }, { status: 400 }); }
  const productId = typeof body.productId === "string" ? body.productId : "";
  const available = body.available;
  if (!products.some((product) => product.id === productId) || typeof available !== "boolean") {
    return NextResponse.json({ error: "invalid_product_update" }, { status: 400 });
  }

  const db = getAdminDb();
  const row = { available, updated_at: new Date().toISOString(), updated_by: identity.id };
  const { data: current, error: readError } = await db.from("product_availability")
    .select("product_id").eq("product_id", productId).limit(1);
  if (readError) return NextResponse.json({ error: "availability_unavailable" }, { status: 503 });
  const result = current?.length
    ? await db.from("product_availability").update(row).eq("product_id", productId)
    : await db.from("product_availability").insert([{ product_id: productId, ...row }]);
  if (result.error) {
    console.error("[admin.products] update failed", { error_code: result.error.code ?? "unknown" });
    return NextResponse.json({ error: "availability_update_failed" }, { status: 503 });
  }
  return NextResponse.json({ productId, available });
}
