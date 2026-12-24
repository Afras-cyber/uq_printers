"use client";

import { Plus } from "lucide-react";
import { useTranslations } from "next-intl";
import { useId, useState } from "react";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { ErrorText, textAreaClass } from "@/features/admin/orders/components/order-dialogs";
import { addCustomerNote } from "../actions";
import { useCustomerAction } from "./use-customer-action";

/** Staff-only note on the customer (any role). Customers never see these. */
export function CustomerNoteForm({ customerId }: { customerId: string }) {
  const t = useTranslations("admin.customers.notes");
  const { pending, error, fieldErrors, run } = useCustomerAction();
  const [body, setBody] = useState("");
  const id = useId();

  return (
    <form
      className="flex flex-col gap-3"
      onSubmit={(event) => {
        event.preventDefault();
        run(
          () => addCustomerNote({ customerId, body }),
          t("added"),
          () => setBody(""),
        );
      }}
    >
      <Field id={`${id}-body`} label={t("label")} error={fieldErrors.body}>
        {(control) => (
          <textarea
            {...control}
            rows={3}
            maxLength={2000}
            value={body}
            placeholder={t("placeholder")}
            onChange={(e) => setBody(e.target.value)}
            className={textAreaClass}
          />
        )}
      </Field>
      {error && !fieldErrors.body && <ErrorText>{error}</ErrorText>}
      <Button type="submit" size="sm" variant="secondary" className="self-start" disabled={pending}>
        <Plus aria-hidden="true" />
        {t("add")}
      </Button>
    </form>
  );
}
