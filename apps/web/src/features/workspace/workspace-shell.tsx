"use client";

import { useMemo } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { clsx } from "clsx";
import {
  ChevronLeft,
  ChevronRight,
  Compass,
  FileStack,
  Menu,
  Network,
  PanelsTopLeft,
  Plus,
  Sparkles,
  X,
} from "lucide-react";
import type { NodeModel, ViewType, WorkspaceSnapshot } from "@decanty/core";
import {
  getNavigationChildren,
  getNodeText,
  getPageNode,
  getViewDescription,
} from "@/lib/selectors";
import { useWorkspaceStore } from "@/lib/workspace-store";
import { DocumentViewRich } from "./document-view-rich";
import { ThemeSwitcher } from "@/components/theme-switcher";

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
} satisfies Record<
  ViewType,
  { label: string; icon: React.ComponentType<{ className?: string }> }
>;

function getBreadcrumbPages(snapshot: WorkspaceSnapshot, pageId: string) {
  const chain: NodeModel[] = [];
  let cursorId: string | null = pageId;

  while (cursorId) {
    const page = snapshot.nodes[cursorId];

    if (!page || page.nodeKind !== "page") {
      break;
    }

    chain.unshift(page);
    cursorId = snapshot.pageMetas[cursorId]?.navigationParentId ?? null;
  }

  return chain;
}

function NavigationTree({
  currentPageId,
  pageId,
  depth = 0,
}: {
  currentPageId: string;
  pageId: string;
  depth?: number;
}) {
  const snapshot = useWorkspaceStore((state) => state.snapshot);

  if (!snapshot) {
    return null;
  }

  const page = snapshot.nodes[pageId];
  const children = getNavigationChildren(snapshot, pageId);
  const active = currentPageId === pageId;

  return (
    <div className="space-y-0.5">
      <Link
        href={`/page/${pageId}`}
        className={clsx(
          "flex min-h-8 items-center gap-2 rounded-lg px-2.5 text-sm transition",
          active
            ? "bg-[var(--color-surface-selected)] text-[var(--color-ink)]"
            : "text-[var(--color-muted)] hover:bg-[var(--color-surface-hover)] hover:text-[var(--color-ink)]",
        )}
        style={{ paddingLeft: `${10 + depth * 14}px` }}
      >
        <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-md bg-[var(--color-accent-soft)] text-[10px] font-medium text-[var(--color-accent)]">
          {snapshot.pageMetas[pageId]?.icon ?? "P"}
        </span>
        <span className="truncate">{page.title ?? "Untitled page"}</span>
      </Link>
      {children.length > 0 ? (
        <div className="space-y-0.5">
          {children.map((child) => (
            <NavigationTree
              currentPageId={currentPageId}
              depth={depth + 1}
              key={child.id}
              pageId={child.id}
            />
          ))}
        </div>
      ) : null}
    </div>
  );
}

