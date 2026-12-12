"use client";

import { useRouter } from "next/navigation";
import { Bar, BarChart, LabelList, Tooltip, XAxis, YAxis } from "recharts";
import type { TooltipContentProps } from "recharts";
import { fmtKzt, fmtKztShort, plural } from "@/components/shared/format";

export type TeamBar = {
  rep_id: string;
  name: string;
  value: number;
  placements: number;
};

const INK = "#16181d";
const MONEY = "#0f7b53";

function TipContent({ active, payload }: TooltipContentProps) {
  if (!active || !payload?.length) return null;
  const d = payload[0].payload as TeamBar;
  return (
    <div className="rounded-xl bg-card px-3 py-2 text-sm shadow-lift ring-1 ring-border">
      <div className="font-display text-base font-semibold text-foreground">
        +{fmtKzt(d.value)}
      </div>
      <div className="flex items-center gap-2 text-muted-foreground">
        <span className="h-0.5 w-3 rounded-full bg-money" aria-hidden />
        {d.name} · {d.placements}{" "}
        {plural(d.placements, ["постановка", "постановки", "постановок"])}
      </div>
      <div className="mt-1 text-xs text-muted-foreground">
        нажмите — откроется план
      </div>
    </div>
  );
}

/** Горизонтальные столбики «+₸ по ТП»: одна серия, значение на конце столбика, клик → план ТП. */
export function TeamChart({ data }: { data: TeamBar[] }) {
  const router = useRouter();
  const height = data.length * 44 + 8;
  return (
    <div className="-ml-1">
      <BarChart
        responsive
        style={{ width: "100%", height }}
        data={data}
        layout="vertical"
        margin={{ top: 4, right: 84, bottom: 4, left: 0 }}
        barCategoryGap={12}
      >
        <XAxis type="number" hide domain={[0, "dataMax"]} />
        <YAxis
          type="category"
          dataKey="name"
          width={92}
          tickLine={false}
          axisLine={false}
          tick={{ fill: INK, fontSize: 14 }}
        />
        <Tooltip
          cursor={{ fill: "rgb(22 24 29 / 0.04)" }}
          content={TipContent}
        />
        <Bar
          dataKey="value"
          fill={MONEY}
          radius={[0, 4, 4, 0]}
          barSize={20}
          isAnimationActive={false}
          className="cursor-pointer"
          onClick={(entry) => {
            const id = (entry as unknown as { payload?: TeamBar }).payload
              ?.rep_id;
            if (id) router.push(`/rep/${id}/`);
          }}
        >
          <LabelList
            dataKey="value"
            position="right"
            offset={8}
            fill={INK}
            fontSize={14}
            fontWeight={600}
            formatter={(v) =>
              typeof v === "number" ? `+${fmtKztShort(v)}` : v
            }
          />
        </Bar>
      </BarChart>
    </div>
  );
}
