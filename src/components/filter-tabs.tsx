import Link from "next/link";
import { cn } from "@/lib/utils";

export function FilterTabs({
  basePath,
  param = "status",
  active,
  options,
  preserveParams,
}: {
  basePath: string;
  param?: string;
  active: string;
  options: { value: string; label: string; count?: number }[];
  /** Other query params (e.g. an active search term) to keep in each tab's link. */
  preserveParams?: Record<string, string | undefined>;
}) {
  const buildHref = (value: string) => {
    const params = new URLSearchParams();
    for (const [key, val] of Object.entries(preserveParams ?? {})) {
      if (val) params.set(key, val);
    }
    if (value !== "all") params.set(param, value);
    const qs = params.toString();
    return qs ? `${basePath}?${qs}` : basePath;
  };

  return (
    <div className="mb-4 inline-flex flex-wrap gap-1 rounded-lg bg-surface p-1 shadow-xs">
      {options.map((opt) => {
        const href = buildHref(opt.value);
        const isActive = active === opt.value;
        return (
          <Link
            key={opt.value}
            href={href}
            className={cn(
              "rounded-md px-3 py-1.5 text-sm font-medium transition-colors",
              isActive
                ? "bg-primary text-primary-foreground"
                : "text-muted-foreground hover:bg-muted hover:text-foreground",
            )}
          >
            {opt.label}
            {typeof opt.count === "number" ? (
              <span
                className={cn(
                  "ml-2 tabular-nums",
                  isActive ? "text-primary-foreground/70" : "text-muted-foreground",
                )}
              >
                {opt.count}
              </span>
            ) : null}
          </Link>
        );
      })}
    </div>
  );
}
