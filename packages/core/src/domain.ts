import { z } from "zod";
import { normalizeRichTextContent } from "./rich-text";

export type JsonPrimitive = string | number | boolean | null;
export type JsonValue = JsonPrimitive | JsonValue[] | { [key: string]: JsonValue };
export type EntityId = string;

export const NODE_KINDS = ["page", "block"] as const;
export const VIEW_TYPES = ["document", "canvas", "graph"] as const;
export const GRAPH_POLICY_MODES = [
  "hidden",
  "aggregate_to_parent",
  "promotable",
] as const;
export const PAGE_SUBTYPES = [
  "trip",
  "place",
  "person",
  "project",
  "note",
] as const;
export const PUBLICATION_STATUSES = ["private", "shared"] as const;
export const NODE_TYPES = [
  "page",
  "text",
  "heading",
  "bullet_list_item",
  "numbered_list_item",
  "todo",
  "quote",
  "divider",
  "code",
  "toggle",
  "database",
  "map",
  "planner",
  "flight",
  "mail_snippet",
  "whiteboard",
  "graph_embed",
] as const;

export type NodeKind = (typeof NODE_KINDS)[number];
export type NodeType = (typeof NODE_TYPES)[number];
export type ViewType = (typeof VIEW_TYPES)[number];
export type GraphPolicyMode = (typeof GRAPH_POLICY_MODES)[number];
export type PageSubtype = (typeof PAGE_SUBTYPES)[number];
export type PublicationStatus = (typeof PUBLICATION_STATUSES)[number];

export interface NodeCapabilities {
  isNavigable: boolean;
  canHaveChildren: boolean;
  canOwnViews: boolean;
}

export interface GraphPolicy {
  mode: GraphPolicyMode;
}

export interface DocumentLayout {
  order: number;
  collapsed?: boolean;
}

export interface CanvasLayout {
  x: number;
  y: number;
  w: number;
  h: number;
  z: number;
}

export interface NodeModel<TContent extends JsonValue = JsonValue, TProps extends JsonValue = JsonValue> {
  id: EntityId;
  workspaceId: EntityId;
  parentId: EntityId | null;
  nodeKind: NodeKind;
  nodeType: NodeType;
  title: string | null;
  content: TContent;
  props: TProps;
  layout: {
    document: DocumentLayout;
    canvas: CanvasLayout;
  };
  capabilities: NodeCapabilities;
  graphPolicy: GraphPolicy;
  version: number;
  createdAt: string;
  updatedAt: string;
}

export interface PageMeta {
  nodeId: EntityId;
  workspaceId: EntityId;
  slug: string;
  icon: string | null;
  cover: string | null;
  defaultViewId: EntityId;
  pageSubtype: PageSubtype;
  navigationParentId: EntityId | null;
  publicationStatus: PublicationStatus;
}

export interface ViewModel {
  id: EntityId;
  workspaceId: EntityId;
  ownerNodeId: EntityId;
  viewType: ViewType;
  source: {
    type: "page_scope";
    ref: {
      pageNodeId: EntityId;
    };
  };
  config: Record<string, JsonValue>;
  state: Record<string, JsonValue>;
  createdAt: string;
  updatedAt: string;
}

export interface WorkspaceModel {
  id: EntityId;
  name: string;
  rootPageId: EntityId;
  createdAt: string;
  updatedAt: string;
}

export interface CollectionField {
  key: string;
  type: string;
}

export interface CollectionModel {
  id: EntityId;
  workspaceId: EntityId;
  name: string;
  entityType: string;
  fields: CollectionField[];
}

export interface RecordModel {
  id: EntityId;
  collectionId: EntityId;
  workspaceId: EntityId;
  values: Record<string, JsonValue>;
}

export interface RelationModel {
  id: EntityId;
  workspaceId: EntityId;
  sourcePageId: EntityId;
  targetPageId: EntityId;
  relationType: string;
  createdAt: string;
}

export interface AIProposal {
  id: EntityId;
  workspaceId: EntityId;
  ownerNodeId: EntityId | null;
  status: "pending" | "accepted" | "rejected";
  actions: JsonValue[];
  createdAt: string;
}

export interface OperationRecord {
  id: EntityId;
  workspaceId: EntityId;
  commandType: string;
  payload: JsonValue;
  createdAt: string;
}

export interface AppStateRecord {
  key: string;
  value: JsonValue;
}

