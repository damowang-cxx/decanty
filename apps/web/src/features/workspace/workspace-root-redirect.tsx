"use client";

import { useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { readLastOpenedPage } from "@/lib/persistence";
import { useWorkspaceStore } from "@/lib/workspace-store";

export function WorkspaceRootRedirect() {
  const router = useRouter();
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

  useEffect(() => {
    if (status !== "ready" || !snapshot) {
      return;
    }

    void (async () => {
      const lastPageId = await readLastOpenedPage();
      const pageId = lastPageId && snapshot.nodes[lastPageId] ? lastPageId : snapshot.workspace.rootPageId;
      router.replace(`/page/${pageId}`);
    })();
  }, [router, snapshot, status]);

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

  return (
    <main className="flex min-h-screen items-center justify-center bg-transparent px-6 text-[var(--color-ink)]">
      <div className="rounded-full border border-[var(--color-line)] bg-[var(--color-surface-backdrop)] px-5 py-3 text-sm tracking-[0.2em] text-[var(--color-muted)] uppercase shadow-[var(--shadow-soft)]">
        Bootstrapping workspace
      </div>
    </main>
  );
}
