"use client";

import { UserPlus } from "lucide-react";
import { useTranslations } from "next-intl";
import { useId, useState, type ReactNode } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Field } from "@/components/ui/field";
import { selectClass, TextField } from "@/features/admin/settings/components/settings-fields";
import {
  useSettingsAction,
  useSettingsForm,
} from "@/features/admin/settings/components/use-settings-form";
import { CopyCodeButton } from "@/features/checkout/components/copy-code-button";
import { formatInShopTime } from "@/lib/dates";
import {
  createPasswordLink,
  editStaff,
  inviteStaff,
  resetStaffTotp,
  setStaffActive,
  type PasswordLink,
} from "../actions";
import type { StaffMember } from "../queries";
import {
  editStaffSchema,
  inviteSchema,
  STAFF_ROLES,
  type EditStaffValues,
  type InviteValues,
} from "../schemas";

const ERRORS = "admin.staff.errors";

function RoleField({
  value,
  onValue,
}: {
  value: InviteValues["role"];
  onValue: (role: InviteValues["role"]) => void;
}) {
  const t = useTranslations("admin.staff");
  const id = useId();
  return (
    <Field id={id} label={t("role")} hint={t(`roleHints.${value}`)}>
      {(control) => (
        <select
          {...control}
          className={selectClass}
          value={value}
          onChange={(event) => onValue(event.target.value as InviteValues["role"])}
        >
          {STAFF_ROLES.map((role) => (
            <option key={role} value={role}>
              {t(`roles.${role}`)}
            </option>
          ))}
        </select>
      )}
    </Field>
  );
}

function FormDialog({
  title,
  description,
  saveLabel,
  pending,
  onSubmit,
  onClose,
  children,
}: {
  title: string;
  description?: string;
  saveLabel: string;
  pending: boolean;
  onSubmit: (event: React.FormEvent) => void;
  onClose: () => void;
  children: ReactNode;
}) {
  const t = useTranslations("admin.staff");
  const tc = useTranslations("common.actions");
  const id = useId();
  return (
    <Dialog
      open
      onOpenChange={(open) => !open && onClose()}
      title={title}
      description={description}
      footer={
        <>
          <Button variant="secondary" block onClick={onClose}>
            {tc("close")}
          </Button>
          <Button type="submit" form={id} block disabled={pending}>
            {pending ? t("saving") : saveLabel}
          </Button>
        </>
      }
    >
      <form id={id} noValidate onSubmit={onSubmit}>
        <fieldset disabled={pending} className="flex min-w-0 flex-col gap-4">
          {children}
        </fieldset>
      </form>
    </Dialog>
  );
}

function InviteDialog({
  onClose,
  onLink,
}: {
  onClose: () => void;
  onLink: (link: PasswordLink) => void;
}) {
  const t = useTranslations("admin.staff");
  const initial: InviteValues = { name: "", email: "", role: "staff" };
  const form = useSettingsForm({
    schema: inviteSchema,
    initial,
    action: inviteStaff,
    success: t("invite.done"),
    errorsNamespace: ERRORS,
    onDone: onLink,
  });
  const { values, set, error } = form;
  return (
    <FormDialog
      title={t("invite.title")}
      description={t("invite.description")}
      saveLabel={t("invite.save")}
      pending={form.pending}
      onSubmit={form.submit}
      onClose={onClose}
    >
      <TextField
        label={t("name")}
        maxLength={80}
        value={values.name}
        error={error("name")}
        onValue={(v) => set("name", v)}
      />
      <TextField
        type="email"
        label={t("email")}
        maxLength={254}
        value={values.email}
        error={error("email")}
        onValue={(v) => set("email", v)}
      />
      <RoleField value={values.role} onValue={(v) => set("role", v)} />
    </FormDialog>
  );
}

function EditDialog({ member, onClose }: { member: StaffMember; onClose: () => void }) {
  const t = useTranslations("admin.staff");
  const initial: EditStaffValues = { id: member.id, name: member.name, role: member.role };
  const form = useSettingsForm({
    schema: editStaffSchema,
    initial,
    action: editStaff,
    success: t("edit.done"),
    errorsNamespace: ERRORS,
    onDone: onClose,
  });
  return (
    <FormDialog
      title={t("edit.title", { name: member.name })}
      saveLabel={t("edit.save")}
      pending={form.pending}
      onSubmit={form.submit}
      onClose={onClose}
    >
      <TextField
        label={t("name")}
        maxLength={80}
        value={form.values.name}
        error={form.error("name")}
        onValue={(v) => form.set("name", v)}
      />
      <RoleField value={form.values.role} onValue={(v) => form.set("role", v)} />
    </FormDialog>
  );
}

