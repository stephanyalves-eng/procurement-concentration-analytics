import { useEffect, useRef, useState } from "react";
import { Area, AreaChart, Bar, BarChart, Cell, CartesianGrid, LabelList, Line, LineChart, ReferenceDot, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { C } from "../colors";
import { ChartTooltip } from "./ui";

const tick = { fill: C.text, fontSize: 12, fontFamily: "IBM Plex Sans, Segoe UI, Arial, sans-serif" };

export interface BarDatum { name: string; value: number; label: string; extra?: string }

function useNarrow(limit = 520) {
  const ref = useRef<HTMLDivElement>(null);
  const [narrow, setNarrow] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const update = () => setNarrow(el.clientWidth < limit);
    update();
    if (typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, [limit]);
  return { ref, narrow };
}

/** Horizontal bar chart with direct value labels. On narrow containers the label column shrinks and
 *  labels drop the BRL amount (kept in the tooltip and the data table) so the bars stay readable. */
export function HBar({ data, ariaLabel, color, axisFmt, height, labelWidth = 150 }: {
  data: BarDatum[]; ariaLabel: string; color?: string; axisFmt?: (v: number) => string; height?: number; labelWidth?: number;
}) {
  const { ref, narrow } = useNarrow();
  const shown = narrow ? data.map((d) => ({ ...d, label: d.label.includes(" · ") ? d.label.split(" · ")[1]! : d.label })) : data;
  const maxV = Math.max(...data.map((d) => d.value));
  const h = height ?? Math.max(180, data.length * (narrow ? 44 : 36) + 30);
  return (
    <div ref={ref} role="img" aria-label={ariaLabel} style={{ width: "100%", height: h }}>
      <ResponsiveContainer>
        <BarChart data={shown} layout="vertical" margin={{ left: 0, right: narrow ? 52 : 80, top: 4, bottom: 4 }}>
          <CartesianGrid stroke={C.grid} horizontal={false} />
          <XAxis type="number" tick={tick} stroke={C.strong} tickFormatter={axisFmt} domain={[0, "auto"]} tickCount={narrow ? 3 : 5} />
          <YAxis type="category" dataKey="name" width={narrow ? 104 : labelWidth} tick={{ ...tick, fontSize: narrow ? 11 : 12 }} stroke={C.strong} interval={0} />
          <Tooltip cursor={{ fill: "rgba(143,175,158,.2)" }} content={<ChartTooltip render={(d: BarDatum) => <><b>{d.name}</b>{data.find((x) => x.name === d.name)?.label}{d.extra && <div>{d.extra}</div>}</>} />} />
          <Bar dataKey="value" fill={color ?? C.strong} radius={[0, 2, 2, 0]} isAnimationActive={false}>
            {!color && data.map((d, i) => <Cell key={i} fill={d.value === maxV ? C.forest : C.strong} />)}
            <LabelList dataKey="label" position="right" fill={C.ink} fontSize={narrow ? 11 : 12} />
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

/** Vertical column chart, used for years and bands. */
export function VBar({ data, ariaLabel, color, axisFmt, height = 280 }: {
  data: BarDatum[]; ariaLabel: string; color?: string; axisFmt?: (v: number) => string; height?: number;
}) {
  return (
    <div role="img" aria-label={ariaLabel} style={{ width: "100%", height }}>
      <ResponsiveContainer>
        <BarChart data={data} margin={{ left: 0, right: 8, top: 16, bottom: 4 }}>
          <CartesianGrid stroke={C.grid} vertical={false} />
          <XAxis dataKey="name" tick={tick} stroke={C.strong} interval={0} />
          <YAxis tick={tick} stroke={C.strong} tickFormatter={axisFmt} width={56} domain={[0, "auto"]} />
          <Tooltip cursor={{ fill: "rgba(143,175,158,.2)" }} content={<ChartTooltip render={(d: BarDatum) => <><b>{d.name}</b>{d.label}{d.extra && <div>{d.extra}</div>}</>} />} />
          <Bar dataKey="value" fill={color ?? C.strong} radius={[2, 2, 0, 0]} isAnimationActive={false}>
            {!color && data.map((d, i) => <Cell key={i} fill={d.value === Math.max(...data.map((x) => x.value)) ? C.forest : C.strong} />)}
            <LabelList dataKey="label" position="top" fill={C.ink} fontSize={12} formatter={(v: any) => String(v).split(" · ")[0]} />
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export interface ParetoDatum { rank: number; cum: number; name: string }
export function ParetoChart({ data, coreCount, ariaLabel }: { data: ParetoDatum[]; coreCount: number; ariaLabel: string }) {
  const n = data.length;
  const ticks = [1, 10, 100, 1000].filter((t) => t < n).concat(n);
  const core = data[coreCount - 1];
  return (
    <div role="img" aria-label={ariaLabel} style={{ width: "100%", height: 360 }}>
      <ResponsiveContainer>
        <AreaChart data={data} margin={{ left: 0, right: 24, top: 16, bottom: 20 }}>
          <CartesianGrid stroke={C.grid} />
          <XAxis type="number" dataKey="rank" scale={n > 1 ? "log" : "auto"} domain={[1, Math.max(n, 2)]} ticks={ticks} tick={tick} stroke={C.strong}
            allowDataOverflow label={{ value: "Supplier groups ranked by value (log scale)", position: "insideBottom", offset: -10, fill: C.text, fontSize: 12 }} />
          <YAxis type="number" domain={[0, 1]} ticks={[0, .2, .4, .6, .8, 1]} tickFormatter={(v) => `${Math.round(v * 100)}%`} tick={tick} stroke={C.strong} width={48} />
          <Tooltip content={<ChartTooltip render={(d: ParetoDatum) => <><b>Rank {d.rank}: {d.name}</b>Cumulative share {(d.cum * 100).toFixed(1)}%</>} />} />
          <ReferenceLine y={0.8} stroke={C.bronze} strokeDasharray="5 4" label={{ value: "80% of value", position: "insideBottomRight", fill: "#8A4A1C", fontSize: 12 }} />
          <Area dataKey="cum" type="linear" stroke={C.forest} strokeWidth={2} fill={C.sage} fillOpacity={0.3} dot={n < 40 ? { r: 3, fill: C.forest } : false} isAnimationActive={false} />
          {core && <ReferenceDot x={core.rank} y={core.cum} r={6} fill={C.bronze} stroke={C.forest} strokeWidth={2}
            label={{ value: `${coreCount} ${coreCount === 1 ? "group reaches" : "groups reach"} 80%`, position: "right", fill: C.ink, fontSize: 13, fontWeight: 600, offset: 12 }} />}
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}

export interface LineDatum { name: string; [k: string]: number | string }
export function Lines({ data, series, ariaLabel, fmt, domain, height = 260 }: {
  data: LineDatum[]; series: { key: string; label: string; color: string }[]; ariaLabel: string; fmt: (v: number) => string; domain?: [number, number | string]; height?: number;
}) {
  return (
    <div role="img" aria-label={ariaLabel} style={{ width: "100%", height }}>
      <ResponsiveContainer>
        <LineChart data={data} margin={{ left: 0, right: 24, top: 16, bottom: 4 }}>
          <CartesianGrid stroke={C.grid} />
          <XAxis dataKey="name" tick={tick} stroke={C.strong} padding={{ left: 24, right: 24 }} />
          <YAxis tick={tick} stroke={C.strong} tickFormatter={fmt} width={56} domain={domain ?? [0, "auto"]} />
          <Tooltip content={<ChartTooltip render={(_d: any, label: any) => (
            <><b>{label}</b>{series.map((s) => <div key={s.key}><span style={{ color: s.color }}>●</span> {s.label}: {fmt(Number(data.find((x) => x.name === label)?.[s.key]))}</div>)}</>
          )} />} />
          {series.map((s) => <Line key={s.key} dataKey={s.key} name={s.label} stroke={s.color} strokeWidth={2} dot={{ r: 4, fill: s.color }} isAnimationActive={false} />)}
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
