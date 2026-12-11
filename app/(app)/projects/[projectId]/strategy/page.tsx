import { StrategyDocument } from "@/components/office/strategy-document";

export default async function StrategyPage({ params }: { params: Promise<{ projectId: string }> }) {
  const { projectId } = await params;
  return <StrategyDocument projectId={projectId} />;
}
