import { loadYoramConfig } from "@/lib/yoram-config";
import { SettingsView } from "@/modules/settings";

export const dynamic = "force-dynamic";

export default async function SettingsPage() {
  const config = await loadYoramConfig();
  return (
    <SettingsView
      churchName={config.churchName}
      groupLabel={config.groupLabel}
      isFallback={config.isFallback}
    />
  );
}
