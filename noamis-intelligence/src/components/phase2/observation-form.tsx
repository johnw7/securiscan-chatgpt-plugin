"use client";

import { Button } from "@/components/ui/button";
import { Field, Input, Select, Textarea } from "@/components/ui/field";
import { OBSERVATION_KINDS } from "@/config/audit-checklists";
import { createObservationAction } from "@/server/actions/data";
import { formValues, useSubmit } from "./use-submit";

export function ObservationForm({ missionId }: { missionId: string }) {
  const { pending, error, fieldErrors, submit } = useSubmit((v) => createObservationAction(missionId, v));
  return (
    <form onSubmit={(e) => { e.preventDefault(); const f = e.currentTarget; submit(formValues(f)); f.reset(); }} className="grid gap-4 sm:grid-cols-2" noValidate>
      <Field label="Nature" htmlFor="kind"><Select id="kind" name="kind" defaultValue="to_verify">{OBSERVATION_KINDS.map((k) => <option key={k.value} value={k.value}>{k.label}</option>)}</Select></Field>
      <Field label="Lieu" htmlFor="location"><Input id="location" name="location" /></Field>
      <div className="sm:col-span-2"><Field label="Contenu" htmlFor="content" error={fieldErrors.content?.[0]}><Textarea id="content" name="content" className="min-h-16" /></Field></div>
      <div className="sm:col-span-2">
        {error && <p role="alert" className="mb-2 text-sm text-danger">{error}</p>}
        <Button type="submit" disabled={pending}>Enregistrer l’observation</Button>
      </div>
    </form>
  );
}
