import {
  createEntityId,
  createRichTextDocForNode,
  getBlockSpec,
  normalizeRichTextContent,
  slugify,
  type EntityId,
  type JsonValue,
  type NodeModel,
  type NodeType,
  type OperationRecord,
  type PageMeta,
  type PageSubtype,
  type ViewModel,
  type ViewType,
  type WorkspaceSnapshot,
} from "@decanty/core";
import type { ClipboardPayload } from "./session";
import { getNode, listChildren, normalizeSiblingOrder } from "./state";

type BlockNodeType = Exclude<NodeType, "page">;
type JsonRecord = Record<string, JsonValue>;

export type DocumentCommand =
  | {
      type: "page.create";
      input: {
        workspaceId: EntityId;
        title: string;
        parentId: EntityId | null;
        navigationParentId: EntityId | null;
        afterId: EntityId | null;
        pageSubtype?: PageSubtype;
      };
    }
  | {
      type: "page.updateTitle";
      input: {
        pageId: EntityId;
        title: string;
      };
    }
  | {
      type: "page.setDefaultView";
      input: {
        pageId: EntityId;
        viewType: ViewType;
      };
    }
  | {
      type: "node.insert";
      input: {
        workspaceId: EntityId;
        parentId: EntityId;
        afterId: EntityId | null;
        nodeType: BlockNodeType;
      };
    }
  | {
      type: "node.insertAfter";
      input: {
        workspaceId: EntityId;
        anchorNodeId: EntityId;
        nodeType: BlockNodeType;
        content?: JsonValue;
        props?: JsonRecord;
      };
    }
  | {
      type: "node.insertBefore";
      input: {
        workspaceId: EntityId;
        anchorNodeId: EntityId;
        nodeType: BlockNodeType;
        content?: JsonValue;
        props?: JsonRecord;
      };
    }
  | {
      type: "node.updateText";
      input: {
        nodeId: EntityId;
        text: string;
      };
    }
  | {
      type: "node.updateContent";
      input: {
        nodeId: EntityId;
        content: JsonValue;
      };
    }
  | {
      type: "node.changeType";
      input: {
        nodeId: EntityId;
        nodeType: BlockNodeType;
      };
    }
  | {
      type: "node.convertType";
      input: {
        nodeId: EntityId;
        nodeType: BlockNodeType;
        content?: JsonValue;
        props?: JsonRecord;
      };
    }
  | {
      type: "node.split";
      input: {
        workspaceId: EntityId;
        nodeId: EntityId;
        beforeContent: JsonValue;
        afterContent: JsonValue;
        afterNodeType?: BlockNodeType;
        beforeProps?: JsonRecord;
        afterProps?: JsonRecord;
      };
    }
  | {
      type: "node.mergeWithPrevious";
      input: {
        nodeId: EntityId;
        previousNodeId: EntityId;
        mergedContent: JsonValue;
        mergedProps?: JsonRecord;
      };
    }
  | {
      type: "node.move";
      input: {
        nodeId: EntityId;
        parentId: EntityId | null;
        index: number;
      };
    }
  | {
      type: "node.delete";
      input: {
        nodeId: EntityId;
      };
    }
  | {
      type: "nodes.bulkDelete";
      input: {
        nodeIds: EntityId[];
      };
    }
  | {
      type: "nodes.bulkMove";
      input: {
        nodeIds: EntityId[];
        parentId: EntityId | null;
        index: number;
      };
    }
  | {
      type: "nodes.bulkDuplicate";
      input: {
        workspaceId: EntityId;
        nodeIds: EntityId[];
      };
    }
  | {
      type: "nodes.insertClipboardPayload";
      input: {
        workspaceId: EntityId;
        anchorNodeId: EntityId;
        payload: ClipboardPayload;
      };
    }
  | {
      type: "node.indent";
      input: {
        nodeId: EntityId;
      };
    }
  | {
      type: "node.outdent";
      input: {
        nodeId: EntityId;
      };
    }
  | {
      type: "node.nest";
      input: {
        nodeId: EntityId;
        targetParentId: EntityId;
      };
    }
  | {
      type: "node.lift";
      input: {
        nodeId: EntityId;
      };
    }
  | {
      type: "node.toggleCollapse";
      input: {
        nodeId: EntityId;
      };
    }
  | {
      type: "todo.setChecked";
      input: {
        nodeId: EntityId;
        checked: boolean;
      };
    };

