"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { clsx } from "clsx";
import {
  ChevronDown,
  ChevronRight,
  FilePlus2,
  GripVertical,
  Minus,
  Plus,
  Trash2,
} from "lucide-react";
import type { NodeModel, NodeType } from "@decanty/core";
import { getSlashMenuSpecs } from "@decanty/core";
import { listChildren } from "@decanty/editor-runtime";
import TextareaAutosize from "react-textarea-autosize";
import { getDocumentRows, getHeadingLevel, getNodeText, isCollapsed, isTodoChecked } from "@/lib/selectors";
import { useWorkspaceStore } from "@/lib/workspace-store";

type SlashState = {
  nodeId: string;
  query: string;
};

type DragState = {
  draggedId: string;
  targetId: string;
  placement: "before" | "after";
};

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

function getBlockAccent(node: NodeModel) {
  switch (node.nodeType) {
    case "heading":
      return "text-[var(--color-ink)] font-display";
    case "quote":
      return "border-l-2 border-[var(--color-accent)] pl-4 text-[var(--color-muted)] italic";
    case "code":
      return "rounded-2xl bg-[var(--color-panel-strong)] px-4 py-3 font-mono text-sm text-[var(--color-ink)]";
    case "todo":
      return "text-[var(--color-ink)]";
    case "bullet_list_item":
    case "numbered_list_item":
      return "text-[var(--color-ink)]";
    default:
      return "text-[var(--color-ink)]";
  }
}

function BlockTextarea({
  node,
  value,
  onChange,
  onKeyDown,
  onSelect,
}: {
  node: NodeModel;
  value: string;
  onChange: (nextValue: string) => void;
  onKeyDown: (event: React.KeyboardEvent<HTMLTextAreaElement>) => void;
  onSelect: () => void;
}) {
  const pendingFocusNodeId = useWorkspaceStore((state) => state.pendingFocusNodeId);
  const consumeFocus = useWorkspaceStore((state) => state.consumeFocus);
  const ref = useRef<HTMLTextAreaElement | null>(null);

  useEffect(() => {
    if (pendingFocusNodeId !== node.id) {
      return;
    }

    ref.current?.focus();
    ref.current?.select();
    consumeFocus(node.id);
  }, [consumeFocus, node.id, pendingFocusNodeId]);

  return (
    <TextareaAutosize
      className={clsx(
        "w-full resize-none bg-transparent text-[15px] leading-7 outline-none placeholder:text-[var(--color-muted)]",
        node.nodeType === "heading" &&
          (getHeadingLevel(node) === 1 ? "text-3xl font-semibold" : "text-2xl font-semibold"),
        getBlockAccent(node),
      )}
      minRows={node.nodeType === "code" ? 4 : 1}
      onChange={(event) => onChange(event.target.value)}
      onFocus={onSelect}
      onKeyDown={onKeyDown}
      placeholder={getPlaceholder(node.nodeType)}
      ref={ref}
      value={value}
    />
  );
}

