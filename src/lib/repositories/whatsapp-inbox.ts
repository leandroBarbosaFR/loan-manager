import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import { toWhatsappNumber } from "@/lib/whatsapp";

/** Minimal shape of the parts of a Meta webhook payload we consume. */
interface WebhookPayload {
  entry?: {
    changes?: {
      value?: {
        metadata?: { phone_number_id?: string };
        messages?: {
          id?: string;
          from?: string;
          timestamp?: string;
          type?: string;
          text?: { body?: string };
          button?: { text?: string };
        }[];
        statuses?: { id?: string; status?: string }[];
      };
    }[];
  }[];
}

type AdminClient = ReturnType<typeof createAdminClient>;

const onlyDigits = (s: string | null | undefined) => (s ?? "").replace(/\D/g, "");

/** Finds the owner's customer whose phone matches the inbound number. */
async function matchCustomerId(
  admin: AdminClient,
  ownerId: string,
  from: string,
): Promise<string | null> {
  const target = onlyDigits(from);
  if (!target) return null;
  const { data } = await admin
    .from("customers")
    .select("id, phone, phone_ddd")
    .eq("owner_id", ownerId);
  for (const c of data ?? []) {
    const norm = onlyDigits(toWhatsappNumber(c.phone_ddd, c.phone));
    if (!norm) continue;
    if (norm === target || target.endsWith(norm) || norm.endsWith(target)) {
      return c.id;
    }
  }
  return null;
}

/**
 * Processes a WhatsApp Cloud API webhook payload: stores inbound messages under
 * the owner whose number received them, and applies delivery/read status
 * updates. Idempotent — the unique index on wa_message_id ignores duplicates.
 */
export async function ingestWhatsappWebhook(
  payload: WebhookPayload,
): Promise<void> {
  const admin = createAdminClient();

  for (const entry of payload.entry ?? []) {
    for (const change of entry.changes ?? []) {
      const value = change.value;
      const phoneNumberId = value?.metadata?.phone_number_id;
      if (!phoneNumberId) continue;

      // Route to the user who owns this WhatsApp number.
      const { data: settings } = await admin
        .from("whatsapp_settings")
        .select("owner_id")
        .eq("phone_number_id", phoneNumberId)
        .maybeSingle();
      const ownerId = settings?.owner_id;

      for (const m of value?.messages ?? []) {
        if (!ownerId || !m.from) continue;
        const customerId = await matchCustomerId(admin, ownerId, m.from);
        const body = m.text?.body ?? m.button?.text ?? null;
        const ts = m.timestamp
          ? new Date(Number(m.timestamp) * 1000).toISOString()
          : null;
        await admin.from("whatsapp_messages").upsert(
          {
            owner_id: ownerId,
            customer_id: customerId,
            wa_message_id: m.id ?? null,
            direction: "in" as const,
            wa_from: m.from,
            wa_to: phoneNumberId,
            phone: onlyDigits(m.from),
            body,
            type: m.type ?? "text",
            wa_timestamp: ts,
          },
          { onConflict: "wa_message_id", ignoreDuplicates: true },
        );
      }

      for (const s of value?.statuses ?? []) {
        if (!s.id || !s.status) continue;
        await admin
          .from("whatsapp_messages")
          .update({ status: s.status })
          .eq("wa_message_id", s.id);
      }
    }
  }
}
