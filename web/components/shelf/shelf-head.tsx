import type { ReactNode } from "react";

/**
 * Подпись над полкой стеллажа: название полки, одна цифра справа и одна строка пояснения.
 * tone="stop" — цифра красная (заморожено).
 */
export function ShelfHead({
  id,
  title,
  figure,
  tone,
  children,
}: {
  id: string;
  title: string;
  figure?: string;
  tone?: "stop";
  children?: ReactNode;
}) {
  return (
    <div className="mb-3 grid gap-x-6 gap-y-1 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-end">
      <div className="min-w-0">
        <h2 id={id} className="text-2xl sm:text-[28px]">
          {title}
        </h2>
        {children ? <p className="mt-1 max-w-2xl text-sm text-pretty text-muted-foreground sm:text-base">{children}</p> : null}
      </div>
      {figure ? (
        <div
          className={`font-display text-[34px] leading-none whitespace-nowrap sm:text-right sm:text-[44px] ${tone === "stop" ? "text-stop" : ""}`}
        >
          {figure}
        </div>
      ) : null}
    </div>
  );
}
