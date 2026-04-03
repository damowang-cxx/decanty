import type { OperationRecord, SyncTransport } from "@decanty/core";

export class NoopSyncTransport implements SyncTransport {
  async bootstrap(_workspaceId: string): Promise<void> {
    void _workspaceId;
    return;
  }

  async pushOperations(_workspaceId: string, _operations: OperationRecord[]): Promise<void> {
    void _workspaceId;
    void _operations;
    return;
  }

  async pullOperations(_workspaceId: string): Promise<OperationRecord[]> {
    void _workspaceId;
    return [];
  }

  subscribe(_workspaceId: string, _callback: (operations: OperationRecord[]) => void): () => void {
    void _workspaceId;
    void _callback;
    return () => undefined;
  }
}

export const syncTransport = new NoopSyncTransport();
