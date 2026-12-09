"use client";

import { useState, useTransition } from "react";
import { MISSION_STATUSES, STATUS_LABELS, type MissionStatus } from "@/config/mission-statuses";
import { moveMissionAction } from "@/server/actions/data";

/** Changement d'étape. L'état n'est jamais déduit côté navigateur : le serveur (et la base) tranchent. */
export function MissionMover({ missionId, status, label = "Étape" }: { missionId: string; status: MissionStatus; label?: string }) {
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);

  return (
    <div>
      <label className="sr-only" htmlFor={`mv-${missionId}`}>{label}</label>
      <select
        id={`mv-${missionId}`}
        value={status}
        disabled={pending}
        onChange={(e) => {
          setError(null);
          start(async () => {
            const res = await moveMissionAction(missionId, e.target.value);
            if (!res.ok) setError(res.error);
          });
        }}
        className="h-8 w-full rounded-sm border border-line-soft bg-bg px-2 text-xs text-fg focus:border-accent focus:outline-none"
      >
        {MISSION_STATUSES.map((s) => <option key={s} value={s}>{STATUS_LABELS[s]}</option>)}
      </select>
      {error && <p role="alert" className="mt-1 text-xs text-danger">{error}</p>}
    </div>
  );
}
