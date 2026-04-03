import { create } from "zustand";
import type { ViewType, WorkspaceSnapshot } from "@decanty/core";
import {
  applyDocumentCommand,
  createHistoryEntry,
  getCommandOperations,
  type CommandResult,
  type DocumentCommand,
  type HistoryEntry,
} from "@decanty/editor-runtime";
import {
  DEFAULT_WORKSPACE_UI_STATE,
  persistenceAdapter,
  readWorkspaceUiState,
  rememberWorkspaceUiState,
} from "./persistence";
import { syncTransport } from "./sync-transport";

type WorkspaceStatus = "idle" | "booting" | "ready" | "error";

interface ExecuteOptions {
  pageId?: string;
  historyBoundary?: HistoryEntry["boundary"];
  coalesceKey?: string;
}

interface WorkspaceStore {
  status: WorkspaceStatus;
  snapshot: WorkspaceSnapshot | null;
  selectedNodeId: string | null;
  pendingFocusNodeId: string | null;
  error: string | null;
  sidebarCollapsed: boolean;
  inspectorOpen: boolean;
  historyPast: HistoryEntry[];
  historyFuture: HistoryEntry[];
  bootstrap: () => Promise<void>;
  execute: (command: DocumentCommand, options?: ExecuteOptions) => Promise<CommandResult | null>;
  executeBatch: (commands: DocumentCommand[], options?: ExecuteOptions) => Promise<CommandResult | null>;
  undo: (pageId: string) => Promise<void>;
  redo: (pageId: string) => Promise<void>;
  selectNode: (nodeId: string | null) => void;
  requestFocus: (nodeId: string | null) => void;
  consumeFocus: (nodeId: string) => void;
  setSidebarCollapsed: (collapsed: boolean) => void;
  toggleSidebarCollapsed: () => void;
  setInspectorOpen: (open: boolean) => void;
  toggleInspectorOpen: () => void;
}

let bootstrapPromise: Promise<void> | null = null;