export interface CommandResult {
  snapshot: WorkspaceSnapshot;
  operation?: OperationRecord;
  operations?: OperationRecord[];
  focusNodeId?: string;
}

interface CloneBundle {
  root: NodeModel;
  descendants: NodeModel[];
  pageMetas: PageMeta[];
  views: ViewModel[];
}

function now() {
  return new Date().toISOString();
}

function createOperation(
  workspaceId: EntityId,
  commandType: DocumentCommand["type"],
  payload: JsonValue,
): OperationRecord {
  return {
    id: createEntityId("op"),
    workspaceId,
    commandType,
    payload,
    createdAt: now(),
  };
}

function reindexParent(snapshot: WorkspaceSnapshot, parentId: EntityId | null) {
  return normalizeSiblingOrder(snapshot, parentId);
}

function createViews(workspaceId: string, pageId: string): ViewModel[] {
  const stamp = now();

  return (["document", "canvas", "graph"] as ViewType[]).map((viewType) => ({
    id: `${pageId}_${viewType}`,
    workspaceId,
    ownerNodeId: pageId,
    viewType,
    source: {
      type: "page_scope",
      ref: {
        pageNodeId: pageId,
      },
    },
    config: {},
    state: {},
    createdAt: stamp,
    updatedAt: stamp,
  }));
}

function createPageMeta(params: {
  workspaceId: string;
  pageId: string;
  title: string;
  navigationParentId: string | null;
  pageSubtype?: PageSubtype;
}): PageMeta {
  return {
    nodeId: params.pageId,
    workspaceId: params.workspaceId,
    slug: slugify(params.title),
    icon: null,
    cover: null,
    defaultViewId: `${params.pageId}_document`,
    pageSubtype: params.pageSubtype ?? "note",
    navigationParentId: params.navigationParentId,
    publicationStatus: "private",
  };
}

function buildNode(params: {
  workspaceId: string;
  parentId: string | null;
  nodeType: NodeType;
  title?: string | null;
  order: number;
  content?: JsonValue;
  props?: JsonRecord;
  id?: string;
}): NodeModel {
  const spec = getBlockSpec(params.nodeType);
  const stamp = now();
  const props = params.props ?? spec.createProps();

  return {
    id: params.id ?? createEntityId(spec.nodeKind),
    workspaceId: params.workspaceId,
    parentId: params.parentId,
    nodeKind: spec.nodeKind,
    nodeType: params.nodeType,
    title: params.title ?? null,
    content: normalizeRichTextContent(
      params.nodeType,
      params.content ?? spec.createContent(),
      props,
    ),
    props,
    layout: {
      document: {
        order: params.order,
        collapsed: false,
      },
      canvas: {
        x: 64,
        y: params.order * 84,
        w: 320,
        h: 64,
        z: params.order,
      },
    },
    capabilities: spec.defaultCapabilities,
    graphPolicy: {
      mode: spec.defaultGraphPolicy,
    },
    version: 1,
    createdAt: stamp,
    updatedAt: stamp,
  };
}

function isDescendantOf(snapshot: WorkspaceSnapshot, nodeId: EntityId, ancestorId: EntityId): boolean {
  let cursor = snapshot.nodes[nodeId];

  while (cursor?.parentId) {
    if (cursor.parentId === ancestorId) {
      return true;
    }

    cursor = snapshot.nodes[cursor.parentId];
  }

  return false;
}

function getTopLevelSelection(snapshot: WorkspaceSnapshot, nodeIds: EntityId[]) {
  return nodeIds.filter(
    (nodeId) =>
      !nodeIds.some(
        (candidate) => candidate !== nodeId && isDescendantOf(snapshot, nodeId, candidate),
      ),
  );
}

function addSubtreeToSnapshot(
  snapshot: WorkspaceSnapshot,
  bundle: CloneBundle,
  afterId: EntityId | null,
) {
  const intermediateSnapshot = {
    ...snapshot,
    nodes: {
      ...snapshot.nodes,
      ...Object.fromEntries(bundle.descendants.map((node) => [node.id, node])),
    },
    pageMetas: {
      ...snapshot.pageMetas,
      ...Object.fromEntries(bundle.pageMetas.map((meta) => [meta.nodeId, meta])),
    },
    views: {
      ...snapshot.views,
      ...Object.fromEntries(bundle.views.map((view) => [view.id, view])),
    },
  };

  return insertAtOrder(intermediateSnapshot, bundle.root, afterId);
}