function WorkspaceSidebar({
  currentPageId,
  collapsed,
  onCreatePage,
  onToggleCollapsed,
  rootPages,
  workspaceName,
}: {
  currentPageId: string;
  collapsed: boolean;
  onCreatePage: () => void;
  onToggleCollapsed: () => void;
  rootPages: NodeModel[];
  workspaceName: string;
}) {
  if (collapsed) {
    return (
      <aside className="flex w-14 shrink-0 flex-col items-center border-r border-[var(--color-line)] bg-[var(--color-surface-translucent)] py-3">
        <button
          className="flex h-9 w-9 items-center justify-center rounded-lg text-[var(--color-muted)] transition hover:bg-[var(--color-surface-hover)] hover:text-[var(--color-ink)]"
          onClick={onToggleCollapsed}
          type="button"
        >
          <Menu className="h-4 w-4" />
        </button>
        <button
          className="mt-2 flex h-9 w-9 items-center justify-center rounded-lg text-[var(--color-muted)] transition hover:bg-[var(--color-surface-hover)] hover:text-[var(--color-ink)]"
          onClick={onCreatePage}
          type="button"
        >
          <Plus className="h-4 w-4" />
        </button>
        <div className="mt-4 flex h-9 w-9 items-center justify-center rounded-lg bg-[var(--color-accent-soft)] text-xs font-semibold text-[var(--color-accent)]">
          {workspaceName.slice(0, 1).toUpperCase()}
        </div>
      </aside>
    );
  }

  return (
    <aside className="flex w-64 shrink-0 flex-col border-r border-[var(--color-line)] bg-[var(--color-surface-translucent)]">
      <div className="flex items-center gap-2 px-3 py-3">
        <button
          className="flex h-8 w-8 items-center justify-center rounded-lg text-[var(--color-muted)] transition hover:bg-[var(--color-surface-hover)] hover:text-[var(--color-ink)]"
          onClick={onToggleCollapsed}
          type="button"
        >
          <ChevronLeft className="h-4 w-4" />
        </button>
        <div className="flex min-w-0 items-center gap-2">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[var(--color-accent-soft)] text-[var(--color-accent)]">
            <Compass className="h-4 w-4" />
          </div>
          <div className="min-w-0">
            <div className="truncate text-sm font-medium text-[var(--color-ink)]">
              {workspaceName}
            </div>
            <div className="text-[11px] text-[var(--color-muted)]">Workspace</div>
          </div>
        </div>
      </div>

      <div className="px-3 pb-3">
        <button
          className="inline-flex h-8 w-full items-center justify-start gap-2 rounded-lg px-2.5 text-sm text-[var(--color-muted)] transition hover:bg-[var(--color-surface-hover)] hover:text-[var(--color-ink)]"
          onClick={onCreatePage}
          type="button"
        >
          <Plus className="h-4 w-4" />
          New page
        </button>
      </div>

      <div className="min-h-0 flex-1 overflow-auto px-2 pb-4">
        <div className="px-2 pb-2 text-[11px] font-medium uppercase tracking-[0.18em] text-[var(--color-muted)]">
          Pages
        </div>
        <div className="space-y-0.5">
          {rootPages.map((rootPage) => (
            <NavigationTree
              currentPageId={currentPageId}
              key={rootPage.id}
              pageId={rootPage.id}
            />
          ))}
        </div>
      </div>
    </aside>
  );
}

function WorkspaceTopbar({
  breadcrumbPages,
  inspectorOpen,
  onSwitchView,
  onToggleInspector,
  onToggleSidebar,
  page,
  sidebarCollapsed,
  viewType,
  workspaceName,
}: {
  breadcrumbPages: NodeModel[];
  inspectorOpen: boolean;
  onSwitchView: (nextView: ViewType) => void;
  onToggleInspector: () => void;
  onToggleSidebar: () => void;
  page: NodeModel;
  sidebarCollapsed: boolean;
  viewType: ViewType;
  workspaceName: string;
}) {
  return (
    <header className="sticky top-0 z-20 flex h-12 items-center justify-between gap-4 border-b border-[var(--color-line)] bg-[var(--color-header-bg)] px-4 backdrop-blur">
      <div className="flex min-w-0 items-center gap-3">
        <button
          className="flex h-8 w-8 items-center justify-center rounded-lg text-[var(--color-muted)] transition hover:bg-[var(--color-surface-hover)] hover:text-[var(--color-ink)]"
          onClick={onToggleSidebar}
          type="button"
        >
          {sidebarCollapsed ? (
            <Menu className="h-4 w-4" />
          ) : (
            <ChevronLeft className="h-4 w-4" />
          )}
        </button>

        <div className="flex min-w-0 items-center gap-1 text-sm">
          <span className="shrink-0 text-[var(--color-muted)]">{workspaceName}</span>
          {breadcrumbPages.map((entry) => (
            <div className="flex min-w-0 items-center gap-1" key={entry.id}>
              <ChevronRight className="h-3.5 w-3.5 shrink-0 text-[var(--color-muted)]" />
              <span
                className={clsx(
                  "truncate",
                  entry.id === page.id ? "font-medium text-[var(--color-ink)]" : "text-[var(--color-muted)]",
                )}
              >
                {entry.title ?? "Untitled page"}
              </span>
            </div>
          ))}
        </div>
      </div>

      <div className="flex items-center gap-2">
        <div className="flex items-center rounded-lg border border-[var(--color-line)] bg-[var(--color-panel-translucent)] p-1">
          {(Object.keys(VIEW_META) as ViewType[]).map((candidate) => {
            const Icon = VIEW_META[candidate].icon;

            return (
              <button
                className={clsx(
                  "inline-flex h-7 items-center gap-1.5 rounded-md px-2.5 text-sm transition",
                  candidate === viewType
                    ? "bg-[var(--color-surface-selected)] text-[var(--color-ink)]"
                    : "text-[var(--color-muted)] hover:bg-[var(--color-surface-hover)] hover:text-[var(--color-ink)]",
                )}
                key={candidate}
                onClick={() => onSwitchView(candidate)}
                type="button"
              >
                <Icon className="h-3.5 w-3.5" />
                {VIEW_META[candidate].label}
              </button>
            );
          })}
        </div>

        <button
          className={clsx(
            "inline-flex h-8 items-center gap-2 rounded-lg border px-3 text-sm transition",
            inspectorOpen
              ? "border-[var(--color-accent)] bg-[var(--color-accent-soft)] text-[var(--color-accent)]"
              : "border-[var(--color-line)] bg-[var(--color-panel-translucent)] text-[var(--color-muted)] hover:text-[var(--color-ink)]",
          )}
          onClick={onToggleInspector}
          type="button"
        >
          <Sparkles className="h-3.5 w-3.5" />
          Inspector
        </button>
        <ThemeSwitcher />
      </div>
    </header>
  );
}

