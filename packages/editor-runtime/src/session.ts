import {
  createEntityId,
  extractPlainTextFromRichText,
  getBlockSpec,
  isTextBlockNodeType,
  type EntityId,
  type JsonValue,
  type NodeModel,
  type NodeType,
  type PageMeta,
  type ViewModel,
  type WorkspaceSnapshot,
} from "@decanty/core";

export interface TextSelectionRange {
  from: number;
  to: number;
}

export interface DocumentSelection {
  mode: "none" | "text" | "block";
  anchorNodeId: EntityId | null;
  focusNodeId: EntityId | null;
  selectedNodeIds: EntityId[];
  textSelections: Record<EntityId, TextSelectionRange | undefined>;
}

export interface DocumentSessionState {
  pageId: EntityId;
  drafts: Record<EntityId, JsonValue>;
  dirtyNodeIds: EntityId[];
  selection: DocumentSelection;
}

export interface HistoryEntry {
  id: EntityId;
  pageId: EntityId;
  boundary: "input" | "command" | "paste" | "drag" | "bulk" | "history";
  commandTypes: string[];
  beforeSnapshot: WorkspaceSnapshot;
  afterSnapshot: WorkspaceSnapshot;
  createdAt: string;
  coalesceKey?: string;
}

export interface ClipboardBlockEntry {
  node: NodeModel;
  descendants: NodeModel[];
  pageMetas: PageMeta[];
  views: ViewModel[];
}

export interface ClipboardPayload {
  version: 1;
  sourcePageId: EntityId;
  blocks: ClipboardBlockEntry[];
}

export interface MarkdownShortcutRule {
  id: string;
  matches: (text: string) => boolean;
  create: (text: string) => {
    nodeType: Exclude<NodeType, "page">;
    nextText: string;
    props?: Record<string, JsonValue>;
  };
}

export const DEFAULT_BLOCK_SELECTION: DocumentSelection = {
  mode: "none",
  anchorNodeId: null,
  focusNodeId: null,
  selectedNodeIds: [],
  textSelections: {},
};

export const DEFAULT_MARKDOWN_SHORTCUTS: MarkdownShortcutRule[] = [
  {
    id: "heading-1",
    matches: (text) => text.trim() === "#",
    create: () => ({
      nodeType: "heading",
      nextText: "",
      props: { level: 1 },
    }),
  },
  {
    id: "heading-2",
    matches: (text) => text.trim() === "##",
    create: () => ({
      nodeType: "heading",
      nextText: "",
      props: { level: 2 },
    }),
  },
  {
    id: "bullet",
    matches: (text) => text.trim() === "-",
    create: () => ({
      nodeType: "bullet_list_item",
      nextText: "",
    }),
  },
  {
    id: "numbered",
    matches: (text) => /^1\.$/.test(text.trim()),
    create: () => ({
      nodeType: "numbered_list_item",
      nextText: "",
    }),
  },
  {
    id: "todo",
    matches: (text) => text.trim() === "[]",
    create: () => ({
      nodeType: "todo",
      nextText: "",
      props: { checked: false },
    }),
  },
  {
    id: "quote",
    matches: (text) => text.trim() === ">",
    create: () => ({
      nodeType: "quote",
      nextText: "",
    }),
  },
  {
    id: "code",
    matches: (text) => text.trim() === "```",
    create: () => ({
      nodeType: "code",
      nextText: "",
      props: { language: "text" },
    }),
  },
];

export function resolveMarkdownShortcut(text: string) {
  return DEFAULT_MARKDOWN_SHORTCUTS.find((rule) => rule.matches(text));
}

export function createSelectionRange(
  orderedNodeIds: EntityId[],
  anchorNodeId: EntityId,
  focusNodeId: EntityId,
): EntityId[] {
  const anchorIndex = orderedNodeIds.indexOf(anchorNodeId);
  const focusIndex = orderedNodeIds.indexOf(focusNodeId);

  if (anchorIndex === -1 || focusIndex === -1) {
    return [focusNodeId];
  }

  const start = Math.min(anchorIndex, focusIndex);
  const end = Math.max(anchorIndex, focusIndex);

  return orderedNodeIds.slice(start, end + 1);
}

function collectDescendants(snapshot: WorkspaceSnapshot, nodeId: EntityId): NodeModel[] {
  const descendants: NodeModel[] = [];

  const visit = (parentId: EntityId) => {
    const children = Object.values(snapshot.nodes)
      .filter((node) => node.parentId === parentId)
      .sort((a, b) => a.layout.document.order - b.layout.document.order);

    for (const child of children) {
      descendants.push(child);
      visit(child.id);
    }
  };

  visit(nodeId);
  return descendants;
}

export function createClipboardPayload(
  snapshot: WorkspaceSnapshot,
  sourcePageId: EntityId,
  selectedNodeIds: EntityId[],
): ClipboardPayload {
  const blocks = selectedNodeIds.map((nodeId) => {
    const node = snapshot.nodes[nodeId];
    const descendants = collectDescendants(snapshot, nodeId);
    const pageNodeIds = [node, ...descendants]
      .filter((candidate) => candidate.nodeKind === "page")
      .map((candidate) => candidate.id);

    return {
      node,
      descendants,
      pageMetas: pageNodeIds
        .map((pageNodeId) => snapshot.pageMetas[pageNodeId])
        .filter(Boolean),
      views: Object.values(snapshot.views).filter((view) =>
        pageNodeIds.includes(view.ownerNodeId),
      ),
    };
  });

  return {
    version: 1,
    sourcePageId,
    blocks,
  };
}

export function getTopLevelSelection(
  snapshot: WorkspaceSnapshot,
  selectedNodeIds: EntityId[],
) {
  const isDescendantOf = (nodeId: EntityId, ancestorId: EntityId) => {
    let cursor = snapshot.nodes[nodeId];

    while (cursor?.parentId) {
      if (cursor.parentId === ancestorId) {
        return true;
      }

      cursor = snapshot.nodes[cursor.parentId];
    }

    return false;
  };

  return selectedNodeIds.filter(
    (nodeId) =>
      !selectedNodeIds.some(
        (candidate) => candidate !== nodeId && isDescendantOf(nodeId, candidate),
      ),
  );
}

export function extractPlainTextFromNodes(nodes: NodeModel[]): string {
  return nodes
    .map((node) => {
      if (!isTextBlockNodeType(node.nodeType)) {
        return getBlockSpec(node.nodeType).label;
      }

      return extractPlainTextFromRichText(node.content);
    })
    .join("\n");
}

export function createHistoryEntry(params: Omit<HistoryEntry, "id" | "createdAt">): HistoryEntry {
  return {
    ...params,
    id: createEntityId("history"),
    createdAt: new Date().toISOString(),
  };
}
