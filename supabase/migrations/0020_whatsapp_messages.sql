-- WhatsApp two-way messaging (Stage 1: receive + view).
--
-- Additive only — nothing existing changes. Per-user WhatsApp number lives on
-- whatsapp_settings (nullable); inbound messages are routed to the owner whose
-- phone_number_id matches, and stored in whatsapp_messages (RLS: owner-only).
--
-- Run this in the Supabase SQL editor (or via the Supabase CLI).

alter table public.whatsapp_settings
  add column if not exists phone_number_id text,
  add column if not exists access_token text,
  add column if not exists waba_id text;

create table if not exists public.whatsapp_messages (
  id            uuid primary key default gen_random_uuid(),
  owner_id      uuid not null references auth.users (id) on delete cascade,
  customer_id   uuid references public.customers (id) on delete set null,
  wa_message_id text,
  direction     text not null check (direction in ('in', 'out')),
  wa_from       text,
  wa_to         text,
  phone         text,   -- normalized customer number, used to group a thread
  body          text,
  type          text not null default 'text',
  status        text,   -- outbound: sent/delivered/read/failed
  wa_timestamp  timestamptz,
  created_at    timestamptz not null default now()
);

alter table public.whatsapp_messages enable row level security;
drop policy if exists "owner access" on public.whatsapp_messages;
create policy "owner access" on public.whatsapp_messages
  for all to authenticated
  using (owner_id = auth.uid()) with check (owner_id = auth.uid());

create index if not exists whatsapp_messages_owner_phone_idx
  on public.whatsapp_messages (owner_id, phone, created_at);
-- Idempotency: the same webhook event never inserts twice.
create unique index if not exists whatsapp_messages_wa_id_idx
  on public.whatsapp_messages (wa_message_id)
  where wa_message_id is not null;
