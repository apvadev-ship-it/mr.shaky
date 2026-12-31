import { NextResponse } from 'next/server';
import crypto from 'node:crypto';
import { getAdminDb, PG_UNIQUE_VIOLATION } from '@/lib/insforge-admin';
import { normalizeEmail, sendEmail, emailConfigured } from '@/lib/shaky-email';

export async function POST(request: Request) {
  let input: { email?: unknown; consent?: unknown };
  try { input = await request.json(); } catch { return NextResponse.json({ error: 'Solicitud inválida.' }, { status: 400 }); }
  const email = normalizeEmail(input.email);
  if (!email || input.consent !== true) return NextResponse.json({ error: 'Escribe un correo válido y acepta recibir el boletín.' }, { status: 400 });
  const token = crypto.randomBytes(32).toString('hex');
  const db = getAdminDb();
  const { data, error } = await db.from('newsletter_subscribers').insert([{ email, unsubscribe_token: token }]).select('id');
  if (error && error.code !== PG_UNIQUE_VIOLATION) return NextResponse.json({ error: 'No pudimos guardar tu suscripción. Inténtalo de nuevo.' }, { status: 503 });
  // A duplicate must not send another welcome or reveal whether the address exists.
  if (!error && emailConfigured()) {
    const id = (data as { id: string }[] | null)?.[0]?.id;
    const url = new URL(`/api/newsletter/unsubscribe?token=${token}`, process.env.PUBLIC_URL || 'https://mr-shaky.apvadev.workers.dev').href;
    try {
      await sendEmail(email, 'Bienvenido a la familia Shaky', `<div style="font-family:Arial,sans-serif;padding:28px;background:#fff8ed;color:#111"><h1>MR. SHAKY</h1><h2>¡Ya eres parte de la familia!</h2><p>Guardamos tu suscripción para recibir novedades y promociones.</p>${process.env.RESEND_TEST_TO ? '<p>Vista previa del boletín para el equipo.</p>' : `<p><a href="${url}">Cancelar mi suscripción</a></p>`}</div>`, `newsletter-welcome/${id}`);
    } catch { console.error('[newsletter] welcome email pending'); }
  }
  return NextResponse.json({ subscribed: true });
}
