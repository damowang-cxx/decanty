import type { EntityId, NodeModel, WorkspaceSnapshot } from "@decanty/core";

export interface FlattenedNode {
  node: NodeModel;
  depth: number;
}

export function getNode(snapshot: WorkspaceSnapshot, nodeId: EntityId): NodeModel {
  const node = snapshot.nodes[nodeId];

  if (!node) {
    throw new Error(`Node ${nodeId} was not found.`);
  }

  return node;
}

export function listChildren(snapshot: WorkspaceSnapshot, parentId: EntityId | null): NodeModel[] {
  return Object.values(snapshot.nodes)
    .filter((node) => node.parentId === parentId)
    .sort((a, b) => a.layout.document.order - b.layout.document.order);
}

export function flattenDocument(snapshot: WorkspaceSnapshot, parentId: EntityId, depth = 0): FlattenedNode[] {
  const rows: FlattenedNode[] = [];

  for (const child of listChildren(snapshot, parentId)) {
    rows.push({
      node: child,
      depth,
    });

    if (child.capabilities.canHaveChildren && !child.layout.document.collapsed) {
      rows.push(...flattenDocument(snapshot, child.id, depth + 1));
    }
  }

  return rows;
}

export function normalizeSiblingOrder(snapshot: WorkspaceSnapshot, parentId: EntityId | null): WorkspaceSnapshot {
  const orderedChildren = listChildren(snapshot, parentId);
  const nextNodes = { ...snapshot.nodes };

  orderedChildren.forEach((child, index) => {
    nextNodes[child.id] = {
      ...child,
      layout: {
        ...child.layout,
        document: {
          ...child.layout.document,
          order: index,
        },
      },
    };
  });

  return {
    ...snapshot,
    nodes: nextNodes,
  };
}
