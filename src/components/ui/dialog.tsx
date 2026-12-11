"use client";

import { ModalCore, type ModalProps } from "./modal";

export function Dialog(props: ModalProps) {
  return (
    <ModalCore
      {...props}
      className="m-auto max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-md rounded-2xl"
    />
  );
}
