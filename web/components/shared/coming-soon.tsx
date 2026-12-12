import { PageHeader } from "./page-header";
import { EmptyState } from "./empty-state";

/** Временная страница раздела, пока владелец трека его не сделал. */
export function ComingSoon({ title, subtitle }: { title: string; subtitle?: string }) {
  return (
    <>
      <PageHeader title={title} subtitle={subtitle} />
      <EmptyState title="Раздел скоро появится" />
    </>
  );
}
