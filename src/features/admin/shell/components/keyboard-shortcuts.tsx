"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef } from "react";
import { readShortcut } from "../shortcuts";
import { ADMIN_SEARCH_ID } from "./admin-search";

function isTyping(target: EventTarget | null) {
  if (!(target instanceof HTMLElement)) return false;
  return (
    target.isContentEditable ||
    target instanceof HTMLInputElement ||
    target instanceof HTMLTextAreaElement ||
    target instanceof HTMLSelectElement
  );
}

/** Desktop shortcuts (Plan §11.1): `/` search, `g d` / `g o` / `g q` to a section. */
export function KeyboardShortcuts() {
  const router = useRouter();
  const pendingG = useRef<number | null>(null);

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.defaultPrevented || event.repeat) return;
      const result = readShortcut(
        {
          key: event.key,
          ctrlKey: event.ctrlKey,
          metaKey: event.metaKey,
          altKey: event.altKey,
          typing: isTyping(event.target),
        },
        pendingG.current,
        event.timeStamp,
      );
      pendingG.current = result.type === "pending" ? event.timeStamp : null;

      if (result.type === "focusSearch") {
        const input = document.getElementById(ADMIN_SEARCH_ID);
        // Hidden on phones (no keyboard there): leave the key alone.
        if (input instanceof HTMLInputElement && input.offsetParent !== null) {
          event.preventDefault();
          input.focus();
        }
      } else if (result.type === "navigate") {
        event.preventDefault();
        router.push(result.href);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [router]);

  return null;
}
