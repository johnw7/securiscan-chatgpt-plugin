"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { Field, Input, Textarea } from "@/components/ui/field";
import { TECH_FAMILIES } from "@/config/families";
import { saveScenarioAction, validateScenarioAction } from "@/server/actions/data";
import { formValues, useSubmit } from "./use-submit";

export const LEVEL_LABELS = { essential: "Essentiel", reinforced: "Renforcé", complete: "Complet" } as const;
type Level = keyof typeof LEVEL_LABELS;

export interface ScenarioFormValues { objectives?: string; principles?: string; organizationalMeasures?: string; technicalFamilies: string[]; constraints?: string; indicativeBudgetCents?: number; advantages?: string; limits?: string; verifications?: string }

export function ScenarioForm({ missionId, level, scenario }: { missionId: string; level: Level; scenario?: ScenarioFormValues }) {
  const { pending, error, fieldErrors, submit } = useSubmit((v) => saveScenarioAction(missionId, v));
  const id = (k: string) => `${level}-${k}`;
  const text = (k: keyof ScenarioFormValues, label: string) => (
    <Field label={label} htmlFor={id(k)} error={fieldErrors[k]?.[0]}><Textarea id={id(k)} name={k} defaultValue={(scenario?.[k] as string | undefined) ?? ""} className="min-h-16" /></Field>
  );
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        const v = formValues(e.currentTarget);
        const fam = v.technicalFamilies;
        submit({ ...v, level, technicalFamilies: fam === undefined ? [] : Array.isArray(fam) ? fam : [fam] });
      }}
      className="space-y-4" noValidate
    >
      {text("objectives", "Objectifs")}
      {text("principles", "Principes de protection")}
      {text("organizationalMeasures", "Mesures organisationnelles")}
      <fieldset>
        <legend className="mb-2 text-sm">Familles de solutions techniques</legend>
        <div className="flex flex-wrap gap-x-5 gap-y-2">
          {TECH_FAMILIES.map((f) => (
            <label key={f} className="flex items-center gap-2 text-sm text-muted"><input type="checkbox" name="technicalFamilies" value={f} defaultChecked={scenario?.technicalFamilies.includes(f)} />{f}</label>
          ))}
        </div>
        <p className="mt-2 text-xs text-muted">Familles conceptuelles : aucune marque ni performance chiffrée n’est présentée.</p>
      </fieldset>
      {text("constraints", "Contraintes")}
      <Field label="Budget indicatif (€)" htmlFor={id("budget")} error={fieldErrors.indicativeBudgetEuros?.[0]} hint="Estimation, à confirmer par devis.">
        <Input id={id("budget")} name="indicativeBudgetEuros" type="number" min={0} defaultValue={scenario?.indicativeBudgetCents !== undefined ? scenario.indicativeBudgetCents / 100 : ""} />
      </Field>
      {text("advantages", "Avantages")}
      {text("limits", "Limites")}
      {text("verifications", "Vérifications nécessaires")}
      {error && <p role="alert" className="text-sm text-danger">{error}</p>}
      <Button type="submit" disabled={pending}>Enregistrer (brouillon à vérifier)</Button>
    </form>
  );
}

export function ValidateScenarioButton({ missionId, scenarioId }: { missionId: string; scenarioId: string }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  return (
    <div>
      <Button size="sm" variant="outline" disabled={pending} onClick={() => start(async () => { const r = await validateScenarioAction(missionId, scenarioId); if (!r.ok) setError(r.error); else router.refresh(); })}>Valider (validateur)</Button>
      {error && <p role="alert" className="mt-1 text-xs text-danger">{error}</p>}
    </div>
  );
}
