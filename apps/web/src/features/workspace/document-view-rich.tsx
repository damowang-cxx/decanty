"use client";

import { useMemo, useRef } from "react";
import Link from "next/link";
import { clsx } from "clsx";
import {
  ChevronDown,
  ChevronRight,
  FilePlus2,
  GripVertical,
  Plus,
  Trash2,
} from "lucide-react";
import type { JSONContent } from "@tiptap/react";
import {
  createClipboardPayload,
  extractPlainTextFromNodes,
  getTopLevelSelection,
  listChildren,
  type ClipboardPayload,
} from "@decanty/editor-runtime";
import {
  createRichTextDocForNode,
  getBlockSpec,
  getSlashMenuSpecs,
  isTextBlockNodeType,
  type NodeModel,
  type NodeType,
} from "@decanty/core";
import {
  getDocumentRows,
  getHeadingLevel,
  getNodeText,
  isCollapsed,
  isTodoChecked,
} from "@/lib/selectors";
import { useWorkspaceStore } from "@/lib/workspace-store";
import { DocumentBlockEditor } from "./document-block-editor";
import { useDocumentSession } from "./use-document-session";

const INTERNAL_CLIPBOARD_MIME = "application/x-decanty-blocks";

function getPlaceholder(nodeType: NodeType) {
  switch (nodeType) {
    case "heading":
      return "Section title";
    case "bullet_list_item":
      return "List item";
    case "numbered_list_item":
      return "Numbered step";
    case "todo":
      return "Task";
    case "quote":
      return "Quote";
    case "code":
      return "Code";
    case "toggle":
      return "Toggle label";
    default:
      return "Type here";
  }
}

function getEditorClassName(node: NodeModel) {
  return clsx(
    "ProseMirror min-h-[28px] w-full bg-transparent text-[15px] leading-7 outline-none",
    "text-[var(--color-ink)] [&_.is-editor-empty:first-child::before]:pointer-events-none [&_.is-editor-empty:first-child::before]:float-left [&_.is-editor-empty:first-child::before]:h-0 [&_.is-editor-empty:first-child::before]:text-[var(--color-muted)] [&_.is-editor-empty:first-child::before]:content-[attr(data-placeholder)]",
    node.nodeType === "heading" &&
      (getHeadingLevel(node) === 1
        ? "font-display text-3xl font-semibold"
        : "font-display text-2xl font-semibold"),
    node.nodeType === "quote" &&
      "border-l-2 border-[var(--color-accent)] pl-4 italic text-[var(--color-muted)]",
    node.nodeType === "code" &&
      "rounded-2xl bg-[var(--color-panel-strong)] px-4 py-3 font-mono text-sm text-[var(--color-ink)]",
  );
}