export interface WorkspaceSnapshot {
  workspace: WorkspaceModel;
  nodes: Record<EntityId, NodeModel>;
  pageMetas: Record<EntityId, PageMeta>;
  views: Record<EntityId, ViewModel>;
}

export interface PersistenceAdapter {
  bootstrap(): Promise<WorkspaceSnapshot>;
  persistWorkspaceSnapshot(
    previousSnapshot: WorkspaceSnapshot | null,
    nextSnapshot: WorkspaceSnapshot,
    operations: OperationRecord[],
  ): Promise<void>;
  setAppState(records: AppStateRecord[]): Promise<void>;
  getAppState<T extends JsonValue>(key: string): Promise<T | undefined>;
}

export interface SyncTransport {
  bootstrap(workspaceId: EntityId): Promise<void>;
  pushOperations(workspaceId: EntityId, operations: OperationRecord[]): Promise<void>;
  pullOperations(workspaceId: EntityId): Promise<OperationRecord[]>;
  subscribe(
    workspaceId: EntityId,
    callback: (operations: OperationRecord[]) => void,
  ): () => void;
}

const jsonValueSchema: z.ZodType<JsonValue> = z.lazy(() =>
  z.union([
    z.string(),
    z.number(),
    z.boolean(),
    z.null(),
    z.array(jsonValueSchema),
    z.record(z.string(), jsonValueSchema),
  ]),
);

export const nodeSchema = z.object({
  id: z.string(),
  workspaceId: z.string(),
  parentId: z.string().nullable(),
  nodeKind: z.enum(NODE_KINDS),
  nodeType: z.enum(NODE_TYPES),
  title: z.string().nullable(),
  content: jsonValueSchema,
  props: jsonValueSchema,
  layout: z.object({
    document: z.object({
      order: z.number(),
      collapsed: z.boolean().optional(),
    }),
    canvas: z.object({
      x: z.number(),
      y: z.number(),
      w: z.number(),
      h: z.number(),
      z: z.number(),
    }),
  }),
  capabilities: z.object({
    isNavigable: z.boolean(),
    canHaveChildren: z.boolean(),
    canOwnViews: z.boolean(),
  }),
  graphPolicy: z.object({
    mode: z.enum(GRAPH_POLICY_MODES),
  }),
  version: z.number(),
  createdAt: z.string(),
  updatedAt: z.string(),
});

export const pageMetaSchema = z.object({
  nodeId: z.string(),
  workspaceId: z.string(),
  slug: z.string(),
  icon: z.string().nullable(),
  cover: z.string().nullable(),
  defaultViewId: z.string(),
  pageSubtype: z.enum(PAGE_SUBTYPES),
  navigationParentId: z.string().nullable(),
  publicationStatus: z.enum(PUBLICATION_STATUSES),
});

export const viewSchema = z.object({
  id: z.string(),
  workspaceId: z.string(),
  ownerNodeId: z.string(),
  viewType: z.enum(VIEW_TYPES),
  source: z.object({
    type: z.literal("page_scope"),
    ref: z.object({
      pageNodeId: z.string(),
    }),
  }),
  config: z.record(z.string(), jsonValueSchema),
  state: z.record(z.string(), jsonValueSchema),
  createdAt: z.string(),
  updatedAt: z.string(),
});

export const workspaceSchema = z.object({
  id: z.string(),
  name: z.string(),
  rootPageId: z.string(),
  createdAt: z.string(),
  updatedAt: z.string(),
});

export const operationSchema = z.object({
  id: z.string(),
  workspaceId: z.string(),
  commandType: z.string(),
  payload: jsonValueSchema,
  createdAt: z.string(),
});

export function parseNode(input: unknown): NodeModel {
  const node = nodeSchema.parse(input);
  const props =
    typeof node.props === "object" && node.props && !Array.isArray(node.props)
      ? node.props
      : undefined;

  return {
    ...node,
    content: normalizeRichTextContent(node.nodeType, node.content, props),
  };
}

export function parsePageMeta(input: unknown): PageMeta {
  return pageMetaSchema.parse(input);
}

export function parseView(input: unknown): ViewModel {
  return viewSchema.parse(input);
}

export function parseWorkspace(input: unknown): WorkspaceModel {
  return workspaceSchema.parse(input);
}

export function parseOperation(input: unknown): OperationRecord {
  return operationSchema.parse(input);
}
