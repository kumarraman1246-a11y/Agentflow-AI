import { ExecutionDetailViewer } from "@/modules/workflows/monitoring/components/execution-detail-viewer";

export const instant = false;

export default async function ExecutionDetailPage({
  params,
}: {
  params: Promise<{ executionId: string }>;
}) {
  const { executionId } = await params;

  return <ExecutionDetailViewer executionId={executionId} />;
}
