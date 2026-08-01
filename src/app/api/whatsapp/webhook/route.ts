import { NextResponse, type NextRequest } from "next/server";
import crypto from "crypto";
import { ingestWhatsappWebhook } from "@/lib/repositories/whatsapp-inbox";

export const dynamic = "force-dynamic";
export const maxDuration = 30;

/**
 * WhatsApp Cloud API webhook.
 *
 * GET  — Meta's verification handshake (echoes hub.challenge when the token
 *        matches WHATSAPP_WEBHOOK_VERIFY_TOKEN).
 * POST — inbound messages and status updates. Verified with the app secret
 *        (X-Hub-Signature-256) and always answered 200 so Meta doesn't retry.
 */
export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const mode = searchParams.get("hub.mode");
  const token = searchParams.get("hub.verify_token");
  const challenge = searchParams.get("hub.challenge");

  const expected = process.env.WHATSAPP_WEBHOOK_VERIFY_TOKEN;
  if (mode === "subscribe" && expected && token === expected) {
    return new NextResponse(challenge ?? "", { status: 200 });
  }
  return new NextResponse("Forbidden", { status: 403 });
}

function validSignature(raw: string, header: string | null, secret: string) {
  if (!header) return false;
  const expected =
    "sha256=" + crypto.createHmac("sha256", secret).update(raw).digest("hex");
  const a = Buffer.from(header);
  const b = Buffer.from(expected);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

export async function POST(request: NextRequest) {
  const raw = await request.text();

  const secret = process.env.WHATSAPP_APP_SECRET;
  if (secret) {
    const header = request.headers.get("x-hub-signature-256");
    if (!validSignature(raw, header, secret)) {
      return new NextResponse("Invalid signature", { status: 401 });
    }
  }

  try {
    await ingestWhatsappWebhook(JSON.parse(raw));
  } catch {
    // Swallow: always ack so Meta doesn't retry-storm a transient failure.
  }
  return NextResponse.json({ received: true });
}
