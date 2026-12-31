import { NextResponse } from "next/server";
import { getAdminDb } from "@/lib/insforge-admin";
import { isOrderAdmin } from "@/lib/admin-auth";
import { emailConfigured, normalizeEmail, sendEmail } from "@/lib/shaky-email";

const PAGE_SIZE = 500;
const MAX_RECIPIENTS = 10_000;
const publicMailboxDomains = new Set(["gmail.com", "googlemail.com", "yahoo.com", "outlook.com", "hotmail.com", "live.com", "icloud.com", "protonmail.com", "aol.com"]);
type Subscriber = { email: string; unsubscribe_token: string };
type CampaignInput = {
  campaignId?: unknown;
  subject?: unknown;
  preheader?: unknown;
  title?: unknown;
  message?: unknown;
  buttonText?: unknown;
  buttonUrl?: unknown;
  testOnly?: unknown;
};

const text = (value: unknown, max: number) => typeof value === "string" ? value.trim().slice(0, max) : "";
const escapeHtml = (value: string) => value.replace(/[&<>"']/g, char => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char]!);
function campaignSenderReady() {
  const sender = process.env.RESEND_FROM?.match(/[A-Z0-9._%+-]+@([A-Z0-9.-]+)/i);
  const domain = sender?.[1]?.toLowerCase();
  return Boolean(domain && !publicMailboxDomains.has(domain) && domain !== "resend.dev");
}

function renderEmail(input: { preheader: string; title: string; message: string; buttonText: string; buttonUrl: string; unsubscribeUrl?: string }) {
  const cta = input.buttonText && input.buttonUrl
    ? `<p style="margin:28px 0"><a href="${escapeHtml(input.buttonUrl)}" style="display:inline-block;background:#ffe500;color:#111;text-decoration:none;font-weight:800;padding:14px 23px;border-radius:999px">${escapeHtml(input.buttonText)}</a></p>`
    : "";
  const unsubscribe = input.unsubscribeUrl
    ? `<p style="margin:25px 0 0;color:#777;font-size:12px;line-height:1.6">Recibes este correo porque te suscribiste al boletín de Mr. Shaky. <a href="${escapeHtml(input.unsubscribeUrl)}" style="color:#4f4600">Cancelar suscripción</a>.</p>`
    : `<p style="margin:25px 0 0;color:#777;font-size:12px">Vista previa enviada al equipo; no se envió a los suscriptores.</p>`;
  return `<!doctype html><html><body style="margin:0;background:#f5f4ef;font-family:Arial,sans-serif;color:#111"><span style="display:none!important;visibility:hidden;opacity:0;height:0;width:0">${escapeHtml(input.preheader)}</span><div style="max-width:620px;margin:0 auto;padding:28px 16px"><div style="background:#0b0b0b;color:#fff;padding:25px 30px;border-radius:18px 18px 0 0;border-bottom:8px solid #ffe500"><div style="font-size:12px;font-weight:800;letter-spacing:4px;color:#ffe500">MR. SHAKY</div><div style="margin-top:9px;font-size:11px;letter-spacing:3px;color:#e5e5e5">NUTRIBAR · COMIDA QUE IMPULSA</div></div><main style="background:#fff;padding:34px 30px;border-radius:0 0 18px 18px;box-shadow:0 12px 30px #11111110"><h1 style="font-size:29px;line-height:1.15;margin:0 0 18px;font-weight:900">${escapeHtml(input.title)}</h1><div style="font-size:16px;line-height:1.75;color:#333">${escapeHtml(input.message).replace(/\n/g,"<br>")}</div>${cta}${unsubscribe}</main></div></body></html>`;
}

export async function GET(request: Request) {
  if (!await isOrderAdmin(request)) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const { count, error } = await getAdminDb().from("newsletter_subscribers")
    .select("id", { count: "exact", head: true })
    .is("unsubscribed_at", null);
  if (error) {
    console.error("[admin.newsletter] count failed", { error_code: error.code ?? "unknown" });
    return NextResponse.json({ error: "newsletter_unavailable" }, { status: 503 });
  }
  const previewAvailable = Boolean(normalizeEmail(process.env.RESEND_TEST_TO));
  const testMode = previewAvailable || Boolean(process.env.RESEND_FROM?.toLowerCase().includes("@resend.dev"));
  const configured = emailConfigured();
  return NextResponse.json({ activeSubscribers: count ?? 0, configured, testMode, previewAvailable, canSendCampaign: configured && !testMode && campaignSenderReady() }, {
    headers: { "Cache-Control": "private, no-store" },
  });
}

export async function POST(request: Request) {
  if (!await isOrderAdmin(request)) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  let input: CampaignInput;
  try { input = await request.json() as CampaignInput; } catch { return NextResponse.json({ error: "invalid_json" }, { status: 400 }); }

  const campaignId = text(input.campaignId, 100);
  const subject = text(input.subject, 120);
  const preheader = text(input.preheader, 160);
  const title = text(input.title, 120);
  const message = text(input.message, 5000);
  const buttonText = text(input.buttonText, 48);
  const rawButtonUrl = text(input.buttonUrl, 500);
  if (!/^[a-zA-Z0-9_-]{8,100}$/.test(campaignId) || subject.length < 3 || title.length < 3 || message.length < 5) {
    return NextResponse.json({ error: "Completa el asunto, título y mensaje del boletín." }, { status: 400 });
  }
  let buttonUrl = "";
  if (rawButtonUrl) {
    try {
      const url = new URL(rawButtonUrl);
      if (url.protocol !== "https:") throw new Error("https_required");
      buttonUrl = url.href;
    } catch { return NextResponse.json({ error: "El enlace del botón debe ser una URL HTTPS válida." }, { status: 400 }); }
  }
  if (buttonText && !buttonUrl) return NextResponse.json({ error: "Añade un enlace seguro o quita el texto del botón." }, { status: 400 });
  if (buttonUrl && !buttonText) return NextResponse.json({ error: "Añade el texto del botón o quita el enlace." }, { status: 400 });
  if (!emailConfigured()) return NextResponse.json({ error: "El servicio de correo todavía no está configurado." }, { status: 503 });

  if (input.testOnly === true) {
    const testRecipient = normalizeEmail(process.env.RESEND_TEST_TO);
    if (!testRecipient) return NextResponse.json({ error: "Falta configurar el correo interno de pruebas." }, { status: 503 });
    try {
      await sendEmail(testRecipient, subject, renderEmail({ preheader, title, message, buttonText, buttonUrl }), `newsletter-preview/${campaignId}`);
      return NextResponse.json({ sent: 1, test: true });
    } catch {
      console.error("[admin.newsletter] preview failed");
      return NextResponse.json({ error: "No se pudo entregar la prueba. Revisa la configuración del remitente." }, { status: 502 });
    }
  }

  if (normalizeEmail(process.env.RESEND_TEST_TO) || !campaignSenderReady()) return NextResponse.json({ error: "Para enviar el boletín a clientes necesitas un remitente de un dominio propio verificado en Resend y desactivar el destino de pruebas." }, { status: 409 });

  const db = getAdminDb();
  const recipients: Subscriber[] = [];
  for (let offset = 0; offset < MAX_RECIPIENTS; offset += PAGE_SIZE) {
    const { data, error } = await db.from("newsletter_subscribers")
      .select("email, unsubscribe_token")
      .is("unsubscribed_at", null)
      .order("id", { ascending: true })
      .range(offset, offset + PAGE_SIZE - 1);
    if (error) {
      console.error("[admin.newsletter] recipient read failed", { error_code: error.code ?? "unknown" });
      return NextResponse.json({ error: "No se pudo cargar la lista de suscriptores." }, { status: 503 });
    }
    const page = (data ?? []) as Subscriber[];
    recipients.push(...page);
    if (page.length < PAGE_SIZE) break;
  }
  if (!recipients.length) return NextResponse.json({ error: "Todavía no hay suscriptores activos." }, { status: 409 });

  const from = process.env.RESEND_FROM!;
  const baseUrl = process.env.PUBLIC_URL || "https://mr-shaky.apvadev.workers.dev";
  let sent = 0;
  for (let offset = 0; offset < recipients.length; offset += 100) {
    const batch = recipients.slice(offset, offset + 100).map(recipient => {
      const unsubscribeUrl = new URL(`/api/newsletter/unsubscribe?token=${encodeURIComponent(recipient.unsubscribe_token)}`, baseUrl).href;
      return { from, to: [recipient.email], subject, html: renderEmail({ preheader, title, message, buttonText, buttonUrl, unsubscribeUrl }) };
    });
    try {
      const response = await fetch("https://api.resend.com/emails/batch", {
        method: "POST",
        headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, "Content-Type": "application/json", "Idempotency-Key": `newsletter/${campaignId}/${offset}` },
        body: JSON.stringify(batch),
        signal: AbortSignal.timeout(15000),
      });
      if (!response.ok) {
        console.error("[admin.newsletter] provider rejected batch", { status: response.status, sent });
        return NextResponse.json({ error: `El proveedor rechazó el envío después de ${sent} correos.`, sent, failed: batch.length }, { status: 502 });
      }
      sent += batch.length;
    } catch {
      console.error("[admin.newsletter] batch request failed", { sent });
      return NextResponse.json({ error: `El envío se interrumpió después de ${sent} correos.`, sent, failed: batch.length }, { status: 502 });
    }
  }
  return NextResponse.json({ sent, test: false, truncated: recipients.length === MAX_RECIPIENTS });
}
