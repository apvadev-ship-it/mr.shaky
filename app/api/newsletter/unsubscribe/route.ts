import { NextResponse } from 'next/server';
import { getAdminDb } from '@/lib/insforge-admin';

export async function GET(request: Request) {
  const token = new URL(request.url).searchParams.get('token');
  if (!token || !/^[a-f0-9]{64}$/.test(token)) return new NextResponse('Enlace inválido.', { status: 400 });
  // GET only displays a form; mail-provider link scanners cannot unsubscribe users.
  return new NextResponse(`<!doctype html><html lang="es"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Boletín Mr. Shaky</title><body style="font-family:Arial;background:#fff8ed;padding:32px;color:#111"><h1>MR. SHAKY</h1><p>¿Quieres dejar de recibir nuestro boletín?</p><form method="post"><input type="hidden" name="token" value="${token}"><button style="background:#111;color:white;padding:14px;border-radius:12px">Cancelar suscripción</button></form></body></html>`, { headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' } });
}

export async function POST(request: Request) {
  const token = (await request.formData()).get('token');
  if (typeof token !== 'string' || !/^[a-f0-9]{64}$/.test(token)) return new NextResponse('Enlace inválido.', { status: 400 });
  const { error } = await getAdminDb().from('newsletter_subscribers').update({ unsubscribed_at: new Date().toISOString() }).eq('unsubscribe_token', token);
  return new NextResponse(error ? 'No pudimos procesarlo. Inténtalo de nuevo.' : 'Tu suscripción fue cancelada. Gracias por acompañarnos.', { status: error ? 503 : 200 });
}
