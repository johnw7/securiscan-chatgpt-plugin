"use client";

import { Bar, BarChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

// Palette sobre : or, or clair, bronze, gris, blanc cassé (pas de bleu).
const COLORS = ["#c5a059", "#d4b77d", "#8a6d2f", "#a3a3a3", "#e8e2d4"];

export function StatusChart({ data }: { data: { label: string; count: number }[] }) {
  return (
    <div role="img" aria-label="Répartition des missions par statut" className="h-[460px] w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} layout="vertical" margin={{ left: 8, right: 16 }}>
          <CartesianGrid stroke="var(--line-soft)" horizontal={false} />
          <XAxis type="number" allowDecimals={false} stroke="var(--muted)" fontSize={11} />
          <YAxis type="category" dataKey="label" width={190} interval={0} stroke="var(--muted)" fontSize={11} />
          <Tooltip cursor={{ fill: "var(--surface-2)" }} contentStyle={{ background: "var(--surface)", border: "1px solid var(--line)", fontSize: 12 }} />
          <Bar dataKey="count" name="Missions" fill="#c5a059" radius={[0, 2, 2, 0]} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export function ClienteleChart({ data }: { data: { label: string; count: number }[] }) {
  const total = data.reduce((a, d) => a + d.count, 0);
  return (
    <div className="flex items-center gap-6">
      <div role="img" aria-label="Répartition des missions par clientèle" className="h-44 w-44 shrink-0">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie data={total ? data : [{ label: "Aucune mission", count: 1 }]} dataKey="count" nameKey="label" innerRadius={46} outerRadius={80} stroke="var(--surface)" strokeWidth={2}>
              {(total ? data : [{ label: "", count: 1 }]).map((_, i) => (
                <Cell key={i} fill={total ? COLORS[i % COLORS.length] : "var(--surface-2)"} />
              ))}
            </Pie>
            {total > 0 && <Tooltip contentStyle={{ background: "var(--surface)", border: "1px solid var(--line)", fontSize: 12 }} />}
          </PieChart>
        </ResponsiveContainer>
      </div>
      <ul className="space-y-1.5 text-sm">
        {data.map((d, i) => (
          <li key={d.label} className="flex items-center gap-2">
            <span aria-hidden className="h-2.5 w-2.5" style={{ background: COLORS[i % COLORS.length] }} />
            <span className="text-muted">{d.label}</span>
            <span className="ml-auto pl-4 font-medium tabular-nums">{d.count}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
