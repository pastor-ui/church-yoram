import { loadYoramConfigForPage } from "@/lib/yoram-config";
import { SettingsView } from "@/modules/settings";

// 화면을 미리 만들어 두고 5분마다 새로 고칩니다. (누를 때마다 DB를 기다리지 않습니다)
export const revalidate = 300;

export default async function SettingsPage() {
  const config = await loadYoramConfigForPage();
  return (
    <SettingsView
      churchName={config.churchName}
      groupLabel={config.groupLabel}
      isFallback={config.isFallback}
    />
  );
}
