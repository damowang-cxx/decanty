import Dexie, { type Table } from "dexie";
import type {
  AppStateRecord,
  NodeModel,
  OperationRecord,
  PageMeta,
  ViewModel,
  WorkspaceModel,
} from "@decanty/core";

export class DecantyDb extends Dexie {
  workspaces!: Table<WorkspaceModel, string>;
  nodes!: Table<NodeModel, string>;
  pageMetas!: Table<PageMeta, string>;
  views!: Table<ViewModel, string>;
  operations!: Table<OperationRecord, string>;
  appState!: Table<AppStateRecord, string>;

  constructor() {
    super("decanty-phase-1");

    this.version(1).stores({
      workspaces: "id",
      nodes: "id, workspaceId, parentId, nodeKind, nodeType",
      pageMetas: "nodeId, workspaceId, navigationParentId, slug",
      views: "id, workspaceId, ownerNodeId, viewType",
      operations: "id, workspaceId, createdAt, commandType",
      appState: "key",
    });
  }
}

export const appDb = new DecantyDb();
