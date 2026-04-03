import {
  extractPlainTextFromRichText,
  getBlockSpec,
  isTextBlockNodeType,
  type NodeModel,
  type ViewType,
  type WorkspaceSnapshot,
} from "@decanty/core";
import { flattenDocument, listChildren } from "@decanty/editor-runtime";

export function getPageNode(snapshot: WorkspaceSnapshot, pageId: string) {
  return snapshot.nodes[pageId];
}

export function getNodeText(node: NodeModel): string {
  if (isTextBlockNodeType(node.nodeType)) {
    return extractPlainTextFromRichText(node.content);
  }

  return node.title ?? getBlockSpec(node.nodeType).label;
}

export function getHeadingLevel(node: NodeModel): number {
  if (typeof node.props === "object" && node.props && !Array.isArray(node.props)) {
    const value = node.props.level;

    if (typeof value === "number") {
      return value;
    }
  }

  return 2;
}

export function isTodoChecked(node: NodeModel): boolean {
  if (typeof node.props === "object" && node.props && !Array.isArray(node.props)) {
    return Boolean(node.props.checked);
  }

  return false;
}

export function isCollapsed(node: NodeModel): boolean {
  return Boolean(node.layout.document.collapsed);
}

export function getDocumentRows(snapshot: WorkspaceSnapshot, pageId: string) {
  return flattenDocument(snapshot, pageId);
}

export function getPageChildren(snapshot: WorkspaceSnapshot, pageId: string) {
  return listChildren(snapshot, pageId);
}

export function getNavigationChildren(snapshot: WorkspaceSnapshot, navigationParentId: string | null) {
  return Object.values(snapshot.pageMetas)
    .filter((meta) => meta.navigationParentId === navigationParentId)
    .map((meta) => snapshot.nodes[meta.nodeId])
    .filter(Boolean)
    .sort((a, b) => a.layout.document.order - b.layout.document.order);
}

export function getViewDescription(viewType: ViewType) {
  if (viewType === "canvas") {
    return "Canvas view is registered but still placeholder-only in Phase 1.";
  }

  if (viewType === "graph") {
    return "Graph view is page-only by design and currently kept as a placeholder projection.";
  }

  return "Document view is the editable source of truth for the current page scope.";
}
