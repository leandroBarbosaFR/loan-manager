import "server-only";
import { createClient } from "@/lib/supabase/server";
import type { WhatsappMessage } from "@/types/database";

export interface Conversation {
  phone: string;
  customerId: string | null;
  customerName: string | null;
  lastBody: string | null;
  lastAt: string;
  lastDirection: "in" | "out";
  count: number;
}

type Row = WhatsappMessage & { customer: { id: string; name: string } | null };

/** Groups the signed-in user's messages into one conversation per phone. */
export async function listConversations(): Promise<Conversation[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("whatsapp_messages")
    .select("*, customer:customers(id, name)")
    .order("created_at", { ascending: false });
  if (error) throw error;

  const byPhone = new Map<string, Conversation>();
  for (const m of (data ?? []) as unknown as Row[]) {
    const key = m.phone ?? m.wa_from ?? m.wa_to ?? m.id;
    const existing = byPhone.get(key);
    if (!existing) {
      byPhone.set(key, {
        phone: key,
        customerId: m.customer?.id ?? m.customer_id,
        customerName: m.customer?.name ?? null,
        lastBody: m.body,
        lastAt: m.created_at,
        lastDirection: m.direction,
        count: 1,
      });
    } else {
      existing.count += 1;
      if (!existing.customerName && m.customer?.name) {
        existing.customerName = m.customer.name;
        existing.customerId = m.customer.id;
      }
    }
  }
  // Already sorted by created_at desc, so the first row per phone is the latest.
  return [...byPhone.values()].sort((a, b) => b.lastAt.localeCompare(a.lastAt));
}

/** Full message thread for one phone, oldest first. */
export async function listThread(phone: string): Promise<WhatsappMessage[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("whatsapp_messages")
    .select("*")
    .eq("phone", phone)
    .order("created_at", { ascending: true });
  if (error) throw error;
  return (data ?? []) as WhatsappMessage[];
}
