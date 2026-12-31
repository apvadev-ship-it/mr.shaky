import { getAdminDb } from '@/lib/insforge-admin';
import type { OrderRow } from '@/db/types';

export function normalizeEmail(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const email = value.trim().toLowerCase();
  return email.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ? email : null;
}

export function emailConfigured() {
  return Boolean(process.env.RESEND_API_KEY && process.env.RESEND_FROM);
}

function escape(value: string) {
  return value.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));
}

export async function sendEmail(to: string, subject: string, html: string, key: string) {
  if (!emailConfigured()) return false;
  const testRecipient = normalizeEmail(process.env.RESEND_TEST_TO);
  // The shared resend.dev sender must never attempt delivery to customers.
  if (process.env.RESEND_FROM?.includes('@resend.dev') && !testRecipient) throw new Error('email_test_recipient_required');
  const response = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, 'Content-Type': 'application/json', 'Idempotency-Key': key },
    body: JSON.stringify({ from: process.env.RESEND_FROM, to: [testRecipient || to], subject: testRecipient ? `[DEMO] ${subject}` : subject, html: testRecipient ? `<p style="font-family:Arial;background:#fff2b0;padding:14px"><strong>Demostración de Mr. Shaky.</strong> Este correo de prueba se envió únicamente al equipo. No se envió al cliente.</p>${html}` : html }),
    signal: AbortSignal.timeout(10000),
  });
  if (!response.ok) throw new Error(`email_provider_${response.status}`);
  return true;
}

export async function sendOrderConfirmation(orderId: string): Promise<'sent' | 'pending' | 'not_requested'> {
  const db = getAdminDb();
  const { data, error } = await db.from('orders').select('*').eq('id', orderId).limit(1);
  if (error) throw new Error('email_order_lookup_failed');
  const order = (data as OrderRow[] | null)?.[0];
  if (!order?.customer_email) return 'not_requested';
  if (order.confirmation_sent_at) return 'sent';
  if (!['pending_pickup', 'paid'].includes(order.status) || !emailConfigured()) return 'pending';
  const total = new Intl.NumberFormat('es-CO', { style: 'currency', currency: 'COP', maximumFractionDigits: 0 }).format(order.total);
  const html = `<div style="font-family:Arial,sans-serif;background:#fff8ed;padding:28px;color:#111"><h1>MR. SHAKY</h1><h2>Tu pedido está confirmado</h2><p>Hola, ${escape(order.customer_name)}.</p><p>${order.payment_method === 'cash' ? 'Paga al recoger tu pedido.' : 'Recibimos tu pago.'}</p><ul>${order.items.map(item => `<li>${item.qty} × ${escape(item.name)}</li>`).join('')}</ul><p><strong>Total: ${total}</strong></p><p>Recoge en ${escape(order.branch)} el ${escape(order.pickup_date)} a las ${escape(order.pickup_time)}.</p><p>Pedido: ${escape(order.id)}</p></div>`;
  await sendEmail(order.customer_email, 'Tu pedido de Mr. Shaky está confirmado', html, `order-confirmation/${order.id}`);
  const { error: updateError } = await db.from('orders').update({ confirmation_sent_at: new Date().toISOString() }).eq('id', order.id);
  if (updateError) throw new Error('email_status_update_failed');
  return 'sent';
}
