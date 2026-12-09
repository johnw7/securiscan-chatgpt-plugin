"use client";

import { Button } from "@/components/ui/button";
import { Field, Input, Select } from "@/components/ui/field";
import { FORMULAS, FORMULA_LABELS, OFFERS, OFFER_LABELS, type Formula, type Offer } from "@/lib/recommendation";
import { overrideOfferAction } from "@/server/actions/data";
import { formValues, useSubmit } from "./use-submit";

export function OfferOverride({ missionId, offer, formula }: { missionId: string; offer?: Offer; formula?: Formula }) {
  const { pending, error, fieldErrors, submit } = useSubmit((v) => overrideOfferAction(missionId, v));
  return (
    <form onSubmit={(e) => { e.preventDefault(); submit(formValues(e.currentTarget)); }} className="grid gap-4 sm:grid-cols-2" noValidate>
      <Field label="Offre retenue" htmlFor="offer">
        <Select id="offer" name="offer" defaultValue={offer ?? "DIAGNOSTIC"}>{OFFERS.map((o) => <option key={o} value={o}>{OFFER_LABELS[o]}</option>)}</Select>
      </Field>
      <Field label="Formule" htmlFor="formula">
        <Select id="formula" name="formula" defaultValue={formula ?? "ESSENTIEL"}>{FORMULAS.map((f) => <option key={f} value={f}>{FORMULA_LABELS[f]}</option>)}</Select>
      </Field>
      <div className="sm:col-span-2">
        <Field label="Motif de la modification" htmlFor="reason" error={fieldErrors.reason?.[0]}><Input id="reason" name="reason" /></Field>
      </div>
      <div className="sm:col-span-2">
        {error && <p role="alert" className="mb-2 text-sm text-danger">{error}</p>}
        <Button type="submit" variant="outline" disabled={pending}>Enregistrer l’offre retenue</Button>
      </div>
    </form>
  );
}
