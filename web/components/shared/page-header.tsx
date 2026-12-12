import type { ReactNode } from "react";

/** Строка-подпись без «·»: части через запятую. */
function plainMeta(meta: ReactNode): ReactNode {
  return typeof meta === "string" ? meta.split(" · ").join(", ") : meta;
}

/** Заголовок страницы: крупный title, под ним пояснение и мета-строка (никаких подписей над заголовком). */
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
    <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
      <div className="min-w-0">
        <h1 className="text-[32px] leading-tight font-medium text-balance sm:text-[44px]">{title}</h1>
        {subtitle ? <p className="mt-2 max-w-2xl text-base text-pretty text-muted-foreground sm:text-lg">{subtitle}</p> : null}
        {eyebrow ? <div className="mt-1 text-sm text-muted-foreground">{plainMeta(eyebrow)}</div> : null}
      </div>
      {actions ? <div className="flex shrink-0 gap-2">{actions}</div> : null}
    </div>
  );
}
