"use client";

import { useState } from "react";
import Link from "next/link";
import { formatMoney } from "@/lib/format";
import { useT } from "@/lib/i18n/context";

export interface DashboardListItem {
  id: string;
  href: string;
  name: string;
  amount: number;
}

/** A capped list of loan links with a "see more / less" toggle. */
export function DashboardList({
  items,
  cap = 5,
}: {
  items: DashboardListItem[];
  cap?: number;
}) {
  const t = useT();
  const [expanded, setExpanded] = useState(false);

  if (items.length === 0) {
    return <p className="mt-3 text-sm text-muted-foreground">{t("common.dash")}</p>;
  }

  const shown = expanded ? items : items.slice(0, cap);
  const hidden = items.length - cap;

  return (
    <>
      <ul className="mt-3 space-y-0.5 text-sm">
        {shown.map((i) => (
          <li key={i.id}>
            <Link
              href={i.href}
              className="-mx-2 flex items-center justify-between gap-2 rounded-md px-2 py-1 transition-colors hover:bg-muted"
            >
              <span className="truncate">{i.name}</span>
              <span className="shrink-0 tabular-nums text-muted-foreground">
                {formatMoney(i.amount)}
              </span>
            </Link>
          </li>
        ))}
      </ul>
      {hidden > 0 ? (
        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          className="mt-2 text-xs font-medium text-primary hover:underline"
        >
          {expanded ? t("dashboard.seeLess") : t("dashboard.seeMore", { count: hidden })}
        </button>
      ) : null}
    </>
  );
}
