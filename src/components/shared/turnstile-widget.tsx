"use client";

import { useTheme } from "next-themes";
import { useEffect, useRef } from "react";
import { publicEnv } from "@/lib/env";

type TurnstileApi = {
  render: (el: HTMLElement, options: Record<string, unknown>) => string;
  reset: (widgetId: string) => void;
  remove: (widgetId: string) => void;
};

declare global {
  interface Window {
    turnstile?: TurnstileApi;
  }
}

const SCRIPT_SRC = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
let scriptPromise: Promise<TurnstileApi> | null = null;

function loadTurnstile(): Promise<TurnstileApi> {
  scriptPromise ??= new Promise((resolve, reject) => {
    if (window.turnstile) return resolve(window.turnstile);
    const script = document.createElement("script");
    script.src = SCRIPT_SRC;
    script.async = true;
    script.onload = () => (window.turnstile ? resolve(window.turnstile) : reject());
    script.onerror = () => {
      scriptPromise = null; // let a later mount try again
      reject(new Error("turnstile script"));
    };
    document.head.append(script);
  });
  return scriptPromise;
}

type TurnstileWidgetProps = {
  /** A fresh token, or null when it expired or the check failed. Tokens are single-use. */
  onToken: (token: string | null) => void;
  /** Change it to get a new token (after a submit used the old one). */
  resetKey: number;
  /** Language/region label for the widget's iframe. */
  label: string;
};

/** Cloudflare Turnstile bot check (Plan §7). The server verifies the token. */
export function TurnstileWidget({ onToken, resetKey, label }: TurnstileWidgetProps) {
  const container = useRef<HTMLDivElement>(null);
  const widgetId = useRef<string | null>(null);
  const onTokenRef = useRef(onToken);
  const { resolvedTheme } = useTheme();
  const theme = resolvedTheme === "dark" ? "dark" : "light";

  useEffect(() => {
    onTokenRef.current = onToken;
  }, [onToken]);

  useEffect(() => {
    let cancelled = false;
    loadTurnstile()
      .then((api) => {
        if (cancelled || !container.current) return;
        widgetId.current = api.render(container.current, {
          sitekey: publicEnv.NEXT_PUBLIC_TURNSTILE_SITE_KEY,
          theme,
          size: "flexible",
          callback: (token: string) => onTokenRef.current(token),
          "expired-callback": () => onTokenRef.current(null),
          "error-callback": () => onTokenRef.current(null),
        });
      })
      .catch(() => onTokenRef.current(null));
    return () => {
      cancelled = true;
      if (widgetId.current) window.turnstile?.remove(widgetId.current);
      widgetId.current = null;
    };
  }, [theme]);

  useEffect(() => {
    if (resetKey === 0 || !widgetId.current) return;
    onTokenRef.current(null);
    window.turnstile?.reset(widgetId.current);
  }, [resetKey]);

  return <div ref={container} aria-label={label} role="group" className="min-h-[65px]" />;
}
