"use client";

import { Ban, GitMerge, ShieldOff, UserX } from "lucide-react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useId, useState } from "react";
import { Button } from "@/components/ui/button";
import { BusyOverlay } from "@/components/ui/busy-overlay";
import { Dialog } from "@/components/ui/dialog";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { ErrorText, textAreaClass } from "@/features/admin/orders/components/order-dialogs";
import { formatInShopTime } from "@/lib/dates";
import { formatPhone } from "@/lib/phone";
import {
  anonymizeCustomer,
  findMergeCandidate,
  mergeCustomers,
  setCustomerBlocked,
  setCustomerWhatsapp,
} from "../actions";
import { useCustomerAction } from "./use-customer-action";

function DialogFooter({
  form,
  label,
  pending,
  danger,
  onCancel,
  disabled,
}: {
  form: string;
  label: string;
  pending: boolean;
  danger?: boolean;
  onCancel: () => void;
  disabled?: boolean;
}) {
  const t = useTranslations("admin.customers.actions");
  const tc = useTranslations("common.actions");
  return (
    <>
      <Button type="button" variant="secondary" block onClick={onCancel}>
        {tc("close")}
      </Button>
      <Button
        type="submit"
        form={form}
        variant={danger ? "danger" : "primary"}
        block
        disabled={pending || disabled}
      >
        {pending ? t("working") : label}
      </Button>
    </>
  );
}

/** Second number for WhatsApp chats (§8.12 rule 4). Empty = use the main phone. */
export function WhatsappControl({
  customerId,
  current,
}: {
  customerId: string;
  current: string | null;
}) {
  const t = useTranslations("admin.customers.whatsapp");
  const { pending, error, fieldErrors, run } = useCustomerAction();
  const [phone, setPhone] = useState(current ? formatPhone(current) : "");
  const id = useId();
  return (
    <form
      className="flex flex-col gap-2"
      onSubmit={(event) => {
        event.preventDefault();
        run(
          () => setCustomerWhatsapp({ customerId, phone }),
          phone.trim() ? t("saved") : t("cleared"),
        );
      }}
    >
      <Field id={`${id}-wa`} label={t("label")} hint={t("hint")} error={fieldErrors.phone}>
        {(control) => (
          <Input
            {...control}
            type="tel"
            inputMode="tel"
            autoComplete="off"
            maxLength={20}
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
          />
        )}
      </Field>
      {error && !fieldErrors.phone && <ErrorText>{error}</ErrorText>}
      <Button type="submit" size="sm" variant="secondary" className="self-start" disabled={pending}>
        {pending ? t("saving") : t("save")}
      </Button>
    </form>
  );
}

/** Block (reason required) or unblock. A blocked number cannot place orders (§6.1). */
export function BlockControl({
  customerId,
  blocked,
  name,
}: {
  customerId: string;
  blocked: boolean;
  name: string;
}) {
  const t = useTranslations("admin.customers.block");
  const { pending, error, fieldErrors, run, reset } = useCustomerAction();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const id = useId();
  const close = () => {
    setOpen(false);
    reset();
  };
  return (
    <>
      <Button
        type="button"
        size="sm"
        variant={blocked ? "secondary" : "danger"}
        className="self-start"
        onClick={() => setOpen(true)}
      >
        {blocked ? <ShieldOff aria-hidden="true" /> : <Ban aria-hidden="true" />}
        {blocked ? t("unblock") : t("block")}
      </Button>
      <Dialog
        open={open}
        onOpenChange={(next) => (next ? setOpen(true) : close())}
        title={blocked ? t("unblockTitle", { name }) : t("blockTitle", { name })}
        description={blocked ? t("unblockDescription") : t("blockDescription")}
        footer={
          <DialogFooter
            form={`${id}-form`}
            label={blocked ? t("unblock") : t("block")}
            pending={pending}
            danger={!blocked}
            onCancel={close}
          />
        }
      >
        <form
          id={`${id}-form`}
          className="flex flex-col gap-4"
          onSubmit={(event) => {
            event.preventDefault();
            run(
              () => setCustomerBlocked({ customerId, blocked: !blocked, reason }),
              blocked ? t("unblocked") : t("blocked"),
              close,
            );
          }}
        >
          {!blocked && (
            <Field id={`${id}-reason`} label={t("reason")} error={fieldErrors.reason}>
              {(control) => (
                <textarea
                  {...control}
                  rows={3}
                  maxLength={500}
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  className={textAreaClass}
                />
              )}
            </Field>
          )}
          {error && !fieldErrors.reason && <ErrorText>{error}</ErrorText>}
        </form>
      </Dialog>
    </>
  );
}

type Candidate = {
  id: string;
  name: string | null;
  phone_e164: string;
  orders_count: number;
  last_order_at: string | null;
};

/**
 * Merge another record into this one (§8.12 rule 4): find it by phone, check who it is, then
 * confirm. Orders and notes move here, counters add up, the other record is deleted.
 */
