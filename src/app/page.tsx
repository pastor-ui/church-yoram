import { loadYoramConfig } from "@/lib/yoram-config";
import { HomeView } from "@/modules/home";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const data = await loadYoramConfig();
  return <HomeView data={data} />;
}
