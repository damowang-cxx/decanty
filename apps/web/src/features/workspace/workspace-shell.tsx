"use client";

import { useMemo } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { clsx } from "clsx";
import {
  Compass,
  FileStack,
  Network,
  PanelsTopLeft,
  Plus,
  Sparkles,
} from "lucide-react";
import type { NodeModel, ViewType } from "@decanty/core";
import { getNavigationChildren, getNodeText, getPageNode, getViewDescription } from "@/lib/selectors";
import { useWorkspaceStore } from "@/lib/workspace-store";
import { DocumentViewRich } from "./document-view-rich";

const VIEW_META = {
  document: {
    label: "Document",
    icon: FileStack,
  },
  canvas: {
    label: "Canvas",
    icon: PanelsTopLeft,
  },
  graph: {
    label: "Graph",
    icon: Network,
  },
} satisfies Record<ViewType, { label: string; icon: React.ComponentType<{ className?: string }> }>;

function NavigationTree({
  currentPageId,
  pageId,
}: {
  currentPageId: string;
  pageId: string;
}) {
  const snapshot = useWorkspaceStore((state) => state.snapshot);

  if (!snapshot) {
    return null;
  }

  const page = snapshot.nodes[pageId];
  const children = getNavigationChildren(snapshot, pageId);
  const active = currentPageId === pageId;

  return (
    <div className="space-y-1">
      <Link
        href={`/page/${pageId}`}
        className={clsx(
          "flex items-center gap-2 rounded-2xl px-3 py-2 text-sm transition",
          active
            ? "bg-[var(--color-panel-strong)] text-[var(--color-ink)] shadow-[var(--shadow-soft)]"
            : "text-[var(--color-muted)] hover:bg-white/70 hover:text-[var(--color-ink)]",
        )}
      >
        <span className="flex h-7 w-7 items-center justify-center rounded-xl bg-[var(--color-accent-soft)] text-[var(--color-accent)]">
          {snapshot.pageMetas[pageId]?.icon ?? "P"}
        </span>
        <span className="truncate">{page.title ?? "Untitled page"}</span>
      </Link>
      {children.length > 0 ? (
        <div className="ml-4 space-y-1 border-l border-[var(--color-line)] pl-3">
          {children.map((child) => (
            <NavigationTree currentPageId={currentPageId} key={child.id} pageId={child.id} />
          ))}
        </div>
      ) : null}
    </div>
  );
}