function cloneBundleFromSource(params: {
  sourceNodes: Record<EntityId, NodeModel>;
  sourcePageMetas: Record<EntityId, PageMeta>;
  rootId: EntityId;
  workspaceId: EntityId;
  parentId: EntityId | null;
  navigationParentId: EntityId | null;
}): CloneBundle {
  const descendants: NodeModel[] = [];
  const pageMetas: PageMeta[] = [];
  const views: ViewModel[] = [];

  const cloneNodeRecursive = (
    nodeId: EntityId,
    parentId: EntityId | null,
    navigationParentId: EntityId | null,
  ): NodeModel => {
    const sourceNode = params.sourceNodes[nodeId];
    const newId = createEntityId(sourceNode.nodeKind);
    const stamp = now();

    const clonedNode: NodeModel = {
      ...sourceNode,
      id: newId,
      workspaceId: params.workspaceId,
      parentId,
      createdAt: stamp,
      updatedAt: stamp,
    };

    if (sourceNode.nodeKind === "page") {
      const sourceMeta = params.sourcePageMetas[sourceNode.id];
      pageMetas.push({
        nodeId: newId,
        workspaceId: params.workspaceId,
        slug: slugify(sourceNode.title ?? sourceMeta?.slug ?? "untitled-page"),
        icon: sourceMeta?.icon ?? null,
        cover: sourceMeta?.cover ?? null,
        defaultViewId: `${newId}_document`,
        pageSubtype: sourceMeta?.pageSubtype ?? "note",
        navigationParentId,
        publicationStatus: sourceMeta?.publicationStatus ?? "private",
      });
      views.push(...createViews(params.workspaceId, newId));
    }

    const childNodes = Object.values(params.sourceNodes)
      .filter((node) => node.parentId === nodeId)
      .sort((a, b) => a.layout.document.order - b.layout.document.order);

    childNodes.forEach((child, index) => {
      const childClone = cloneNodeRecursive(
        child.id,
        newId,
        sourceNode.nodeKind === "page" ? newId : navigationParentId,
      );
      childClone.layout = {
        ...childClone.layout,
        document: {
          ...childClone.layout.document,
          order: index,
        },
      };
      descendants.push(childClone);
    });

    return clonedNode;
  };

  const root = cloneNodeRecursive(
    params.rootId,
    params.parentId,
    params.navigationParentId,
  );

  return {
    root,
    descendants,
    pageMetas,
    views,
  };
}

function insertAtOrder(snapshot: WorkspaceSnapshot, node: NodeModel, afterId: string | null) {
  const siblings = listChildren(snapshot, node.parentId);
  const insertionIndex =
    afterId === null
      ? siblings.length
      : Math.max(
          0,
          siblings.findIndex((sibling) => sibling.id === afterId) + 1,
        );

  const nextNodes = { ...snapshot.nodes };

  siblings.forEach((sibling, index) => {
    const nextIndex = index >= insertionIndex ? index + 1 : index;
    nextNodes[sibling.id] = {
      ...sibling,
      layout: {
        ...sibling.layout,
        document: {
          ...sibling.layout.document,
          order: nextIndex,
        },
      },
    };
  });

  nextNodes[node.id] = {
    ...node,
    layout: {
      ...node.layout,
      document: {
        ...node.layout.document,
        order: insertionIndex,
      },
    },
  };

  return {
    ...snapshot,
    nodes: nextNodes,
  };
}

function deleteNodeTree(snapshot: WorkspaceSnapshot, nodeId: string): WorkspaceSnapshot {
  const toDelete = new Set<string>();

  const visit = (currentId: string) => {
    toDelete.add(currentId);

    for (const child of listChildren(snapshot, currentId)) {
      visit(child.id);
    }
  };

  visit(nodeId);

  const nextNodes = Object.fromEntries(
    Object.entries(snapshot.nodes).filter(([id]) => !toDelete.has(id)),
  );
  const nextPageMetas = Object.fromEntries(
    Object.entries(snapshot.pageMetas).filter(([id]) => !toDelete.has(id)),
  );
  const nextViews = Object.fromEntries(
    Object.entries(snapshot.views).filter(([, view]) => !toDelete.has(view.ownerNodeId)),
  );
  const parentId = snapshot.nodes[nodeId]?.parentId ?? null;

  return reindexParent(
    {
      ...snapshot,
      nodes: nextNodes,
      pageMetas: nextPageMetas,
      views: nextViews,
    },
    parentId,
  );
}

