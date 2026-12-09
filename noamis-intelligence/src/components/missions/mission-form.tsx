"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { useForm } from "react-hook-form";
import type { z } from "zod";
import { Button } from "@/components/ui/button";
import { Field, Input, Select, Textarea } from "@/components/ui/field";
import { missionInputSchema } from "@/lib/schemas";
import { createMissionAction } from "@/server/actions/data";

type FormValues = z.input<typeof missionInputSchema>;

export function MissionForm({ clients, defaultClientId }: { clients: { id: string; label: string }[]; defaultClientId?: string }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [serverError, setServerError] = useState<string | null>(null);
  const {
    register, handleSubmit, setError, formState: { errors },
  } = useForm<FormValues, unknown, z.output<typeof missionInputSchema>>({
    resolver: zodResolver(missionInputSchema),
    defaultValues: { clientId: defaultClientId ?? clients[0]?.id },
  });

  const onSubmit = (values: z.output<typeof missionInputSchema>) => {
    setServerError(null);
    start(async () => {
      const res = await createMissionAction(values);
      if (res.ok) return router.push(`/missions/${res.data.id}`);
      setServerError(res.error);
      for (const [k, msgs] of Object.entries(res.fieldErrors ?? {})) {
        if (msgs?.[0]) setError(k as keyof FormValues, { message: msgs[0] });
      }
    });
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="grid max-w-3xl gap-5 sm:grid-cols-2" noValidate>
      <div className="sm:col-span-2">
        <Field label="Client" htmlFor="clientId" error={errors.clientId?.message} hint="La clientèle de la mission suit celle du client.">
          <Select id="clientId" {...register("clientId")}>
            {clients.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
          </Select>
        </Field>
      </div>
      <div className="sm:col-span-2">
        <Field label="Intitulé de la mission" htmlFor="title" error={errors.title?.message}>
          <Input id="title" {...register("title")} />
        </Field>
      </div>
      <Field label="Budget indicatif (€)" htmlFor="indicativeBudgetEuros" error={errors.indicativeBudgetEuros?.message} hint="Indicatif, non contractuel.">
        <Input id="indicativeBudgetEuros" type="number" min={0} step={100} {...register("indicativeBudgetEuros")} />
      </Field>
      <Field label="Échéance" htmlFor="dueDate" error={errors.dueDate?.message}>
        <Input id="dueDate" type="date" {...register("dueDate")} />
      </Field>
      <div className="sm:col-span-2">
        <Field label="Contexte et besoin" htmlFor="description" error={errors.description?.message}>
          <Textarea id="description" {...register("description")} />
        </Field>
      </div>
      <div className="sm:col-span-2">
        {serverError && <p role="alert" className="mb-3 text-sm text-danger">{serverError}</p>}
        <Button type="submit" disabled={pending || clients.length === 0}>{pending ? "Enregistrement…" : "Créer la mission"}</Button>
      </div>
    </form>
  );
}
