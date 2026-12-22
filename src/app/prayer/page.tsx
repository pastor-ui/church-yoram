import { loadYoramConfig } from "@/lib/yoram-config";
import { PrayerRequestView } from "@/modules/prayer";

export const dynamic = "force-dynamic";

export default async function PrayerPage() {
  const config = await loadYoramConfig();
  return <PrayerRequestView groupLabel={config.groupLabel} />;
}