function moveNode(snapshot: WorkspaceSnapshot, nodeId: string, parentId: string | null, index: number) {
  const existing = getNode(snapshot, nodeId);
  const previousParentId = existing.parentId;
  const nextNodes = { ...snapshot.nodes };
  const sourceSiblings = listChildren(snapshot, previousParentId).filter((node) => node.id !== nodeId);
  sourceSiblings.forEach((sibling, siblingIndex) => {
    nextNodes[sibling.id] = {
      ...sibling,
      layout: {
        ...sibling.layout,
        document: {
          ...sibling.layout.document,
          order: siblingIndex,
        },
      },
    };
  });

  const destinationSiblings = listChildren(snapshot, parentId).filter((node) => node.id !== nodeId);
  const boundedIndex = Math.max(0, Math.min(index, destinationSiblings.length));

  destinationSiblings.forEach((sibling, siblingIndex) => {
    const nextIndex = siblingIndex >= boundedIndex ? siblingIndex + 1 : siblingIndex;
    nextNodes[sibling.id] = {
      ...sibling,
      layout: {
        ...sibling.layout,
        document: {
          ...sibling.layout.document,
          order: nextIndex,
        },
      },
    };
  });

  nextNodes[nodeId] = {
    ...existing,
    parentId,
    updatedAt: now(),
    layout: {
      ...existing.layout,
      document: {
        ...existing.layout.document,
        order: boundedIndex,
      },
    },
  };

  return {
    ...snapshot,
    nodes: nextNodes,
  };
}

function withUpdatedNode(snapshot: WorkspaceSnapshot, nodeId: string, updater: (node: NodeModel) => NodeModel) {
  const current = getNode(snapshot, nodeId);

  return {
    ...snapshot,
    nodes: {
      ...snapshot.nodes,
      [nodeId]: updater(current),
    },
  };
}

function bulkDelete(snapshot: WorkspaceSnapshot, nodeIds: EntityId[]) {
  const topLevelIds = getTopLevelSelection(snapshot, nodeIds);
  return topLevelIds.reduce((current, nodeId) => deleteNodeTree(current, nodeId), snapshot);
}

function bulkMove(
  snapshot: WorkspaceSnapshot,
  nodeIds: EntityId[],
  parentId: EntityId | null,
  index: number,
) {
  const ordered = getTopLevelSelection(snapshot, nodeIds).sort((a, b) => {
    const left = snapshot.nodes[a];
    const right = snapshot.nodes[b];
    return left.layout.document.order - right.layout.document.order;
  });
  const nextNodes = { ...snapshot.nodes };
  const destinationSiblingIds = new Set(ordered);
  const sourceParents = new Set<EntityId | null>(
    ordered.map((nodeId) => snapshot.nodes[nodeId]?.parentId ?? null),
  );

  sourceParents.forEach((sourceParentId) => {
    const remaining = listChildren(snapshot, sourceParentId).filter(
      (node) => !destinationSiblingIds.has(node.id),
    );

    remaining.forEach((node, siblingIndex) => {
      nextNodes[node.id] = {
        ...nextNodes[node.id],
        layout: {
          ...nextNodes[node.id].layout,
          document: {
            ...nextNodes[node.id].layout.document,
            order: siblingIndex,
          },
        },
      };
    });
  });

  const destinationSiblings = listChildren(snapshot, parentId).filter(
    (node) => !destinationSiblingIds.has(node.id),
  );
  const boundedIndex = Math.max(0, Math.min(index, destinationSiblings.length));

  destinationSiblings.forEach((node, siblingIndex) => {
    const nextIndex = siblingIndex >= boundedIndex ? siblingIndex + ordered.length : siblingIndex;
    nextNodes[node.id] = {
      ...nextNodes[node.id],
      layout: {
        ...nextNodes[node.id].layout,
        document: {
          ...nextNodes[node.id].layout.document,
          order: nextIndex,
        },
      },
    };
  });

  ordered.forEach((nodeId, offset) => {
    nextNodes[nodeId] = {
      ...nextNodes[nodeId],
      parentId,
      updatedAt: now(),
      layout: {
        ...nextNodes[nodeId].layout,
        document: {
          ...nextNodes[nodeId].layout.document,
          order: boundedIndex + offset,
        },
      },
    };
  });

  return {
    ...snapshot,
    nodes: nextNodes,
  };
}

