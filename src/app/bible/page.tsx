import { loadYoramConfig } from "@/lib/yoram-config";
import { BibleCheckView } from "@/modules/bible";

export const dynamic = "force-dynamic";

export default async function BiblePage() {
  const config = await loadYoramConfig();
  return (
    <BibleCheckView
      churchName={config.churchName}
      settings={config.settings}
    />
  );
}
