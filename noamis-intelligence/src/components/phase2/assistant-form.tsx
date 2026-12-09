"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { Field, Select, Textarea } from "@/components/ui/field";
import { Badge } from "@/components/ui/badge";
import { askCoreAction } from "@/server/actions/data";
import type { CoreReply } from "@/server/services";
import { OFFER_LABELS, FORMULA_LABELS } from "@/lib/recommendation";

export function AssistantForm({ missions, available, providerLabel }: { missions: { id: string; label: string }[]; available: boolean; providerLabel: string | null }) {
  const [reply, setReply] = useState<CoreReply | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  return (
    <div className="space-y-6">
      <form
        className="space-y-4" noValidate
        onSubmit={(e) => {
          e.preventDefault();
          const fd = new FormData(e.currentTarget);
          setError(null); setReply(null);
          start(async () => {
            const res = await askCoreAction({
              message: String(fd.get("message") ?? ""),
              missionId: String(fd.get("missionId") ?? "") || undefined,
              confirmTransfer: fd.get("confirmTransfer") === "on",
              confirmCost: fd.get("confirmCost") === "on",
            });
            if (res.ok) setReply(res.data); else setError(res.error);
          });
        }}
      >
        <Field label="Mission concernée" htmlFor="missionId" hint="L’assistant n’accède qu’au dossier que vous désignez.">
          <Select id="missionId" name="missionId" defaultValue=""><option value="">— Aucune —</option>{missions.map((m) => <option key={m.id} value={m.id}>{m.label}</option>)}</Select>
        </Field>
        <Field label="Votre demande" htmlFor="message"><Textarea id="message" name="message" placeholder="Ex. : Quel accompagnement dois-je proposer ?" /></Field>
        {available ? (
          <div className="space-y-2 rounded-sm border border-line-soft p-3 text-sm">
            <label className="flex items-start gap-2"><input type="checkbox" name="confirmTransfer" className="mt-1" /> J’autorise l’envoi du contexte de cette mission au fournisseur d’IA ({providerLabel}). Rien n’est transmis sans cette case.</label>
            <label className="flex items-start gap-2"><input type="checkbox" name="confirmCost" className="mt-1" /> Je confirme une génération coûteuse si une confirmation est demandée.</label>
          </div>
        ) : (
          <p className="rounded-sm border border-line-soft p-3 text-sm text-muted">Aucun fournisseur d’IA configuré et approuvé : les demandes nécessitant l’IA sont indisponibles. La recommandation commerciale (sans IA) reste utilisable.</p>
        )}
        {error && <p role="alert" className="text-sm text-danger">{error}</p>}
        <Button type="submit" disabled={pending}>{pending ? "Traitement…" : "Envoyer à NOAMIS CORE"}</Button>
      </form>

      {reply && (
        <section aria-live="polite" className="rounded-sm border border-line bg-surface p-5 text-sm" data-testid="core-reply">
          <div className="mb-3 flex flex-wrap gap-2">
            <Badge tone="gold">{reply.label}</Badge>
            {reply.kind === "ai" && <Badge tone="warn">Généré par IA — à vérifier</Badge>}
            {reply.kind === "ai" && reply.result && <Badge>{reply.result.provider}</Badge>}
          </div>
          {reply.text && <p className="whitespace-pre-wrap">{reply.text}</p>}
          {reply.recommendation?.offer && reply.recommendation.formula && (
            <p className="mt-2">Offre proposée : <strong>{OFFER_LABELS[reply.recommendation.offer]}</strong> · {FORMULA_LABELS[reply.recommendation.formula]}</p>
          )}
          {reply.result?.warnings.map((w) => <p key={w} className="mt-2 text-xs text-muted">{w}</p>)}
          {reply.nextAction && <p className="mt-3"><Link href={reply.nextAction} className="text-accent-text underline">Ouvrir le module concerné</Link></p>}
          {reply.kind === "ai" && <p className="mt-3 text-xs text-muted">Brouillon non validé : aucune action n’a été enregistrée. Copiez-le dans le module concerné après vérification.</p>}
        </section>
      )}
    </div>
  );
}
