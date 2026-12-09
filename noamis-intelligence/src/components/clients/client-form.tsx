"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { useForm } from "react-hook-form";
import type { z } from "zod";
import { UNIVERSE_LIST } from "@/config/universes";
import { Button } from "@/components/ui/button";
import { Field, Input, Select } from "@/components/ui/field";
import { clientInputSchema } from "@/lib/schemas";
import { createClientAction } from "@/server/actions/data";

type FormValues = z.input<typeof clientInputSchema>;

export function ClientForm({ allowedClienteles }: { allowedClienteles: string[] }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [serverError, setServerError] = useState<string | null>(null);
  const {
    register, handleSubmit, watch, setError, formState: { errors },
  } = useForm<FormValues, unknown, z.output<typeof clientInputSchema>>({
    resolver: zodResolver(clientInputSchema),
    defaultValues: { kind: "company", clientele: "business", lifecycle: "prospect" },
  });
  const kind = watch("kind");

  const onSubmit = (values: z.output<typeof clientInputSchema>) => {
    setServerError(null);
    start(async () => {
      const res = await createClientAction(values);
      if (res.ok) return router.push(`/clients/${res.data.id}`);
      setServerError(res.error);
      for (const [k, msgs] of Object.entries(res.fieldErrors ?? {})) {
        if (msgs?.[0]) setError(k as keyof FormValues, { message: msgs[0] });
      }
    });
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="grid max-w-3xl gap-5 sm:grid-cols-2" noValidate>
      <Field label="Clientèle" htmlFor="clientele" error={errors.clientele?.message}>
        <Select id="clientele" {...register("clientele")}>
          {UNIVERSE_LIST.filter((u) => allowedClienteles.includes(u.slug)).map((u) => (
            <option key={u.slug} value={u.slug}>{u.label} — {u.audience.split(",")[0]}</option>
          ))}
        </Select>
      </Field>
      <Field label="Nature" htmlFor="kind" error={errors.kind?.message}>
        <Select id="kind" {...register("kind")}>
          <option value="company">Organisation / entreprise</option>
          <option value="individual">Personne / famille</option>
        </Select>
      </Field>
      <Field label="Nom de la fiche" htmlFor="displayName" error={errors.displayName?.message}>
        <Input id="displayName" {...register("displayName")} />
      </Field>
      {kind === "company" && (
        <Field label="Raison sociale" htmlFor="companyName" error={errors.companyName?.message}>
          <Input id="companyName" {...register("companyName")} />
        </Field>
      )}
      <Field label="E-mail" htmlFor="email" error={errors.email?.message}>
        <Input id="email" type="email" {...register("email")} />
      </Field>
      <Field label="Téléphone" htmlFor="phone" error={errors.phone?.message}>
        <Input id="phone" {...register("phone")} />
      </Field>
      <Field label="Adresse" htmlFor="address" error={errors.address?.message}>
        <Input id="address" {...register("address")} />
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Code postal" htmlFor="postalCode" error={errors.postalCode?.message}>
          <Input id="postalCode" {...register("postalCode")} />
        </Field>
        <Field label="Ville" htmlFor="city" error={errors.city?.message}>
          <Input id="city" {...register("city")} />
        </Field>
      </div>
      <Field label="Statut" htmlFor="lifecycle">
        <Select id="lifecycle" {...register("lifecycle")}>
          <option value="prospect">Prospect</option>
          <option value="client">Client</option>
        </Select>
      </Field>
      <Field label="Origine" htmlFor="source" hint="Recommandation, site web, salon…">
        <Input id="source" {...register("source")} />
      </Field>
      <div className="sm:col-span-2">
        {serverError && <p role="alert" className="mb-3 text-sm text-danger">{serverError}</p>}
        <Button type="submit" disabled={pending}>{pending ? "Enregistrement…" : "Créer la fiche"}</Button>
      </div>
    </form>
  );
}
