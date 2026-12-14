"use client";

import { useEffect } from "react";
import type { FieldValues, UseFormReturn } from "react-hook-form";

/**
 * Plan §10 Forms: keep typed answers in `sessionStorage`, so a refresh or a trip to the
 * gallery does not lose them. Files and anti-abuse fields are never saved.
 */
export function useSavedForm<T extends FieldValues, TOut>(
  key: string,
  form: UseFormReturn<T, unknown, TOut>,
) {
  useEffect(() => {
    try {
      const saved = sessionStorage.getItem(key);
      if (saved) form.reset({ ...form.getValues(), ...(JSON.parse(saved) as Partial<T>) });
    } catch {
      // Storage blocked or bad JSON: start empty.
    }
    const subscription = form.watch((values) => {
      try {
        sessionStorage.setItem(key, JSON.stringify(values));
      } catch {
        // Storage full or blocked: the form still works, it just is not saved.
      }
    });
    return () => subscription.unsubscribe();
  }, [key, form]);

  return () => {
    try {
      sessionStorage.removeItem(key);
    } catch {
      // Nothing saved.
    }
  };
}
