"use client";

import { useMemo, useState } from "react";
import type { JsonValue } from "@decanty/core";
import {
  DEFAULT_BLOCK_SELECTION,
  createSelectionRange,
  type DocumentSelection,
} from "@decanty/editor-runtime";

export interface SlashState {
  nodeId: string;
  query: string;
}

export function useDocumentSession(_pageId: string, orderedNodeIds: string[]) {
  const [drafts, setDrafts] = useState<Record<string, JsonValue>>({});
  const [dirtyNodeIds, setDirtyNodeIds] = useState<string[]>([]);
  const [selection, setSelection] = useState<DocumentSelection>(DEFAULT_BLOCK_SELECTION);
  const [slashState, setSlashState] = useState<SlashState | null>(null);

  const dirtyNodeIdSet = useMemo(() => new Set(dirtyNodeIds), [dirtyNodeIds]);

  const setDraft = (nodeId: string, content: JsonValue) => {
    setDrafts((current) => ({
      ...current,
      [nodeId]: content,
    }));
    setDirtyNodeIds((current) => (current.includes(nodeId) ? current : [...current, nodeId]));
  };

  const clearDraft = (nodeId: string) => {
    setDirtyNodeIds((current) => current.filter((candidate) => candidate !== nodeId));
    setDrafts((current) => {
      if (!(nodeId in current)) {
        return current;
      }

      const next = { ...current };
      delete next[nodeId];
      return next;
    });
  };

  const selectSingleBlock = (nodeId: string) => {
    setSelection({
      mode: "block",
      anchorNodeId: nodeId,
      focusNodeId: nodeId,
      selectedNodeIds: [nodeId],
      textSelections: {},
    });
  };

  const selectBlockRange = (nodeId: string) => {
    setSelection((current) => {
      const anchorNodeId = current.anchorNodeId ?? nodeId;

      return {
        mode: "block",
        anchorNodeId,
        focusNodeId: nodeId,
        selectedNodeIds: createSelectionRange(orderedNodeIds, anchorNodeId, nodeId),
        textSelections: {},
      };
    });
  };

  const toggleBlockSelection = (nodeId: string) => {
    setSelection((current) => {
      const selected = current.selectedNodeIds.includes(nodeId)
        ? current.selectedNodeIds.filter((candidate) => candidate !== nodeId)
        : [...current.selectedNodeIds.filter((candidate) => orderedNodeIds.includes(candidate)), nodeId];

      return {
        mode: selected.length > 0 ? "block" : "none",
        anchorNodeId: selected.length > 0 ? current.anchorNodeId ?? nodeId : null,
        focusNodeId: selected.length > 0 ? nodeId : null,
        selectedNodeIds: selected,
        textSelections: {},
      };
    });
  };

  const clearBlockSelection = () => {
    setSelection(DEFAULT_BLOCK_SELECTION);
  };

  return {
    drafts,
    dirtyNodeIds,
    dirtyNodeIdSet,
    selection,
    slashState,
    setDraft,
    clearDraft,
    setSlashState,
    selectSingleBlock,
    selectBlockRange,
    toggleBlockSelection,
    clearBlockSelection,
  };
}
