import type { ReactNode } from "react";

/** Итог без карточки: подпись, цифра узким начертанием, детали. Разделитель — тонкая линия сверху. */
export function StatCard({
  label,
  value,
  detail,
  tone = "ink",
  className = "",
}: {
  label: ReactNode;
  value: ReactNode;
  detail?: ReactNode;
  tone?: "ink" | "stop";
  className?: string;
}) {
  return (
    <div className={`min-w-0 border-t border-shelf pt-3 ${className}`}>
      <div className="text-sm text-muted-foreground">{label}</div>
      <div className={`mt-1 font-display text-[28px] leading-none sm:text-[36px] ${tone === "stop" ? "text-stop" : "text-black"}`}>
        {value}
      </div>
      {detail ? <div className="mt-1.5 text-sm text-muted-foreground">{detail}</div> : null}
    </div>
  );
}