function bulkDuplicate(
  snapshot: WorkspaceSnapshot,
  workspaceId: EntityId,
  nodeIds: EntityId[],
) {
  const topLevelIds = getTopLevelSelection(snapshot, nodeIds).sort((a, b) => {
    const left = snapshot.nodes[a];
    const right = snapshot.nodes[b];
    return left.layout.document.order - right.layout.document.order;
  });
  let nextSnapshot = snapshot;

  const groups = new Map<EntityId | null, EntityId[]>();
  topLevelIds.forEach((nodeId) => {
    const parentId = snapshot.nodes[nodeId].parentId;
    const current = groups.get(parentId) ?? [];
    current.push(nodeId);
    groups.set(parentId, current);
  });

  groups.forEach((groupIds, parentId) => {
    let afterId = groupIds[groupIds.length - 1] ?? null;
    const parentNode = parentId ? snapshot.nodes[parentId] : null;
    const navigationParentId = parentNode?.nodeKind === "page" ? parentNode.id : parentId;

    groupIds.forEach((nodeId) => {
      const bundle = cloneBundleFromSource({
        sourceNodes: snapshot.nodes,
        sourcePageMetas: snapshot.pageMetas,
        rootId: nodeId,
        workspaceId,
        parentId,
        navigationParentId,
      });

      nextSnapshot = addSubtreeToSnapshot(nextSnapshot, bundle, afterId);
      afterId = bundle.root.id;
    });
  });

  return nextSnapshot;
}

function insertClipboardPayload(
  snapshot: WorkspaceSnapshot,
  workspaceId: EntityId,
  anchorNodeId: EntityId,
  payload: ClipboardPayload,
) {
  const anchor = getNode(snapshot, anchorNodeId);
  const parentId = anchor.parentId;
  const parentNode = parentId ? snapshot.nodes[parentId] : null;
  const navigationParentId = parentNode?.nodeKind === "page" ? parentNode.id : parentId;
  let nextSnapshot = snapshot;
  let afterId: EntityId | null = anchor.id;

  for (const block of payload.blocks) {
    const sourceNodes = Object.fromEntries([block.node, ...block.descendants].map((node) => [node.id, node]));
    const sourcePageMetas = Object.fromEntries(
      block.pageMetas.map((pageMeta) => [pageMeta.nodeId, pageMeta]),
    );
    const bundle = cloneBundleFromSource({
      sourceNodes,
      sourcePageMetas,
      rootId: block.node.id,
      workspaceId,
      parentId,
      navigationParentId,
    });

    nextSnapshot = addSubtreeToSnapshot(nextSnapshot, bundle, afterId);
    afterId = bundle.root.id;
  }

  return nextSnapshot;
}

