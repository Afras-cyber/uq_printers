"use client";

import { Send } from "lucide-react";
import { useTranslations } from "next-intl";
import { useId, useState } from "react";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { addOrderMessage, addOrderNote } from "../actions";
import { ErrorText, textAreaClass } from "./order-dialogs";
import { useOrderAction } from "./use-order-action";

/** Message to the customer (track page) or internal staff note. */
export function ThreadForm({ orderId, kind }: { orderId: string; kind: "messages" | "notes" }) {
  const t = useTranslations(`admin.orders.${kind}`);
  const { pending, error, fieldErrors, run } = useOrderAction();
  const [body, setBody] = useState("");
  const id = useId();

  return (
    <form
      className="flex flex-col gap-3 print:hidden"
      onSubmit={(event) => {
        event.preventDefault();
        const submit = kind === "messages" ? addOrderMessage : addOrderNote;
        run(
          () => submit({ orderId, body }),
          t(kind === "messages" ? "sent" : "added"),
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
        <Send aria-hidden="true" />
        {t("send")}
      </Button>
    </form>
  );
}