export function DocumentViewRich({ pageId }: { pageId: string }) {
  const draggedNodeIdsRef = useRef<string[] | null>(null);
  const snapshot = useWorkspaceStore((state) => state.snapshot);
  const execute = useWorkspaceStore((state) => state.execute);
  const executeBatch = useWorkspaceStore((state) => state.executeBatch);
  const undo = useWorkspaceStore((state) => state.undo);
  const redo = useWorkspaceStore((state) => state.redo);
  const selectedNodeId = useWorkspaceStore((state) => state.selectedNodeId);
  const selectNode = useWorkspaceStore((state) => state.selectNode);
  const pendingFocusNodeId = useWorkspaceStore((state) => state.pendingFocusNodeId);
  const consumeFocus = useWorkspaceStore((state) => state.consumeFocus);

  const rows = useMemo(
    () => (snapshot ? getDocumentRows(snapshot, pageId) : []),
    [pageId, snapshot],
  );
  const orderedNodeIds = useMemo(() => rows.map((row) => row.node.id), [rows]);
  const session = useDocumentSession(pageId, orderedNodeIds);

  if (!snapshot) {
    return null;
  }

  const page = snapshot.nodes[pageId];
  const pageMeta = snapshot.pageMetas[pageId];

  if (!page || page.nodeKind !== "page") {
    return null;
  }

  const workspaceId = snapshot.workspace.id;
  const pageChildren = listChildren(snapshot, pageId);
  const selectedBlockIds = session.selection.selectedNodeIds;

  const resolveContent = (node: NodeModel) =>
    (session.drafts[node.id] ?? node.content) as JSONContent;

  const commitContent = async (
    node: NodeModel,
    content: JSONContent,
    boundary: "input" | "command" = "input",
  ) => {
    await execute(
      {
        type: "node.updateContent",
        input: {
          nodeId: node.id,
          content,
        },
      },
      {
        pageId,
        historyBoundary: boundary,
        coalesceKey: `${pageId}:${node.id}:content`,
      },
    );
    session.clearDraft(node.id);
  };

  const buildBulkMoveTarget = (direction: "up" | "down") => {
    if (selectedBlockIds.length === 0) {
      return null;
    }

    const roots = getTopLevelSelection(snapshot, selectedBlockIds).sort(
      (left, right) =>
        snapshot.nodes[left].layout.document.order -
        snapshot.nodes[right].layout.document.order,
    );
    const parentId = snapshot.nodes[roots[0]]?.parentId ?? null;

    if (!roots.every((nodeId) => snapshot.nodes[nodeId]?.parentId === parentId)) {
      return null;
    }

    const siblings = listChildren(snapshot, parentId);
    const remainingSiblings = siblings.filter((node) => !roots.includes(node.id));

    if (direction === "up") {
      const previousSibling = [...siblings]
        .reverse()
        .find(
          (node) =>
            node.layout.document.order <
              snapshot.nodes[roots[0]].layout.document.order &&
            !roots.includes(node.id),
        );

      if (!previousSibling) {
        return null;
      }

      return {
        parentId,
        index: remainingSiblings.findIndex((node) => node.id === previousSibling.id),
      };
    }

    const nextSibling = siblings.find(
      (node) =>
        node.layout.document.order >
          snapshot.nodes[roots[roots.length - 1]].layout.document.order &&
        !roots.includes(node.id),
    );

    if (!nextSibling) {
      return null;
    }

    return {
      parentId,
      index: remainingSiblings.findIndex((node) => node.id === nextSibling.id) + 1,
    };
  };

  const getDraggedRootIds = (nodeId: string) => {
    if (selectedBlockIds.includes(nodeId)) {
      return getTopLevelSelection(snapshot, selectedBlockIds);
    }

    return [nodeId];
  };

  const isDropInsideDraggedTree = (targetNodeId: string, draggedNodeIds: string[]) => {
    let cursor: NodeModel | undefined = snapshot.nodes[targetNodeId];

    while (cursor) {
      if (draggedNodeIds.includes(cursor.id)) {
        return true;
      }

      cursor = cursor.parentId ? snapshot.nodes[cursor.parentId] : undefined;
    }

    return false;
  };

  const copySelectedBlocks = (clipboardData: DataTransfer) => {
    if (selectedBlockIds.length === 0) {
      return;
    }

    const payload = createClipboardPayload(
      snapshot,
      pageId,
      getTopLevelSelection(snapshot, selectedBlockIds),
    );

    clipboardData.setData(INTERNAL_CLIPBOARD_MIME, JSON.stringify(payload));
    clipboardData.setData(
      "text/plain",
      extractPlainTextFromNodes(payload.blocks.map((block) => block.node)),
    );
  };

  const pasteClipboardPayload = async (payload: ClipboardPayload) => {
    const anchorNodeId =
      session.selection.focusNodeId ??
      selectedNodeId ??
      pageChildren.at(-1)?.id ??
      pageId;

    if (anchorNodeId === pageId) {
      return;
    }

    await execute(
      {
        type: "nodes.insertClipboardPayload",
        input: {
          workspaceId,
          anchorNodeId,
          payload,
        },
      },
      {
        pageId,
        historyBoundary: "paste",
      },
    );
  };

  const pastePlainTextAsBlocks = async (text: string) => {
    const lines = text
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter(Boolean);
    const anchorNodeId =
      session.selection.focusNodeId ??
      selectedNodeId ??
      pageChildren.at(-1)?.id ??
      null;

    if (!anchorNodeId || anchorNodeId === pageId || lines.length === 0) {
      return;
    }

    await executeBatch(
      [...lines].reverse().map((line) => ({
        type: "node.insertAfter" as const,
        input: {
          workspaceId,
          anchorNodeId,
          nodeType: "text" as const,
          content: createRichTextDocForNode("text", line),
        },
      })),
      {
        pageId,
        historyBoundary: "paste",
      },
    );
  };

  const updateSubpageTitle = async (nodeId: string, title: string) => {
    const nextTitle = title.trim() || "Untitled page";

    await execute(
      {
        type: "page.updateTitle",
        input: {
          pageId: nodeId,
          title: nextTitle,
        },
      },
      {
        pageId,
        historyBoundary: "command",
      },
    );
  };

  const handleCommitPageTitle = async (draftValue: string) => {
    const nextTitle = draftValue.trim() || "Untitled page";

    if (nextTitle === page.title) {
      return;
    }

    await execute(
      {
        type: "page.updateTitle",
        input: {
          pageId,
          title: nextTitle,
        },
      },
      {
        pageId,
        historyBoundary: "command",
      },
    );
  };

  const insertNewBlockAtEnd = async () => {
    const anchor = pageChildren.at(-1);

    if (anchor) {
      await execute(
        {
          type: "node.insertAfter",
          input: {
            workspaceId,
            anchorNodeId: anchor.id,
            nodeType: "text",
          },
        },
        {
          pageId,
          historyBoundary: "command",
        },
      );
      return;
    }

    await execute(
      {
        type: "node.insert",
        input: {
          workspaceId,
          parentId: pageId,
          afterId: null,
          nodeType: "text",
        },
      },
      {
        pageId,
        historyBoundary: "command",
      },
    );
  };

  return (
    <section
      className="mx-auto flex h-full w-full max-w-[920px] flex-col px-10 py-12"
      onCopy={(event) => {
        if (session.selection.mode !== "block") {
          return;
        }

        event.preventDefault();
        copySelectedBlocks(event.clipboardData);
      }}
      onCut={(event) => {
        if (session.selection.mode !== "block") {
          return;
        }

        event.preventDefault();
        copySelectedBlocks(event.clipboardData);
        void execute(
          {
            type: "nodes.bulkDelete",
            input: {
              nodeIds: selectedBlockIds,
            },
          },
          {
            pageId,
            historyBoundary: "bulk",
          },
        );
        session.clearBlockSelection();
      }}
      onKeyDown={(event) => {
        if (session.selection.mode !== "block") {
          return;
        }

        if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "d") {
          event.preventDefault();
          void execute(
            {
              type: "nodes.bulkDuplicate",
              input: {
                workspaceId,
                nodeIds: selectedBlockIds,
              },
            },
            {
              pageId,
              historyBoundary: "bulk",
            },
          );
          return;
        }

        if (
          (event.metaKey || event.ctrlKey) &&
          event.shiftKey &&
          (event.key === "ArrowUp" || event.key === "ArrowDown")
        ) {
          event.preventDefault();
          const target = buildBulkMoveTarget(
            event.key === "ArrowUp" ? "up" : "down",
          );

          if (target) {
            void execute(
              {
                type: "nodes.bulkMove",
                input: {
                  nodeIds: selectedBlockIds,
                  parentId: target.parentId,
                  index: target.index,
                },
              },
              {
                pageId,
                historyBoundary: "bulk",
              },
            );
          }
          return;
        }

        if (event.key === "Backspace" || event.key === "Delete") {
          event.preventDefault();
          void execute(
            {
              type: "nodes.bulkDelete",
              input: {
                nodeIds: selectedBlockIds,
              },
            },
            {
              pageId,
              historyBoundary: "bulk",
            },
          );
          session.clearBlockSelection();
          return;
        }

        if (event.key === "Escape") {
          event.preventDefault();
          session.clearBlockSelection();
        }
      }}
      onPaste={(event) => {
        if (session.selection.mode !== "block") {
          return;
        }

        const internal = event.clipboardData.getData(INTERNAL_CLIPBOARD_MIME);
        const plain = event.clipboardData.getData("text/plain");

        if (!internal && !plain) {
          return;
        }

        event.preventDefault();

        if (internal) {
          void pasteClipboardPayload(JSON.parse(internal) as ClipboardPayload);
          return;
        }

        if (plain) {
          void pastePlainTextAsBlocks(plain);
        }
      }}
      tabIndex={0}
    >
      <div className="mb-10 max-w-3xl">
        <button
          className="flex h-14 w-14 items-center justify-center rounded-2xl border border-[var(--color-line)] bg-[var(--color-surface-backdrop)] text-sm font-semibold text-[var(--color-muted)] transition hover:bg-[var(--color-surface-panel)]"
          onClick={() => selectNode(pageId)}
          type="button"
        >
          {pageMeta?.icon ?? "Pg"}
        </button>
        <div className="mt-5 text-[11px] font-medium uppercase tracking-[0.2em] text-[var(--color-muted)]">
          {pageMeta?.pageSubtype ?? "note"} page
        </div>
        <input
          className="mt-3 w-full bg-transparent font-display text-5xl font-semibold tracking-[-0.04em] text-[var(--color-ink)] outline-none"
          defaultValue={page.title ?? ""}
          key={`${pageId}:${page.title ?? ""}`}
          onBlur={(event) => {
            void handleCommitPageTitle(event.target.value);
          }}
          onFocus={() => selectNode(pageId)}
          onKeyDown={(event) => {
            if (event.key === "Enter") {
              event.preventDefault();
              void handleCommitPageTitle(event.currentTarget.value);
              event.currentTarget.blur();
            }
          }}
          placeholder="Untitled page"
        />
        <p className="mt-3 max-w-2xl text-sm leading-7 text-[var(--color-muted)]">
          Use `/` to insert blocks, drag the handle to reorder content, and keep the
          main canvas focused on writing.
        </p>
        {rows.length === 0 ? (
          <button
            className="mt-5 inline-flex items-center gap-2 rounded-lg px-2 py-1.5 text-sm text-[var(--color-muted)] transition hover:bg-[var(--color-surface-hover)] hover:text-[var(--color-ink)]"
            onClick={() => {
              void insertNewBlockAtEnd();
            }}
            type="button"
          >
            <Plus className="h-4 w-4" />
            Add a block
          </button>
        ) : null}
      </div>
      <div className="space-y-1.5">
        {rows.map(({ node, depth }) => {
          const spec = getBlockSpec(node.nodeType);
          const isPageCard = node.nodeKind === "page";
          const isBlockSelected = session.selection.selectedNodeIds.includes(node.id);
          const showRowActions = isBlockSelected || selectedNodeId === node.id;
          const marker =
            node.nodeType === "bullet_list_item"
              ? "-"
              : node.nodeType === "numbered_list_item"
                ? `${node.layout.document.order + 1}.`
                : null;

          return (
            <div
              key={node.id}
              className={clsx(
                "group relative rounded-xl px-2 py-1.5 transition",
                isBlockSelected
                  ? "bg-[var(--color-accent-soft)]"
                  : selectedNodeId === node.id
                    ? "bg-[var(--color-surface-hover)]"
                    : "hover:bg-[var(--color-surface-hover)]",
              )}
              draggable={!isPageCard}
              onDragEnd={() => {
                draggedNodeIdsRef.current = null;
              }}
              onDragOver={(event) => {
                if (!isPageCard) {
                  event.preventDefault();
                  event.dataTransfer.dropEffect = "move";
                }
              }}
              onDragStart={(event) => {
                if (isPageCard) {
                  return;
                }

                const draggedNodeIds = getDraggedRootIds(node.id);
                draggedNodeIdsRef.current = draggedNodeIds;
                event.dataTransfer.effectAllowed = "move";
                event.dataTransfer.setData("text/plain", node.id);

                if (!selectedBlockIds.includes(node.id)) {
                  session.selectSingleBlock(node.id);
                }
                selectNode(node.id);
              }}
              onDrop={(event) => {
                event.preventDefault();

                const draggedNodeIds = draggedNodeIdsRef.current;
                if (!draggedNodeIds || isDropInsideDraggedTree(node.id, draggedNodeIds)) {
                  draggedNodeIdsRef.current = null;
                  return;
                }

                const remainingSiblings = listChildren(snapshot, node.parentId).filter(
                  (candidate) => !draggedNodeIds.includes(candidate.id),
                );
                const targetIndex =
                  remainingSiblings.findIndex((candidate) => candidate.id === node.id) + 1;

                if (targetIndex <= 0) {
                  draggedNodeIdsRef.current = null;
                  return;
                }

                void execute(
                  {
                    type: "nodes.bulkMove",
                    input: {
                      nodeIds: draggedNodeIds,
                      parentId: node.parentId,
                      index: targetIndex,
                    },
                  },
                  {
                    pageId,
                    historyBoundary: "drag",
                  },
                );
                draggedNodeIdsRef.current = null;
              }}
            >
              <div
                className="flex items-start gap-3"
                style={{ marginLeft: `${depth * 24}px` }}
              >
                <button
                  className={clsx(
                    "mt-1 flex h-8 w-8 items-center justify-center rounded-lg text-[var(--color-muted)] transition hover:bg-[var(--color-surface-hover)] hover:text-[var(--color-ink)]",
                    showRowActions ? "opacity-100" : "opacity-0 group-hover:opacity-100",
                  )}
                  onClick={(event) => {
                    event.stopPropagation();
                    if (event.shiftKey) {
                      session.selectBlockRange(node.id);
                    } else if (event.metaKey || event.ctrlKey) {
                      session.toggleBlockSelection(node.id);
                    } else {
                      session.selectSingleBlock(node.id);
                    }
                    selectNode(node.id);
                  }}
                  type="button"
                >
                  <GripVertical className="h-4 w-4" />
                </button>

                {node.nodeType === "toggle" ? (
                  <button
                    className="mt-1 flex h-8 w-8 items-center justify-center rounded-lg text-[var(--color-muted)] transition hover:bg-[var(--color-surface-hover)] hover:text-[var(--color-ink)]"
                    onClick={() =>
                      void execute(
                        {
                          type: "node.toggleCollapse",
                          input: {
                            nodeId: node.id,
                          },
                        },
                        {
                          pageId,
                          historyBoundary: "command",
                        },
                      )
                    }
                    type="button"
                  >
                    {isCollapsed(node) ? (
                      <ChevronRight className="h-4 w-4" />
                    ) : (
                      <ChevronDown className="h-4 w-4" />
                    )}
                  </button>
                ) : marker ? (
                  <div className="mt-1 flex h-8 min-w-8 items-center justify-center text-sm font-medium text-[var(--color-muted)]">
                    {marker}
                  </div>
                ) : node.nodeType === "todo" ? (
                  <input
                    checked={isTodoChecked(node)}
                    className="mt-2 h-4 w-4 rounded border-[var(--color-line)] text-[var(--color-accent)]"
                    onChange={(event) =>
                      void execute(
                        {
                          type: "todo.setChecked",
                          input: {
                            nodeId: node.id,
                            checked: event.target.checked,
                          },
                        },
                        {
                          pageId,
                          historyBoundary: "command",
                        },
                      )
                    }
                    type="checkbox"
                  />
                ) : (
                  <div className="mt-1 flex h-8 min-w-8 items-center justify-center rounded-lg text-xs uppercase tracking-[0.2em] text-[var(--color-muted)]">
                    {node.nodeType.slice(0, 2)}
                  </div>
                )}

                <div className="min-w-0 flex-1">
                  {isPageCard ? (
                    <div className="rounded-2xl border border-[var(--color-line)] bg-[var(--color-surface-backdrop)] p-4">
                      <div className="flex items-center justify-between gap-4">
                        <div className="min-w-0 flex-1">
                          <div className="text-[11px] font-medium uppercase tracking-[0.18em] text-[var(--color-muted)]">
                            Sub-page
                          </div>
                          <input
                            className="mt-2 w-full border-none bg-transparent font-display text-xl font-semibold text-[var(--color-ink)] outline-none"
                            defaultValue={node.title ?? ""}
                            key={`${node.id}:${node.title ?? ""}`}
                            onBlur={(event) =>
                              void updateSubpageTitle(node.id, event.target.value)
                            }
                            onKeyDown={(event) => {
                              if (event.key === "Enter") {
                                event.preventDefault();
                                event.currentTarget.blur();
                              }
                            }}
                            placeholder="Untitled page"
                          />
                        </div>
                        <Link
                          className="inline-flex items-center gap-2 rounded-lg bg-[var(--color-accent)] px-3 py-2 text-sm text-white transition hover:brightness-105"
                          href={`/page/${node.id}`}
                        >
                          <FilePlus2 className="h-4 w-4" />
                          Open
                        </Link>
                      </div>
                    </div>
                  ) : spec.editorKind === "atomic" ? (
                    <div className="rounded-2xl border border-dashed border-[var(--color-line)] bg-[var(--color-panel-translucent)] p-4">
                      <div className="text-sm font-medium text-[var(--color-ink)]">
                        {node.nodeType}
                      </div>
                      <div className="mt-2 text-sm text-[var(--color-muted)]">
                        Atomic block placeholder. It participates in selection and
                        clipboard, but not rich text editing.
                      </div>
                    </div>
                  ) : (
                    <DocumentBlockEditor
                      autofocus={pendingFocusNodeId === node.id}
                      className={getEditorClassName(node)}
                      committedContent={node.content as JSONContent}
                      content={resolveContent(node)}
                      node={node}
                      onCommit={(content) => void commitContent(node, content)}
                      onDraftChange={(content) => session.setDraft(node.id, content)}
                      onFocus={() => {
                        selectNode(node.id);
                        session.clearBlockSelection();
                        if (pendingFocusNodeId === node.id) {
                          consumeFocus(node.id);
                        }
                      }}
                      onIndent={() =>
                        void execute(
                          {
                            type: "node.indent",
                            input: {
                              nodeId: node.id,
                            },
                          },
                          {
                            pageId,
                            historyBoundary: "command",
                          },
                        )
                      }
                      onMarkdownShortcut={(result) =>
                        void execute(
                          {
                            type: "node.convertType",
                            input: {
                              nodeId: node.id,
                              nodeType: result.nodeType,
                              content: createRichTextDocForNode(
                                result.nodeType,
                                result.nextText,
                                result.props,
                              ),
                              props: result.props,
                            },
                          },
                          {
                            pageId,
                            historyBoundary: "command",
                          },
                        )
                      }
                      onMergeAtStart={() => {
                        const siblings = listChildren(snapshot, node.parentId);
                        const currentIndex = siblings.findIndex(
                          (candidate) => candidate.id === node.id,
                        );
                        const previousSibling =
                          currentIndex > 0 ? siblings[currentIndex - 1] : null;

                        if (
                          !previousSibling ||
                          previousSibling.nodeKind === "page" ||
                          !isTextBlockNodeType(previousSibling.nodeType)
                        ) {
                          if (!getNodeText(node)) {
                            void execute(
                              {
                                type: "node.delete",
                                input: {
                                  nodeId: node.id,
                                },
                              },
                              {
                                pageId,
                                historyBoundary: "command",
                              },
                            );
                          }
                          return;
                        }

                        const mergedText = `${getNodeText(previousSibling)}${getNodeText(node)}`;

                        void execute(
                          {
                            type: "node.mergeWithPrevious",
                            input: {
                              nodeId: node.id,
                              previousNodeId: previousSibling.id,
                              mergedContent: createRichTextDocForNode(
                                previousSibling.nodeType,
                                mergedText,
                                typeof previousSibling.props === "object" &&
                                  previousSibling.props &&
                                  !Array.isArray(previousSibling.props)
                                  ? previousSibling.props
                                  : undefined,
                              ),
                            },
                          },
                          {
                            pageId,
                            historyBoundary: "command",
                          },
                        );
                      }}
                      onOutdent={() =>
                        void execute(
                          {
                            type: "node.outdent",
                            input: {
                              nodeId: node.id,
                            },
                          },
                          {
                            pageId,
                            historyBoundary: "command",
                          },
                        )
                      }
                      onRedo={() => void redo(pageId)}
                      onSlashQuery={(query) =>
                        session.setSlashState(
                          query !== null
                            ? { nodeId: node.id, query }
                            : session.slashState?.nodeId === node.id
                              ? null
                              : session.slashState,
                        )
                      }
                      onSplit={(before, after) =>
                        void execute(
                          {
                            type: "node.split",
                            input: {
                              workspaceId,
                              nodeId: node.id,
                              beforeContent: before,
                              afterContent: after,
                            },
                          },
                          {
                            pageId,
                            historyBoundary: "command",
                          },
                        )
                      }
                      onUndo={() => void undo(pageId)}
                      placeholder={getPlaceholder(node.nodeType)}
                    />
                  )}
                </div>
                <div className="flex items-center gap-1">
                  {node.nodeKind === "block" ? (
                    <button
                      className={clsx(
                        "flex h-8 w-8 items-center justify-center rounded-lg text-[var(--color-muted)] transition hover:bg-[var(--color-surface-hover)] hover:text-[var(--color-ink)]",
                        showRowActions ? "opacity-100" : "opacity-0 group-hover:opacity-100",
                      )}
                      onClick={() => session.setSlashState({ nodeId: node.id, query: "" })}
                      type="button"
                    >
                      <Plus className="h-4 w-4" />
                    </button>
                  ) : null}
                  <button
                    className={clsx(
                      "flex h-8 w-8 items-center justify-center rounded-lg text-[var(--color-muted)] transition hover:bg-[var(--color-surface-hover)] hover:text-[var(--color-ink)]",
                      showRowActions ? "opacity-100" : "opacity-0 group-hover:opacity-100",
                    )}
                    onClick={() =>
                      void execute(
                        {
                          type: "page.create",
                          input: {
                            workspaceId,
                            title: "Untitled page",
                            parentId: node.parentId ?? pageId,
                            navigationParentId: pageId,
                            afterId: node.id,
                          },
                        },
                        {
                          pageId,
                          historyBoundary: "command",
                        },
                      )
                    }
                    type="button"
                  >
                    <FilePlus2 className="h-4 w-4" />
                  </button>
                  <button
                    className={clsx(
                      "flex h-8 w-8 items-center justify-center rounded-lg text-[var(--color-muted)] transition hover:bg-[var(--color-surface-hover)] hover:text-[var(--color-red-icon)]",
                      showRowActions ? "opacity-100" : "opacity-0 group-hover:opacity-100",
                    )}
                    onClick={() =>
                      void execute(
                        {
                          type: "node.delete",
                          input: {
                            nodeId: node.id,
                          },
                        },
                        {
                          pageId,
                          historyBoundary: "command",
                        },
                      )
                    }
                    type="button"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>
      {session.slashState ? (
        <div
          className="fixed inset-0 z-30 flex items-end justify-center bg-[var(--color-backdrop)] p-6"
          onClick={() => session.setSlashState(null)}
        >
          <div
            className="w-full max-w-xl rounded-[28px] border border-[var(--color-line)] bg-[var(--color-surface-translucent)] p-4 shadow-[var(--shadow-soft)] backdrop-blur"
            onClick={(event) => event.stopPropagation()}
          >
            <input
              autoFocus
              className="w-full rounded-2xl border border-[var(--color-line)] bg-[var(--color-panel)] px-4 py-3 text-sm outline-none placeholder:text-[var(--color-muted)]"
              onChange={(event) =>
                session.setSlashState({
                  ...session.slashState!,
                  query: event.target.value,
                })
              }
              placeholder="Search block types"
              value={session.slashState.query}
            />
            <div className="mt-3 space-y-2">
              {[
                ...getSlashMenuSpecs().map((spec) => ({
                  value: spec.nodeType as Exclude<NodeType, "page">,
                  label: spec.label,
                  description: spec.description,
                })),
                {
                  value: "subpage" as const,
                  label: "Sub-page",
                  description: "Create a new page node in the current document scope.",
                },
              ]
                .filter(
                  (item) =>
                    item.label
                      .toLowerCase()
                      .includes(session.slashState!.query.toLowerCase()) ||
                    item.description
                      .toLowerCase()
                      .includes(session.slashState!.query.toLowerCase()),
                )
                .map((item) => (
                  <button
                    className="flex w-full items-start justify-between rounded-2xl border border-transparent px-4 py-3 text-left transition hover:border-[var(--color-line)] hover:bg-[var(--color-panel)]"
                    key={item.value}
                    onClick={() => {
                      const targetNodeId = session.slashState!.nodeId;
                      const currentNode = snapshot.nodes[targetNodeId];

                      if (!currentNode) {
                        session.setSlashState(null);
                        return;
                      }

                      if (item.value === "subpage") {
                        void execute(
                          {
                            type: "page.create",
                            input: {
                              workspaceId,
                              title: "Untitled page",
                              parentId: currentNode.parentId ?? pageId,
                              navigationParentId: pageId,
                              afterId: currentNode.id,
                            },
                          },
                          {
                            pageId,
                            historyBoundary: "command",
                          },
                        );
                      } else {
                        void executeBatch(
                          [
                            {
                              type: "node.convertType",
                              input: {
                                nodeId: targetNodeId,
                                nodeType: item.value,
                                content: createRichTextDocForNode(item.value, ""),
                                props:
                                  item.value === "heading" ? { level: 2 } : undefined,
                              },
                            },
                          ],
                          {
                            pageId,
                            historyBoundary: "command",
                          },
                        );
                      }

                      session.setSlashState(null);
                    }}
                    type="button"
                  >
                    <div>
                      <div className="font-medium text-[var(--color-ink)]">
                        {item.label}
                      </div>
                      <div className="mt-1 text-sm text-[var(--color-muted)]">
                        {item.description}
                      </div>
                    </div>
                    <div className="rounded-full bg-[var(--color-accent-soft)] px-3 py-1 text-xs uppercase tracking-[0.2em] text-[var(--color-accent)]">
                      {item.value}
                    </div>
                  </button>
                ))}
            </div>
          </div>
        </div>
      ) : null}
    </section>
  );
}
