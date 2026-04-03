"use client";

import { useEffect, useMemo, useRef } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { rememberLastOpenedPage } from "@/lib/persistence";
import { resolvePageViewType, useWorkspaceStore } from "@/lib/workspace-store";
import { WorkspaceShell } from "./workspace-shell";

export function WorkspacePage({ pageId }: { pageId: string }) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const startedRef = useRef(false);
  const bootstrap = useWorkspaceStore((state) => state.bootstrap);
  const snapshot = useWorkspaceStore((state) => state.snapshot);
  const status = useWorkspaceStore((state) => state.status);
  const error = useWorkspaceStore((state) => state.error);

  useEffect(() => {
    if (startedRef.current) {
      return;
    }

    startedRef.current = true;
    void bootstrap();
  }, [bootstrap]);

  const viewType = useMemo(() => {
    if (!snapshot) {
      return "document" as const;
    }

    return resolvePageViewType(snapshot, pageId, searchParams.get("view"));
  }, [pageId, searchParams, snapshot]);

  useEffect(() => {
    if (status !== "ready" || !snapshot) {
      return;
    }

    if (!snapshot.nodes[pageId] || snapshot.nodes[pageId].nodeKind !== "page") {
      router.replace(`/page/${snapshot.workspace.rootPageId}`);
      return;
    }

    void rememberLastOpenedPage(pageId);
  }, [pageId, router, snapshot, status]);

  if (status === "error") {
    return (
      <main className="flex min-h-screen items-center justify-center bg-transparent px-6 text-[var(--color-ink)]">
        <div className="max-w-md rounded-3xl border border-[var(--color-line)] bg-[var(--color-surface-translucent)] p-8 shadow-[var(--shadow-soft)]">
          <h1 className="font-display text-2xl font-semibold">Workspace bootstrap failed</h1>
          <p className="mt-3 text-sm text-[var(--color-muted)]">{error}</p>
        </div>
      </main>
    );
  }

  if (status !== "ready" || !snapshot || !snapshot.nodes[pageId]) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-transparent px-6 text-[var(--color-ink)]">
        <div className="rounded-full border border-[var(--color-line)] bg-[var(--color-surface-backdrop)] px-5 py-3 text-sm tracking-[0.2em] text-[var(--color-muted)] uppercase shadow-[var(--shadow-soft)]">
          Loading page
        </div>
      </main>
    );
  }

  return <WorkspaceShell pageId={pageId} viewType={viewType} />;
}
