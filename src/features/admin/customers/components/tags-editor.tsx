"use client";

import { useTranslations } from "next-intl";
import { useId, useState } from "react";
import { Button } from "@/components/ui/button";
import { Chip, RemovableChip } from "@/components/ui/chip";
import { Input } from "@/components/ui/input";
import { ErrorText } from "@/features/admin/orders/components/order-dialogs";
import { setCustomerTags } from "../actions";
import { MAX_TAGS, normalizeTag } from "../schemas";
import { useCustomerAction } from "./use-customer-action";

const SUGGESTED = ["vip", "school", "church", "wholesale"];

/** Owner and manager: free tags (§6.1). Saved together with one button. */
export function TagsEditor({ customerId, tags }: { customerId: string; tags: string[] }) {
  const t = useTranslations("admin.customers.tags");
  const { pending, error, run } = useCustomerAction();
  const [draft, setDraft] = useState(tags);
  const [text, setText] = useState("");
  const id = useId();
  const changed = draft.join(",") !== tags.join(",");

  const add = (raw: string) => {
    const tag = normalizeTag(raw);
    if (tag && !draft.includes(tag) && draft.length < MAX_TAGS) setDraft([...draft, tag]);
    setText("");
  };

  return (
    <div className="flex flex-col gap-3">
      <h3 className="text-body-lg font-semibold text-text-primary">{t("title")}</h3>
      {draft.length > 0 ? (
        <ul className="flex flex-wrap gap-2" aria-label={t("current")}>
          {draft.map((tag) => (
            <li key={tag}>
              <RemovableChip
                removeLabel={t("remove", { tag })}
                onRemove={() => setDraft(draft.filter((x) => x !== tag))}
              >
                {tag}
              </RemovableChip>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-body text-text-secondary">{t("none")}</p>
      )}
      <div className="flex flex-wrap gap-2">
        {SUGGESTED.filter((tag) => !draft.includes(tag)).map((tag) => (
          <Chip key={tag} onClick={() => add(tag)}>
            + {tag}
          </Chip>
        ))}
      </div>
      <form
        className="flex gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          add(text);
        }}
      >
        <label htmlFor={`${id}-tag`} className="sr-only">
          {t("newLabel")}
        </label>
        <Input
          id={`${id}-tag`}
          value={text}
          maxLength={24}
          placeholder={t("newPlaceholder")}
          onChange={(e) => setText(e.target.value)}
        />
        <Button type="submit" variant="secondary" disabled={!normalizeTag(text)}>
          {t("add")}
        </Button>
      </form>
      {error && <ErrorText>{error}</ErrorText>}
      <Button
        type="button"
        size="sm"
        className="self-start"
        disabled={!changed || pending}
        onClick={() => run(() => setCustomerTags({ customerId, tags: draft }), t("saved"))}
      >
        {pending ? t("saving") : t("save")}
      </Button>
    </div>
  );
}
