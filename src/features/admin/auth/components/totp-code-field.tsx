"use client";

import { KeyRound } from "lucide-react";
import type { ComponentProps } from "react";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";

/** The 6-digit authenticator code input (numeric keypad, one-time-code autofill). */
export function TotpCodeField({
  id,
  label,
  error,
  ...input
}: { id: string; label: string; error?: string } & ComponentProps<"input">) {
  return (
    <Field id={id} label={label} error={error}>
      {(control) => (
        <Input
          {...control}
          {...input}
          inputMode="numeric"
          autoComplete="one-time-code"
          maxLength={7}
          className="tracking-[0.3em]"
          icon={<KeyRound />}
        />
      )}
    </Field>
  );
}
