import { notFound } from "next/navigation";
import { getSupervisors } from "@/lib/data";
import { PageHeader } from "@/components/shared/page-header";

export const dynamicParams = false;

export function generateStaticParams() {
  return getSupervisors().map((s) => ({ id: s.supervisor_id }));
}

export default async function SupervisorPage({ params }: PageProps<"/supervisor/[id]">) {
  const { id } = await params;
  const sv = getSupervisors().find((s) => s.supervisor_id === id);
  if (!sv) notFound();
  return <PageHeader eyebrow="Супервайзер" title={sv.supervisor_id} subtitle={`${sv.reps.length} ТП`} />;
}