export const useWorkspaceStore = create<WorkspaceStore>((set, get) => ({
  status: "idle",
  snapshot: null,
  selectedNodeId: null,
  pendingFocusNodeId: null,
  error: null,
  sidebarCollapsed: DEFAULT_WORKSPACE_UI_STATE.sidebarCollapsed,
  inspectorOpen: DEFAULT_WORKSPACE_UI_STATE.inspectorOpen,
  historyPast: [],
  historyFuture: [],
  bootstrap: async () => {
    const status = get().status;

    if (status === "ready") {
      return;
    }

    if (bootstrapPromise) {
      return bootstrapPromise;
    }

    set({
      status: "booting",
      error: null,
    });

    bootstrapPromise = (async () => {
      try {
        const snapshot = await persistenceAdapter.bootstrap();
        const uiState = await readWorkspaceUiState();
        await syncTransport.bootstrap(snapshot.workspace.id);

        set({
          status: "ready",
          snapshot,
          selectedNodeId: snapshot.workspace.rootPageId,
          sidebarCollapsed: uiState.sidebarCollapsed,
          inspectorOpen: uiState.inspectorOpen,
          error: null,
        });
      } catch (error) {
        set({
          status: "error",
          error: error instanceof Error ? error.message : "Bootstrap failed.",
        });
      } finally {
        bootstrapPromise = null;
      }
    })();

    return bootstrapPromise;
  },
  execute: async (command, options) => {
    return get().executeBatch([command], options);
  },
  executeBatch: async (commands, options) => {
    const snapshot = get().snapshot;

    if (!snapshot || commands.length === 0) {
      return null;
    }

    let nextSnapshot = snapshot;
    let focusNodeId: string | undefined;
    let operations: ReturnType<typeof getCommandOperations> = [];

    commands.forEach((command) => {
      const result = applyDocumentCommand(nextSnapshot, command);
      nextSnapshot = result.snapshot;
      operations = [...operations, ...getCommandOperations(result)];
      focusNodeId = result.focusNodeId ?? focusNodeId;
    });

    await persistenceAdapter.persistWorkspaceSnapshot(snapshot, nextSnapshot, operations);

    if (operations.length > 0) {
      await syncTransport.pushOperations(nextSnapshot.workspace.id, operations);
    }

    const pageId = options?.pageId ?? get().selectedNodeId ?? snapshot.workspace.rootPageId;
    const boundary = options?.historyBoundary ?? "command";
    const coalesceKey = options?.coalesceKey;
    const previousHistory = get().historyPast;
    const lastEntry = previousHistory.at(-1);
    let historyPast = previousHistory;

    if (
      lastEntry &&
      boundary === "input" &&
      lastEntry.boundary === "input" &&
      lastEntry.pageId === pageId &&
      lastEntry.coalesceKey &&
      lastEntry.coalesceKey === coalesceKey
    ) {
      historyPast = [
        ...previousHistory.slice(0, -1),
        {
          ...lastEntry,
          afterSnapshot: nextSnapshot,
          commandTypes: [...lastEntry.commandTypes, ...commands.map((command) => command.type)],
          createdAt: new Date().toISOString(),
        },
      ];
    } else {
      historyPast = [
        ...previousHistory,
        createHistoryEntry({
          pageId,
          boundary,
          commandTypes: commands.map((command) => command.type),
          beforeSnapshot: snapshot,
          afterSnapshot: nextSnapshot,
          coalesceKey,
        }),
      ];
    }

    set({
      snapshot: nextSnapshot,
      pendingFocusNodeId: focusNodeId ?? get().pendingFocusNodeId,
      selectedNodeId: focusNodeId ?? get().selectedNodeId,
      historyPast,
      historyFuture: [],
    });

    return {
      snapshot: nextSnapshot,
      operations,
      focusNodeId,
      operation: operations[0],
    };
  },
  undo: async (pageId) => {
    const snapshot = get().snapshot;
    const historyPast = get().historyPast;

    if (!snapshot || historyPast.length === 0) {
      return;
    }

    const historyEntry = [...historyPast].reverse().find((entry) => entry.pageId === pageId);

    if (!historyEntry) {
      return;
    }

    const index = historyPast.findIndex((entry) => entry.id === historyEntry.id);
    const nextPast = historyPast.filter((entry) => entry.id !== historyEntry.id);
    const nextFuture = [
      createHistoryEntry({
        pageId,
        boundary: "history",
        commandTypes: historyEntry.commandTypes,
        beforeSnapshot: historyEntry.beforeSnapshot,
        afterSnapshot: historyEntry.afterSnapshot,
        coalesceKey: historyEntry.coalesceKey,
      }),
      ...get().historyFuture,
    ];

    await persistenceAdapter.persistWorkspaceSnapshot(snapshot, historyEntry.beforeSnapshot, []);

    set({
      snapshot: historyEntry.beforeSnapshot,
      historyPast: index >= 0 ? nextPast : historyPast,
      historyFuture: nextFuture,
    });
  },
  redo: async (pageId) => {
    const snapshot = get().snapshot;
    const historyFuture = get().historyFuture;

    if (!snapshot || historyFuture.length === 0) {
      return;
    }

    const historyEntry = historyFuture.find((entry) => entry.pageId === pageId);

    if (!historyEntry) {
      return;
    }

    await persistenceAdapter.persistWorkspaceSnapshot(snapshot, historyEntry.afterSnapshot, []);

    set({
      snapshot: historyEntry.afterSnapshot,
      historyFuture: historyFuture.filter((entry) => entry.id !== historyEntry.id),
      historyPast: [
        ...get().historyPast,
        historyEntry,
      ],
    });
  },
  selectNode: (nodeId) => {
    set({
      selectedNodeId: nodeId,
    });
  },
  requestFocus: (nodeId) => {
    set({
      pendingFocusNodeId: nodeId,
    });
  },
  consumeFocus: (nodeId) => {
    if (get().pendingFocusNodeId !== nodeId) {
      return;
    }

    set({
      pendingFocusNodeId: null,
    });
  },
  setSidebarCollapsed: (collapsed) => {
    set({
      sidebarCollapsed: collapsed,
    });
    void rememberWorkspaceUiState({
      sidebarCollapsed: collapsed,
    });
  },
  toggleSidebarCollapsed: () => {
    const nextValue = !get().sidebarCollapsed;

    set({
      sidebarCollapsed: nextValue,
    });
    void rememberWorkspaceUiState({
      sidebarCollapsed: nextValue,
    });
  },
  setInspectorOpen: (open) => {
    set({
      inspectorOpen: open,
    });
    void rememberWorkspaceUiState({
      inspectorOpen: open,
    });
  },
  toggleInspectorOpen: () => {
    const nextValue = !get().inspectorOpen;

    set({
      inspectorOpen: nextValue,
    });
    void rememberWorkspaceUiState({
      inspectorOpen: nextValue,
    });
  },
}));

export function resolvePageViewType(snapshot: WorkspaceSnapshot, pageId: string, requestedView?: string | null): ViewType {
  if (requestedView === "document" || requestedView === "canvas" || requestedView === "graph") {
    return requestedView;
  }

  const defaultViewId = snapshot.pageMetas[pageId]?.defaultViewId ?? `${pageId}_document`;

  if (defaultViewId.endsWith("_canvas")) {
    return "canvas";
  }

  if (defaultViewId.endsWith("_graph")) {
    return "graph";
  }

  return "document";
}