/** Shown once: the token is not stored anywhere the owner could read it again. */
function LinkDialog({ link, onClose }: { link: PasswordLink; onClose: () => void }) {
  const t = useTranslations("admin.staff.link");
  const tc = useTranslations("common.actions");
  const url = `${window.location.origin}/admin/login/invite#${link.token}`;
  return (
    <Dialog
      open
      onOpenChange={(open) => !open && onClose()}
      title={t("title", { name: link.name })}
      description={t("description", { name: link.name })}
      footer={
        <Button variant="secondary" block onClick={onClose}>
          {tc("close")}
        </Button>
      }
    >
      <div className="flex items-center gap-2">
        <code
          data-testid="password-link"
          className="min-w-0 flex-1 rounded-lg bg-surface-alt px-3 py-2 text-body break-all text-text-primary"
        >
          {url}
        </code>
        <CopyCodeButton code={url} label={t("copy")} copied={t("copied")} />
      </div>
    </Dialog>
  );
}

export function StaffManager({ staff, ownId }: { staff: StaffMember[]; ownId: string }) {
  const t = useTranslations("admin.staff");
  const [inviting, setInviting] = useState(false);
  const [editing, setEditing] = useState<StaffMember | null>(null);
  const [link, setLink] = useState<PasswordLink | null>(null);
  const { pending, run } = useSettingsAction(ERRORS);

  const ask = (question: string, action: () => void) => {
    if (window.confirm(question)) action();
  };

  return (
    <>
      <Button className="self-stretch sm:self-start" onClick={() => setInviting(true)}>
        <UserPlus aria-hidden="true" />
        {t("invite.button")}
      </Button>
      <ul className="flex flex-col gap-3">
        {staff.map((member) => {
          const { id, name } = member;
          const action = (label: string, onClick: () => void) => (
            <Button
              key={label}
              variant="secondary"
              size="sm"
              aria-label={`${label}: ${name}`}
              disabled={pending}
              onClick={onClick}
            >
              {label}
            </Button>
          );
          return (
            <li
              key={id}
              className="flex flex-col gap-3 rounded-2xl border border-border bg-surface p-4"
            >
              <div className="flex flex-col gap-1">
                <span className="flex flex-wrap items-center gap-2">
                  <span className="text-h3 wrap-break-word text-text-primary">{name}</span>
                  <Badge variant={member.role === "staff" ? "neutral" : "brand"}>
                    {t(`roles.${member.role}`)}
                  </Badge>
                  {!member.isActive && <Badge variant="danger">{t("inactive")}</Badge>}
                  {id === ownId && <Badge>{t("you")}</Badge>}
                </span>
                <span className="text-body break-all text-text-secondary">{member.email}</span>
                <span className="text-body text-text-secondary">
                  {member.lastSignInAt
                    ? t("lastSignIn", {
                        date: formatInShopTime(member.lastSignInAt, "d MMM yyyy, h:mm a"),
                      })
                    : t("neverSignedIn")}
                </span>
              </div>
              {id !== ownId && (
                <div className="flex flex-wrap gap-2">
                  {member.isActive ? (
                    <>
                      {action(t("edit.button"), () => setEditing(member))}
                      {action(t("link.button"), () =>
                        ask(t("link.confirm", { name }), () =>
                          run(() => createPasswordLink({ id }), t("link.done"), setLink),
                        ),
                      )}
                      {action(t("totp.button"), () =>
                        ask(t("totp.confirm", { name }), () =>
                          run(() => resetStaffTotp({ id }), t("totp.done")),
                        ),
                      )}
                      {action(t("deactivate.button"), () =>
                        ask(t("deactivate.confirm", { name }), () =>
                          run(() => setStaffActive({ id, active: false }), t("deactivate.done")),
                        ),
                      )}
                    </>
                  ) : (
                    action(t("activate.button"), () =>
                      ask(t("activate.confirm", { name }), () =>
                        run(() => setStaffActive({ id, active: true }), t("activate.done")),
                      ),
                    )
                  )}
                </div>
              )}
            </li>
          );
        })}
      </ul>
      {inviting && (
        <InviteDialog
          onClose={() => setInviting(false)}
          onLink={(created) => {
            setInviting(false);
            setLink(created);
          }}
        />
      )}
      {editing && <EditDialog member={editing} onClose={() => setEditing(null)} />}
      {link && <LinkDialog link={link} onClose={() => setLink(null)} />}
    </>
  );
}
