import NewsDashboard from "@/components/news-dashboard";
import { getNewsSnapshot } from "@/lib/news";

export const dynamic = "force-dynamic";

export default async function Home() {
  const snapshot = await getNewsSnapshot();
  return <NewsDashboard articles={snapshot.articles} feeds={snapshot.feeds} />;
}