function InspectorDrawer({
  onClose,
  open,
  page,
  selectedNode,
}: {
  onClose: () => void;
  open: boolean;
  page: NodeModel;
  selectedNode: NodeModel;
}) {
  return (
    <div className={clsx("pointer-events-none absolute inset-0 z-30", open && "pointer-events-auto")}>
      <button
        aria-label="Close inspector"
        className={clsx(
          "absolute inset-0 bg-[var(--color-backdrop)] transition",
          open ? "opacity-100" : "opacity-0",
        )}
        onClick={onClose}
        type="button"
      />
      <aside
        className={clsx(
          "absolute inset-y-0 right-0 flex w-[360px] flex-col border-l border-[var(--color-line)] bg-[var(--color-sidebar-bg)] shadow-[var(--shadow-drawer)] transition-transform duration-200",
          open ? "translate-x-0" : "translate-x-full",
        )}
      >
        <div className="flex items-center justify-between border-b border-[var(--color-line)] px-4 py-3">
          <div>
            <div className="text-[11px] font-medium uppercase tracking-[0.18em] text-[var(--color-muted)]">
              Inspector
            </div>
            <div className="mt-1 text-sm text-[var(--color-ink)]">
              {selectedNode.nodeKind === "page"
                ? selectedNode.title ?? "Untitled page"
                : getNodeText(selectedNode) || "Untitled block"}
            </div>
          </div>
          <button
            className="flex h-8 w-8 items-center justify-center rounded-lg text-[var(--color-muted)] transition hover:bg-[var(--color-surface-hover)] hover:text-[var(--color-ink)]"
            onClick={onClose}
            type="button"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="min-h-0 flex-1 overflow-auto px-4 py-4">
          <div className="rounded-2xl border border-[var(--color-line)] bg-[var(--color-panel-translucent-strong)] p-4">
            <div className="flex flex-wrap gap-2 text-xs">
              <span className="rounded-full bg-[var(--color-accent-soft)] px-3 py-1 text-[var(--color-accent)]">
                {selectedNode.nodeKind}
              </span>
              <span className="rounded-full bg-[var(--color-surface-hover)] px-3 py-1 text-[var(--color-ink)]">
                {selectedNode.nodeType}
              </span>
              <span className="rounded-full bg-[var(--color-surface-hover)] px-3 py-1 text-[var(--color-ink)]">
                {selectedNode.graphPolicy.mode}
              </span>
            </div>

            <div className="mt-4 text-sm leading-7 text-[var(--color-muted)]">
              <p>
                Inspector is now a drawer so the document canvas can stay full width.
                It keeps the current selected node metadata and raw JSON available on demand.
              </p>
            </div>
          </div>

          <div className="mt-4 rounded-2xl border border-[var(--color-line)] bg-[var(--color-panel-translucent-strong)] p-4">
            <div className="text-[11px] font-medium uppercase tracking-[0.18em] text-[var(--color-muted)]">
              Selected node data
            </div>
            <pre className="mt-3 max-h-[calc(100vh-19rem)] overflow-auto rounded-xl bg-[var(--color-panel-strong)] p-4 text-xs leading-6 text-[var(--color-ink)]">
              {JSON.stringify(selectedNode ?? page, null, 2)}
            </pre>
          </div>
        </div>
      </aside>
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
    <section className="mx-auto flex h-full w-full max-w-[920px] flex-col px-16 py-14">
      <div className="max-w-3xl">
        <div className="inline-flex items-center gap-2 rounded-full bg-[var(--color-surface-hover)] px-3 py-1 text-[11px] font-medium uppercase tracking-[0.18em] text-[var(--color-muted)]">
          <Icon className="h-3.5 w-3.5" />
          {meta.label}
        </div>
        <h2 className="mt-6 font-display text-4xl font-semibold text-[var(--color-ink)]">
          {page.title ?? "Untitled page"}
        </h2>
        <p className="mt-3 text-sm leading-7 text-[var(--color-muted)]">
          {getViewDescription(viewType)}
        </p>
      </div>

      <div className="mt-10 rounded-2xl border border-dashed border-[var(--color-line)] bg-[var(--color-panel-translucent)] p-6">
        <div className="text-sm text-[var(--color-ink)]">{meta.label} view placeholder</div>
        <div className="mt-3 space-y-2 text-sm text-[var(--color-muted)]">
          <div>`View.source.type = page_scope`</div>
          <div>`layout.canvas = {`x,y,w,h,z`}`</div>
          <div>`graph` stays page-only</div>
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
  const sidebarCollapsed = useWorkspaceStore((state) => state.sidebarCollapsed);
  const inspectorOpen = useWorkspaceStore((state) => state.inspectorOpen);
  const execute = useWorkspaceStore((state) => state.execute);
  const toggleSidebarCollapsed = useWorkspaceStore((state) => state.toggleSidebarCollapsed);
  const setInspectorOpen = useWorkspaceStore((state) => state.setInspectorOpen);
  const toggleInspectorOpen = useWorkspaceStore((state) => state.toggleInspectorOpen);
  const page = snapshot ? getPageNode(snapshot, pageId) : null;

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

  const breadcrumbPages = useMemo(() => {
    if (!snapshot) {
      return [];
    }

    return getBreadcrumbPages(snapshot, pageId);
  }, [pageId, snapshot]);

  if (!snapshot || !page || !selectedNode) {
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
    <main className="flex min-h-screen bg-transparent text-[var(--color-ink)]">
      <WorkspaceSidebar
        collapsed={sidebarCollapsed}
        currentPageId={pageId}
        onCreatePage={() => {
          void handleCreateTopLevelPage();
        }}
        onToggleCollapsed={toggleSidebarCollapsed}
        rootPages={rootPages}
        workspaceName={snapshot.workspace.name}
      />

      <section className="relative flex min-w-0 flex-1 flex-col">
        <WorkspaceTopbar
          breadcrumbPages={breadcrumbPages}
          inspectorOpen={inspectorOpen}
          onSwitchView={(nextView) => {
            void handleSwitchView(nextView);
          }}
          onToggleInspector={toggleInspectorOpen}
          onToggleSidebar={toggleSidebarCollapsed}
          page={page}
          sidebarCollapsed={sidebarCollapsed}
          viewType={viewType}
          workspaceName={snapshot.workspace.name}
        />

        <div className="min-h-0 flex-1 overflow-auto">
          {viewType === "document" ? (
            <DocumentViewRich pageId={pageId} />
          ) : (
            <PlaceholderView page={page} viewType={viewType} />
          )}
        </div>

        <InspectorDrawer
          onClose={() => setInspectorOpen(false)}
          open={inspectorOpen}
          page={page}
          selectedNode={selectedNode}
        />
      </section>
    </main>
  );
}
