import { NextResponse } from "next/server";
import { getUnavailableProductIds } from "@/lib/product-availability";

export async function GET() {
  const result = await getUnavailableProductIds();
  if (!result.ids) return NextResponse.json({ error: "availability_unavailable" }, { status: 503 });
  return NextResponse.json(
    { soldOutIds: result.ids },
    { headers: { "Cache-Control": "no-store" } },
  );
}
