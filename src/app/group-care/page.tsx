import { loadYoramConfig } from "@/lib/yoram-config";
import { GroupCareView } from "@/modules/group-care";

export const dynamic = "force-dynamic";

export default async function GroupCarePage() {
  const config = await loadYoramConfig();
  return <GroupCareView groupLabel={config.groupLabel} />;
}
