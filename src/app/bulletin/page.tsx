import { loadDirectBulletins, loadYoramConfig } from "@/lib/yoram-config";
import { BulletinView } from "@/modules/bulletin";

export const dynamic = "force-dynamic";

export default async function BulletinPage() {
  const config = await loadYoramConfig();
  const directBulletins =
    config.settings.bulletin_source === "direct_upload"
      ? await loadDirectBulletins(config.settings.bulletin_keep_weeks)
      : [];

  return (
    <BulletinView
      settings={config.settings}
      directBulletins={directBulletins}
    />
  );
}