export function MergeControl({ customerId, name }: { customerId: string; name: string }) {
  const t = useTranslations("admin.customers.merge");
  const { pending, error, fieldErrors, run, reset } = useCustomerAction();
  const [open, setOpen] = useState(false);
  const [phone, setPhone] = useState("");
  const [candidate, setCandidate] = useState<Candidate | null>(null);
  const id = useId();
  const close = () => {
    setOpen(false);
    setCandidate(null);
    setPhone("");
    reset();
  };
  return (
    <>
      <Button
        type="button"
        size="sm"
        variant="secondary"
        className="self-start"
        onClick={() => setOpen(true)}
      >
        <GitMerge aria-hidden="true" />
        {t("button")}
      </Button>
      <Dialog
        open={open}
        onOpenChange={(next) => (next ? setOpen(true) : close())}
        title={t("title", { name })}
        description={t("description")}
        footer={
          <DialogFooter
            form={`${id}-form`}
            label={candidate ? t("confirm") : t("find")}
            pending={pending}
            danger={!!candidate}
            onCancel={close}
          />
        }
      >
        <form
          id={`${id}-form`}
          className="flex flex-col gap-4"
          onSubmit={(event) => {
            event.preventDefault();
            if (!candidate) {
              run(
                () => findMergeCandidate({ customerId, phone }),
                null,
                (found) => setCandidate(found),
                { refresh: false },
              );
              return;
            }
            run(
              () => mergeCustomers({ customerId, mergeId: candidate.id }),
              t("done", { name: candidate.name ?? formatPhone(candidate.phone_e164) }),
              close,
            );
          }}
        >
          <Field id={`${id}-phone`} label={t("phone")} error={fieldErrors.phone}>
            {(control) => (
              <Input
                {...control}
                type="tel"
                inputMode="tel"
                autoComplete="off"
                maxLength={20}
                value={phone}
                readOnly={!!candidate}
                onChange={(e) => setPhone(e.target.value)}
              />
            )}
          </Field>
          {candidate && (
            <div
              className="flex flex-col gap-1 rounded-xl border border-border bg-surface-alt p-3"
              data-merge-candidate
            >
              <p className="text-body-lg font-semibold text-text-primary">
                {candidate.name ?? t("noName")}
              </p>
              <p className="text-body tabular-nums">{formatPhone(candidate.phone_e164)}</p>
              <p className="text-small text-text-secondary">
                {t("candidateOrders", { count: candidate.orders_count })}
                {candidate.last_order_at && (
                  <> · {formatInShopTime(candidate.last_order_at, "d MMM yyyy")}</>
                )}
              </p>
              <p className="text-body text-text-primary">{t("warning", { name })}</p>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="self-start"
                onClick={() => {
                  setCandidate(null);
                  reset();
                }}
              >
                {t("other")}
              </Button>
            </div>
          )}
          {error && !fieldErrors.phone && <ErrorText>{error}</ErrorText>}
        </form>
      </Dialog>
    </>
  );
}

/**
 * Owner only (§11.3a): a customer's deletion request. Irreversible, so the owner types the
 * confirmation word. Afterwards the record leaves the list and we go back to it.
 */
export function AnonymizeControl({ customerId, name }: { customerId: string; name: string }) {
  const t = useTranslations("admin.customers.anonymize");
  const router = useRouter();
  const { pending, error, run, reset } = useCustomerAction();
  const [open, setOpen] = useState(false);
  const [word, setWord] = useState("");
  const id = useId();
  const expected = t("word");
  const close = () => {
    setOpen(false);
    setWord("");
    reset();
  };
  return (
    <>
      <Button
        type="button"
        size="sm"
        variant="danger"
        className="self-start"
        onClick={() => setOpen(true)}
      >
        <UserX aria-hidden="true" />
        {t("button")}
      </Button>
      <Dialog
        open={open}
        onOpenChange={(next) => (next ? setOpen(true) : close())}
        title={t("title", { name })}
        description={t("description")}
        footer={
          <DialogFooter
            form={`${id}-form`}
            label={t("confirm")}
            pending={pending}
            danger
            disabled={word.trim().toUpperCase() !== expected}
            onCancel={close}
          />
        }
      >
        <form
          id={`${id}-form`}
          className="flex flex-col gap-4"
          onSubmit={(event) => {
            event.preventDefault();
            run(
              () => anonymizeCustomer({ customerId }),
              t("done"),
              () => {
                close();
                router.replace("/admin/customers");
              },
              { refresh: false },
            );
          }}
        >
          <Field id={`${id}-word`} label={t("typeWord", { word: expected })}>
            {(control) => (
              <Input
                {...control}
                autoComplete="off"
                value={word}
                onChange={(e) => setWord(e.target.value)}
              />
            )}
          </Field>
          {error && <ErrorText>{error}</ErrorText>}
        </form>
      </Dialog>
      <BusyOverlay open={pending} message={t("working")} />
    </>
  );
}
