-- Loan repayment frequency: daily / weekly / monthly (default monthly, matching
-- all existing loans). Drives how generated installment due dates are spaced,
-- and lets the dashboard surface daily/weekly loans.
--
-- Run this in the Supabase SQL editor (or via the Supabase CLI).
alter table public.loans
  add column if not exists period_type text not null default 'monthly'
  check (period_type in ('daily', 'weekly', 'monthly'));
