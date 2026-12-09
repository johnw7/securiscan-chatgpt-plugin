import { MissionPicker } from "@/components/phase2/mission-picker";
import { PageHeader } from "@/components/ui/page-header";

export const metadata = { title: "Conception de sûreté" };

export default function Page() {
  return (
    <>
      <PageHeader title="Conception de sûreté" description="Trois niveaux de scénarios (Essentiel, Renforcé, Complet) construits à partir de conclusions validées." />
      <MissionPicker basePath="/conception" />
    </>
  );
}
