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

const INK = "#000000";
const TAG = "#ffd400";

function TipContent({ active, payload }: TooltipContentProps) {
  if (!active || !payload?.length) return null;
  const d = payload[0].payload as TeamBar;
  return (
    <div className="rounded-[3px] border border-black bg-white px-3 py-2 text-sm">
      <div className="font-display text-xl leading-none">+{fmtKzt(d.value)}</div>
      <div className="mt-1 text-muted-foreground">
        {d.name}, {d.placements} {plural(d.placements, ["постановка", "постановки", "постановок"])}
      </div>
      <div className="mt-1 text-xs text-muted-foreground">нажмите — откроется план</div>
    </div>
  );
}

/** Горизонтальные столбики «+₸ по ТП»: жёлтые, как ценник, с чёрной базовой линией и подписью на конце. */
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
          axisLine={{ stroke: INK, strokeWidth: 2 }}
          tick={{ fill: INK, fontSize: 14 }}
        />
        <Tooltip cursor={{ fill: "rgb(0 0 0 / 0.04)" }} content={TipContent} />
        <Bar
          dataKey="value"
          fill={TAG}
          radius={[0, 3, 3, 0]}
          barSize={22}
          isAnimationActive={false}
          className="cursor-pointer"
          onClick={(entry) => {
            const id = (entry as unknown as { payload?: TeamBar }).payload?.rep_id;
            if (id) router.push(`/rep/${id}/`);
          }}
        >
          <LabelList
            dataKey="value"
            position="right"
            offset={8}
            fill={INK}
            fontSize={14}
            fontWeight={500}
            formatter={(v) => (typeof v === "number" ? `+${fmtKztShort(v)}` : v)}
          />
        </Bar>
      </BarChart>
    </div>
  );
}
