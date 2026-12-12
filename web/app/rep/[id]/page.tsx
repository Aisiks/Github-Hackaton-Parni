import { notFound } from "next/navigation";
import { getRep, getReps } from "@/lib/data";
import { PageHeader } from "@/components/shared/page-header";
import { fmtKzt } from "@/components/shared/format";

export const dynamicParams = false;

export function generateStaticParams() {
  return getReps().map((r) => ({ id: r.rep_id }));
}

export default async function RepPage({ params }: PageProps<"/rep/[id]">) {
  const { id } = await params;
  const rep = getRep(id);
  if (!rep) notFound();
  return (
    <PageHeader
      eyebrow={`${rep.rep_id} · супервайзер ${rep.supervisor_id}`}
      title={rep.rep_name}
      subtitle={`Новые постановки: +${fmtKzt(rep.totals.new.amount_kzt)} в месяц`}
    />
  );
}
