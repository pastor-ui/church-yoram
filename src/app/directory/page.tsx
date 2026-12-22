import { loadYoramConfig } from "@/lib/yoram-config";
import { DirectoryView } from "@/modules/directory";

export const dynamic = "force-dynamic";

export default async function DirectoryPage() {
  const config = await loadYoramConfig();
  return <DirectoryView groupLabel={config.groupLabel} />;
}
