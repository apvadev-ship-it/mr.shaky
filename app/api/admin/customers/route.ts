import { NextResponse } from "next/server";
import { getAdminDb } from "@/lib/insforge-admin";
import { isOrderAdmin } from "@/lib/admin-auth";

const PAGE_SIZE = 500;
const MAX_ORDERS = 10_000;
const EXCLUDED_FROM_SPEND = new Set(["failed", "cancelled", "refunded"]);

type CustomerOrder = {
  customer_name: string;
  customer_phone: string;
  customer_email: string | null;
  total: number;
  status: string;
  created_at: string;
};

type CustomerSummary = {
  id: string;
  name: string;
  phone: string;
  email: string | null;
  orderCount: number;
  totalSpent: number;
  lastOrderAt: string;
};

export async function GET(request: Request) {
  if (!await isOrderAdmin(request)) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  const db = getAdminDb();
  const rows: CustomerOrder[] = [];
  for (let offset = 0; offset < MAX_ORDERS; offset += PAGE_SIZE) {
    const { data, error } = await db.from("orders")
      .select("customer_name, customer_phone, customer_email, total, status, created_at")
      .order("created_at", { ascending: false })
      .order("id", { ascending: false })
      .range(offset, offset + PAGE_SIZE - 1);
    if (error) {
      console.error("[admin.customers] read failed", { error_code: error.code ?? "unknown" });
      return NextResponse.json({ error: "customers_unavailable" }, { status: 503 });
    }
    const page = (data ?? []) as CustomerOrder[];
    rows.push(...page);
    if (page.length < PAGE_SIZE) break;
  }

  const customers = new Map<string, CustomerSummary>();
  for (const order of rows) {
    const phone = order.customer_phone.trim();
    const phoneKey = phone.replace(/\D/g, "");
    const key = phoneKey || phone.toLocaleLowerCase("es");
    const existing = customers.get(key);
    if (existing) {
      existing.orderCount += 1;
      if (!EXCLUDED_FROM_SPEND.has(order.status)) existing.totalSpent += order.total;
      existing.email ??= order.customer_email;
      continue;
    }
    customers.set(key, {
      id: key,
      name: order.customer_name.trim() || "Cliente sin nombre",
      phone,
      email: order.customer_email,
      orderCount: 1,
      totalSpent: EXCLUDED_FROM_SPEND.has(order.status) ? 0 : order.total,
      lastOrderAt: order.created_at,
    });
  }

  const sorted = [...customers.values()].sort((a, b) =>
    a.name.localeCompare(b.name, "es", { sensitivity: "base" }) || a.phone.localeCompare(b.phone, "es"),
  );
  return NextResponse.json({ customers: sorted, truncated: rows.length === MAX_ORDERS }, {
    headers: { "Cache-Control": "private, no-store" },
  });
}
