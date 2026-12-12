import type { ReactNode } from "react";

/** Заголовок страницы: крупный title, необязательные подпись и действия справа. */
export function PageHeader({
  title,
  subtitle,
  eyebrow,
  actions,
}: {
  title: ReactNode;
  subtitle?: ReactNode;
  eyebrow?: ReactNode;
  actions?: ReactNode;
}) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div className="min-w-0">
        {eyebrow ? <div className="mb-1 text-sm text-muted-foreground">{eyebrow}</div> : null}
        <h1 className="text-3xl font-semibold text-balance sm:text-4xl">{title}</h1>
        {subtitle ? <p className="mt-2 max-w-2xl text-base text-muted-foreground text-pretty">{subtitle}</p> : null}
      </div>
      {actions ? <div className="flex shrink-0 gap-2">{actions}</div> : null}
    </div>
  );
}
