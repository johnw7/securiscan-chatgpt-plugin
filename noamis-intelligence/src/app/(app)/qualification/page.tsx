import { MissionPicker } from "@/components/phase2/mission-picker";
import { PageHeader } from "@/components/ui/page-header";

export const metadata = { title: "Qualification intelligente" };

export default function Page() {
  return (
    <>
      <PageHeader title="Qualification intelligente" description="Choisissez une mission : le questionnaire s’adapte à la clientèle et aux réponses précédentes. La recommandation d’accompagnement repose sur des règles explicites, sans IA." />
      <MissionPicker basePath="/qualification" />
    </>
  );
}
