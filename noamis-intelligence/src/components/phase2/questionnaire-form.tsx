"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { Input, Select, Textarea } from "@/components/ui/field";
import { visibleQuestions, type Answers, type AnswerValue, type Questionnaire } from "@/lib/questionnaires";
import { saveQualificationAction } from "@/server/actions/data";

export function QuestionnaireForm({ questionnaire, initial, missionId, canEdit }: { questionnaire: Questionnaire; initial: Answers; missionId: string; canEdit: boolean }) {
  const router = useRouter();
  const [answers, setAnswers] = useState<Answers>(initial);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [pending, start] = useTransition();

  // Les questions affichées dépendent des réponses déjà données (moteur partagé avec le serveur).
  const questions = visibleQuestions(questionnaire, answers);
  const set = (id: string, v: AnswerValue | undefined) => { setSaved(false); setAnswers((a) => ({ ...a, [id]: v })); };

  const submit = () => {
    setError(null); setErrors({}); setSaved(false);
    start(async () => {
      const res = await saveQualificationAction(missionId, Object.fromEntries(Object.entries(answers).filter(([, v]) => v !== undefined)));
      if (!res.ok) return setError(res.error);
      if (!res.data.ok) return setErrors(res.data.errors ?? {});
      setSaved(true);
      router.refresh();
    });
  };

  return (
    <form onSubmit={(e) => { e.preventDefault(); submit(); }} className="space-y-5" noValidate>
      {questions.map((q) => (
        <fieldset key={q.id} className="space-y-1.5" disabled={!canEdit}>
          <legend className="text-sm text-fg">
            {q.label}{q.required && <span aria-hidden className="text-accent-text"> *</span>}
            {q.sensitive && <span className="ml-2 text-xs text-muted">(sensible — espace privé)</span>}
          </legend>
          {q.kind === "text" && <Input aria-label={q.label} value={String(answers[q.id] ?? "")} onChange={(e) => set(q.id, e.target.value)} />}
          {q.kind === "longtext" && <Textarea aria-label={q.label} value={String(answers[q.id] ?? "")} onChange={(e) => set(q.id, e.target.value)} />}
          {q.kind === "number" && <Input aria-label={q.label} type="number" min={0} value={answers[q.id] === undefined ? "" : String(answers[q.id])} onChange={(e) => set(q.id, e.target.value === "" ? undefined : Number(e.target.value))} />}
          {q.kind === "single" && (
            <Select aria-label={q.label} value={String(answers[q.id] ?? "")} onChange={(e) => set(q.id, e.target.value || undefined)}>
              <option value="">— Non renseigné —</option>
              {q.options?.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
            </Select>
          )}
          {q.kind === "boolean" && (
            <Select aria-label={q.label} value={answers[q.id] === undefined ? "" : answers[q.id] ? "yes" : "no"} onChange={(e) => set(q.id, e.target.value === "" ? undefined : e.target.value === "yes")}>
              <option value="">— Non renseigné —</option>
              <option value="yes">Oui</option>
              <option value="no">Non</option>
            </Select>
          )}
          {q.kind === "multiple" && (
            <div className="flex flex-wrap gap-x-5 gap-y-2">
              {q.options?.map((o) => {
                const cur = Array.isArray(answers[q.id]) ? (answers[q.id] as string[]) : [];
                return (
                  <label key={o.value} className="flex items-center gap-2 text-sm text-muted">
                    <input type="checkbox" checked={cur.includes(o.value)} onChange={(e) => { const next = e.target.checked ? [...cur, o.value] : cur.filter((x) => x !== o.value); set(q.id, next.length ? next : undefined); }} />
                    {o.label}
                  </label>
                );
              })}
            </div>
          )}
          {errors[q.id] && <p role="alert" className="text-xs text-danger">{errors[q.id]}</p>}
        </fieldset>
      ))}
      {error && <p role="alert" className="text-sm text-danger">{error}</p>}
      {saved && <p role="status" className="text-sm text-accent-text">Qualification enregistrée.</p>}
      {canEdit ? <Button type="submit" disabled={pending}>{pending ? "Enregistrement…" : "Enregistrer la qualification"}</Button> : <p className="text-xs text-muted">Lecture seule pour votre rôle.</p>}
    </form>
  );
}
