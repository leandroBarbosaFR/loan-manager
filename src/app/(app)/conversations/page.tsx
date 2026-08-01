import Link from "next/link";
import { PageHeader } from "@/components/page-header";
import { EmptyState } from "@/components/empty-state";
import { listConversations } from "@/lib/repositories/whatsapp-messages";
import { getT } from "@/lib/i18n/server";
import { formatDate } from "@/lib/format";

export const dynamic = "force-dynamic";

export default async function ConversationsPage() {
  const [conversations, t] = await Promise.all([listConversations(), getT()]);

  return (
    <div>
      <PageHeader title={t("conversations.title")} />

      {conversations.length === 0 ? (
        <EmptyState
          title={t("conversations.empty")}
          description={t("conversations.emptyDesc")}
        />
      ) : (
        <div className="space-y-2">
          {conversations.map((c) => (
            <Link
              key={c.phone}
              href={`/conversations/${encodeURIComponent(c.phone)}`}
              className="flex items-center justify-between gap-3 rounded-lg bg-surface p-4 transition-colors hover:bg-muted/50"
            >
              <div className="min-w-0">
                <p className="font-medium">{c.customerName ?? c.phone}</p>
                <p className="truncate text-sm text-muted-foreground">
                  {c.lastDirection === "out" ? "→ " : ""}
                  {c.lastBody ?? t("common.dash")}
                </p>
              </div>
              <span className="shrink-0 text-xs text-muted-foreground">
                {formatDate(c.lastAt)}
              </span>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
