import { PageHeader } from "@/components/page-header";
import { BackButton } from "@/components/back-button";
import { EmptyState } from "@/components/empty-state";
import { listThread } from "@/lib/repositories/whatsapp-messages";
import { getT } from "@/lib/i18n/server";
import { formatDate } from "@/lib/format";
import { cn } from "@/lib/utils";

export const dynamic = "force-dynamic";

export default async function ThreadPage({
  params,
}: {
  params: Promise<{ phone: string }>;
}) {
  const { phone } = await params;
  const decoded = decodeURIComponent(phone);
  const [messages, t] = await Promise.all([listThread(decoded), getT()]);

  return (
    <div className="md:pt-6">
      <BackButton fallbackHref="/conversations" />
      <PageHeader title={decoded} />

      {messages.length === 0 ? (
        <EmptyState title={t("conversations.threadEmpty")} />
      ) : (
        <div className="flex flex-col gap-2">
          {messages.map((m) => (
            <div
              key={m.id}
              className={cn(
                "max-w-[80%] rounded-lg px-3 py-2 text-sm",
                m.direction === "out"
                  ? "ml-auto bg-primary text-primary-foreground"
                  : "mr-auto bg-surface",
              )}
            >
              <p className="whitespace-pre-wrap">{m.body ?? t("common.dash")}</p>
              <p className="mt-1 text-[10px] opacity-70 tabular-nums">
                {formatDate(m.created_at)}
                {m.direction === "out" && m.status ? ` · ${m.status}` : ""}
              </p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