function SlashMenu({
  onClose,
  onSelect,
  query,
  setQuery,
}: {
  onClose: () => void;
  onSelect: (value: Exclude<NodeType, "page"> | "subpage") => void;
  query: string;
  setQuery: (value: string) => void;
}) {
  const items = useMemo(() => {
    const allItems = [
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
    ];

    return allItems.filter((item) => {
      const needle = query.trim().toLowerCase();

      if (!needle) {
        return true;
      }

      return (
        item.label.toLowerCase().includes(needle) ||
        item.description.toLowerCase().includes(needle)
      );
    });
  }, [query]);

  return (
    <div className="fixed inset-0 z-30 flex items-end justify-center bg-[var(--color-backdrop)] p-6" onClick={onClose}>
      <div
        className="w-full max-w-xl rounded-[28px] border border-[var(--color-line)] bg-[var(--color-surface-translucent)] p-4 shadow-[var(--shadow-soft)] backdrop-blur"
        onClick={(event) => event.stopPropagation()}
      >
        <input
          autoFocus
          className="w-full rounded-2xl border border-[var(--color-line)] bg-[var(--color-panel)] px-4 py-3 text-sm outline-none placeholder:text-[var(--color-muted)]"
          onChange={(event) => setQuery(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Escape") {
              onClose();
            }

            if (event.key === "Enter" && items[0]) {
              event.preventDefault();
              onSelect(items[0].value);
            }
          }}
          placeholder="Search block types"
          value={query}
        />
        <div className="mt-3 space-y-2">
          {items.map((item) => (
            <button
              className="flex w-full items-start justify-between rounded-2xl border border-transparent px-4 py-3 text-left transition hover:border-[var(--color-line)] hover:bg-[var(--color-panel)]"
              key={item.value}
              onClick={() => onSelect(item.value)}
              type="button"
            >
              <div>
                <div className="font-medium text-[var(--color-ink)]">{item.label}</div>
                <div className="mt-1 text-sm text-[var(--color-muted)]">{item.description}</div>
              </div>
              <div className="rounded-full bg-[var(--color-accent-soft)] px-3 py-1 text-xs uppercase tracking-[0.2em] text-[var(--color-accent)]">
                {item.value}
              </div>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

export function DocumentView({ pageId }: { pageId: string }) {
  const snapshot = useWorkspaceStore((state) => state.snapshot);
  const execute = useWorkspaceStore((state) => state.execute);
  const selectedNodeId = useWorkspaceStore((state) => state.selectedNodeId);
  const selectNode = useWorkspaceStore((state) => state.selectNode);
  const [slashState, setSlashState] = useState<SlashState | null>(null);
  const [dragState, setDragState] = useState<DragState | null>(null);

  const rows = useMemo(() => {
    if (!snapshot) {
      return [];
    }

    return getDocumentRows(snapshot, pageId);
  }, [pageId, snapshot]);

  if (!snapshot) {
    return null;
  }

  const pageChildren = listChildren(snapshot, pageId);
  const workspaceId = snapshot.workspace.id;

  const insertAfter = async (node: NodeModel, nodeType?: Exclude<NodeType, "page">) => {
    if (node.nodeKind === "page") {
      return;
    }

    const nextNodeType =
      nodeType ?? (node.nodeType === "divider" ? "text" : (node.nodeType as Exclude<NodeType, "page">));

    await execute({
      type: "node.insert",
      input: {
        workspaceId,
        parentId: node.parentId ?? pageId,
        afterId: node.id,
        nodeType: nextNodeType,
      },
    });
  };

  const deleteNode = async (node: NodeModel) => {
    if (node.id === pageId) {
      return;
    }

    await execute({
      type: "node.delete",
      input: {
        nodeId: node.id,
      },
    });
  };

  const createSubpage = async (anchorNode: NodeModel) => {
    const parentNode = anchorNode.parentId ? snapshot.nodes[anchorNode.parentId] : null;
    const targetParentId = parentNode?.nodeKind === "page" ? parentNode.id : pageId;
    const siblings = listChildren(snapshot, targetParentId);
    const lastSibling = siblings.at(-1);
    const afterId = anchorNode.parentId === targetParentId ? anchorNode.id : lastSibling?.id ?? null;

    await execute({
      type: "page.create",
      input: {
        workspaceId,
        title: "Untitled page",
        parentId: targetParentId,
        navigationParentId: pageId,
        afterId,
      },
    });
  };

  const applyTextChange = async (node: NodeModel, nextText: string) => {
    await execute({
      type: "node.updateText",
      input: {
        nodeId: node.id,
        text: nextText,
      },
    });
  };

  const handleDrop = async (targetNode: NodeModel) => {
    if (!dragState) {
      return;
    }

    const draggedNode = snapshot.nodes[dragState.draggedId];

    if (!draggedNode || draggedNode.id === targetNode.id) {
      setDragState(null);
      return;
    }

    const targetParentId = targetNode.parentId;
    const siblings = listChildren(snapshot, targetParentId);
    const targetIndex = siblings.findIndex((node) => node.id === targetNode.id);
    const nextIndex = dragState.placement === "after" ? targetIndex + 1 : targetIndex;

    await execute({
      type: "node.move",
      input: {
        nodeId: draggedNode.id,
        parentId: targetParentId,
        index: nextIndex,
      },
    });

    setDragState(null);
  };

  const handleSlashSelect = async (selection: Exclude<NodeType, "page"> | "subpage") => {
    if (!slashState) {
      return;
    }

    const currentNode = snapshot.nodes[slashState.nodeId];

    if (!currentNode) {
      setSlashState(null);
      return;
    }

    if (selection === "subpage") {
      await createSubpage(currentNode);
    } else if (currentNode.nodeKind === "block") {
      await execute({
        type: "node.changeType",
        input: {
          nodeId: currentNode.id,
          nodeType: selection,
        },
      });
    }

    setSlashState(null);
  };

  return (
    <section className="mx-auto flex h-full w-full max-w-5xl flex-col px-6 py-8">
      <div className="rounded-[36px] border border-[var(--color-line)] bg-[var(--color-surface-translucent)] p-6 shadow-[var(--shadow-soft)]">
        <div className="flex items-center justify-between gap-4 border-b border-[var(--color-line)] pb-4">
          <div>
            <div className="text-xs uppercase tracking-[0.2em] text-[var(--color-muted)]">Document runtime</div>
            <div className="mt-1 text-sm text-[var(--color-muted)]">
              Enter creates a sibling block. Tab and Shift+Tab adjust hierarchy. Slash on an empty block opens the command menu.
            </div>
          </div>
          <button
            className="inline-flex items-center gap-2 rounded-2xl border border-[var(--color-line)] bg-[var(--color-panel)] px-4 py-2 text-sm text-[var(--color-ink)] transition hover:bg-[var(--color-panel-strong)]"
            onClick={() => {
              const anchor = pageChildren.at(-1);

              if (anchor) {
                void insertAfter(anchor, "text");
                return;
              }

              void execute({
                type: "node.insert",
                input: {
                  workspaceId,
                  parentId: pageId,
                  afterId: null,
                  nodeType: "text",
                },
              });
            }}
            type="button"
          >
            <Plus className="h-4 w-4" />
            New Block
          </button>
        </div>

        <div className="mt-6 space-y-3">
          {rows.length === 0 ? (
            <button
              className="w-full rounded-[28px] border border-dashed border-[var(--color-line)] bg-[var(--color-panel)] px-5 py-10 text-left text-sm text-[var(--color-muted)] transition hover:border-[var(--color-accent)] hover:text-[var(--color-ink)]"
              onClick={() => {
                void execute({
                  type: "node.insert",
                  input: {
                    workspaceId,
                    parentId: pageId,
                    afterId: null,
                    nodeType: "text",
                  },
                });
              }}
              type="button"
            >
              Create the first block
            </button>
          ) : null}

          {rows.map(({ node, depth }) => {
            const isPageCard = node.nodeKind === "page";
            const textValue = getNodeText(node);
            const marker =
              node.nodeType === "bullet_list_item"
                ? "•"
                : node.nodeType === "numbered_list_item"
                  ? `${node.layout.document.order + 1}.`
                  : null;

            return (
              <div
                className={clsx(
                  "relative rounded-[28px] border px-4 py-3 transition",
                  selectedNodeId === node.id
                    ? "border-[var(--color-accent)] bg-[var(--color-accent-soft)]/45 shadow-[var(--shadow-soft)]"
                    : "border-[var(--color-line)] bg-[var(--color-panel-translucent)] hover:border-[var(--color-accent)]/40",
                  dragState?.targetId === node.id &&
                    dragState.placement === "before" &&
                    "before:absolute before:inset-x-4 before:top-0 before:h-0.5 before:bg-[var(--color-accent)]",
                  dragState?.targetId === node.id &&
                    dragState.placement === "after" &&
                    "after:absolute after:inset-x-4 after:bottom-0 after:h-0.5 after:bg-[var(--color-accent)]",
                )}
                draggable
                key={node.id}
                onClick={() => selectNode(node.id)}
                onDragEnd={() => setDragState(null)}
                onDragOver={(event) => {
                  event.preventDefault();
                  const rect = event.currentTarget.getBoundingClientRect();
                  const placement = event.clientY < rect.top + rect.height / 2 ? "before" : "after";
                  setDragState({
                    draggedId: dragState?.draggedId ?? node.id,
                    targetId: node.id,
                    placement,
                  });
                }}
                onDragStart={(event) => {
                  event.dataTransfer.effectAllowed = "move";
                  setDragState({
                    draggedId: node.id,
                    targetId: node.id,
                    placement: "after",
                  });
                }}
                onDrop={(event) => {
                  event.preventDefault();
                  void handleDrop(node);
                }}
                style={{
                  marginLeft: `${depth * 24}px`,
                }}
              >
                <div className="flex items-start gap-3">
                  <button
                    className="mt-1 flex h-8 w-8 items-center justify-center rounded-xl text-[var(--color-muted)] transition hover:bg-[var(--color-panel)]"
                    onClick={(event) => {
                      event.stopPropagation();
                    }}
                    type="button"
                  >
                    <GripVertical className="h-4 w-4" />
                  </button>

                  {node.nodeType === "toggle" ? (
                    <button
                      className="mt-1 flex h-8 w-8 items-center justify-center rounded-xl text-[var(--color-muted)] transition hover:bg-[var(--color-panel)]"
                      onClick={(event) => {
                        event.stopPropagation();
                        void execute({
                          type: "node.toggleCollapse",
                          input: {
                            nodeId: node.id,
                          },
                        });
                      }}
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
                      className="mt-2 h-4 w-4 rounded border-[var(--color-line)] text-[var(--color-accent)] focus:ring-[var(--color-accent)]"
                      onChange={(event) => {
                        void execute({
                          type: "todo.setChecked",
                          input: {
                            nodeId: node.id,
                            checked: event.target.checked,
                          },
                        });
                      }}
                      onClick={(event) => event.stopPropagation()}
                      type="checkbox"
                    />
                  ) : node.nodeType === "divider" ? (
                    <div className="mt-4 h-px flex-1 bg-[var(--color-line)]" />
                  ) : (
                    <div className="mt-1 flex h-8 min-w-8 items-center justify-center rounded-xl bg-[var(--color-panel)] text-xs uppercase tracking-[0.2em] text-[var(--color-muted)]">
                      {node.nodeType.slice(0, 2)}
                    </div>
                  )}

                  <div className="min-w-0 flex-1">
                    {isPageCard ? (
                      <div className="rounded-[24px] border border-[var(--color-line)] bg-[linear-gradient(180deg,var(--color-gradient-top),var(--color-gradient-mid))] p-4">
                        <div className="flex items-center justify-between gap-4">
                          <div>
                            <div className="text-xs uppercase tracking-[0.2em] text-[var(--color-muted)]">
                              Special node
                            </div>
                            <div className="mt-2 font-display text-xl font-semibold text-[var(--color-ink)]">
                              {node.title ?? "Untitled page"}
                            </div>
                            <div className="mt-2 text-sm text-[var(--color-muted)]">
                              Sub-page card. Visible in navigation tree and eligible for graph view later.
                            </div>
                          </div>
                          <Link
                            className="inline-flex items-center gap-2 rounded-2xl bg-[var(--color-accent)] px-4 py-2 text-sm text-white transition hover:brightness-105"
                            href={`/page/${node.id}`}
                          >
                            <FilePlus2 className="h-4 w-4" />
                            Open
                          </Link>
                        </div>
                      </div>
                    ) : node.nodeType === "divider" ? null : node.nodeType === "database" ||
                      node.nodeType === "map" ||
                      node.nodeType === "planner" ||
                      node.nodeType === "flight" ||
                      node.nodeType === "mail_snippet" ||
                      node.nodeType === "whiteboard" ||
                      node.nodeType === "graph_embed" ? (
                      <div className="rounded-[24px] border border-dashed border-[var(--color-line)] bg-[var(--color-panel)] p-4">
                        <div className="text-sm font-medium text-[var(--color-ink)]">{node.nodeType}</div>
                        <div className="mt-2 text-sm text-[var(--color-muted)]">
                          Functional block placeholder. Schema, props, graph policy, and renderer slot are already reserved for later phases.
                        </div>
                      </div>
                    ) : (
                      <BlockTextarea
                        node={node}
                        onChange={(nextValue) => {
                          void applyTextChange(node, nextValue);
                        }}
                        onKeyDown={(event) => {
                          if (event.key === "Enter" && !event.shiftKey) {
                            event.preventDefault();
                            void insertAfter(node);
                            return;
                          }

                          if (event.key === "Tab") {
                            event.preventDefault();
                            void execute({
                              type: event.shiftKey ? "node.outdent" : "node.indent",
                              input: {
                                nodeId: node.id,
                              },
                            });
                            return;
                          }

                          if (event.key === "/" && !textValue.trim()) {
                            event.preventDefault();
                            setSlashState({
                              nodeId: node.id,
                              query: "",
                            });
                            return;
                          }

                          if (
                            event.key === "Backspace" &&
                            !textValue.trim() &&
                            listChildren(snapshot, node.id).length === 0
                          ) {
                            event.preventDefault();
                            void deleteNode(node);
                          }
                        }}
                        onSelect={() => selectNode(node.id)}
                        value={textValue}
                      />
                    )}
                  </div>

                  <div className="flex items-center gap-1">
                    {node.nodeKind === "block" ? (
                      <button
                        className="flex h-9 w-9 items-center justify-center rounded-xl text-[var(--color-muted)] transition hover:bg-[var(--color-panel)] hover:text-[var(--color-ink)]"
                        onClick={(event) => {
                          event.stopPropagation();
                          setSlashState({
                            nodeId: node.id,
                            query: "",
                          });
                        }}
                        type="button"
                      >
                        <Plus className="h-4 w-4" />
                      </button>
                    ) : null}

                    <button
                      className="flex h-9 w-9 items-center justify-center rounded-xl text-[var(--color-muted)] transition hover:bg-[var(--color-panel)] hover:text-[var(--color-ink)]"
                      onClick={(event) => {
                        event.stopPropagation();
                        void createSubpage(node);
                      }}
                      type="button"
                    >
                      <FilePlus2 className="h-4 w-4" />
                    </button>

                    {node.id !== pageId ? (
                      <button
                        className="flex h-9 w-9 items-center justify-center rounded-xl text-[var(--color-muted)] transition hover:bg-[var(--color-panel)] hover:text-[var(--color-red-icon)]"
                        onClick={(event) => {
                          event.stopPropagation();
                          void deleteNode(node);
                        }}
                        type="button"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    ) : null}
                  </div>
                </div>
              </div>
            );
          })}

          {rows.length > 0 ? (
            <button
              className="flex w-full items-center justify-center gap-2 rounded-[24px] border border-dashed border-[var(--color-line)] bg-[var(--color-panel)] px-4 py-4 text-sm text-[var(--color-muted)] transition hover:border-[var(--color-accent)] hover:text-[var(--color-ink)]"
              onClick={() => {
                const anchor = rows.at(-1)?.node;

                if (anchor) {
                  void insertAfter(anchor as NodeModel, "text");
                  return;
                }

                void execute({
                  type: "node.insert",
                  input: {
                    workspaceId,
                    parentId: pageId,
                    afterId: null,
                    nodeType: "text",
                  },
                });
              }}
              type="button"
            >
              <Minus className="h-4 w-4" />
              Append text block
            </button>
          ) : null}
        </div>
      </div>

      {slashState ? (
        <SlashMenu
          onClose={() => setSlashState(null)}
          onSelect={(selection) => {
            void handleSlashSelect(selection);
          }}
          query={slashState.query}
          setQuery={(query) =>
            setSlashState((current) =>
              current
                ? {
                    ...current,
                    query,
                  }
                : current,
            )
          }
        />
      ) : null}
    </section>
  );
}
