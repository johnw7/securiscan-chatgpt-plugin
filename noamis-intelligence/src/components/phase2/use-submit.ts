"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import type { ActionResult } from "@/server/actions/data";

/** Soumission d'un formulaire vers une Server Action ; la validation décisive reste côté serveur. */
export function useSubmit<T>(action: (values: Record<string, unknown>) => Promise<ActionResult<T>>, onDone?: (data: T) => void) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[] | undefined>>({});

  const submit = (values: Record<string, unknown>) => {
    setError(null);
    setFieldErrors({});
    start(async () => {
      const res = await action(values);
      if (res.ok) {
        onDone?.(res.data);
        router.refresh();
      } else {
        setError(res.error);
        setFieldErrors(res.fieldErrors ?? {});
      }
    });
  };
  return { pending, error, fieldErrors, submit };
}

export const formValues = (form: HTMLFormElement): Record<string, unknown> => {
  const fd = new FormData(form);
  const out: Record<string, unknown> = {};
  for (const key of new Set(fd.keys())) {
    const all = fd.getAll(key).map(String);
    out[key] = all.length > 1 ? all : all[0];
  }
  return out;
};
