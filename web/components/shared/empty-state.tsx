import type { ReactNode } from "react";

/** Показываем, когда JSON ещё нет (поле/файл появится в v1). Никаких фейковых цифр. */
export function EmptyState({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="rounded-2xl border-2 border-dashed border-foreground/15 p-8 text-center">
      <div className="font-medium">{title}</div>
      {children ? <div className="mt-1 text-sm text-muted-foreground">{children}</div> : null}
    </div>
  );
}
