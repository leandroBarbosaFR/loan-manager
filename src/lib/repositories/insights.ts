import "server-only";
import { createClient } from "@/lib/supabase/server";
import { round2 } from "@/lib/calc";
import { today } from "@/lib/format";

export interface MonthPoint {
  month: string; // YYYY-MM
  total: number;
}

export interface AtRiskCustomer {
  customerId: string | null;
  name: string;
  amount: number;
}

export interface DashboardInsights {
  receivedThisMonth: number;
  dueThisMonth: number;
  overdueTotal: number;
  /** Distinct customers behind (an overdue, unpaid installment). */
  behindCustomers: number;
  /** Distinct customers who owe money due this month or earlier and haven't paid. */
  atRiskCustomers: number;
  atRiskList: AtRiskCustomer[];
  /** Collected per month — last 6 months, oldest first. */
  collections: MonthPoint[];
  /** Outstanding due per month — next 6 months, current first. */
  receivables: MonthPoint[];
}

/** Adds `n` months to a YYYY-MM key. */
function shiftMonth(ym: string, n: number): string {
  const y = Number(ym.slice(0, 4));
  const m = Number(ym.slice(5, 7));
  const d = new Date(Date.UTC(y, m - 1 + n, 1));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
}

type InstRow = {
  due_date: string;
  paid_at: string | null;
  amount: number;
  paid_amount: number | null;
  loan: {
    customer_id: string | null;
    customer: { id: string; name: string } | null;
  } | null;
};

export async function getDashboardInsights(): Promise<DashboardInsights> {
  const supabase = await createClient();
  const todayStr = today();
  const month = todayStr.slice(0, 7);
  const monthEnd = shiftMonth(month, 1) + "-01"; // exclusive upper bound

  const [{ data: insts, error: iErr }, { data: pays, error: pErr }] =
    await Promise.all([
      supabase
        .from("installments")
        .select(
          "due_date, paid_at, amount, paid_amount, loan:loans(customer_id, customer:customers(id, name))",
        ),
      supabase.from("payments").select("amount, paid_at"),
    ]);
  if (iErr) throw iErr;
  if (pErr) throw pErr;

  const rows = (insts ?? []) as unknown as InstRow[];

  let dueThisMonth = 0;
  let overdueTotal = 0;
  const behind = new Set<string>();
  const atRisk = new Map<string, AtRiskCustomer>();

  for (const r of rows) {
    const outstanding = round2(r.amount - (r.paid_amount ?? 0));
    if (r.paid_at || outstanding <= 0) continue; // fully settled
    const custKey =
      r.loan?.customer?.id ?? r.loan?.customer_id ?? "—";
    const name = r.loan?.customer?.name ?? "—";

    if (r.due_date < todayStr) {
      overdueTotal = round2(overdueTotal + outstanding);
      behind.add(custKey);
    } else if (r.due_date < monthEnd) {
      dueThisMonth = round2(dueThisMonth + outstanding);
    }
    // "Won't pay this month": owes something due this month or already overdue.
    if (r.due_date < monthEnd) {
      const e = atRisk.get(custKey) ?? { customerId: custKey === "—" ? null : custKey, name, amount: 0 };
      e.amount = round2(e.amount + outstanding);
      atRisk.set(custKey, e);
    }
  }

  // Collections per month (ledger is accurate incl. partial payments).
  const paidByMonth = new Map<string, number>();
  let receivedThisMonth = 0;
  for (const p of pays ?? []) {
    if (!p.paid_at) continue;
    const m = p.paid_at.slice(0, 7);
    paidByMonth.set(m, round2((paidByMonth.get(m) ?? 0) + p.amount));
    if (m === month) receivedThisMonth = round2(receivedThisMonth + p.amount);
  }

  // Outstanding due per future month.
  const dueByMonth = new Map<string, number>();
  for (const r of rows) {
    const outstanding = round2(r.amount - (r.paid_amount ?? 0));
    if (r.paid_at || outstanding <= 0) continue;
    const m = r.due_date.slice(0, 7);
    dueByMonth.set(m, round2((dueByMonth.get(m) ?? 0) + outstanding));
  }

  const collections: MonthPoint[] = [];
  for (let i = 5; i >= 0; i--) {
    const m = shiftMonth(month, -i);
    collections.push({ month: m, total: paidByMonth.get(m) ?? 0 });
  }
  const receivables: MonthPoint[] = [];
  for (let i = 0; i < 6; i++) {
    const m = shiftMonth(month, i);
    receivables.push({ month: m, total: dueByMonth.get(m) ?? 0 });
  }

  const atRiskList = [...atRisk.values()].sort((a, b) => b.amount - a.amount);

  return {
    receivedThisMonth,
    dueThisMonth,
    overdueTotal,
    behindCustomers: behind.size,
    atRiskCustomers: atRisk.size,
    atRiskList,
    collections,
    receivables,
  };
}
