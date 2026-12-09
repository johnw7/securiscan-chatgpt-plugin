import { MissionPicker } from "@/components/phase2/mission-picker";
import { PageHeader } from "@/components/ui/page-header";

export const metadata = { title: "Audits et diagnostics" };

export default function Page() {
  return (
    <>
      <PageHeader title="Audits et diagnostics" description="Checklists adaptées à la clientèle et saisie des observations. Les faits observés, informations déclarées, hypothèses et points à vérifier sont distingués." />
      <MissionPicker basePath="/audits" />
    </>
  );
}
