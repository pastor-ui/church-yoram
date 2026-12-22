import {
  loadDirectBulletinsForPage,
  loadYoramConfigForPage,
} from "@/lib/yoram-config";
import { BulletinView } from "@/modules/bulletin";

// 화면을 미리 만들어 두고 5분마다 새로 고칩니다. (누를 때마다 DB를 기다리지 않습니다)
export const revalidate = 300;

export default async function BulletinPage() {
  const config = await loadYoramConfigForPage();
  const directBulletins =
    config.settings.bulletin_source === "direct_upload"
      ? await loadDirectBulletinsForPage(config.settings.bulletin_keep_weeks)
      : [];

  return <BulletinView config={config} directBulletins={directBulletins} />;
}
