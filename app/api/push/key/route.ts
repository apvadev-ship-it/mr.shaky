import { NextResponse } from "next/server";

export async function GET() {
  const publicKey = process.env.PUSH_VAPID_PUBLIC_KEY;
  if (!publicKey) return NextResponse.json({ error: "push_unavailable" }, { status: 503 });
  return NextResponse.json({ publicKey }, { headers: { "Cache-Control": "public, max-age=3600" } });
}
