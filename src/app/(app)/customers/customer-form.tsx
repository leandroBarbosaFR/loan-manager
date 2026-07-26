"use client";

import { useActionState, useState } from "react";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { FormField, FormError } from "@/components/form-field";
import { SubmitButton } from "@/components/submit-button";
import { CustomerSearchSelect } from "@/components/customer-search-select";
import { UnsavedChangesGuard } from "@/components/unsaved-changes-guard";
import type { ActionState } from "@/lib/action-state";
import type { Customer } from "@/types/database";
import { useT } from "@/lib/i18n/context";

type Action = (
  prev: ActionState,
  formData: FormData,
) => Promise<ActionState>;

export function CustomerForm({
  action,
  customer,
  requireDetails = false,
  submitLabel,
  referralOptions = [],
}: {
  action: Action;
  customer?: Customer;
  /** When true (new customers), profile/address fields are required in the UI. */
  requireDetails?: boolean;
  submitLabel?: string;
  /** Other customers that can be picked as the referrer ("indicação"). */
  referralOptions?: { id: string; name: string }[];
}) {
  const t = useT();
  const [state, formAction] = useActionState(action, null);
  const [referralType, setReferralType] = useState<"none" | "customer" | "other">(
    customer?.referred_by_id
      ? "customer"
      : customer?.referred_by_name
        ? "other"
        : "none",
  );

  return (
    <form action={formAction} className="max-w-3xl">
      <UnsavedChangesGuard />
      <FormError message={state?.error} />

      <div className="grid grid-cols-1 gap-x-4 sm:grid-cols-2">
        <FormField
          label={t("customerForm.fullName")}
          htmlFor="name"
          errors={state?.fieldErrors?.name}
          className="sm:col-span-2"
        >
          <Input id="name" name="name" defaultValue={customer?.name ?? ""} required />
        </FormField>

        <FormField
          label={t("customerForm.birthday")}
          htmlFor="birthday"
          errors={state?.fieldErrors?.birthday}
        >
          <Input
            id="birthday"
            name="birthday"
            type="date"
            defaultValue={customer?.birthday ?? ""}
          />
        </FormField>

        <div className="grid grid-cols-[6rem_1fr] gap-x-4">
          <FormField
            label={t("customerForm.ddd")}
            htmlFor="phone_ddd"
            errors={state?.fieldErrors?.phone_ddd}
          >
            <Input
              id="phone_ddd"
              name="phone_ddd"
              type="tel"
              inputMode="numeric"
              placeholder="11"
              defaultValue={customer?.phone_ddd ?? ""}
              required={requireDetails}
            />
          </FormField>
          <FormField
            label={t("customerForm.phoneNumber")}
            htmlFor="phone"
            errors={state?.fieldErrors?.phone}
          >
            <Input
              id="phone"
              name="phone"
              type="tel"
              placeholder="91234-5678"
              defaultValue={customer?.phone ?? ""}
              required={requireDetails}
            />
          </FormField>
        </div>
      </div>

      <fieldset
        data-tour="cf-address"
        className="mb-4 rounded-lg bg-surface p-4 shadow-sm"
      >
        <legend className="px-1 text-xs font-medium uppercase tracking-wide text-muted-foreground">
          {t("customerForm.address")}
        </legend>

        <div className="grid grid-cols-1 gap-x-4 sm:grid-cols-[1fr_8rem]">
          <FormField
            label={t("customerForm.street")}
            htmlFor="street"
            errors={state?.fieldErrors?.street}
          >
            <Input
              id="street"
              name="street"
              defaultValue={customer?.street ?? ""}
              required={requireDetails}
            />
          </FormField>
          <FormField
            label={t("customerForm.number")}
            htmlFor="street_number"
            errors={state?.fieldErrors?.street_number}
          >
            <Input
              id="street_number"
              name="street_number"
              defaultValue={customer?.street_number ?? ""}
              required={requireDetails}
            />
          </FormField>
        </div>

        <FormField
          label={t("customerForm.complement")}
          htmlFor="street_complement"
          errors={state?.fieldErrors?.street_complement}
        >
          <Input
            id="street_complement"
            name="street_complement"
            placeholder={t("customerForm.complementPlaceholder")}
            defaultValue={customer?.street_complement ?? ""}
          />
        </FormField>

        <FormField
          label={t("customerForm.neighborhood")}
          htmlFor="neighborhood"
          errors={state?.fieldErrors?.neighborhood}
        >
          <Input
            id="neighborhood"
            name="neighborhood"
            defaultValue={customer?.neighborhood ?? ""}
            required={requireDetails}
          />
        </FormField>

        <div className="grid grid-cols-1 gap-x-4 sm:grid-cols-3">
          <FormField
            label={t("customerForm.cep")}
            htmlFor="cep"
            errors={state?.fieldErrors?.cep}
          >
            <Input
              id="cep"
              name="cep"
              inputMode="numeric"
              placeholder="00000-000"
              defaultValue={customer?.cep ?? ""}
            />
          </FormField>
          <FormField
            label={t("customerForm.city")}
            htmlFor="city"
            errors={state?.fieldErrors?.city}
          >
            <Input
              id="city"
              name="city"
              defaultValue={customer?.city ?? ""}
              required={requireDetails}
            />
          </FormField>
          <FormField
            label={t("customerForm.state")}
            htmlFor="state"
            errors={state?.fieldErrors?.state}
          >
            <Input
              id="state"
              name="state"
              placeholder="SP"
              defaultValue={customer?.state ?? ""}
              required={requireDetails}
            />
          </FormField>
        </div>
      </fieldset>

      <div className="mb-4" data-tour="cf-referral">
        <span className="mb-1 block text-sm font-medium text-foreground">
          {t("customerForm.referredBy")}
        </span>
        <div className="mb-2 flex flex-wrap gap-4 text-sm">
          <label className="inline-flex items-center gap-2">
            <input
              type="radio"
              name="referral_type"
              value="none"
              checked={referralType === "none"}
              onChange={() => setReferralType("none")}
              className="accent-primary"
            />
            {t("customerForm.referralNone")}
          </label>
          <label className="inline-flex items-center gap-2">
            <input
              type="radio"
              name="referral_type"
              value="customer"
              checked={referralType === "customer"}
              onChange={() => setReferralType("customer")}
              className="accent-primary"
            />
            {t("customerForm.referralCustomer")}
          </label>
          <label className="inline-flex items-center gap-2">
            <input
              type="radio"
              name="referral_type"
              value="other"
              checked={referralType === "other"}
              onChange={() => setReferralType("other")}
              className="accent-primary"
            />
            {t("customerForm.referralOther")}
          </label>
        </div>

        {referralType === "customer" ? (
          <CustomerSearchSelect
            name="referred_by_id"
            options={referralOptions}
            defaultId={customer?.referred_by_id ?? null}
            placeholder={t("customerForm.referredByPlaceholder")}
            clearLabel={t("common.clear")}
          />
        ) : referralType === "other" ? (
          <Input
            name="referred_by_name"
            defaultValue={customer?.referred_by_name ?? ""}
            placeholder={t("customerForm.referralOtherPlaceholder")}
          />
        ) : null}
        <p className="mt-1 text-xs text-muted-foreground">
          {t("customerForm.referredByHint")}
        </p>
      </div>

      <FormField
        label={t("customerForm.documents")}
        htmlFor="documents"
        hint={t("customerForm.documentsHint")}
        errors={state?.fieldErrors?.documents}
      >
        <Input
          id="documents"
          name="documents"
          type="file"
          accept="application/pdf,.pdf"
          multiple
          className="h-auto py-1.5"
        />
      </FormField>

      <FormField
        label={t("customerForm.notes")}
        htmlFor="notes"
        errors={state?.fieldErrors?.notes}
      >
        <Textarea id="notes" name="notes" defaultValue={customer?.notes ?? ""} />
      </FormField>

      <SubmitButton>{submitLabel ?? t("customerForm.submit")}</SubmitButton>
    </form>
  );
}
