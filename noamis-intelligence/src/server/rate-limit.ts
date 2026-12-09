// Limiteur en mémoire (fenêtre glissante). Suffisant pour un déploiement à instance unique ;
// en environnement serverless multi-instances, le remplacer par un store partagé (voir SECURITY.md).
const hits = new Map<string, number[]>();

export function rateLimit(key: string, max: number, windowMs: number, now = Date.now()): boolean {
  const recent = (hits.get(key) ?? []).filter((t) => now - t < windowMs);
  if (recent.length >= max) {
    hits.set(key, recent);
    return false;
  }
  recent.push(now);
  hits.set(key, recent);
  return true;
}

export function resetRateLimit() {
  hits.clear();
}
