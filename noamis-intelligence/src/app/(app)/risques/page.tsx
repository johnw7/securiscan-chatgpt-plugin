import { MissionPicker } from "@/components/phase2/mission-picker";
import { PageHeader } from "@/components/ui/page-header";

export const metadata = { title: "Analyse des risques" };

export default function Page() {
  return (
    <>
      <PageHeader title="Analyse des risques" description="Matrice probabilité × impact (1 à 5). Outil d’aide à la décision, non une certification de sécurité." />
      <MissionPicker basePath="/risques" />
    </>
  );
}
