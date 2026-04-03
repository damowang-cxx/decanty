import {
  createSeedWorkspaceSnapshot,
  parseNode,
  parsePageMeta,
  parseView,
  parseWorkspace,
  type AppStateRecord,
  type JsonValue,
  type OperationRecord,
  type PersistenceAdapter,
  type WorkspaceSnapshot,
} from "@decanty/core";
import { appDb } from "./app-db";

const CURRENT_WORKSPACE_KEY = "currentWorkspaceId";
const LAST_PAGE_KEY = "lastPageId";

export class IndexedDbPersistenceAdapter implements PersistenceAdapter {
  async bootstrap(): Promise<WorkspaceSnapshot> {
    const firstWorkspace = await appDb.workspaces.toCollection().first();

    if (!firstWorkspace) {
      const seed = createSeedWorkspaceSnapshot();

      await appDb.transaction(
        "rw",
        [appDb.workspaces, appDb.nodes, appDb.pageMetas, appDb.views, appDb.appState],
        async () => {
          await appDb.workspaces.put(seed.workspace);
          await appDb.nodes.bulkPut(Object.values(seed.nodes));
          await appDb.pageMetas.bulkPut(Object.values(seed.pageMetas));
          await appDb.views.bulkPut(Object.values(seed.views));
          await appDb.appState.bulkPut([
            {
              key: CURRENT_WORKSPACE_KEY,
              value: seed.workspace.id,
            },
            {
              key: LAST_PAGE_KEY,
              value: seed.workspace.rootPageId,
            },
          ]);
        },
      );

      return seed;
    }

    const workspaceId = firstWorkspace.id;
    const [nodes, pageMetas, views] = await Promise.all([
      appDb.nodes.where("workspaceId").equals(workspaceId).toArray(),
      appDb.pageMetas.where("workspaceId").equals(workspaceId).toArray(),
      appDb.views.where("workspaceId").equals(workspaceId).toArray(),
    ]);

    return {
      workspace: parseWorkspace(firstWorkspace),
      nodes: Object.fromEntries(nodes.map((node) => [node.id, parseNode(node)])),
      pageMetas: Object.fromEntries(pageMetas.map((meta) => [meta.nodeId, parsePageMeta(meta)])),
      views: Object.fromEntries(views.map((view) => [view.id, parseView(view)])),
    };
  }

  async persistWorkspaceSnapshot(
    previousSnapshot: WorkspaceSnapshot | null,
    nextSnapshot: WorkspaceSnapshot,
    operations: OperationRecord[],
  ): Promise<void> {
    const previousNodeIds = new Set(Object.keys(previousSnapshot?.nodes ?? {}));
    const previousPageMetaIds = new Set(Object.keys(previousSnapshot?.pageMetas ?? {}));
    const previousViewIds = new Set(Object.keys(previousSnapshot?.views ?? {}));
    const nextNodeIds = new Set(Object.keys(nextSnapshot.nodes));
    const nextPageMetaIds = new Set(Object.keys(nextSnapshot.pageMetas));
    const nextViewIds = new Set(Object.keys(nextSnapshot.views));

    const deletedNodeIds = [...previousNodeIds].filter((id) => !nextNodeIds.has(id));
    const deletedPageMetaIds = [...previousPageMetaIds].filter((id) => !nextPageMetaIds.has(id));
    const deletedViewIds = [...previousViewIds].filter((id) => !nextViewIds.has(id));

    await appDb.transaction(
      "rw",
      [appDb.workspaces, appDb.nodes, appDb.pageMetas, appDb.views, appDb.operations],
      async () => {
        await appDb.workspaces.put(nextSnapshot.workspace);
        await appDb.nodes.bulkPut(Object.values(nextSnapshot.nodes));
        await appDb.pageMetas.bulkPut(Object.values(nextSnapshot.pageMetas));
        await appDb.views.bulkPut(Object.values(nextSnapshot.views));

        if (deletedNodeIds.length) {
          await appDb.nodes.bulkDelete(deletedNodeIds);
        }

        if (deletedPageMetaIds.length) {
          await appDb.pageMetas.bulkDelete(deletedPageMetaIds);
        }

        if (deletedViewIds.length) {
          await appDb.views.bulkDelete(deletedViewIds);
        }

        if (operations.length) {
          await appDb.operations.bulkPut(operations);
        }
      },
    );
  }

  async setAppState(records: AppStateRecord[]): Promise<void> {
    await appDb.appState.bulkPut(records);
  }

  async getAppState<T extends JsonValue>(key: string): Promise<T | undefined> {
    const record = await appDb.appState.get(key);
    return record?.value as T | undefined;
  }
}

export const persistenceAdapter = new IndexedDbPersistenceAdapter();

export async function rememberLastOpenedPage(pageId: string) {
  await persistenceAdapter.setAppState([
    {
      key: LAST_PAGE_KEY,
      value: pageId,
    },
  ]);
}

export async function readLastOpenedPage(): Promise<string | undefined> {
  return persistenceAdapter.getAppState<string>(LAST_PAGE_KEY);
}
