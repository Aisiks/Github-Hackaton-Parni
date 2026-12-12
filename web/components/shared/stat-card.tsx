import type { ReactNode } from "react";

/** Небольшая карточка-итог: подпись, крупная цифра, детали. */
export function StatCard({
  label,
  value,
  detail,
  tone = "ink",
}: {
  label: ReactNode;
  value: ReactNode;
  detail?: ReactNode;
  tone?: "ink" | "money" | "stop";
}) {
  const valueColor = tone === "money" ? "text-money" : tone === "stop" ? "text-stop" : "text-foreground";
  return (
    <div className="flex flex-col gap-1 rounded-2xl bg-card p-4 shadow-card sm:p-6">
      <div className="text-sm text-muted-foreground">{label}</div>
      <div className={`font-display text-lg leading-tight font-semibold min-[420px]:text-2xl sm:text-3xl ${valueColor}`}>{value}</div>
      {detail ? <div className="text-sm text-muted-foreground">{detail}</div> : null}
    </div>
  );
}
