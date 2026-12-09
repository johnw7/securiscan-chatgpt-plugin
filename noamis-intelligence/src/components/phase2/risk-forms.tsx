"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Field, Input, Select, Textarea } from "@/components/ui/field";
import { createRiskAction, saveThresholdsAction, updateRiskAction, validateRiskAction } from "@/server/actions/data";
import { formValues, useSubmit } from "./use-submit";

export interface RiskFormValues { id?: string; description?: string; source?: string; justification?: string; probability?: number; impact?: number; confidence?: string; existingMeasures?: string; proposedMeasures?: string; residualRisk?: number }

const scale = [1, 2, 3, 4, 5];

export function RiskForm({ missionId, risk, onDone }: { missionId: string; risk?: RiskFormValues; onDone?: () => void }) {
  const { pending, error, fieldErrors, submit } = useSubmit(
    (v) => (risk?.id ? updateRiskAction(missionId, risk.id, v) : createRiskAction(missionId, v)),
    () => onDone?.(),
  );
  const fe = (k: string) => fieldErrors[k]?.[0];
  return (
    <form
      onSubmit={(e) => { e.preventDefault(); const form = e.currentTarget; submit(formValues(form)); if (!risk?.id) form.reset(); }}
      className="grid gap-4 sm:grid-cols-2"
      noValidate
    >
      <div className="sm:col-span-2"><Field label="Description du risque" htmlFor={`d-${risk?.id ?? "n"}`} error={fe("description")}><Textarea id={`d-${risk?.id ?? "n"}`} name="description" defaultValue={risk?.description} className="min-h-16" /></Field></div>
      <Field label="Source" htmlFor={`s-${risk?.id ?? "n"}`} hint="Visite, entretien, document…"><Input id={`s-${risk?.id ?? "n"}`} name="source" defaultValue={risk?.source} /></Field>
      <Field label="Niveau de confiance" htmlFor={`c-${risk?.id ?? "n"}`} error={fe("confidence")}>
        <Select id={`c-${risk?.id ?? "n"}`} name="confidence" defaultValue={risk?.confidence ?? ""}><option value="">—</option><option value="low">Faible</option><option value="medium">Moyen</option><option value="high">Élevé</option></Select>
      </Field>
      <Field label="Probabilité (1–5)" htmlFor={`p-${risk?.id ?? "n"}`} hint="Laisser vide si l'information est insuffisante.">
        <Select id={`p-${risk?.id ?? "n"}`} name="probability" defaultValue={risk?.probability ?? ""}><option value="">Non évalué</option>{scale.map((n) => <option key={n} value={n}>{n}</option>)}</Select>
      </Field>
      <Field label="Impact (1–5)" htmlFor={`i-${risk?.id ?? "n"}`} error={fe("impact")}>
        <Select id={`i-${risk?.id ?? "n"}`} name="impact" defaultValue={risk?.impact ?? ""}><option value="">Non évalué</option>{scale.map((n) => <option key={n} value={n}>{n}</option>)}</Select>
      </Field>
      <div className="sm:col-span-2"><Field label="Justification de l'évaluation" htmlFor={`j-${risk?.id ?? "n"}`} error={fe("justification")}><Textarea id={`j-${risk?.id ?? "n"}`} name="justification" defaultValue={risk?.justification} className="min-h-16" /></Field></div>
      <Field label="Mesures existantes" htmlFor={`e-${risk?.id ?? "n"}`}><Textarea id={`e-${risk?.id ?? "n"}`} name="existingMeasures" defaultValue={risk?.existingMeasures} className="min-h-16" /></Field>
      <Field label="Mesures proposées" htmlFor={`m-${risk?.id ?? "n"}`}><Textarea id={`m-${risk?.id ?? "n"}`} name="proposedMeasures" defaultValue={risk?.proposedMeasures} className="min-h-16" /></Field>
      <Field label="Risque résiduel estimé (1–25)" htmlFor={`r-${risk?.id ?? "n"}`} error={fe("residualRisk")}><Input id={`r-${risk?.id ?? "n"}`} name="residualRisk" type="number" min={1} max={25} defaultValue={risk?.residualRisk} /></Field>
      <div className="sm:col-span-2">
        {error && <p role="alert" className="mb-2 text-sm text-danger">{error}</p>}
        <Button type="submit" disabled={pending}>{risk?.id ? "Enregistrer (retire la validation)" : "Ajouter le risque"}</Button>
      </div>
    </form>
  );
}

export function ValidateRiskButton({ missionId, riskId }: { missionId: string; riskId: string }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  return (
    <div>
      <Button size="sm" variant="outline" disabled={pending} onClick={() => start(async () => { const r = await validateRiskAction(missionId, riskId); if (!r.ok) setError(r.error); else router.refresh(); })}>Valider (consultant)</Button>
      {error && <p role="alert" className="mt-1 text-xs text-danger">{error}</p>}
    </div>
  );
}

export function ThresholdsForm({ lowMax, moderateMax, highMax }: { lowMax: number; moderateMax: number; highMax: number }) {
  const { pending, error, submit } = useSubmit((v) => saveThresholdsAction(v));
  return (
    <form onSubmit={(e) => { e.preventDefault(); submit(formValues(e.currentTarget)); }} className="flex flex-wrap items-end gap-3" noValidate>
      <Field label="Faible jusqu'à" htmlFor="lowMax"><Input id="lowMax" name="lowMax" type="number" defaultValue={lowMax} className="w-24" /></Field>
      <Field label="Modéré jusqu'à" htmlFor="moderateMax"><Input id="moderateMax" name="moderateMax" type="number" defaultValue={moderateMax} className="w-24" /></Field>
      <Field label="Élevé jusqu'à" htmlFor="highMax"><Input id="highMax" name="highMax" type="number" defaultValue={highMax} className="w-24" /></Field>
      <Button type="submit" variant="outline" disabled={pending}>Enregistrer les seuils</Button>
      {error && <p role="alert" className="w-full text-sm text-danger">{error}</p>}
    </form>
  );
}
