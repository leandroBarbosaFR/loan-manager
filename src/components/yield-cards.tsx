"use client";

import { useEffect, useState } from "react";
import { formatMoney, formatPercent } from "@/lib/format";
import { useT } from "@/lib/i18n/context";
import { cn } from "@/lib/utils";

type Mode = "received" | "expected";

const STORAGE_KEY = "dashboard.yieldMode";

function isMode(value: string | null): value is Mode {
  return value === "received" || value === "expected";
}

/**
 * Two cards — yield percentage and interest earned — sharing one toggle
 * between "received" (cash actually collected, above principal) and
 * "expected" (accrual: the loans' full scheduled profit). Both figures are
 * precomputed server-side from the same `DashboardStats` already used by the
 * rest of the overview, so this component only decides which one to show.
 *
 * Both are scoped by the loan's CREATION date (same as the rest of the
 * dashboard's date filter), not by when a payment was actually made — the
 * note under the toggle spells that out so "received" isn't misread as
 * "collected during this date range".
 */
export function YieldCards({
  principal,
  profitExpected,
  profitReceived,
}: {
  principal: number;
  profitExpected: number;
  profitReceived: number;
}) {
  const t = useT();
  const [mode, setMode] = useState<Mode>("received");

  // Restore the user's last choice — read only after mount so server and
  // first client render match (no hydration mismatch from localStorage).
  useEffect(() => {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (isMode(stored)) setMode(stored);
  }, []);

  function choose(next: Mode) {
    setMode(next);
    localStorage.setItem(STORAGE_KEY, next);
  }

  const profit = mode === "received" ? profitReceived : profitExpected;
  const ratio = principal > 0 ? profit / principal : 0;
  const toneClass = profit < 0 ? "text-destructive" : "text-success";

  return (
    <div>
      <div
        role="group"
        aria-label={t("dashboard.yieldToggleLabel")}
        className="mb-3 inline-flex flex-wrap gap-1 rounded-lg bg-surface p-1 shadow-xs"
      >
        {(["received", "expected"] as Mode[]).map((m) => (
          <button
            key={m}
            type="button"
            onClick={() => choose(m)}
            aria-pressed={mode === m}
            className={cn(
              "rounded-md px-3 py-1.5 text-sm font-medium transition-colors",
              mode === m
                ? "bg-primary text-primary-foreground"
                : "text-muted-foreground hover:bg-muted hover:text-foreground",
            )}
          >
            {m === "received" ? t("dashboard.yieldModeReceived") : t("dashboard.yieldModeExpected")}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="rounded-lg bg-surface p-4 shadow-sm">
          <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
            {t("dashboard.yieldPercentTitle")}
          </p>
          <p className={cn("mt-1.5 text-2xl font-semibold tabular-nums", toneClass)}>
            {formatPercent(ratio)}
          </p>
        </div>
        <div className="rounded-lg bg-surface p-4 shadow-sm">
          <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
            {t("dashboard.interestEarnedTitle")}
          </p>
          <p className={cn("mt-1.5 text-2xl font-semibold tabular-nums", toneClass)}>
            {formatMoney(profit)}
          </p>
        </div>
      </div>

      <p className="mt-2 text-xs text-muted-foreground">{t("dashboard.yieldNote")}</p>
    </div>
  );
}
