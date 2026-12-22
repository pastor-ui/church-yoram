import { loadYoramConfigForPage } from "@/lib/yoram-config";
import { PrayerRequestView } from "@/modules/prayer";

// 화면을 미리 만들어 두고 5분마다 새로 고칩니다. (누를 때마다 DB를 기다리지 않습니다)
export const revalidate = 300;

export default async function PrayerPage() {
  const config = await loadYoramConfigForPage();
  return <PrayerRequestView groupLabel={config.groupLabel} />;
}
