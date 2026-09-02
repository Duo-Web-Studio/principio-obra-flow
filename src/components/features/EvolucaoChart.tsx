import { Area, AreaChart, CartesianGrid, Line, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { evolucaoFisica } from "@/data/mock";

export function EvolucaoChart() {
  return (
    <ResponsiveContainer width="100%" height={240}>
      <AreaChart data={evolucaoFisica} margin={{ top: 10, right: 8, left: -18, bottom: 0 }}>
        <defs>
          <linearGradient id="evoFill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="var(--primary)" stopOpacity={0.22} />
            <stop offset="100%" stopColor="var(--primary)" stopOpacity={0} />
          </linearGradient>
        </defs>
        <CartesianGrid vertical={false} stroke="var(--line)" />
        <XAxis dataKey="mes" axisLine={false} tickLine={false} tick={{ fontSize: 12, fill: "var(--muted-foreground)" }} />
        <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 12, fill: "var(--muted-foreground)" }} tickFormatter={(v) => `${v}%`} domain={[0, 70]} />
        <Tooltip
          cursor={{ stroke: "var(--border)" }}
          contentStyle={{ borderRadius: 12, border: "1px solid var(--line)", boxShadow: "var(--shadow-card-hover)", fontSize: 12 }}
          formatter={(v: number | null, name: string) => [v === null ? "—" : `${v}%`, name === "executado" ? "Executado" : "Previsto"]}
        />
        <Line type="monotone" dataKey="previsto" stroke="var(--muted-foreground)" strokeWidth={1.5} strokeDasharray="4 4" dot={false} isAnimationActive />
        <Area type="monotone" dataKey="executado" stroke="var(--primary)" strokeWidth={2.5} fill="url(#evoFill)" dot={{ r: 4, fill: "var(--primary)", strokeWidth: 2, stroke: "var(--card)" }} activeDot={{ r: 5 }} connectNulls={false} />
      </AreaChart>
    </ResponsiveContainer>
  );
}