function PlaceholderView({
  page,
  viewType,
}: {
  page: NodeModel;
  viewType: Exclude<ViewType, "document">;
}) {
  const meta = VIEW_META[viewType];
  const Icon = meta.icon;

  return (
    <section className="mx-auto flex h-full w-full max-w-5xl flex-col justify-center px-6 py-12">
      <div className="relative overflow-hidden rounded-[36px] border border-[var(--color-line)] bg-[radial-gradient(circle_at_top_left,_rgba(204,147,78,0.16),_transparent_38%),linear-gradient(180deg,_rgba(255,255,255,0.92),_rgba(248,244,235,0.86))] p-8 shadow-[var(--shadow-soft)]">
        <div className="absolute inset-0 bg-[linear-gradient(135deg,transparent_0%,transparent_60%,rgba(32,53,74,0.04)_100%)]" />
        <div className="relative flex items-start justify-between gap-6">
          <div>
            <div className="inline-flex items-center gap-2 rounded-full border border-[var(--color-line)] bg-white/75 px-3 py-1 text-xs uppercase tracking-[0.2em] text-[var(--color-muted)]">
              <Icon className="h-3.5 w-3.5" />
              {meta.label}
            </div>
            <h2 className="mt-5 font-display text-3xl font-semibold text-[var(--color-ink)]">
              {page.title ?? "Untitled page"}
            </h2>
            <p className="mt-3 max-w-2xl text-sm leading-7 text-[var(--color-muted)]">
              {getViewDescription(viewType)}
            </p>
          </div>
          <div className="rounded-[28px] border border-[var(--color-line)] bg-[var(--color-panel)] p-4 text-xs text-[var(--color-muted)] shadow-[var(--shadow-soft)]">
            <div className="font-medium uppercase tracking-[0.2em] text-[var(--color-accent)]">Reserved contracts</div>
            <div className="mt-3 space-y-2">
              <div>`View.source.type = page_scope`</div>
              <div>`layout.canvas = {`x,y,w,h,z`}`</div>
              <div>`graph` stays page-only</div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

export function WorkspaceShell({
  pageId,
  viewType,
}: {
  pageId: string;
  viewType: ViewType;
}) {
  const router = useRouter();
  const snapshot = useWorkspaceStore((state) => state.snapshot);
  const selectedNodeId = useWorkspaceStore((state) => state.selectedNodeId);
  const selectNode = useWorkspaceStore((state) => state.selectNode);
  const execute = useWorkspaceStore((state) => state.execute);
  const page = snapshot ? getPageNode(snapshot, pageId) : null;
  const currentMeta = snapshot?.pageMetas[pageId];

  const selectedNode = useMemo(() => {
    if (!snapshot) {
      return null;
    }

    if (selectedNodeId && snapshot.nodes[selectedNodeId]) {
      return snapshot.nodes[selectedNodeId];
    }

    return snapshot.nodes[pageId];
  }, [pageId, selectedNodeId, snapshot]);

  const rootPages = useMemo(() => {
    if (!snapshot) {
      return [];
    }

    return getNavigationChildren(snapshot, null);
  }, [snapshot]);

  if (!snapshot || !page) {
    return null;
  }

  const handleCreateTopLevelPage = async () => {
    const result = await execute({
      type: "page.create",
      input: {
        workspaceId: snapshot.workspace.id,
        title: "Untitled page",
        parentId: null,
        navigationParentId: null,
        afterId: rootPages.at(-1)?.id ?? null,
      },
    });

    if (result?.focusNodeId) {
      router.push(`/page/${result.focusNodeId}`);
    }
  };

  const handleCommitTitle = async (draftValue: string) => {
    const nextTitle = draftValue.trim() || "Untitled page";

    if (nextTitle === page.title) {
      return;
    }

    await execute({
      type: "page.updateTitle",
      input: {
        pageId,
        title: nextTitle,
      },
    });
  };

  const handleSwitchView = async (nextView: ViewType) => {
    await execute({
      type: "page.setDefaultView",
      input: {
        pageId,
        viewType: nextView,
      },
    });
    router.replace(`/page/${pageId}?view=${nextView}`);
  };

  return (
    <main className="grid min-h-screen grid-cols-[280px_minmax(0,1fr)_320px] bg-[var(--color-surface)] text-[var(--color-ink)]">
      <aside className="flex flex-col border-r border-[var(--color-line)] bg-[linear-gradient(180deg,rgba(255,252,245,0.94),rgba(245,239,228,0.9))] p-5">
        <div className="rounded-[28px] border border-[var(--color-line)] bg-white/80 p-4 shadow-[var(--shadow-soft)]">
          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--color-accent-soft)] text-[var(--color-accent)]">
              <Compass className="h-5 w-5" />
            </div>
            <div>
              <div className="font-display text-lg font-semibold">{snapshot.workspace.name}</div>
              <div className="text-xs uppercase tracking-[0.24em] text-[var(--color-muted)]">Local-first phase 1</div>
            </div>
          </div>
          <button
            className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-2xl bg-[var(--color-accent)] px-4 py-3 text-sm font-medium text-white transition hover:brightness-105"
            onClick={handleCreateTopLevelPage}
            type="button"
          >
            <Plus className="h-4 w-4" />
            New Page
          </button>
        </div>

        <div className="mt-6 flex-1 overflow-auto rounded-[28px] border border-[var(--color-line)] bg-white/70 p-4 shadow-[var(--shadow-soft)]">
          <div className="mb-4 text-xs uppercase tracking-[0.2em] text-[var(--color-muted)]">Navigation tree</div>
          <div className="space-y-2">
            {rootPages.map((rootPage) => (
              <NavigationTree currentPageId={pageId} key={rootPage.id} pageId={rootPage.id} />
            ))}
          </div>
        </div>
      </aside>

      <section className="flex min-w-0 flex-col">
        <header className="border-b border-[var(--color-line)] bg-white/75 px-8 py-6 backdrop-blur">
          <div className="flex items-start justify-between gap-6">
            <div className="min-w-0">
              <div className="text-xs uppercase tracking-[0.24em] text-[var(--color-muted)]">
                {currentMeta?.pageSubtype ?? "note"} page
              </div>
              <input
                className="mt-2 w-full bg-transparent font-display text-4xl font-semibold text-[var(--color-ink)] outline-none"
                defaultValue={page.title ?? ""}
                key={`${pageId}:${page.title ?? ""}`}
                onBlur={(event) => {
                  void handleCommitTitle(event.target.value);
                }}
                onFocus={() => selectNode(pageId)}
                onKeyDown={(event) => {
                  if (event.key === "Enter") {
                    event.preventDefault();
                    void handleCommitTitle(event.currentTarget.value);
                    event.currentTarget.blur();
                  }
                }}
              />
              <p className="mt-3 max-w-3xl text-sm leading-7 text-[var(--color-muted)]">
                Page is a special node. Document view is editable now; canvas and graph remain reserved interfaces with page-level routing and metadata already in place.
              </p>
            </div>
            <div className="rounded-[28px] border border-[var(--color-line)] bg-[var(--color-panel)] p-2 shadow-[var(--shadow-soft)]">
              <div className="flex gap-2">
                {(Object.keys(VIEW_META) as ViewType[]).map((candidate) => {
                  const Icon = VIEW_META[candidate].icon;

                  return (
                    <button
                      className={clsx(
                        "inline-flex items-center gap-2 rounded-2xl px-4 py-2 text-sm transition",
                        candidate === viewType
                          ? "bg-[var(--color-accent)] text-white"
                          : "text-[var(--color-muted)] hover:bg-white hover:text-[var(--color-ink)]",
                      )}
                      key={candidate}
                      onClick={() => {
                        void handleSwitchView(candidate);
                      }}
                      type="button"
                    >
                      <Icon className="h-4 w-4" />
                      {VIEW_META[candidate].label}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </header>

        <div className="min-h-0 flex-1 overflow-auto">
          {viewType === "document" ? (
            <DocumentViewRich pageId={pageId} />
          ) : (
            <PlaceholderView page={page} viewType={viewType} />
          )}
        </div>
      </section>

      <aside className="border-l border-[var(--color-line)] bg-[linear-gradient(180deg,rgba(251,248,240,0.92),rgba(244,238,228,0.94))] p-5">
        <div className="rounded-[28px] border border-[var(--color-line)] bg-white/80 p-5 shadow-[var(--shadow-soft)]">
          <div className="flex items-center gap-2 text-xs uppercase tracking-[0.2em] text-[var(--color-muted)]">
            <Sparkles className="h-3.5 w-3.5 text-[var(--color-accent)]" />
            Inspector
          </div>
          <h2 className="mt-4 font-display text-2xl font-semibold">
            {selectedNode?.nodeKind === "page"
              ? selectedNode.title ?? "Untitled page"
              : getNodeText(selectedNode ?? page) || "Untitled block"}
          </h2>
          <div className="mt-4 flex flex-wrap gap-2 text-xs">
            <span className="rounded-full bg-[var(--color-accent-soft)] px-3 py-1 text-[var(--color-accent)]">
              {selectedNode?.nodeKind ?? "page"}
            </span>
            <span className="rounded-full bg-[var(--color-panel-strong)] px-3 py-1 text-[var(--color-ink)]">
              {selectedNode?.nodeType ?? "page"}
            </span>
            <span className="rounded-full bg-[var(--color-panel-strong)] px-3 py-1 text-[var(--color-ink)]">
              {selectedNode?.graphPolicy.mode ?? "promotable"}
            </span>
          </div>
          <div className="mt-5 text-sm leading-7 text-[var(--color-muted)]">
            <p>Phase 1 keeps document editing stable and reserves extension points for AI proposals, functional blocks, sync transport, and page-level graph projection.</p>
          </div>
        </div>

        <div className="mt-5 rounded-[28px] border border-[var(--color-line)] bg-[var(--color-panel)] p-5 shadow-[var(--shadow-soft)]">
          <div className="text-xs uppercase tracking-[0.2em] text-[var(--color-muted)]">Selected node data</div>
          <pre className="mt-4 max-h-[calc(100vh-24rem)] overflow-auto rounded-2xl bg-[var(--color-ink)]/95 p-4 text-xs leading-6 text-[#f7f3ea]">
            {JSON.stringify(selectedNode ?? page, null, 2)}
          </pre>
        </div>
      </aside>
    </main>
  );
}
