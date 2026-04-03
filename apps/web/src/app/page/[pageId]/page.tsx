import { WorkspacePage } from "@/features/workspace/workspace-page";

export default async function PageRoute({
  params,
}: {
  params: Promise<{ pageId: string }>;
}) {
  const { pageId } = await params;

  return <WorkspacePage pageId={pageId} />;
}
