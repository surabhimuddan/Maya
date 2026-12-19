import { Bar, BarChart, CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { Dimension, DimensionMetric } from "../types/api";
import { DIMENSION_LABEL, formatPercent, formatPp, MIN_EVIDENCE } from "../lib/format";

const CONF = "#6a4ce2";
const ACC = "#00a888";
const AXIS = { fontSize: 12, fill: "#55536a" };
const SHORT: Record<string, string> = { Comprehension: "Compr.", Application: "Applic.", Retention: "Retent." };

function prefersReducedMotion() {
  return typeof window !== "undefined" && typeof window.matchMedia === "function" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}
function isNarrow() {
  return typeof window !== "undefined" && window.innerWidth < 640;
}

function DataTableToggle({ children, summary = "Show data as a table" }: { children: React.ReactNode; summary?: string }) {
  return (
    <details className="mt-3 text-sm">
      <summary className="cursor-pointer text-accent-700 hover:underline">{summary}</summary>
      <div className="mt-2 overflow-x-auto">{children}</div>
    </details>
  );
}

const th = "border-b border-line px-3 py-2 text-left font-medium text-ink-soft";
const td = "border-b border-line px-3 py-2 tabular-nums";

/** Grouped bars: mean confidence vs accuracy for each assessed dimension. */
export function CalibrationChart({ metrics, height = 260 }: { metrics: DimensionMetric[]; height?: number }) {
  const assessed = metrics.filter((m) => m.sample_count > 0);
  const data = assessed.map((m) => ({
    name: DIMENSION_LABEL[m.dimension],
    confidence: m.mean_confidence,
    accuracy: m.accuracy,
    n: m.sample_count,
  }));
  return (
    <figure>
      <figcaption className="sr-only">Mean confidence and accuracy, in percent, for each assessed dimension. A table version follows.</figcaption>
      {data.length === 0 ? (
        <p className="py-10 text-center text-sm text-ink-soft">No scored answers yet.</p>
      ) : (
        <div style={{ height }} aria-hidden>
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: -12 }} barGap={2} barCategoryGap="28%">
              <CartesianGrid vertical={false} stroke="#ecebf3" />
              <XAxis
                dataKey="name"
                tick={AXIS}
                tickLine={false}
                axisLine={{ stroke: "#cfcde0" }}
                interval={0}
                tickFormatter={(v: string) => (isNarrow() ? (SHORT[v] ?? v) : v)}
              />
              <YAxis domain={[0, 100]} ticks={[0, 25, 50, 75, 100]} tick={AXIS} tickLine={false} axisLine={false} unit="%" />
              <Tooltip
                cursor={{ fill: "rgba(106,76,226,0.06)" }}
                formatter={(v, name) => [formatPercent(v as number | null), name === "confidence" ? "Mean confidence" : "Accuracy"]}
                labelFormatter={(label, payload) => `${label} (n = ${payload?.[0]?.payload?.n ?? 0})`}
                contentStyle={{ borderRadius: 12, borderColor: "#e5e4ee", fontSize: 13 }}
              />
              <Legend
                formatter={(v) => <span style={{ color: "#1c1b29", fontSize: 13 }}>{v === "confidence" ? "Mean confidence" : "Accuracy"}</span>}
                iconType="circle"
                iconSize={9}
              />
              <Bar isAnimationActive={!prefersReducedMotion()} animationDuration={400} dataKey="confidence" fill={CONF} radius={[4, 4, 0, 0]} maxBarSize={36} />
              <Bar isAnimationActive={!prefersReducedMotion()} animationDuration={400} dataKey="accuracy" fill={ACC} radius={[4, 4, 0, 0]} maxBarSize={36} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}
      <DataTableToggle>
        <table className="w-full min-w-[420px] border-collapse">
          <thead>
            <tr>
              <th className={th} scope="col">Dimension</th>
              <th className={th} scope="col">Mean confidence</th>
              <th className={th} scope="col">Accuracy</th>
              <th className={th} scope="col">Gap</th>
              <th className={th} scope="col">Scored answers</th>
            </tr>
          </thead>
          <tbody>
            {metrics.map((m) => (
              <tr key={m.dimension}>
                <th scope="row" className={`${td} text-left font-medium`}>{DIMENSION_LABEL[m.dimension]}</th>
                <td className={td}>{formatPercent(m.mean_confidence)}</td>
                <td className={td}>{formatPercent(m.accuracy)}</td>
                <td className={td}>{m.mean_confidence !== null && m.accuracy !== null ? formatPp(m.mean_confidence - m.accuracy) : "—"}</td>
                <td className={td}>{m.sample_count === 0 ? "Not yet assessed" : m.sample_count}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </DataTableToggle>
    </figure>
  );
}

export interface TrendPoint {
  id: string;
  date: string; // ISO
  label: string;
  accuracy: number | null;
  confidence: number | null;
  n: number;
}

/** Accuracy and confidence over dated, completed assessments (one axis, 0–100%). */
export function TrendChart({ points, height = 260 }: { points: TrendPoint[]; height?: number }) {
  const data = points.map((p) => ({
    ...p,
    x: new Date(p.date).toLocaleDateString(undefined, { day: "numeric", month: "short" }),
  }));
  return (
    <figure>
      <figcaption className="sr-only">Accuracy and mean confidence for each completed assessment over time. A table version follows.</figcaption>
      {data.length < 2 ? (
        <p className="py-10 text-center text-sm text-ink-soft">A trend appears after at least two completed assessments.</p>
      ) : (
        <div style={{ height }} aria-hidden>
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={data} margin={{ top: 8, right: 16, bottom: 0, left: -12 }}>
              <CartesianGrid vertical={false} stroke="#ecebf3" />
              <XAxis dataKey="x" tick={AXIS} tickLine={false} axisLine={{ stroke: "#cfcde0" }} />
              <YAxis domain={[0, 100]} ticks={[0, 25, 50, 75, 100]} tick={AXIS} tickLine={false} axisLine={false} unit="%" />
              <Tooltip
                formatter={(v, name) => [formatPercent(v as number | null), name === "confidence" ? "Mean confidence" : "Accuracy"]}
                labelFormatter={(_, payload) => {
                  const p = payload?.[0]?.payload as (TrendPoint & { x: string }) | undefined;
                  return p ? `${p.x} · ${p.label} (n = ${p.n})` : "";
                }}
                contentStyle={{ borderRadius: 12, borderColor: "#e5e4ee", fontSize: 13 }}
              />
              <Legend
                formatter={(v) => <span style={{ color: "#1c1b29", fontSize: 13 }}>{v === "confidence" ? "Mean confidence" : "Accuracy"}</span>}
                iconType="circle"
                iconSize={9}
              />
              <Line isAnimationActive={!prefersReducedMotion()} animationDuration={400} type="monotone" dataKey="confidence" stroke={CONF} strokeWidth={2} dot={{ r: 4, strokeWidth: 2, fill: "#fff" }} connectNulls />
              <Line isAnimationActive={!prefersReducedMotion()} animationDuration={400} type="monotone" dataKey="accuracy" stroke={ACC} strokeWidth={2} dot={{ r: 4, strokeWidth: 2, fill: "#fff" }} connectNulls />
            </LineChart>
          </ResponsiveContainer>
        </div>
      )}
      <DataTableToggle>
        <table className="w-full min-w-[420px] border-collapse">
          <thead>
            <tr>
              <th className={th} scope="col">Date</th>
              <th className={th} scope="col">Assessment</th>
              <th className={th} scope="col">Mean confidence</th>
              <th className={th} scope="col">Accuracy</th>
              <th className={th} scope="col">Scored answers</th>
            </tr>
          </thead>
          <tbody>
            {data.map((p) => (
              <tr key={p.id}>
                <td className={td}>{p.x}</td>
                <td className={td}>{p.label}</td>
                <td className={td}>{formatPercent(p.confidence)}</td>
                <td className={td}>{formatPercent(p.accuracy)}</td>
                <td className={td}>{p.n}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </DataTableToggle>
    </figure>
  );
}

/** Sequential single-hue (teal) ramp for accuracy; values are always printed in the cell. */
const RAMP = ["#e3f6f1", "#bfeadf", "#8bd9c7", "#4fc2aa", "#12a185", "#00806a"];
function rampColor(accuracy: number) {
  const i = Math.min(RAMP.length - 1, Math.floor((accuracy / 100) * RAMP.length));
  return { bg: RAMP[i], fg: i >= 4 ? "#ffffff" : "#1c1b29" };
}

export interface HeatmapRow {
  key: string;
  label: string;
  metrics: DimensionMetric[];
}

/** Topic × dimension accuracy grid (HTML table, so it is natively accessible). */
export function DimensionHeatmap({ rows, dimensions }: { rows: HeatmapRow[]; dimensions: Dimension[] }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[520px] border-separate border-spacing-1 text-sm">
        <caption className="sr-only">Accuracy by topic and dimension. Empty cells have no scored answers yet.</caption>
        <thead>
          <tr>
            <th scope="col" className="px-2 py-1 text-left font-medium text-ink-soft">Topic</th>
            {dimensions.map((d) => (
              <th key={d} scope="col" className="px-2 py-1 text-center font-medium text-ink-soft">
                {DIMENSION_LABEL[d]}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.key}>
              <th scope="row" className="px-2 py-1 text-left font-medium whitespace-nowrap">{row.label}</th>
              {dimensions.map((d) => {
                const m = row.metrics.find((x) => x.dimension === d);
                if (!m || m.sample_count === 0 || m.accuracy === null) {
                  return (
                    <td key={d} className="rounded-lg border border-dashed border-line-strong px-2 py-2.5 text-center text-xs text-ink-faint">
                      Not yet assessed
                    </td>
                  );
                }
                const c = rampColor(m.accuracy);
                const low = m.sample_count < MIN_EVIDENCE;
                return (
                  <td key={d} className="rounded-lg px-2 py-2 text-center" style={{ background: c.bg, color: c.fg }}>
                    <span className="block font-semibold tabular-nums">{formatPercent(m.accuracy)}</span>
                    <span className="block text-[11px] opacity-90">
                      n = {m.sample_count}
                      {low ? " · limited" : ""}
                    </span>
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
      <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-ink-soft" aria-hidden>
        <span>Accuracy</span>
        <span>0%</span>
        <span className="flex">
          {RAMP.map((c) => (
            <span key={c} className="h-2.5 w-6 first:rounded-l last:rounded-r" style={{ background: c }} />
          ))}
        </span>
        <span>100%</span>
        <span className="ml-2">“limited” = fewer than {MIN_EVIDENCE} scored answers</span>
      </div>
    </div>
  );
}
