"use client";

import { useActionState, useEffect, useId, useMemo, useState } from "react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { FormError } from "@/components/form-field";
import { SubmitButton } from "@/components/submit-button";
import { UnsavedChangesGuard } from "@/components/unsaved-changes-guard";
import { useActionToast } from "@/components/toast";
import type { ActionState } from "@/lib/action-state";
import type { Installment, PeriodType } from "@/types/database";
import { round2, planInstallments } from "@/lib/calc";
import { formatMoney, formatDate, today } from "@/lib/format";
import { useT } from "@/lib/i18n/context";

type Action = (prev: ActionState, formData: FormData) => Promise<ActionState>;

type Row = { id: string; due_date: string; amount: string; kind: Installment["kind"] };

/**
 * Lets the user change how many installments the loan is split into. Shows a
 * client-side preview of the recalculated schedule before anything is saved —
 * only the "confirm & save" step actually writes to the database. Already-paid
 * installments are never touched; partially-paid ones are closed at their
 * collected amount instead of deleted, mirroring `updateInstallmentCount` on
 * the server so the preview matches what will really happen.
 */
export function InstallmentCountForm({
  action,
  installments,
  totalReceivable,
  periodType,
}: {
  action: Action;
  installments: Installment[];
  totalReceivable: number;
  periodType: PeriodType;
}) {
  const t = useT();
  const inputId = useId();
  const [state, formAction] = useActionState(action, null);
  useActionToast(state, t("schedule.installmentCountUpdated"));

  const [count, setCount] = useState(String(installments.length));
  const [previewing, setPreviewing] = useState(false);

  // After a successful save, `installments` refreshes via revalidatePath —
  // drop back out of preview mode and resync the field to the saved count.
  useEffect(() => {
    if (state?.ok) {
      setPreviewing(false);
      setCount(String(installments.length));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state]);

  const settled = installments.filter((r) => r.paid_at);
  const partial = installments.filter((r) => !r.paid_at && (r.paid_amount ?? 0) > 0);
  const empty = installments.filter((r) => !r.paid_at && (r.paid_amount ?? 0) <= 0);
  const keptCount = settled.length + partial.length;
  const collectedTotal = round2(
    [...settled, ...partial].reduce((s, i) => s + (i.paid_amount ?? 0), 0),
  );
  const outstanding = round2(Math.max(0, totalReceivable - collectedTotal));

  const parsedCount = Number(count);
  const validCount = Number.isInteger(parsedCount) && parsedCount >= 1 && parsedCount <= 120;

  function computePreview() {
    if (!validCount) return { previewError: t("schedule.installmentCountInvalid"), planned: [] };
    const remainingCount = parsedCount - keptCount;
    if (remainingCount < 0) {
      return {
        previewError: t("schedule.installmentCountErrorTooLow", { count: keptCount }),
        planned: [],
      };
    }
    if (remainingCount === 0 && outstanding > 0) {
      return {
        previewError: t("schedule.installmentCountErrorNeedsMore", {
          amount: formatMoney(outstanding),
        }),
        planned: [],
      };
    }
    if (remainingCount === 0) return { previewError: null, planned: [] };
    const anchor =
      [...partial, ...empty]
        .map((r) => r.due_date)
        .sort((a, b) => a.localeCompare(b))[0] ?? today();
    return {
      previewError: null,
      planned: planInstallments(outstanding, remainingCount, anchor, periodType),
    };
  }
  const { previewError, planned } = computePreview();

  return (
    <form action={formAction} className="mb-6 rounded-lg bg-surface p-3 shadow-sm">
      <input type="hidden" name="installment_count" value={count} />
      <div className="flex flex-wrap items-end gap-3">
        <div>
          <label
            htmlFor={inputId}
            className="mb-1 block text-xs font-medium text-muted-foreground"
          >
            {t("schedule.installmentCount")}
          </label>
          <Input
            id={inputId}
            type="number"
            min="1"
            max="120"
            step="1"
            value={count}
            onChange={(e) => {
              setCount(e.target.value);
              setPreviewing(false);
            }}
            className="h-8 w-24"
          />
        </div>
        {previewing ? (
          <>
            <SubmitButton disabled={!!previewError}>
              {t("schedule.installmentCountConfirmButton")}
            </SubmitButton>
            <Button type="button" variant="ghost" onClick={() => setPreviewing(false)}>
              {t("schedule.installmentCountEditAgain")}
            </Button>
          </>
        ) : (
          <Button
            type="button"
            variant="outline"
            disabled={!validCount}
            onClick={() => setPreviewing(true)}
          >
            {t("schedule.installmentCountPreviewButton")}
          </Button>
        )}
      </div>

      <FormError message={state?.error} />

      {previewing ? (
        previewError ? (
          <p className="mt-3 text-sm text-destructive">{previewError}</p>
        ) : (
          <div className="mt-3 overflow-hidden rounded-lg border border-border">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border text-left text-muted-foreground">
                  <th className="px-3 py-1.5 font-medium">{t("common.status")}</th>
                  <th className="px-3 py-1.5 font-medium">{t("schedule.dueDate")}</th>
                  <th className="px-3 py-1.5 text-right font-medium">{t("common.amount")}</th>
                </tr>
              </thead>
              <tbody>
                {settled.map((r) => (
                  <tr key={r.id} className="border-b border-border text-muted-foreground last:border-0">
                    <td className="px-3 py-1">{t("schedule.installmentCountKeptPaid")}</td>
                    <td className="px-3 py-1">{formatDate(r.due_date)}</td>
                    <td className="px-3 py-1 text-right tabular-nums">{formatMoney(r.amount)}</td>
                  </tr>
                ))}
                {partial.map((r) => (
                  <tr key={r.id} className="border-b border-border text-muted-foreground last:border-0">
                    <td className="px-3 py-1">{t("schedule.installmentCountKeptPartial")}</td>
                    <td className="px-3 py-1">{formatDate(today())}</td>
                    <td className="px-3 py-1 text-right tabular-nums">
                      {formatMoney(r.paid_amount ?? 0)}
                    </td>
                  </tr>
                ))}
                {planned.map((p, i) => (
                  <tr key={i} className="border-b border-border last:border-0">
                    <td className="px-3 py-1 text-muted-foreground">#{keptCount + i + 1}</td>
                    <td className="px-3 py-1">{formatDate(p.due_date)}</td>
                    <td className="px-3 py-1 text-right tabular-nums">{formatMoney(p.amount)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )
      ) : null}

      <p className="mt-2 text-xs text-muted-foreground">{t("schedule.installmentCountNote")}</p>
    </form>
  );
}

export function InstallmentScheduleForm({
  action,
  installments,
}: {
  action: Action;
  installments: Installment[];
}) {
  const t = useT();
  const [state, formAction] = useActionState(action, null);

  useActionToast(state, t("schedule.updated"));

  const [rows, setRows] = useState<Row[]>(() =>
    installments.map((i) => ({
      id: i.id,
      due_date: i.due_date,
      amount: String(i.amount),
      kind: i.kind,
    })),
  );

  const schedule = useMemo(
    () =>
      rows.map((r) => ({
        id: r.id,
        due_date: r.due_date,
        amount: Number(r.amount) || 0,
      })),
    [rows],
  );
  const total = round2(schedule.reduce((acc, r) => acc + r.amount, 0));

  function update(id: string, field: "due_date" | "amount", value: string) {
    setRows((prev) =>
      prev.map((r) => (r.id === id ? { ...r, [field]: value } : r)),
    );
  }

  function label(row: Row, index: number) {
    if (row.kind === "fee") return t("loanDetail.kindFee");
    if (row.kind === "principal") return t("loanDetail.kindPrincipal");
    return `#${index + 1}`;
  }

  return (
    <form action={formAction}>
      <UnsavedChangesGuard />
      <FormError message={state?.error} />

      <input type="hidden" name="schedule_json" value={JSON.stringify(schedule)} />

      <div className="overflow-hidden rounded-lg bg-surface shadow-sm">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-border text-left text-muted-foreground">
              <th className="px-3 py-2 font-medium">#</th>
              <th className="px-3 py-2 font-medium">{t("schedule.dueDate")}</th>
              <th className="px-3 py-2 text-right font-medium">{t("common.amount")}</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row, i) => (
              <tr key={row.id} className="border-b border-border last:border-0">
                <td className="px-3 py-1.5 text-muted-foreground">
                  {label(row, i)}
                </td>
                <td className="px-2 py-1">
                  <Input
                    type="date"
                    value={row.due_date}
                    onChange={(e) => update(row.id, "due_date", e.target.value)}
                    className="h-8"
                    aria-label={`${label(row, i)} due date`}
                  />
                </td>
                <td className="px-2 py-1">
                  <Input
                    type="number"
                    step="0.01"
                    min="0"
                    inputMode="decimal"
                    value={row.amount}
                    onChange={(e) => update(row.id, "amount", e.target.value)}
                    className="h-8 text-right tabular-nums"
                    aria-label={`${label(row, i)} amount`}
                  />
                </td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr className="border-t border-border font-medium">
              <td className="px-3 py-1.5" colSpan={2}>
                {t("schedule.total")}
              </td>
              <td className="px-3 py-1.5 text-right tabular-nums">
                {formatMoney(total)}
              </td>
            </tr>
          </tfoot>
        </table>
      </div>

      <p className="mt-1 text-xs text-muted-foreground">{t("schedule.note")}</p>

      <div className="mt-4">
        <SubmitButton>{t("schedule.submit")}</SubmitButton>
      </div>
    </form>
  );
}