export function applyDocumentCommand(
  snapshot: WorkspaceSnapshot,
  command: DocumentCommand,
): CommandResult {
  switch (command.type) {
    case "page.create": {
      const pageId = createEntityId("page");
      const pageNode = buildNode({
        id: pageId,
        workspaceId: command.input.workspaceId,
        parentId: command.input.parentId,
        nodeType: "page",
        title: command.input.title,
        order: 0,
      });
      const insertedSnapshot = insertAtOrder(snapshot, pageNode, command.input.afterId);
      const views = createViews(command.input.workspaceId, pageId);
      const meta = createPageMeta({
        workspaceId: command.input.workspaceId,
        pageId,
        title: command.input.title,
        navigationParentId: command.input.navigationParentId,
        pageSubtype: command.input.pageSubtype,
      });

      return {
        snapshot: {
          ...insertedSnapshot,
          pageMetas: {
            ...insertedSnapshot.pageMetas,
            [pageId]: meta,
          },
          views: {
            ...insertedSnapshot.views,
            ...Object.fromEntries(views.map((view) => [view.id, view])),
          },
        },
        operation: createOperation(snapshot.workspace.id, command.type, command.input as JsonValue),
        focusNodeId: pageId,
      };
    }

    case "page.updateTitle": {
      const page = getNode(snapshot, command.input.pageId);

      if (page.nodeKind !== "page") {
        throw new Error("Only page nodes can update page title.");
      }

      return {
        snapshot: {
          ...withUpdatedNode(snapshot, command.input.pageId, (node) => ({
            ...node,
            title: command.input.title,
            updatedAt: now(),
          })),
          pageMetas: {
            ...snapshot.pageMetas,
            [command.input.pageId]: {
              ...snapshot.pageMetas[command.input.pageId],
              slug: slugify(command.input.title),
            },
          },
        },
        operation: createOperation(snapshot.workspace.id, command.type, command.input as JsonValue),
      };
    }

    case "page.setDefaultView": {
      const meta = snapshot.pageMetas[command.input.pageId];

      return {
        snapshot: {
          ...snapshot,
          pageMetas: {
            ...snapshot.pageMetas,
            [command.input.pageId]: {
              ...meta,
              defaultViewId: `${command.input.pageId}_${command.input.viewType}`,
            },
          },
        },
        operation: createOperation(snapshot.workspace.id, command.type, command.input as JsonValue),
      };
    }

    case "node.insert": {
      const newNode = buildNode({
        workspaceId: command.input.workspaceId,
        parentId: command.input.parentId,
        nodeType: command.input.nodeType,
        order: 0,
      });

      return {
        snapshot: insertAtOrder(snapshot, newNode, command.input.afterId),
        operation: createOperation(snapshot.workspace.id, command.type, command.input as JsonValue),
        focusNodeId: newNode.id,
      };
    }

    case "node.insertAfter": {
      const anchor = getNode(snapshot, command.input.anchorNodeId);
      const newNode = buildNode({
        workspaceId: command.input.workspaceId,
        parentId: anchor.parentId,
        nodeType: command.input.nodeType,
        order: 0,
        content: command.input.content,
        props: command.input.props,
      });

      return {
        snapshot: insertAtOrder(snapshot, newNode, anchor.id),
        operation: createOperation(snapshot.workspace.id, command.type, command.input as JsonValue),
        focusNodeId: newNode.id,
      };
    }

    case "node.insertBefore": {
      const anchor = getNode(snapshot, command.input.anchorNodeId);
      const siblings = listChildren(snapshot, anchor.parentId);
      const anchorIndex = siblings.findIndex((node) => node.id === anchor.id);
      const previousSibling = anchorIndex > 0 ? siblings[anchorIndex - 1] : null;
      const newNode = buildNode({
        workspaceId: command.input.workspaceId,
        parentId: anchor.parentId,
        nodeType: command.input.nodeType,
        order: 0,
        content: command.input.content,
        props: command.input.props,
      });

      return {
        snapshot: insertAtOrder(snapshot, newNode, previousSibling?.id ?? null),
        operation: createOperation(snapshot.workspace.id, command.type, command.input as JsonValue),
        focusNodeId: newNode.id,
      };
    }

    case "node.updateText": {
      const node = getNode(snapshot, command.input.nodeId);
      const content = createRichTextDocForNode(
        node.nodeType,
        command.input.text,
        typeof node.props === "object" && node.props && !Array.isArray(node.props)
          ? node.props
          : undefined,
      );

      return applyDocumentCommand(snapshot, {
        type: "node.updateContent",
        input: {
          nodeId: command.input.nodeId,
          content,
        },
      });
    }

    case "node.updateContent": {
      const current = getNode(snapshot, command.input.nodeId);

      return {
        snapshot: withUpdatedNode(snapshot, command.input.nodeId, (node) => ({
          ...node,
          content: normalizeRichTextContent(
            node.nodeType,
            command.input.content,
            typeof node.props === "object" && node.props && !Array.isArray(node.props)
              ? node.props
              : undefined,
          ),
          updatedAt: now(),
        })),
        operation: createOperation(snapshot.workspace.id, command.type, {
          nodeId: command.input.nodeId,
          content: normalizeRichTextContent(
            current.nodeType,
            command.input.content,
            typeof current.props === "object" && current.props && !Array.isArray(current.props)
              ? current.props
              : undefined,
          ),
        } as JsonValue),
      };
    }

    case "node.changeType": {
      return applyDocumentCommand(snapshot, {
        type: "node.convertType",
        input: {
          nodeId: command.input.nodeId,
          nodeType: command.input.nodeType,
        },
      });
    }

    case "node.convertType": {
      const current = getNode(snapshot, command.input.nodeId);
      const spec = getBlockSpec(command.input.nodeType);

      if (current.nodeKind === "page") {
        throw new Error("Page nodes cannot change into block nodes.");
      }

      if (!spec.defaultCapabilities.canHaveChildren && listChildren(snapshot, current.id).length > 0) {
        throw new Error("Cannot convert a node with children into a leaf block.");
      }

      return {
        snapshot: withUpdatedNode(snapshot, command.input.nodeId, (node) => ({
          ...node,
          nodeType: command.input.nodeType,
          content: normalizeRichTextContent(
            command.input.nodeType,
            command.input.content ?? current.content,
            {
              ...spec.createProps(),
              ...(command.input.props ?? {}),
            },
          ),
          props: {
            ...spec.createProps(),
            ...(command.input.props ?? {}),
          },
          capabilities: spec.defaultCapabilities,
          graphPolicy: {
            mode: spec.defaultGraphPolicy,
          },
          updatedAt: now(),
        })),
        operation: createOperation(snapshot.workspace.id, command.type, {
          ...command.input,
          content: normalizeRichTextContent(
            command.input.nodeType,
            command.input.content ?? current.content,
            {
              ...spec.createProps(),
              ...(command.input.props ?? {}),
            },
          ),
        } as JsonValue),
      };
    }

    case "node.move": {
      return {
        snapshot: moveNode(snapshot, command.input.nodeId, command.input.parentId, command.input.index),
        operation: createOperation(snapshot.workspace.id, command.type, command.input as JsonValue),
      };
    }

    case "node.split": {
      const current = getNode(snapshot, command.input.nodeId);
      const nextNodeType = command.input.afterNodeType ?? (current.nodeType as BlockNodeType);
      const currentProps =
        typeof current.props === "object" && current.props && !Array.isArray(current.props)
          ? current.props
          : {};
      const nextProps = {
        ...currentProps,
        ...(command.input.afterProps ?? {}),
      };
      const nextNode = buildNode({
        workspaceId: command.input.workspaceId,
        parentId: current.parentId,
        nodeType: nextNodeType,
        order: 0,
        content: command.input.afterContent,
        props: nextProps,
      });
      const updatedCurrent = withUpdatedNode(snapshot, current.id, (node) => ({
        ...node,
        content: normalizeRichTextContent(
          node.nodeType,
          command.input.beforeContent,
          {
            ...currentProps,
            ...(command.input.beforeProps ?? {}),
          },
        ),
        props: {
          ...currentProps,
          ...(command.input.beforeProps ?? {}),
        },
        updatedAt: now(),
      }));

      return {
        snapshot: insertAtOrder(updatedCurrent, nextNode, current.id),
        operation: createOperation(snapshot.workspace.id, command.type, command.input as JsonValue),
        focusNodeId: nextNode.id,
      };
    }

    case "node.mergeWithPrevious": {
      const current = getNode(snapshot, command.input.nodeId);
      const previous = getNode(snapshot, command.input.previousNodeId);
      const previousProps =
        typeof previous.props === "object" && previous.props && !Array.isArray(previous.props)
          ? previous.props
          : {};

      if (current.parentId !== previous.parentId) {
        throw new Error("Blocks must share the same parent to merge.");
      }

      const mergedSnapshot = withUpdatedNode(snapshot, previous.id, (node) => ({
        ...node,
        content: normalizeRichTextContent(
          node.nodeType,
          command.input.mergedContent,
          {
            ...previousProps,
            ...(command.input.mergedProps ?? {}),
          },
        ),
        props: {
          ...previousProps,
          ...(command.input.mergedProps ?? {}),
        },
        updatedAt: now(),
      }));

      return {
        snapshot: deleteNodeTree(mergedSnapshot, current.id),
        operation: createOperation(snapshot.workspace.id, command.type, command.input as JsonValue),
        focusNodeId: previous.id,
      };
    }

    case "node.delete": {
      return {
        snapshot: deleteNodeTree(snapshot, command.input.nodeId),
        operation: createOperation(snapshot.workspace.id, command.type, command.input as JsonValue),
      };
    }

    case "nodes.bulkDelete": {
      return {
        snapshot: bulkDelete(snapshot, command.input.nodeIds),
        operation: createOperation(snapshot.workspace.id, command.type, command.input as JsonValue),
      };
    }

    case "nodes.bulkMove": {
      return {
        snapshot: bulkMove(snapshot, command.input.nodeIds, command.input.parentId, command.input.index),
        operation: createOperation(snapshot.workspace.id, command.type, command.input as JsonValue),
      };
    }

    case "nodes.bulkDuplicate": {
      return {
        snapshot: bulkDuplicate(snapshot, command.input.workspaceId, command.input.nodeIds),
        operation: createOperation(snapshot.workspace.id, command.type, command.input as JsonValue),
      };
    }

    case "nodes.insertClipboardPayload": {
      return {
        snapshot: insertClipboardPayload(
          snapshot,
          command.input.workspaceId,
          command.input.anchorNodeId,
          command.input.payload,
        ),
        operation: createOperation(
          snapshot.workspace.id,
          command.type,
          command.input as unknown as JsonValue,
        ),
      };
    }

    case "node.indent": {
      const current = getNode(snapshot, command.input.nodeId);
      const siblings = listChildren(snapshot, current.parentId);
      const currentIndex = siblings.findIndex((node) => node.id === current.id);
      const previousSibling = currentIndex > 0 ? siblings[currentIndex - 1] : null;

      if (!previousSibling || !previousSibling.capabilities.canHaveChildren) {
        return {
          snapshot,
          operation: createOperation(snapshot.workspace.id, command.type, command.input as JsonValue),
        };
      }

      return applyDocumentCommand(snapshot, {
        type: "node.nest",
        input: {
          nodeId: current.id,
          targetParentId: previousSibling.id,
        },
      });
    }

    case "node.outdent": {
      return applyDocumentCommand(snapshot, {
        type: "node.lift",
        input: {
          nodeId: command.input.nodeId,
        },
      });
    }

    case "node.nest": {
      const targetChildren = listChildren(snapshot, command.input.targetParentId);

      return {
        snapshot: moveNode(
          snapshot,
          command.input.nodeId,
          command.input.targetParentId,
          targetChildren.length,
        ),
        operation: createOperation(snapshot.workspace.id, command.type, command.input as JsonValue),
      };
    }

    case "node.lift": {
      const current = getNode(snapshot, command.input.nodeId);
      const parent = current.parentId ? snapshot.nodes[current.parentId] : null;

      if (!parent || parent.nodeKind === "page") {
        return {
          snapshot,
          operation: createOperation(snapshot.workspace.id, command.type, command.input as JsonValue),
        };
      }

      const grandParentId = parent.parentId;
      const parentSiblings = listChildren(snapshot, grandParentId);
      const parentIndex = parentSiblings.findIndex((node) => node.id === parent.id);

      return {
        snapshot: moveNode(snapshot, current.id, grandParentId, parentIndex + 1),
        operation: createOperation(snapshot.workspace.id, command.type, command.input as JsonValue),
      };
    }

    case "node.toggleCollapse": {
      return {
        snapshot: withUpdatedNode(snapshot, command.input.nodeId, (node) => ({
          ...node,
          layout: {
            ...node.layout,
            document: {
              ...node.layout.document,
              collapsed: !node.layout.document.collapsed,
            },
          },
          props: {
            ...(typeof node.props === "object" && node.props && !Array.isArray(node.props)
              ? node.props
              : {}),
            collapsed: !node.layout.document.collapsed,
          },
          updatedAt: now(),
        })),
        operation: createOperation(snapshot.workspace.id, command.type, command.input as JsonValue),
      };
    }

    case "todo.setChecked": {
      return {
        snapshot: withUpdatedNode(snapshot, command.input.nodeId, (node) => ({
          ...node,
          props: {
            ...(typeof node.props === "object" && node.props && !Array.isArray(node.props)
              ? node.props
              : {}),
            checked: command.input.checked,
          },
          updatedAt: now(),
        })),
        operation: createOperation(snapshot.workspace.id, command.type, command.input as JsonValue),
      };
    }
  }
}

export function getCommandOperations(result: CommandResult) {
  return result.operations ?? (result.operation ? [result.operation] : []);
}
